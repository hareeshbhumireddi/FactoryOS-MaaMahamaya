import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';

const VALID_JOB_STATUSES = ['Draft', 'Published', 'Closed', 'Archived'];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const department = searchParams.get('department')?.trim();
    const jobType = searchParams.get('jobType')?.trim();
    const location = searchParams.get('location')?.trim();
    const experienceLevel = searchParams.get('experienceLevel')?.trim();
    const includeAll = searchParams.get('all') === 'true';

    if (includeAll) {
      const session = await getSession(req);
      if (!session || !hasPermission(session.role, 'careers:manage_jobs')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const jobs = await db.jobOpening.findMany({
        where: { companyId: session.companyId, deletedAt: null },
        include: {
          department: { select: { id: true, name: true, code: true } },
          _count: { select: { candidates: { where: { deletedAt: null } } } },
        },
        orderBy: { createdAt: 'desc' },
      });
      return NextResponse.json({ jobs });
    }

    const company = await db.company.findFirst({
      where: { deletedAt: null },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    if (!company) {
      return NextResponse.json({ jobs: [] });
    }

    const jobs = await db.jobOpening.findMany({
      where: {
        companyId: company.id,
        status: 'Published',
        deletedAt: null,
        ...(jobType && jobType !== 'ALL' ? { jobType } : {}),
        ...(location && location !== 'ALL' ? { location: { contains: location } } : {}),
        ...(experienceLevel && experienceLevel !== 'ALL' ? { experienceLevel } : {}),
        ...(department && department !== 'ALL'
          ? { department: { name: { contains: department } } }
          : {}),
      },
      select: {
        id: true,
        title: true,
        code: true,
        description: true,
        responsibilities: true,
        requirements: true,
        skills: true,
        qualification: true,
        jobType: true,
        experienceLevel: true,
        vacancies: true,
        experienceYears: true,
        location: true,
        closingDate: true,
        createdAt: true,
        department: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ jobs });
  } catch (error) {
    console.error('Public careers jobs GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!hasPermission(session.role, 'careers:manage_jobs')) {
      return NextResponse.json({ error: 'Forbidden: Missing careers:manage_jobs permission.' }, { status: 403 });
    }

    const body = await req.json();
    const {
      title,
      departmentId,
      description,
      responsibilities,
      requirements,
      skills,
      qualification,
      jobType = 'Full-Time',
      experienceLevel = 'Mid-Level',
      vacancies = 1,
      experienceYears = 0,
      location = 'R.G. Peta Village, L. Kota Mandal, Vizianagaram, AP',
      closingDate,
      status = 'Draft',
    } = body;

    if (!title || !description) {
      return NextResponse.json({ error: 'Job title and description are required.' }, { status: 400 });
    }
    if (!VALID_JOB_STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Invalid job status.' }, { status: 400 });
    }

    const count = await db.jobOpening.count({ where: { companyId: session.companyId } });
    const code = `JOB-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;

    const job = await db.$transaction(async (tx) => {
      const created = await tx.jobOpening.create({
        data: {
          companyId: session.companyId,
          departmentId: departmentId || null,
          title: String(title).trim(),
          code,
          description: String(description).trim(),
          responsibilities: responsibilities ? String(responsibilities).trim() : null,
          requirements: requirements ? String(requirements).trim() : null,
          skills: skills ? String(skills).trim() : null,
          qualification: qualification ? String(qualification).trim() : null,
          jobType: String(jobType),
          experienceLevel: String(experienceLevel),
          vacancies: Math.max(1, Number(vacancies) || 1),
          experienceYears: Math.max(0, Number(experienceYears) || 0),
          location: String(location).trim(),
          closingDate: closingDate ? new Date(closingDate) : null,
          status,
          createdById: session.userId,
        },
        include: { department: { select: { id: true, name: true } } },
      });

      await tx.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'CAREERS_JOB_CREATED',
          entity: 'JobOpening',
          entityId: created.id,
          details: `Created job opening ${created.code} (${created.title}) with status ${created.status}`,
        },
      });

      return created;
    });

    return NextResponse.json({ success: true, job }, { status: 201 });
  } catch (error) {
    console.error('Careers job POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!hasPermission(session.role, 'careers:manage_jobs')) {
      return NextResponse.json({ error: 'Forbidden: Missing careers:manage_jobs permission.' }, { status: 403 });
    }

    const body = await req.json();
    const { id, status, title, description, responsibilities, requirements, skills, qualification, jobType, experienceLevel, vacancies, experienceYears, location, closingDate } = body;
    if (!id) return NextResponse.json({ error: 'Job ID is required.' }, { status: 400 });
    if (status !== undefined && !VALID_JOB_STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Invalid job status.' }, { status: 400 });
    }

    const existing = await db.jobOpening.findFirst({
      where: { id, companyId: session.companyId, deletedAt: null },
    });
    if (!existing) return NextResponse.json({ error: 'Job opening not found.' }, { status: 404 });

    const updated = await db.$transaction(async (tx) => {
      const next = await tx.jobOpening.update({
        where: { id: existing.id },
        data: {
          ...(status !== undefined ? { status } : {}),
          ...(title !== undefined ? { title: String(title).trim() } : {}),
          ...(description !== undefined ? { description: String(description).trim() } : {}),
          ...(responsibilities !== undefined ? { responsibilities: responsibilities || null } : {}),
          ...(requirements !== undefined ? { requirements: requirements || null } : {}),
          ...(skills !== undefined ? { skills: skills || null } : {}),
          ...(qualification !== undefined ? { qualification: qualification || null } : {}),
          ...(jobType !== undefined ? { jobType } : {}),
          ...(experienceLevel !== undefined ? { experienceLevel } : {}),
          ...(vacancies !== undefined ? { vacancies: Math.max(1, Number(vacancies) || 1) } : {}),
          ...(experienceYears !== undefined ? { experienceYears: Math.max(0, Number(experienceYears) || 0) } : {}),
          ...(location !== undefined ? { location: String(location).trim() } : {}),
          ...(closingDate !== undefined ? { closingDate: closingDate ? new Date(closingDate) : null } : {}),
        },
        include: { department: { select: { id: true, name: true } } },
      });

      await tx.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'CAREERS_JOB_UPDATED',
          entity: 'JobOpening',
          entityId: next.id,
          details: `Updated job opening ${next.code || next.id} status=${next.status}`,
        },
      });

      return next;
    });

    return NextResponse.json({ success: true, job: updated });
  } catch (error) {
    console.error('Careers job PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

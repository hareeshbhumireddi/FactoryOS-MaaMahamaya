import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { normalizeRole } from '@/lib/permissions';
import {
  canAccessComplaint,
  canAccessVillageComplaints,
  COMPLAINT_PRIORITIES,
  computeTargetResolutionDate,
} from '@/lib/complaints';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const complaintType = searchParams.get('complaintType');
    const status = searchParams.get('status');
    const priority = searchParams.get('priority');
    const categoryName = searchParams.get('categoryName');
    const recordedThrough = searchParams.get('recordedThrough');
    const search = searchParams.get('search')?.trim();
    const dateFrom = searchParams.get('dateFrom');
    const dateTo = searchParams.get('dateTo');

    const where: Record<string, unknown> = { deletedAt: null };
    if (complaintType && complaintType !== 'ALL') where.complaintType = complaintType;
    if (status && status !== 'ALL') where.status = status;
    if (priority && priority !== 'ALL') where.priority = priority;
    if (categoryName && categoryName !== 'ALL') where.categoryName = categoryName;
    if (recordedThrough && recordedThrough !== 'ALL') where.recordedThrough = recordedThrough;
    if (dateFrom || dateTo) {
      where.recordedDate = {
        ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
        ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
      };
    }
    if (search) {
      where.OR = [
        { complaintNumber: { contains: search } },
        { subject: { contains: search } },
        { employeeName: { contains: search } },
        { employeeCode: { contains: search } },
        { villageName: { contains: search } },
        { departmentName: { contains: search } },
        { categoryName: { contains: search } },
      ];
    }

    const allMatching = await db.complaint.findMany({
      where,
      orderBy: [{ recordedDate: 'desc' }, { createdAt: 'desc' }],
      include: {
        _count: {
          select: { attachments: true, comments: true },
        },
      },
    });

    const complaints = allMatching.filter((c) => canAccessComplaint(session, c));

    const now = new Date();
    const stats = {
      total: complaints.length,
      staff: complaints.filter((c) => c.complaintType === 'STAFF').length,
      village: complaints.filter((c) => c.complaintType === 'VILLAGE').length,
      registered: complaints.filter((c) => c.status === 'REGISTERED').length,
      open: complaints.filter((c) => !['RESOLVED', 'CLOSED', 'REJECTED'].includes(c.status)).length,
      assigned: complaints.filter((c) => c.status === 'ASSIGNED').length,
      underInvestigation: complaints.filter((c) => c.status === 'UNDER_INVESTIGATION').length,
      resolved: complaints.filter((c) => c.status === 'RESOLVED').length,
      closed: complaints.filter((c) => c.status === 'CLOSED').length,
      overdue: complaints.filter(
        (c) =>
          c.targetResolutionDate &&
          new Date(c.targetResolutionDate) < now &&
          !['RESOLVED', 'CLOSED', 'REJECTED'].includes(c.status)
      ).length,
    };

    return NextResponse.json({ complaints, stats });
  } catch (error) {
    console.error('Complaints GET error:', error);
    return NextResponse.json({ error: 'Failed to load complaints' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const complaintType = String(body.complaintType || 'STAFF').toUpperCase();
    if (complaintType !== 'STAFF' && complaintType !== 'VILLAGE') {
      return NextResponse.json({ error: 'Invalid complaintType (must be STAFF or VILLAGE)' }, { status: 400 });
    }

    if (complaintType === 'VILLAGE' && !canAccessVillageComplaints(session)) {
      return NextResponse.json({ error: 'Forbidden: cannot register village complaints' }, { status: 403 });
    }

    const subject = String(body.subject || '').trim();
    const description = String(body.description || '').trim();
    const categoryName = String(body.categoryName || 'Other').trim();
    if (!subject || !description) {
      return NextResponse.json({ error: 'Subject and description are required' }, { status: 400 });
    }

    const priorityRaw = String(body.priority || 'MEDIUM').toUpperCase();
    const priority = (COMPLAINT_PRIORITIES as readonly string[]).includes(priorityRaw) ? priorityRaw : 'MEDIUM';

    const recordedDate = body.recordedDate ? new Date(body.recordedDate) : new Date();
    const validRecordedDate = Number.isNaN(recordedDate.getTime()) ? new Date() : recordedDate;
    const recordedTime =
      body.recordedTime ||
      new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });

    const role = normalizeRole(session.role);
    let employeeId: string | null = null;
    let employeeCode: string | null = null;
    let employeeName: string | null = null;
    let departmentId: string | null = null;
    let departmentName: string | null = null;
    let designationName: string | null = null;

    if (complaintType === 'STAFF') {
      // Derive employee details from authenticated session (never trust browser-submitted employeeId)
      const emp = session.employeeId
        ? await db.employee.findUnique({
            where: { id: session.employeeId },
          })
        : null;

      if (emp) {
        employeeId = emp.id;
        employeeCode = emp.employeeCode;
        employeeName = `${emp.firstName} ${emp.lastName}`.trim();
        departmentId = emp.departmentId;
        departmentName = emp.department || null;
        designationName = emp.role || null;
      } else {
        employeeName = session.name;
        departmentId = session.departmentId || null;
      }
    }

    const year = new Date().getFullYear();
    const prefix = complaintType === 'STAFF' ? 'CMP-STF' : 'CMP-VLG';
    const randomSuffix = Math.floor(10000 + Math.random() * 90000);
    const complaintNumber = `${prefix}-${year}-${randomSuffix}`;
    const targetResolutionDate = computeTargetResolutionDate(priority, validRecordedDate);

    const complaint = await db.$transaction(async (tx) => {
      const created = await tx.complaint.create({
        data: {
          complaintNumber,
          complaintType,
          companyId: session.companyId,
          categoryName,
          subject,
          description,
          recordedDate: validRecordedDate,
          recordedTime,
          recordedThrough: String(body.recordedThrough || (complaintType === 'STAFF' ? 'Employee Portal' : 'Admin Office')),
          sourceReferenceNumber: body.sourceReferenceNumber ? String(body.sourceReferenceNumber).trim() : null,
          recordedByUserId: session.userId,
          recordedByName: session.name,
          employeeId,
          employeeCode,
          employeeName,
          departmentId,
          departmentName,
          designationName,
          isConfidential: Boolean(body.isConfidential),
          villageName: complaintType === 'VILLAGE' && body.villageName ? String(body.villageName).trim() : null,
          mandal: complaintType === 'VILLAGE' && body.mandal ? String(body.mandal).trim() : null,
          district: complaintType === 'VILLAGE' && body.district ? String(body.district).trim() : null,
          complainantName: body.complainantName ? String(body.complainantName).trim() : employeeName,
          complainantContact: body.complainantContact ? String(body.complainantContact).trim() : null,
          complainantEmail: body.complainantEmail ? String(body.complainantEmail).trim() : null,
          priority,
          status: 'REGISTERED',
          targetResolutionDate,
        },
      });

      await tx.complaintStatusHistory.create({
        data: {
          complaintId: created.id,
          previousStatus: null,
          newStatus: 'REGISTERED',
          changedByUserId: session.userId,
          changedByName: session.name,
          remarks: `Complaint registered via ${created.recordedThrough} (${role})`,
        },
      });

      await tx.complaintNotification.create({
        data: {
          complaintId: created.id,
          recipientUserId: session.userId,
          recipientEmail: session.email,
          eventType: 'COMPLAINT_REGISTERED',
          channel: 'IN_APP',
          deliveryStatus: 'SENT',
          providerResponse: 'Recorded in-app notification',
        },
      });

      return created;
    });

    return NextResponse.json({ complaint }, { status: 201 });
  } catch (error) {
    console.error('Complaints POST error:', error);
    return NextResponse.json({ error: 'Failed to create complaint' }, { status: 500 });
  }
}

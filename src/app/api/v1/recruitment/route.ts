import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

const RECRUITMENT_ROLES = ['Super Admin', 'Company Admin', 'HR Admin', 'Owner', 'Admin'];
const CANDIDATE_STATUSES = ['Applied', 'Screening', 'Shortlisted', 'InterviewScheduled', 'Selected', 'Rejected'];

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!RECRUITMENT_ROLES.includes(session.role)) {
      return NextResponse.json({ error: 'Recruitment records are restricted to HR and company administrators.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const openingId = searchParams.get('openingId');
    const status = searchParams.get('status');

    const [openings, candidates, interviews] = await Promise.all([
      db.jobOpening.findMany({
        where: { companyId: session.companyId, deletedAt: null },
        include: {
          department: { select: { name: true } },
          _count: { select: { candidates: { where: { deletedAt: null } } } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      db.candidate.findMany({
        where: {
          companyId: session.companyId,
          deletedAt: null,
          ...(openingId && { jobOpeningId: openingId }),
          ...(status && { status }),
        },
        include: {
          jobOpening: { select: { title: true } },
          interviews: {
            include: { interviewer: { select: { fullName: true } } },
            orderBy: { scheduledAt: 'desc' },
          },
          documents: {
            select: {
              id: true,
              originalName: true,
              documentType: true,
              mimeType: true,
              sizeBytes: true,
              createdAt: true,
            },
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: { appliedAt: 'desc' },
      }),
      db.interview.findMany({
        where: { companyId: session.companyId },
        include: {
          candidate: { select: { fullName: true, email: true } },
          jobOpening: { select: { title: true } },
          interviewer: { select: { fullName: true } },
        },
        orderBy: { scheduledAt: 'asc' },
      }),
    ]);

    return NextResponse.json({ openings, candidates, interviews });
  } catch (error) {
    console.error('Recruitment fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!RECRUITMENT_ROLES.includes(session.role)) {
      return NextResponse.json({ error: 'Recruitment management is restricted to HR and company administrators.' }, { status: 403 });
    }

    const body = await req.json();
    const { action } = body;

    // 1. Create Job Opening
    if (action === 'createOpening') {
      const { title, departmentId, description, requirements, vacancies = 1, experienceYears = 0, location = 'Main Plant, Maa Mahamaya' } = body;
      if (!title || !description) {
        return NextResponse.json({ error: 'Title and description are required.' }, { status: 400 });
      }
      if (departmentId) {
        const department = await db.department.findFirst({
          where: { id: departmentId, companyId: session.companyId, deletedAt: null },
          select: { id: true },
        });
        if (!department) return NextResponse.json({ error: 'Department not found.' }, { status: 404 });
      }

      const count = await db.jobOpening.count({ where: { companyId: session.companyId } });
      const code = `MMA-JOB-${String(count + 1).padStart(3, '0')}`;

      const opening = await db.jobOpening.create({
        data: {
          companyId: session.companyId,
          code,
          title,
          departmentId: departmentId || null,
          description,
          requirements,
          vacancies: parseInt(vacancies) || 1,
          experienceYears: parseFloat(experienceYears) || 0,
          location,
          status: 'Published',
        },
        include: { department: true },
      });

      return NextResponse.json({ success: true, opening });
    }

    // 2. Add Candidate Application
    if (action === 'addCandidate') {
      const {
        jobOpeningId,
        fullName,
        email,
        phone,
        currentCompany,
        currentDesignation,
        experienceYears = 0,
        expectedSalary,
        notes,
      } = body;

      if (!fullName || !email || !phone) {
        return NextResponse.json({ error: 'Full name, email, and phone are required.' }, { status: 400 });
      }
      if (jobOpeningId) {
        const opening = await db.jobOpening.findFirst({
          where: { id: jobOpeningId, companyId: session.companyId, deletedAt: null },
          select: { id: true },
        });
        if (!opening) return NextResponse.json({ error: 'Job opening not found.' }, { status: 404 });
      }

      const candidate = await db.candidate.create({
        data: {
          companyId: session.companyId,
          jobOpeningId: jobOpeningId || null,
          fullName,
          email: email.toLowerCase().trim(),
          phone,
          currentCompany: currentCompany || null,
          currentDesignation: currentDesignation || null,
          experienceYears: parseFloat(experienceYears) || 0,
          expectedSalary: expectedSalary ? parseFloat(expectedSalary) : null,
          resumeUrl: null,
          resumeFileName: null,
          notes: notes || null,
          status: 'Applied',
        },
        include: { jobOpening: true },
      });

      return NextResponse.json({ success: true, candidate });
    }

    // 3. Update Candidate Status
    if (action === 'updateStatus') {
      const { candidateId, status, notes } = body;
      if (!candidateId || !CANDIDATE_STATUSES.includes(status)) {
        return NextResponse.json({ error: 'Candidate ID and status are required.' }, { status: 400 });
      }

      const candidate = await db.candidate.findFirst({
        where: { id: candidateId, companyId: session.companyId, deletedAt: null },
        select: { id: true },
      });
      if (!candidate) return NextResponse.json({ error: 'Candidate not found.' }, { status: 404 });

      const updated = await db.candidate.update({
        where: { id: candidate.id },
        data: {
          status,
          ...(notes && { notes }),
        },
      });

      return NextResponse.json({ success: true, candidate: updated });
    }

    // 4. Schedule Interview
    if (action === 'scheduleInterview') {
      const { candidateId, jobOpeningId, interviewerId, title, scheduledAt, durationMinutes = 45, roundNumber = 1 } = body;
      if (!candidateId || !scheduledAt || !title) {
        return NextResponse.json({ error: 'Candidate, title, and scheduled time are required.' }, { status: 400 });
      }
      const candidate = await db.candidate.findFirst({
        where: { id: candidateId, companyId: session.companyId, deletedAt: null },
        select: { id: true, jobOpeningId: true },
      });
      if (!candidate) return NextResponse.json({ error: 'Candidate not found.' }, { status: 404 });
      if (jobOpeningId) {
        const opening = await db.jobOpening.findFirst({
          where: { id: jobOpeningId, companyId: session.companyId, deletedAt: null },
          select: { id: true },
        });
        if (!opening || (candidate.jobOpeningId && opening.id !== candidate.jobOpeningId)) {
          return NextResponse.json({ error: 'Job opening does not belong to this candidate and company.' }, { status: 404 });
        }
      }
      if (interviewerId) {
        const interviewer = await db.employee.findFirst({
          where: { id: interviewerId, companyId: session.companyId, deletedAt: null },
          select: { id: true },
        });
        if (!interviewer) return NextResponse.json({ error: 'Interviewer not found.' }, { status: 404 });
      }

      const interview = await db.interview.create({
        data: {
          companyId: session.companyId,
          candidateId,
          jobOpeningId: jobOpeningId || null,
          interviewerId: interviewerId || null,
          title,
          scheduledAt: new Date(scheduledAt),
          durationMinutes: parseInt(durationMinutes) || 45,
          roundNumber: parseInt(roundNumber) || 1,
          status: 'Scheduled',
        },
      });

      // Update candidate stage to InterviewScheduled
      await db.candidate.update({
        where: { id: candidate.id },
        data: { status: 'InterviewScheduled' },
      });

      return NextResponse.json({ success: true, interview });
    }

    // 5. Submit Interview Feedback
    if (action === 'submitFeedback') {
      const { interviewId, feedback, rating = 0, recommendation } = body;
      if (!interviewId) {
        return NextResponse.json({ error: 'Interview ID is required.' }, { status: 400 });
      }

      const interview = await db.interview.findFirst({
        where: { id: interviewId, companyId: session.companyId },
        select: { id: true },
      });
      if (!interview) return NextResponse.json({ error: 'Interview not found.' }, { status: 404 });

      const updated = await db.interview.update({
        where: { id: interview.id },
        data: {
          feedback,
          rating: parseFloat(rating) || 0,
          recommendation,
          status: 'Completed',
        },
        include: { candidate: true },
      });

      // Optionally advance candidate status based on recommendation
      if (recommendation === 'Hire') {
        await db.candidate.update({
          where: { id: updated.candidateId, companyId: session.companyId },
          data: { status: 'Selected', rating: parseFloat(rating) || 0 },
        });
      } else if (recommendation === 'Reject') {
        await db.candidate.update({
          where: { id: updated.candidateId, companyId: session.companyId },
          data: { status: 'Rejected' },
        });
      }

      return NextResponse.json({ success: true, interview: updated });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (error) {
    console.error('Recruitment action error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

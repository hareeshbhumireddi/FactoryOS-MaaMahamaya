import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession, hashPassword } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { sendTransactionalEmail } from '@/lib/email';
import {
  RECRUITMENT_STAGES,
  REJECTION_CATEGORIES,
  RecruitmentEventType,
  dispatchCandidateNotification,
  issueCandidateTrackingToken,
} from '@/lib/recruitment-notifications';

const STATUS_TO_EVENT: Partial<Record<string, RecruitmentEventType>> = {
  Shortlisted: 'SHORTLISTED',
  'On Hold': 'ON_HOLD',
  Selected: 'SELECTED',
  Rejected: 'REJECTED',
  'Offer Sent': 'OFFER_SENT',
  'Offer Accepted': 'OFFER_ACCEPTED',
  'Offer Declined': 'OFFER_DECLINED',
  Hired: 'HIRED',
};

function normalizeStage(status: string): string {
  if (status === 'Submitted' || status === 'Applied') return 'Application Submitted';
  if (status === 'Screening') return 'Under Review';
  if (status === 'InterviewScheduled') return 'Interview Scheduled';
  return status;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!hasPermission(session.role, 'careers:view_applications')) {
      return NextResponse.json(
        { error: 'Recruitment records are restricted to HR and company administrators.' },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(req.url);
    const openingId = searchParams.get('openingId');
    const departmentId = searchParams.get('departmentId');
    const status = searchParams.get('status');
    const assignedToId = searchParams.get('assignedToId');
    const dateFrom = searchParams.get('dateFrom');
    const dateTo = searchParams.get('dateTo');
    const search = (searchParams.get('search') || '').trim().toLowerCase();

    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (dateFrom) {
      const d = new Date(dateFrom);
      if (!Number.isNaN(d.getTime())) dateFilter.gte = d;
    }
    if (dateTo) {
      const d = new Date(dateTo);
      if (!Number.isNaN(d.getTime())) {
        d.setHours(23, 59, 59, 999);
        dateFilter.lte = d;
      }
    }

    const [openings, allCandidates, interviews, hrUsers, departments] = await Promise.all([
      db.jobOpening.findMany({
        where: { companyId: session.companyId, deletedAt: null },
        include: {
          department: { select: { id: true, name: true } },
          _count: { select: { candidates: { where: { deletedAt: null } } } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      db.candidate.findMany({
        where: {
          companyId: session.companyId,
          deletedAt: null,
        },
        include: {
          jobOpening: {
            select: {
              id: true,
              title: true,
              departmentId: true,
              department: { select: { id: true, name: true } },
            },
          },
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
          statusHistory: {
            orderBy: { createdAt: 'desc' },
          },
          notifications: {
            orderBy: { createdAt: 'desc' },
            take: 15,
          },
          trackingTokens: {
            where: { revokedAt: null },
            select: { id: true, expiresAt: true, lastAccessedAt: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
        orderBy: { appliedAt: 'desc' },
      }),
      db.interview.findMany({
        where: { companyId: session.companyId },
        include: {
          candidate: { select: { id: true, fullName: true, email: true } },
          jobOpening: { select: { title: true } },
          interviewer: { select: { fullName: true } },
        },
        orderBy: { scheduledAt: 'asc' },
      }),
      db.user.findMany({
        where: {
          companyId: session.companyId,
          deletedAt: null,
          role: { in: ['Super Admin', 'Company Admin', 'HR Admin'] },
        },
        select: { id: true, name: true, email: true, role: true },
        orderBy: { name: 'asc' },
      }),
      db.department.findMany({
        where: { companyId: session.companyId, deletedAt: null },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    // Real DB-backed stage metrics across all company candidates
    const stageCounts: Record<string, number> = {};
    for (const st of RECRUITMENT_STAGES) stageCounts[st] = 0;
    for (const c of allCandidates) {
      const norm = normalizeStage(c.status);
      stageCounts[norm] = (stageCounts[norm] || 0) + 1;
    }

    const metrics = {
      totalApplications: allCandidates.length,
      submitted: stageCounts['Application Submitted'] || 0,
      underReview: stageCounts['Under Review'] || 0,
      shortlisted: stageCounts['Shortlisted'] || 0,
      interviewScheduled:
        (stageCounts['Interview Scheduled'] || 0) + (stageCounts['Interview Rescheduled'] || 0),
      interviewCompleted: stageCounts['Interview Completed'] || 0,
      selected: stageCounts['Selected'] || 0,
      onHold: stageCounts['On Hold'] || 0,
      rejected: stageCounts['Rejected'] || 0,
      offerSent: stageCounts['Offer Sent'] || 0,
      offerAccepted: stageCounts['Offer Accepted'] || 0,
      offerDeclined: stageCounts['Offer Declined'] || 0,
      hired: stageCounts['Hired'] || 0,
      withdrawn: stageCounts['Withdrawn'] || 0,
      stageCounts,
    };

    const filteredCandidates = allCandidates.filter((c) => {
      if (openingId && c.jobOpeningId !== openingId) return false;
      if (departmentId && c.jobOpening?.departmentId !== departmentId) return false;
      if (status && normalizeStage(c.status) !== normalizeStage(status)) return false;
      if (assignedToId && c.assignedToId !== assignedToId) return false;
      if (dateFilter.gte && new Date(c.appliedAt) < dateFilter.gte) return false;
      if (dateFilter.lte && new Date(c.appliedAt) > dateFilter.lte) return false;
      if (search) {
        const hay = `${c.fullName} ${c.email} ${c.phone} ${c.referenceNumber || ''} ${c.jobOpening?.title || ''} ${c.skills || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return NextResponse.json({
      openings,
      candidates: filteredCandidates,
      interviews,
      metrics,
      hrUsers,
      departments,
      stages: RECRUITMENT_STAGES,
      rejectionCategories: REJECTION_CATEGORIES,
    });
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
    if (!hasPermission(session.role, 'careers:manage_applications')) {
      return NextResponse.json(
        { error: 'Recruitment management is restricted to HR and company administrators.' },
        { status: 403 },
      );
    }

    const body = await req.json();
    const { action } = body;
    const actorName = session.name || session.email || 'HR Admin';
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    // 1. Create Job Opening
    if (action === 'createOpening') {
      const {
        title,
        departmentId,
        description,
        requirements,
        vacancies = 1,
        experienceYears = 0,
        location = 'Main Plant, Maa Mahamaya',
      } = body;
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
          createdById: session.userId,
        },
        include: { department: true },
      });

      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'JOB_OPENING_CREATED',
          entity: 'JobOpening',
          entityId: opening.id,
          details: `${actorName} published job opening ${code}: ${title}`,
        },
      });

      return NextResponse.json({ success: true, opening });
    }

    // 2. Add Candidate Application (HR manual entry)
    if (action === 'addCandidate') {
      const {
        jobOpeningId,
        fullName,
        email,
        phone,
        highestQualification,
        skills,
        educationDetails,
        workExperience,
        currentCompany,
        currentDesignation,
        experienceYears = 0,
        expectedSalary,
        notes,
      } = body;

      if (!fullName || !email || !phone) {
        return NextResponse.json({ error: 'Full name, email, and phone are required.' }, { status: 400 });
      }
      let openingTitle = 'General Application';
      if (jobOpeningId) {
        const opening = await db.jobOpening.findFirst({
          where: { id: jobOpeningId, companyId: session.companyId, deletedAt: null },
          select: { id: true, title: true },
        });
        if (!opening) return NextResponse.json({ error: 'Job opening not found.' }, { status: 404 });
        openingTitle = opening.title;
      }

      const referenceNumber = `MMIL-APP-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

      const candidate = await db.$transaction(async (tx) => {
        const created = await tx.candidate.create({
          data: {
            companyId: session.companyId,
            jobOpeningId: jobOpeningId || null,
            referenceNumber,
            fullName: fullName.trim(),
            email: email.toLowerCase().trim(),
            phone: phone.trim(),
            highestQualification: highestQualification || null,
            skills: skills || null,
            educationDetails: educationDetails || null,
            workExperience: workExperience || null,
            currentCompany: currentCompany || null,
            currentDesignation: currentDesignation || null,
            experienceYears: parseFloat(experienceYears) || 0,
            expectedSalary: expectedSalary ? parseFloat(expectedSalary) : null,
            notes: notes || null,
            assignedToId: session.userId,
            assignedHrName: actorName,
            status: 'Application Submitted',
          },
          include: { jobOpening: true },
        });

        await tx.candidateStatusHistory.create({
          data: {
            companyId: session.companyId,
            candidateId: created.id,
            previousStatus: null,
            newStatus: 'Application Submitted',
            changedById: session.userId,
            changedByName: actorName,
            reason: 'Candidate registered by HR',
          },
        });

        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: 'CANDIDATE_ADDED',
            entity: 'Candidate',
            entityId: created.id,
            details: `${actorName} added candidate ${fullName.trim()} (${referenceNumber})`,
          },
        });

        return created;
      });

      const tracking = await issueCandidateTrackingToken(session.companyId, candidate.id);
      await dispatchCandidateNotification({
        companyId: session.companyId,
        candidateId: candidate.id,
        recipient: candidate.email,
        eventType: 'APPLICATION_RECEIVED',
        candidateName: candidate.fullName,
        jobTitle: openingTitle,
        trackingUrl: `${appUrl}${tracking.trackingPath}`,
        idempotencyKey: `app-received-${candidate.id}`,
      });

      return NextResponse.json({ success: true, candidate, trackingUrl: tracking.trackingPath });
    }

    // 3. Update Candidate Profile Details (Skills, Education, Experience, Next Action, Assigned HR, Internal Remarks)
    if (action === 'updateProfile') {
      const {
        candidateId,
        skills,
        educationDetails,
        workExperience,
        nextAction,
        assignedToId,
        assignedHrName,
        internalHrRemarks,
        notes,
      } = body;
      if (!candidateId) {
        return NextResponse.json({ error: 'Candidate ID is required.' }, { status: 400 });
      }
      const existing = await db.candidate.findFirst({
        where: { id: candidateId, companyId: session.companyId, deletedAt: null },
        select: { id: true },
      });
      if (!existing) return NextResponse.json({ error: 'Candidate not found.' }, { status: 404 });

      const updated = await db.candidate.update({
        where: { id: candidateId },
        data: {
          ...(skills !== undefined ? { skills } : {}),
          ...(educationDetails !== undefined ? { educationDetails } : {}),
          ...(workExperience !== undefined ? { workExperience } : {}),
          ...(nextAction !== undefined ? { nextAction } : {}),
          ...(assignedToId !== undefined ? { assignedToId } : {}),
          ...(assignedHrName !== undefined ? { assignedHrName } : {}),
          ...(internalHrRemarks !== undefined ? { internalHrRemarks } : {}),
          ...(notes !== undefined ? { notes } : {}),
        },
      });

      return NextResponse.json({ success: true, candidate: updated });
    }

    // 4. Update Candidate Recruitment Stage (with Mandatory Rejection Explanation & Permanent History)
    if (action === 'updateStatus') {
      const {
        candidateId,
        status,
        reason,
        remarks,
        rejectionCategory,
        rejectionReason,
        internalHrRemarks,
        nextAction,
      } = body;

      const canonicalStatus = normalizeStage(status || '');
      if (!candidateId || !RECRUITMENT_STAGES.includes(canonicalStatus as (typeof RECRUITMENT_STAGES)[number])) {
        return NextResponse.json({ error: 'Valid candidate ID and recruitment stage are required.' }, { status: 400 });
      }

      if (canonicalStatus === 'Rejected') {
        const cleanCat = typeof rejectionCategory === 'string' ? rejectionCategory.trim() : '';
        const cleanReason = typeof rejectionReason === 'string' ? rejectionReason.trim() : '';
        if (!cleanCat || !cleanReason) {
          return NextResponse.json(
            {
              error:
                'Rejection requires both a rejection category and a mandatory candidate-facing explanation.',
            },
            { status: 400 },
          );
        }
      }

      const candidate = await db.candidate.findFirst({
        where: { id: candidateId, companyId: session.companyId, deletedAt: null },
        include: { jobOpening: { select: { title: true } } },
      });
      if (!candidate) return NextResponse.json({ error: 'Candidate not found.' }, { status: 404 });

      const previousStatus = normalizeStage(candidate.status);

      const updated = await db.$transaction(async (tx) => {
        const now = new Date();
        const upd = await tx.candidate.update({
          where: { id: candidate.id },
          data: {
            status: canonicalStatus,
            ...(nextAction !== undefined ? { nextAction } : {}),
            ...(internalHrRemarks !== undefined ? { internalHrRemarks } : {}),
            ...(remarks ? { notes: remarks } : {}),
            ...(canonicalStatus === 'Rejected'
              ? {
                  rejectionCategory: rejectionCategory.trim(),
                  rejectionReason: rejectionReason.trim(),
                  rejectedAt: now,
                  rejectedById: session.userId,
                  rejectedByName: actorName,
                }
              : {}),
            ...(canonicalStatus === 'Offer Sent' ? { offerSentAt: now } : {}),
            ...(canonicalStatus === 'Offer Accepted' || canonicalStatus === 'Offer Declined'
              ? { offerRespondedAt: now }
              : {}),
          },
        });

        await tx.candidateStatusHistory.create({
          data: {
            companyId: session.companyId,
            candidateId: candidate.id,
            previousStatus,
            newStatus: canonicalStatus,
            changedById: session.userId,
            changedByName: actorName,
            reason: canonicalStatus === 'Rejected' ? rejectionReason.trim() : reason || null,
            remarks: remarks || internalHrRemarks || null,
          },
        });

        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: `CANDIDATE_STAGE_${canonicalStatus.toUpperCase().replace(/\s+/g, '_')}`,
            entity: 'Candidate',
            entityId: candidate.id,
            details: `${actorName} moved candidate ${candidate.fullName} from "${previousStatus}" to "${canonicalStatus}"${canonicalStatus === 'Rejected' ? ` (Category: ${rejectionCategory.trim()})` : ''}`,
          },
        });

        return upd;
      });

      const eventType = STATUS_TO_EVENT[canonicalStatus];
      let notification = null;
      if (eventType) {
        notification = await dispatchCandidateNotification({
          companyId: session.companyId,
          candidateId: candidate.id,
          recipient: candidate.email,
          eventType,
          candidateName: candidate.fullName,
          jobTitle: candidate.jobOpening?.title || 'Open Position',
          rejectionReason: canonicalStatus === 'Rejected' ? rejectionReason.trim() : undefined,
          reason: reason || undefined,
          idempotencyKey: `stage-${candidate.id}-${canonicalStatus}-${Date.now()}`,
        });
      }

      return NextResponse.json({ success: true, candidate: updated, notification });
    }

    // 5. Schedule Interview
    if (action === 'scheduleInterview') {
      const {
        candidateId,
        jobOpeningId,
        interviewerId,
        interviewerName,
        departmentName,
        title,
        interviewType = 'In-Person',
        locationOrLink,
        candidateInstructions,
        internalNotes,
        scheduledAt,
        durationMinutes = 45,
        roundNumber = 1,
      } = body;
      if (!candidateId || !scheduledAt || !title) {
        return NextResponse.json(
          { error: 'Candidate, interview round title, and scheduled time are required.' },
          { status: 400 },
        );
      }

      const candidate = await db.candidate.findFirst({
        where: { id: candidateId, companyId: session.companyId, deletedAt: null },
        include: { jobOpening: { select: { id: true, title: true } } },
      });
      if (!candidate) return NextResponse.json({ error: 'Candidate not found.' }, { status: 404 });

      let resolvedInterviewerName = interviewerName || null;
      if (interviewerId) {
        const interviewer = await db.employee.findFirst({
          where: { id: interviewerId, companyId: session.companyId, deletedAt: null },
          select: { id: true, fullName: true },
        });
        if (!interviewer) return NextResponse.json({ error: 'Interviewer not found.' }, { status: 404 });
        resolvedInterviewerName = resolvedInterviewerName || interviewer.fullName;
      }

      const previousStatus = normalizeStage(candidate.status);
      const interview = await db.$transaction(async (tx) => {
        const created = await tx.interview.create({
          data: {
            companyId: session.companyId,
            candidateId,
            jobOpeningId: jobOpeningId || candidate.jobOpeningId || null,
            interviewerId: interviewerId || null,
            interviewerName: resolvedInterviewerName,
            departmentName: departmentName || null,
            title,
            interviewType,
            locationOrLink: locationOrLink || null,
            candidateInstructions: candidateInstructions || null,
            internalNotes: internalNotes || null,
            scheduledAt: new Date(scheduledAt),
            durationMinutes: parseInt(durationMinutes) || 45,
            roundNumber: parseInt(roundNumber) || 1,
            status: 'Scheduled',
          },
        });

        await tx.candidate.update({
          where: { id: candidate.id },
          data: { status: 'Interview Scheduled' },
        });

        await tx.candidateStatusHistory.create({
          data: {
            companyId: session.companyId,
            candidateId: candidate.id,
            previousStatus,
            newStatus: 'Interview Scheduled',
            changedById: session.userId,
            changedByName: actorName,
            reason: `Round ${parseInt(roundNumber) || 1}: ${title}`,
            referenceType: 'Interview',
            referenceId: created.id,
          },
        });

        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: 'INTERVIEW_SCHEDULED',
            entity: 'Interview',
            entityId: created.id,
            details: `${actorName} scheduled "${title}" (${interviewType}) for ${candidate.fullName}`,
          },
        });

        return created;
      });

      const notification = await dispatchCandidateNotification({
        companyId: session.companyId,
        candidateId: candidate.id,
        recipient: candidate.email,
        eventType: 'INTERVIEW_SCHEDULED',
        candidateName: candidate.fullName,
        jobTitle: candidate.jobOpening?.title || 'Open Position',
        interviewTitle: title,
        scheduledAt: new Date(scheduledAt).toLocaleString('en-IN'),
        locationOrLink: locationOrLink || 'Plant Office',
        instructions: candidateInstructions || undefined,
        idempotencyKey: `int-sched-${interview.id}`,
      });

      return NextResponse.json({ success: true, interview, notification });
    }

    // 6. Reschedule or Cancel Interview
    if (action === 'rescheduleInterview' || action === 'cancelInterview') {
      const { interviewId, scheduledAt, locationOrLink, reason } = body;
      if (!interviewId) {
        return NextResponse.json({ error: 'Interview ID is required.' }, { status: 400 });
      }
      const existing = await db.interview.findFirst({
        where: { id: interviewId, companyId: session.companyId },
        include: {
          candidate: { include: { jobOpening: { select: { title: true } } } },
        },
      });
      if (!existing) return NextResponse.json({ error: 'Interview not found.' }, { status: 404 });

      const isReschedule = action === 'rescheduleInterview';
      if (isReschedule && !scheduledAt) {
        return NextResponse.json({ error: 'New scheduled date/time is required.' }, { status: 400 });
      }

      const previousStatus = normalizeStage(existing.candidate.status);
      const nextCandidateStatus = isReschedule ? 'Interview Rescheduled' : previousStatus;

      const updated = await db.$transaction(async (tx) => {
        const iv = await tx.interview.update({
          where: { id: existing.id },
          data: isReschedule
            ? {
                scheduledAt: new Date(scheduledAt),
                ...(locationOrLink ? { locationOrLink } : {}),
                status: 'Rescheduled',
                rescheduleReason: reason || null,
              }
            : {
                status: 'Cancelled',
                cancellationReason: reason || null,
              },
        });

        if (isReschedule) {
          await tx.candidate.update({
            where: { id: existing.candidateId },
            data: { status: 'Interview Rescheduled' },
          });
        }

        await tx.candidateStatusHistory.create({
          data: {
            companyId: session.companyId,
            candidateId: existing.candidateId,
            previousStatus,
            newStatus: isReschedule ? 'Interview Rescheduled' : previousStatus,
            changedById: session.userId,
            changedByName: actorName,
            reason: reason || (isReschedule ? 'Interview rescheduled' : 'Interview cancelled'),
            referenceType: 'Interview',
            referenceId: existing.id,
          },
        });

        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: isReschedule ? 'INTERVIEW_RESCHEDULED' : 'INTERVIEW_CANCELLED',
            entity: 'Interview',
            entityId: existing.id,
            details: `${actorName} ${isReschedule ? 'rescheduled' : 'cancelled'} interview "${existing.title}" for ${existing.candidate.fullName}`,
          },
        });

        return iv;
      });

      const notification = await dispatchCandidateNotification({
        companyId: session.companyId,
        candidateId: existing.candidateId,
        recipient: existing.candidate.email,
        eventType: isReschedule ? 'INTERVIEW_RESCHEDULED' : 'INTERVIEW_CANCELLED',
        candidateName: existing.candidate.fullName,
        jobTitle: existing.candidate.jobOpening?.title || 'Open Position',
        interviewTitle: existing.title,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toLocaleString('en-IN') : undefined,
        locationOrLink: locationOrLink || existing.locationOrLink || undefined,
        reason: reason || undefined,
      });

      return NextResponse.json({
        success: true,
        interview: updated,
        candidateStatus: nextCandidateStatus,
        notification,
      });
    }

    // 7. Submit Structured Interview Feedback (Confidential Internal Evaluation)
    if (action === 'submitFeedback') {
      const {
        interviewId,
        technicalRating,
        communicationRating,
        experienceRating,
        rating,
        strengths,
        areasForImprovement,
        feedback,
        recommendation,
      } = body;
      if (!interviewId) {
        return NextResponse.json({ error: 'Interview ID is required.' }, { status: 400 });
      }

      const interview = await db.interview.findFirst({
        where: { id: interviewId, companyId: session.companyId },
        include: { candidate: true },
      });
      if (!interview) return NextResponse.json({ error: 'Interview not found.' }, { status: 404 });

      const tech = technicalRating !== undefined ? Number(technicalRating) : null;
      const comm = communicationRating !== undefined ? Number(communicationRating) : null;
      const exp = experienceRating !== undefined ? Number(experienceRating) : null;
      const ratings = [tech, comm, exp].filter((x): x is number => x !== null && Number.isFinite(x));
      const overall =
        rating !== undefined && Number.isFinite(Number(rating)) && Number(rating) > 0
          ? Number(rating)
          : ratings.length > 0
            ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1))
            : 0;

      const previousStatus = normalizeStage(interview.candidate.status);

      const updated = await db.$transaction(async (tx) => {
        const iv = await tx.interview.update({
          where: { id: interview.id },
          data: {
            technicalRating: tech,
            communicationRating: comm,
            experienceRating: exp,
            rating: overall,
            strengths: strengths || null,
            areasForImprovement: areasForImprovement || null,
            feedback: feedback || null,
            recommendation: recommendation || null,
            status: 'Completed',
          },
          include: { candidate: true },
        });

        await tx.candidate.update({
          where: { id: interview.candidateId },
          data: {
            status: 'Interview Completed',
            rating: overall || interview.candidate.rating,
          },
        });

        await tx.candidateStatusHistory.create({
          data: {
            companyId: session.companyId,
            candidateId: interview.candidateId,
            previousStatus,
            newStatus: 'Interview Completed',
            changedById: session.userId,
            changedByName: actorName,
            reason: `Completed ${interview.title} (Recommendation: ${recommendation || 'Recorded'})`,
            referenceType: 'Interview',
            referenceId: interview.id,
          },
        });

        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: 'INTERVIEW_FEEDBACK_SUBMITTED',
            entity: 'Interview',
            entityId: interview.id,
            details: `${actorName} submitted internal evaluation for ${interview.candidate.fullName} (Recommendation: ${recommendation || 'None'})`,
          },
        });

        return iv;
      });

      return NextResponse.json({ success: true, interview: updated });
    }

    // 8. Initiate Employee Onboarding for Hired Candidate (No Duplicate Employee/User)
    if (action === 'initiateOnboarding') {
      if (!hasPermission(session.role, 'employees:manage')) {
        return NextResponse.json(
          { error: 'Forbidden: Only HR/Admin with employee management rights can initiate onboarding.' },
          { status: 403 },
        );
      }

      const { candidateId, role = 'Employee', departmentId, designationId } = body;
      if (!candidateId) {
        return NextResponse.json({ error: 'Candidate ID is required.' }, { status: 400 });
      }

      const candidate = await db.candidate.findFirst({
        where: { id: candidateId, companyId: session.companyId, deletedAt: null },
        include: { jobOpening: { select: { departmentId: true, title: true } } },
      });
      if (!candidate) return NextResponse.json({ error: 'Candidate not found.' }, { status: 404 });

      const normStatus = normalizeStage(candidate.status);
      if (!['Hired', 'Offer Accepted'].includes(normStatus)) {
        return NextResponse.json(
          { error: 'Candidate must be in "Offer Accepted" or "Hired" stage before onboarding.' },
          { status: 400 },
        );
      }
      if (candidate.hiredEmployeeId) {
        return NextResponse.json(
          { error: 'Employee onboarding has already been initiated for this candidate.' },
          { status: 409 },
        );
      }

      const normalizedEmail = candidate.email.toLowerCase().trim();
      const [existingUser, existingEmp] = await Promise.all([
        db.user.findFirst({ where: { email: normalizedEmail, deletedAt: null } }),
        db.employee.findFirst({
          where: { companyId: session.companyId, workEmail: normalizedEmail, deletedAt: null },
        }),
      ]);
      if (existingUser || existingEmp) {
        return NextResponse.json(
          { error: 'An employee or user account with this email already exists.' },
          { status: 409 },
        );
      }

      const empCount = await db.employee.count({ where: { companyId: session.companyId } });
      const employeeCode = `MMA-EMP-${String(empCount + 1).padStart(3, '0')}`;
      const nameParts = candidate.fullName.trim().split(/\s+/);
      const firstName = nameParts[0] || candidate.fullName.trim();
      const lastName = nameParts.slice(1).join(' ') || '-';
      const inviteToken = crypto.randomBytes(32).toString('hex');
      const placeholderHash = await hashPassword(crypto.randomBytes(24).toString('hex'));

      const result = await db.$transaction(async (tx) => {
        const employee = await tx.employee.create({
          data: {
            companyId: session.companyId,
            employeeCode,
            firstName,
            lastName,
            fullName: candidate.fullName.trim(),
            workEmail: normalizedEmail,
            phone: candidate.phone,
            departmentId: departmentId || candidate.jobOpening?.departmentId || null,
            designationId: designationId || null,
            status: 'Active',
          },
        });

        const user = await tx.user.create({
          data: {
            companyId: session.companyId,
            email: normalizedEmail,
            passwordHash: placeholderHash,
            name: candidate.fullName.trim(),
            role,
            isActive: 'false',
            employeeId: employee.id,
          },
        });

        const invitation = await tx.invitation.create({
          data: {
            companyId: session.companyId,
            employeeId: employee.id,
            email: normalizedEmail,
            role,
            token: inviteToken,
            status: 'Pending',
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            createdById: session.userId,
          },
        });

        await tx.candidate.update({
          where: { id: candidate.id },
          data: {
            status: 'Hired',
            hiredEmployeeId: employee.id,
            nextAction: `Onboarding initiated (${employeeCode})`,
          },
        });

        await tx.candidateStatusHistory.create({
          data: {
            companyId: session.companyId,
            candidateId: candidate.id,
            previousStatus: normStatus,
            newStatus: 'Hired',
            changedById: session.userId,
            changedByName: actorName,
            reason: `Employee onboarding initiated (${employeeCode})`,
            referenceType: 'Employee',
            referenceId: employee.id,
          },
        });

        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: 'CANDIDATE_ONBOARDING_INITIATED',
            entity: 'Candidate',
            entityId: candidate.id,
            details: `${actorName} initiated onboarding for ${candidate.fullName} -> ${employeeCode}`,
          },
        });

        return { employee, user, invitation };
      });

      const activationUrl = `/activate?token=${inviteToken}`;
      const emailRes = await sendTransactionalEmail({
        to: normalizedEmail,
        subject: 'Activate Your FactoryOS Employee Account — Maa Mahamaya Industries Limited',
        text: `Welcome ${candidate.fullName}! Activate your employee account (${result.employee.employeeCode}) at ${appUrl}${activationUrl}`,
        html: `<p>Welcome <strong>${candidate.fullName}</strong>!</p><p>Activate your FactoryOS employee account (${result.employee.employeeCode}) using <a href="${appUrl}${activationUrl}">this link</a>.</p>`,
      });

      return NextResponse.json({
        success: true,
        employee: result.employee,
        activationUrl,
        emailSent: emailRes.sent,
      });
    }

    // 9. Revoke or Re-issue Candidate Tracking Token
    if (action === 'reissueTrackingToken' || action === 'revokeTrackingToken') {
      const { candidateId } = body;
      if (!candidateId) return NextResponse.json({ error: 'Candidate ID is required.' }, { status: 400 });

      const candidate = await db.candidate.findFirst({
        where: { id: candidateId, companyId: session.companyId, deletedAt: null },
        select: { id: true },
      });
      if (!candidate) return NextResponse.json({ error: 'Candidate not found.' }, { status: 404 });

      await db.candidateTrackingToken.updateMany({
        where: { candidateId, companyId: session.companyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      if (action === 'revokeTrackingToken') {
        return NextResponse.json({ success: true, revoked: true });
      }

      const tracking = await issueCandidateTrackingToken(session.companyId, candidateId);
      return NextResponse.json({ success: true, trackingUrl: tracking.trackingPath, expiresAt: tracking.expiresAt });
    }

    // 10. Retry Failed / Unconfigured Candidate Notification (Updates existing row cleanly)
    if (action === 'retryNotification') {
      const { notificationId } = body;
      if (!notificationId) {
        return NextResponse.json({ error: 'Notification ID is required.' }, { status: 400 });
      }
      const notif = await db.candidateNotification.findFirst({
        where: { id: notificationId, companyId: session.companyId },
      });
      if (!notif) {
        return NextResponse.json({ error: 'Notification not found.' }, { status: 404 });
      }
      if (notif.deliveryStatus === 'sent') {
        return NextResponse.json({ error: 'Notification was already delivered.' }, { status: 409 });
      }

      const res = await sendTransactionalEmail({
        to: notif.recipient,
        subject: notif.subject,
        text: notif.message,
        html: `<div style="font-family:sans-serif;white-space:pre-line;line-height:1.6">${notif.message.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>`,
      });

      const updated = await db.candidateNotification.update({
        where: { id: notif.id },
        data: {
          provider: res.provider,
          deliveryStatus: res.sent ? 'sent' : res.configured ? 'failed' : 'unconfigured',
          sentAt: res.sent ? new Date() : null,
          failureReason: res.sent ? null : res.error || 'Email delivery failed.',
          retryCount: { increment: 1 },
        },
      });

      return NextResponse.json({ success: true, notification: updated });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (error) {
    console.error('Recruitment action error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

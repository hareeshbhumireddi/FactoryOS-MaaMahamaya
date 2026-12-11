import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { normalizeRole } from '@/lib/permissions';
import {
  canAccessComplaint,
  canAssignComplaint,
  canResolveOrCloseComplaint,
  canViewInternalNotes,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  computeTargetResolutionDate,
} from '@/lib/complaints';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const complaint = await db.complaint.findFirst({
      where: { id, deletedAt: null },
      include: {
        statusHistory: { orderBy: { changedAt: 'asc' } },
        assignments: { orderBy: { assignedAt: 'desc' } },
        attachments: { orderBy: { uploadedAt: 'desc' } },
        comments: { orderBy: { createdAt: 'asc' } },
        investigations: { orderBy: { startedAt: 'desc' } },
        escalations: { orderBy: { escalatedAt: 'desc' } },
        notifications: { orderBy: { sentAt: 'desc' } },
      },
    });

    if (!complaint) {
      return NextResponse.json({ error: 'Complaint not found' }, { status: 404 });
    }

    if (!canAccessComplaint(session, complaint)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const allowInternal = canViewInternalNotes(session);
    const sanitized = {
      ...complaint,
      comments: allowInternal ? complaint.comments : complaint.comments.filter((c) => !c.isInternal),
      investigations: allowInternal ? complaint.investigations : [],
    };

    const role = normalizeRole(session.role);
    const permissions = {
      canManage: ['Super Admin', 'Company Admin', 'HR Admin', 'Department Manager'].includes(role),
      canAssign: canAssignComplaint(session),
      canResolve: canResolveOrCloseComplaint(session),
      canWithdraw: role === 'Employee' && complaint.recordedByUserId === session.userId && complaint.status === 'REGISTERED',
    };

    return NextResponse.json({ complaint: sanitized, permissions });
  } catch (error) {
    console.error('Complaint GET [id] error:', error);
    return NextResponse.json({ error: 'Failed to load complaint' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await db.complaint.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ error: 'Complaint not found' }, { status: 404 });
    }
    if (!canAccessComplaint(session, existing)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const role = normalizeRole(session.role);
    const body = await request.json();

    // Employees can only add public comments/responses, never change status/priority/assignment
    if (role === 'Employee' && (body.status || body.priority || body.assignedOfficerUserId || body.assignedDepartmentId)) {
      return NextResponse.json({ error: 'Forbidden: employees cannot modify complaint status or assignment' }, { status: 403 });
    }

    const data: Record<string, unknown> = {};
    let newStatus: string | undefined;
    const reason = body.reason ? String(body.reason).trim() : undefined;
    const remarks = body.remarks ? String(body.remarks).trim() : undefined;

    if (body.status) {
      newStatus = String(body.status).toUpperCase();
      if (!(COMPLAINT_STATUSES as readonly string[]).includes(newStatus)) {
        return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
      }
      if (['REJECTED', 'ON_HOLD', 'REOPENED'].includes(newStatus) && !reason) {
        return NextResponse.json({ error: `A reason is required when setting status to ${newStatus}` }, { status: 400 });
      }
      if (['RESOLVED', 'CLOSED'].includes(newStatus) && !canResolveOrCloseComplaint(session)) {
        return NextResponse.json({ error: 'Forbidden: you are not authorized to resolve or close complaints' }, { status: 403 });
      }
      data.status = newStatus;
      if (newStatus === 'RESOLVED') {
        data.resolutionDate = new Date();
        data.resolvedByUserId = session.userId;
      }
      if (newStatus === 'CLOSED') {
        data.closedAt = new Date();
        data.closedByUserId = session.userId;
      }
    }

    if (body.priority) {
      const priority = String(body.priority).toUpperCase();
      if (!(COMPLAINT_PRIORITIES as readonly string[]).includes(priority)) {
        return NextResponse.json({ error: 'Invalid priority' }, { status: 400 });
      }
      data.priority = priority;
      data.targetResolutionDate = computeTargetResolutionDate(priority, existing.recordedDate);
    }

    if (body.actionTaken !== undefined) data.actionTaken = String(body.actionTaken).trim() || null;
    if (body.resolutionRemarks !== undefined) data.resolutionRemarks = String(body.resolutionRemarks).trim() || null;

    // Assignment handling
    const isAssigning = body.assignedOfficerUserId !== undefined || body.assignedDepartmentId !== undefined || body.assignedOfficerName !== undefined;
    if (isAssigning) {
      if (!canAssignComplaint(session)) {
        return NextResponse.json({ error: 'Forbidden: not authorized to assign complaints' }, { status: 403 });
      }
      if (body.assignedOfficerUserId && existing.recordedByUserId === body.assignedOfficerUserId && existing.complaintType === 'STAFF') {
        return NextResponse.json({ error: 'Cannot assign a complaint to the person who is the subject/complainant' }, { status: 400 });
      }
      if (body.assignedDepartmentId !== undefined) data.assignedDepartmentId = body.assignedDepartmentId || null;
      if (body.assignedDepartmentName !== undefined) data.assignedDepartmentName = body.assignedDepartmentName || null;
      if (body.assignedOfficerUserId !== undefined) data.assignedOfficerUserId = body.assignedOfficerUserId || null;
      if (body.assignedOfficerName !== undefined) data.assignedOfficerName = body.assignedOfficerName || null;
      if (!newStatus && existing.status === 'REGISTERED') {
        newStatus = 'ASSIGNED';
        data.status = 'ASSIGNED';
      }
    }

    const updated = await db.$transaction(async (tx) => {
      const result = await tx.complaint.update({
        where: { id },
        data,
      });

      let assignmentId: string | undefined;
      if (isAssigning) {
        await tx.complaintAssignment.updateMany({
          where: { complaintId: id, isActive: true },
          data: { isActive: false },
        });
        const assignment = await tx.complaintAssignment.create({
          data: {
            complaintId: id,
            departmentId: result.assignedDepartmentId,
            departmentName: result.assignedDepartmentName,
            officerUserId: result.assignedOfficerUserId,
            officerName: result.assignedOfficerName,
            assignedByUserId: session.userId,
            assignedByName: session.name,
            reason: reason || 'Assigned by administrator',
            targetDate: result.targetResolutionDate,
            isActive: true,
          },
        });
        assignmentId = assignment.id;
      }

      if (newStatus && newStatus !== existing.status) {
        await tx.complaintStatusHistory.create({
          data: {
            complaintId: id,
            previousStatus: existing.status,
            newStatus,
            changedByUserId: session.userId,
            changedByName: session.name,
            remarks,
            reason,
            assignmentId,
          },
        });

        if (newStatus === 'ESCALATED') {
          await tx.complaintEscalation.create({
            data: {
              complaintId: id,
              escalatedFromUserId: session.userId,
              escalatedFromName: session.name,
              escalatedToName: result.assignedOfficerName || 'Senior Management',
              reason: reason || 'Escalated for urgent attention',
              remarks,
            },
          });
        }

        await tx.complaintNotification.create({
          data: {
            complaintId: id,
            recipientUserId: existing.recordedByUserId,
            eventType: `STATUS_${newStatus}`,
            channel: 'IN_APP',
            deliveryStatus: 'SENT',
            providerResponse: `Status updated to ${newStatus}`,
          },
        });
      }

      if (body.commentBody) {
        await tx.complaintComment.create({
          data: {
            complaintId: id,
            authorUserId: session.userId,
            authorName: session.name,
            authorRole: role,
            isInternal: Boolean(body.isInternalComment) && role !== 'Employee',
            body: String(body.commentBody).trim(),
          },
        });
      }

      return result;
    });

    return NextResponse.json({ complaint: updated });
  } catch (error) {
    console.error('Complaint PATCH [id] error:', error);
    return NextResponse.json({ error: 'Failed to update complaint' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const role = normalizeRole(session.role);
  if (role !== 'Super Admin') {
    return NextResponse.json({ error: 'Forbidden: permanent deletion is restricted' }, { status: 403 });
  }
  const { id } = await context.params;
  await db.complaint.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
  return NextResponse.json({ success: true });
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import {
  CORRECTION_APPROVER_ROLES,
  canAccessScopedEmployeeRecord,
  getRequesterEmployeeScope,
  isHrOrAdminRole,
} from '@/lib/hrms-access';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const targetEmployeeId = searchParams.get('employeeId') || session.employeeId;
    const isApprovalView = searchParams.get('approvalView') === 'true';

    // 1. Leave Types
    const leaveTypes = await db.leaveType.findMany({
      where: { companyId: session.companyId },
    });

    // 2. Approver view (HR/Admin full tenant; Manager/Supervisor strictly scoped)
    if (isApprovalView) {
      if (!['Department Manager', 'Supervisor', 'HR Admin', 'Company Admin', 'Super Admin', 'Owner', 'Admin'].includes(session.role)) {
        return NextResponse.json({ error: 'Forbidden: Only managers, supervisors, and HR/Admin can view the team leave queue.' }, { status: 403 });
      }
      const isAdminOrHr = isHrOrAdminRole(session.role);
      const scope = !isAdminOrHr ? await getRequesterEmployeeScope(session) : null;
      if (!isAdminOrHr && (!scope?.departmentId || (session.role === 'Supervisor' && !scope.siteLocationId))) {
        return NextResponse.json({ leaveTypes, requests: [] });
      }
      const pendingRequests = await db.leaveRequest.findMany({
        where: {
          companyId: session.companyId,
          deletedAt: null,
          ...(!isAdminOrHr && scope?.departmentId
            ? {
              employee: {
                departmentId: scope.departmentId,
                ...(session.role === 'Supervisor' && scope.siteLocationId
                  ? { siteLocationId: scope.siteLocationId }
                  : {}),
              },
            }
            : {}),
        },
        include: {
          employee: {
            select: {
              id: true,
              fullName: true,
              employeeCode: true,
              dept: { select: { name: true } },
            },
          },
          leaveType: true,
        },
        orderBy: { createdAt: 'desc' },
      });
      return NextResponse.json({ leaveTypes, requests: pendingRequests });
    }

    // 3. Employee Self-Service / Scoped Target view
    if (!targetEmployeeId) {
      return NextResponse.json({ leaveTypes, balances: [], requests: [] });
    }

    const targetEmployee = await db.employee.findFirst({
      where: { id: targetEmployeeId, companyId: session.companyId, deletedAt: null },
      select: { id: true, departmentId: true, siteLocationId: true },
    });
    if (!targetEmployee) {
      return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
    }

    const requesterScope = ['Department Manager', 'Supervisor'].includes(session.role)
      ? await getRequesterEmployeeScope(session)
      : null;

    const accessCheck = canAccessScopedEmployeeRecord({
      session,
      requesterScope,
      targetEmployeeId: targetEmployee.id,
      targetDepartmentId: targetEmployee.departmentId,
      targetSiteLocationId: targetEmployee.siteLocationId,
    });
    if (!accessCheck.allowed) {
      return NextResponse.json({ error: accessCheck.reason }, { status: 403 });
    }

    const balances = await db.leaveBalance.findMany({
      where: {
        employeeId: targetEmployeeId,
        year: new Date().getFullYear(),
      },
      include: { leaveType: true },
    });

    const requests = await db.leaveRequest.findMany({
      where: {
        employeeId: targetEmployeeId,
        deletedAt: null,
      },
      include: { leaveType: true },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ leaveTypes, balances, requests });
  } catch (error) {
    console.error('Leaves fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { action } = body;

    // Apply for Leave
    if (action === 'apply') {
      const employeeId = session.employeeId;
      if (!employeeId) {
        return NextResponse.json({ error: 'Employee record not linked.' }, { status: 400 });
      }
      if (body.employeeId && body.employeeId !== employeeId) {
        return NextResponse.json(
          { error: 'Forbidden: Cannot apply leave on behalf of another employee.' },
          { status: 403 },
        );
      }

      const { leaveTypeId, startDate, endDate, totalDays, reason } = body;
      if (!leaveTypeId || !startDate || !endDate || !reason) {
        return NextResponse.json({ error: 'All fields are required.' }, { status: 400 });
      }

      const days = totalDays !== undefined ? Number(totalDays) : 1.0;
      if (!Number.isFinite(days) || days <= 0 || days > 365) {
        return NextResponse.json({ error: 'Invalid leave duration.' }, { status: 400 });
      }
      const parsedStart = new Date(startDate);
      const parsedEnd = new Date(endDate);
      if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime()) || parsedEnd < parsedStart) {
        return NextResponse.json({ error: 'Invalid leave start/end dates.' }, { status: 400 });
      }

      const validLeaveType = await db.leaveType.findFirst({
        where: { id: leaveTypeId, companyId: session.companyId },
        select: { id: true },
      });
      if (!validLeaveType) {
        return NextResponse.json({ error: 'Leave type not found.' }, { status: 404 });
      }

      // Check balance
      const balance = await db.leaveBalance.findFirst({
        where: {
          employeeId,
          leaveTypeId,
          year: new Date().getFullYear(),
        },
      });

      if (balance && balance.remaining < days) {
        return NextResponse.json({
          error: `Insufficient leave balance. You have ${balance.remaining} days remaining.`,
        }, { status: 400 });
      }

      const request = await db.leaveRequest.create({
        data: {
          companyId: session.companyId,
          employeeId,
          leaveTypeId,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          totalDays: days,
          reason,
          status: 'Pending',
        },
        include: { leaveType: true },
      });

      // Update pending count in balance
      if (balance) {
        await db.leaveBalance.update({
          where: { id: balance.id },
          data: { pending: balance.pending + days },
        });
      }

      // Also create an ApprovalRequest
      await db.approvalRequest.create({
        data: {
          companyId: session.companyId,
          type: 'Leave',
          referenceId: request.id,
          title: `Leave Application: ${session.name} (${days} days)`,
          description: reason,
          requestedById: session.userId,
          status: 'Pending',
        },
      });

      return NextResponse.json({ success: true, request });
    }

    // Approve or Reject Leave
    if (action === 'review') {
      if (!CORRECTION_APPROVER_ROLES.has(session.role)) {
        return NextResponse.json(
          { error: 'Forbidden: Only authorized HR/Admin or Department Managers can review leave requests.' },
          { status: 403 },
        );
      }

      const {
        requestId,
        decision,
        decisionReason,
        remarks,
        approvedStartDate,
        approvedEndDate,
        approvedDays,
      } = body; // decision: 'Approved' | 'Partially Approved' | 'Rejected'
      if (!requestId || !['Approved', 'Partially Approved', 'Rejected'].includes(decision)) {
        return NextResponse.json({ error: 'Valid request ID and decision are required.' }, { status: 400 });
      }

      const trimmedReason = typeof decisionReason === 'string' ? decisionReason.trim() : '';
      const trimmedRemarks = typeof remarks === 'string' ? remarks.trim() : '';

      if ((decision === 'Rejected' || decision === 'Partially Approved') && !trimmedReason) {
        return NextResponse.json(
          { error: `A ${decision === 'Rejected' ? 'rejection' : 'partial approval'} reason is mandatory.` },
          { status: 400 },
        );
      }

      if (trimmedReason === 'Other' && !trimmedRemarks) {
        return NextResponse.json(
          { error: 'Please provide a detailed explanation when selecting "Other" as the reason.' },
          { status: 400 },
        );
      }

      const request = await db.leaveRequest.findFirst({
        where: { id: requestId, companyId: session.companyId, deletedAt: null },
        include: {
          leaveType: true,
          employee: {
            select: {
              id: true,
              fullName: true,
              employeeCode: true,
              departmentId: true,
              siteLocationId: true,
              user: { select: { id: true } },
            },
          },
        },
      });

      if (!request) {
        return NextResponse.json({ error: 'Leave request not found.' }, { status: 404 });
      }

      // Unconditional self-approval prohibition across ALL roles
      if (
        (session.employeeId && request.employeeId === session.employeeId) ||
        (request.employee.user?.id && request.employee.user.id === session.userId)
      ) {
        return NextResponse.json(
          { error: 'Forbidden: Self-approval of leave requests is strictly prohibited.' },
          { status: 403 },
        );
      }

      // Enforce state transition guard (only Pending leave requests can be decided)
      if (request.status !== 'Pending') {
        return NextResponse.json(
          { error: `Leave request cannot be modified from status "${request.status}".` },
          { status: 409 },
        );
      }

      // Enforce authoritative department scope for Department Managers (ignores any caller-supplied scope hints)
      const isAdminOrHr = isHrOrAdminRole(session.role);
      if (!isAdminOrHr) {
        const requesterScope = await getRequesterEmployeeScope(session);
        if (!requesterScope?.departmentId || request.employee.departmentId !== requesterScope.departmentId) {
          return NextResponse.json(
            { error: 'Forbidden: Department Managers can only review leave requests within their department.' },
            { status: 403 },
          );
        }
      }

      let resolvedApprovedStart: Date | null = null;
      let resolvedApprovedEnd: Date | null = null;
      let effectiveApprovedDays = 0;

      if (decision === 'Approved') {
        resolvedApprovedStart = request.startDate;
        resolvedApprovedEnd = request.endDate;
        effectiveApprovedDays = request.totalDays;
      } else if (decision === 'Partially Approved') {
        const parsedDays = Number(approvedDays);
        if (!Number.isFinite(parsedDays) || parsedDays <= 0 || parsedDays >= request.totalDays) {
          return NextResponse.json(
            { error: `Approved days must be greater than 0 and less than requested days (${request.totalDays}).` },
            { status: 400 },
          );
        }
        const parsedStart = approvedStartDate ? new Date(approvedStartDate) : request.startDate;
        const parsedEnd = approvedEndDate ? new Date(approvedEndDate) : null;
        if (!parsedEnd || Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime()) || parsedEnd < parsedStart) {
          return NextResponse.json(
            { error: 'Valid approved start date and end date are required for partial approval.' },
            { status: 400 },
          );
        }
        resolvedApprovedStart = parsedStart;
        resolvedApprovedEnd = parsedEnd;
        effectiveApprovedDays = parsedDays;
      }

      const reviewerName = session.name || session.email || 'HR / Manager';
      const fmtDate = (d: Date) => d.toISOString().split('T')[0];

      const conflict = await db.$transaction(async (tx) => {
        // Atomic Pending claim to block concurrent double-approval
        const claim = await tx.leaveRequest.updateMany({
          where: { id: requestId, companyId: session.companyId, status: 'Pending', deletedAt: null },
          data: {
            status: decision,
            reviewedById: session.userId,
            reviewedByName: reviewerName,
            reviewedAt: new Date(),
            decisionReason: trimmedReason || null,
            reviewRemarks: trimmedRemarks || null,
            approvedStartDate: resolvedApprovedStart,
            approvedEndDate: resolvedApprovedEnd,
            approvedDays: decision === 'Rejected' ? 0 : effectiveApprovedDays,
          },
        });
        if (claim.count !== 1) {
          return true;
        }

        // Update balance
        const balance = await tx.leaveBalance.findFirst({
          where: {
            employeeId: request.employeeId,
            leaveTypeId: request.leaveTypeId,
            year: new Date().getFullYear(),
          },
        });

        if (balance) {
          const newPending = Math.max(0, balance.pending - request.totalDays);
          if (decision === 'Approved' || decision === 'Partially Approved') {
            const newUsed = balance.used + effectiveApprovedDays;
            const newRemaining = Math.max(0, balance.totalAllocated - newUsed);
            await tx.leaveBalance.update({
              where: { id: balance.id },
              data: {
                pending: newPending,
                used: newUsed,
                remaining: newRemaining,
              },
            });
          } else {
            await tx.leaveBalance.update({
              where: { id: balance.id },
              data: { pending: newPending },
            });
          }
        }

        // Update linked approval request if any
        await tx.approvalRequest.updateMany({
          where: {
            companyId: session.companyId,
            type: 'Leave',
            referenceId: requestId,
          },
          data: {
            status: decision,
            approverId: session.userId,
            decisionNotes: [trimmedReason, trimmedRemarks].filter(Boolean).join(' — ') || null,
            decisionDate: new Date(),
          },
        });

        // Create employee notification (OperationalAlert)
        const leaveTypeName = request.leaveType?.name || 'Leave';
        const reqRange = `${fmtDate(request.startDate)} to ${fmtDate(request.endDate)}`;
        let alertTitle = 'Leave Request Approved';
        let alertMessage = `Your ${request.totalDays}-day ${leaveTypeName} request (${reqRange}) has been approved by ${reviewerName}.`;

        if (decision === 'Partially Approved' && resolvedApprovedStart && resolvedApprovedEnd) {
          const appRange = `${fmtDate(resolvedApprovedStart)} to ${fmtDate(resolvedApprovedEnd)}`;
          const unapprovedDays = Math.max(0, request.totalDays - effectiveApprovedDays);
          alertTitle = 'Leave Request Partially Approved';
          alertMessage = `Your ${request.totalDays}-day ${leaveTypeName} request (${reqRange}) was partially approved for ${effectiveApprovedDays} day(s) (${appRange}). ${unapprovedDays} day(s) were not approved. Reason: ${trimmedReason}.${trimmedRemarks ? ` Comments: ${trimmedRemarks}` : ''} Contact HR if you need further clarification.`;
        } else if (decision === 'Rejected') {
          alertTitle = 'Leave Request Rejected';
          alertMessage = `Your ${request.totalDays}-day ${leaveTypeName} request (${reqRange}) was rejected by ${reviewerName}. Reason: ${trimmedReason}.${trimmedRemarks ? ` Comments: ${trimmedRemarks}` : ''} Contact HR if you have questions.`;
        }

        await tx.operationalAlert.create({
          data: {
            companyId: session.companyId,
            alertNumber: `LEAVE-${requestId.slice(0, 8)}-${Date.now()}`,
            category: 'LEAVE_DECISION',
            severity: decision === 'Rejected' ? 'HIGH' : decision === 'Partially Approved' ? 'MEDIUM' : 'LOW',
            title: alertTitle,
            description: `${request.employee.fullName} (${request.employee.employeeCode}): ${alertMessage}`,
            entityType: 'LeaveRequest',
            entityId: requestId,
            assignedRole: 'Employee',
          },
        });

        const auditAction =
          decision === 'Approved'
            ? 'LEAVE_APPROVED'
            : decision === 'Partially Approved'
              ? 'LEAVE_PARTIALLY_APPROVED'
              : 'LEAVE_REJECTED';

        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: auditAction,
            entity: 'LeaveRequest',
            entityId: requestId,
            details: `${reviewerName} (${session.role}) ${decision.toLowerCase()} ${request.totalDays}-day ${leaveTypeName} for ${request.employee.fullName} (${request.employee.employeeCode})${decision === 'Partially Approved' ? ` — Approved ${effectiveApprovedDays} day(s)` : ''}${trimmedReason ? ` | Reason: ${trimmedReason}` : ''}${trimmedRemarks ? ` | Remarks: ${trimmedRemarks}` : ''}`,
          },
        });

        return false;
      });

      if (conflict) {
        return NextResponse.json(
          { error: 'Leave request was already decided by another reviewer.' },
          { status: 409 },
        );
      }

      return NextResponse.json({ success: true, message: `Leave request ${decision}.` });
    }

    if (action === 'cancel' || action === 'withdraw') {
      const { requestId } = body;
      if (!requestId) {
        return NextResponse.json({ error: 'Leave request ID is required.' }, { status: 400 });
      }
      const request = await db.leaveRequest.findFirst({
        where: { id: requestId, companyId: session.companyId, deletedAt: null },
        include: { employee: { select: { user: { select: { id: true } } } } },
      });
      if (!request) {
        return NextResponse.json({ error: 'Leave request not found.' }, { status: 404 });
      }
      const isOwner =
        (session.employeeId && request.employeeId === session.employeeId) ||
        (request.employee.user?.id && request.employee.user.id === session.userId);
      if (!isOwner && !isHrOrAdminRole(session.role)) {
        return NextResponse.json({ error: 'Forbidden: Only the applicant or HR/Admin can cancel a pending leave.' }, { status: 403 });
      }
      if (request.status !== 'Pending') {
        return NextResponse.json({ error: `Cannot cancel leave request in status "${request.status}".` }, { status: 409 });
      }
      const nextStatus = action === 'withdraw' ? 'Withdrawn' : 'Cancelled';
      await db.$transaction(async (tx) => {
        await tx.leaveRequest.update({
          where: { id: requestId },
          data: { status: nextStatus },
        });
        const balance = await tx.leaveBalance.findFirst({
          where: { employeeId: request.employeeId, leaveTypeId: request.leaveTypeId, year: new Date().getFullYear() },
        });
        if (balance) {
          await tx.leaveBalance.update({
            where: { id: balance.id },
            data: { pending: Math.max(0, balance.pending - request.totalDays) },
          });
        }
        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: `LEAVE_${nextStatus.toUpperCase()}`,
            entity: 'LeaveRequest',
            entityId: requestId,
            details: `${session.name || session.email} marked leave request ${nextStatus.toLowerCase()}.`,
          },
        });
      });
      return NextResponse.json({ success: true, message: `Leave request ${nextStatus.toLowerCase()}.` });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (error) {
    console.error('Leave action error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

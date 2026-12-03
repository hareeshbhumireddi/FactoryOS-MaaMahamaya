import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import {
  CORRECTION_APPROVER_ROLES,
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
    const status = searchParams.get('status') || '';
    const type = searchParams.get('type') || '';

    const isAdminOrHr = isHrOrAdminRole(session.role);
    const scope = session.role === 'Department Manager' ? await getRequesterEmployeeScope(session) : null;

    const approvals = await db.approvalRequest.findMany({
      where: {
        companyId: session.companyId,
        ...(status && status !== 'ALL' ? { status } : {}),
        ...(type && type !== 'ALL' ? { workflowType: type } : {}),
        ...(!isAdminOrHr
          ? session.role === 'Department Manager' && scope?.departmentId
            ? {
                OR: [
                  { requestedById: session.userId },
                  { requester: { employee: { departmentId: scope.departmentId, deletedAt: null } } },
                ],
              }
            : { requestedById: session.userId }
          : {}),
      },
      include: {
        requester: { select: { id: true, name: true, email: true, role: true } },
        approver: { select: { id: true, name: true, email: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const pendingCount = approvals.filter((a) => a.status === 'Pending' || a.status === 'PENDING').length;
    const approvedCount = approvals.filter((a) => a.status === 'Approved' || a.status === 'APPROVED').length;
    const rejectedCount = approvals.filter((a) => a.status === 'Rejected' || a.status === 'REJECTED').length;

    return NextResponse.json({
      approvals,
      stats: {
        total: approvals.length,
        pending: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
      },
    });
  } catch (error: unknown) {
    console.error('Approvals GET error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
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

    // Action 1: Create Approval Request
    if (action === 'create') {
      const { workflowType, entityType, entityId, title, description, amount, priority, assignedRole } = body;
      if (!title || !workflowType) {
        return NextResponse.json({ error: 'Title and workflowType are required' }, { status: 400 });
      }

      const count = await db.approvalRequest.count({ where: { companyId: session.companyId } });
      const requestNumber = `APR-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

      const approval = await db.approvalRequest.create({
        data: {
          companyId: session.companyId,
          type: workflowType,
          workflowType,
          entityType: entityType || 'General',
          entityId: entityId || null,
          referenceId: requestNumber,
          title,
          description: description || null,
          amount: amount ? Number(amount) : null,
          priority: priority || 'Medium',
          requestedById: session.userId,
          approverRole: assignedRole || 'Department Manager',
          status: 'Pending',
          deadlineAt: new Date(Date.now() + 3 * 86400000), // 3-day approval SLA
        },
      });

      // Auto-create Operational Alert for Pending Approval
      const alertCount = await db.operationalAlert.count({ where: { companyId: session.companyId } });
      await db.operationalAlert.create({
        data: {
          companyId: session.companyId,
          alertNumber: `ALT-${new Date().getFullYear()}-${String(alertCount + 1).padStart(5, '0')}`,
          category: 'PENDING_APPROVAL',
          severity: priority === 'Urgent' || priority === 'High' ? 'HIGH' : 'MEDIUM',
          title: `Action Required: ${title}`,
          description: `Approval request ${requestNumber} initiated by ${session.name || session.email}.`,
          entityType: 'ApprovalRequest',
          entityId: approval.id,
          assignedRole: assignedRole || 'Department Manager',
        },
      });

      return NextResponse.json({ success: true, approval });
    }

    // Action 2: Process Decision (Approve / Reject)
    if (action === 'decide') {
      const { id, decision, decisionNotes, rejectionReason } = body;
      if (!id || !['Approved', 'Rejected'].includes(decision)) {
        return NextResponse.json({ error: 'Approval ID and decision (Approved/Rejected) are required' }, { status: 400 });
      }

      // Check role authorization first (HR/Admin/Company Admin/Super Admin/Department Manager)
      if (!CORRECTION_APPROVER_ROLES.has(session.role)) {
        return NextResponse.json({ error: 'Forbidden: Insufficient role permissions to decide approvals' }, { status: 403 });
      }

      const existing = await db.approvalRequest.findFirst({
        where: { id, companyId: session.companyId },
        include: {
          requester: {
            select: {
              id: true,
              employee: { select: { id: true, departmentId: true, deletedAt: true } },
            },
          },
        },
      });

      if (!existing) {
        return NextResponse.json({ error: 'Approval request not found' }, { status: 404 });
      }

      // Unconditional self-approval ban (ALL roles including Super Admin)
      if (existing.requestedById === session.userId) {
        return NextResponse.json({
          error: 'Security Policy Violation: Self-approval is strictly prohibited. An independent approver must review.',
        }, { status: 403 });
      }

      if (existing.status !== 'Pending') {
        return NextResponse.json(
          { error: `Approval request cannot be decided because status is already "${existing.status}".` },
          { status: 409 },
        );
      }

      const isAdminOrHr = isHrOrAdminRole(session.role);
      const requesterScope = !isAdminOrHr ? await getRequesterEmployeeScope(session) : null;

      if (existing.type === 'Leave' && existing.referenceId) {
        const leaveReq = await db.leaveRequest.findFirst({
          where: { id: existing.referenceId, companyId: session.companyId, deletedAt: null },
          include: { employee: { select: { id: true, departmentId: true, user: { select: { id: true } } } } },
        });
        if (!leaveReq) {
          return NextResponse.json({ error: 'Linked leave request not found' }, { status: 404 });
        }
        if (
          (session.employeeId && leaveReq.employeeId === session.employeeId) ||
          (leaveReq.employee.user?.id && leaveReq.employee.user.id === session.userId)
        ) {
          return NextResponse.json({ error: 'Self-approval of leave requests is prohibited.' }, { status: 403 });
        }
        if (leaveReq.status !== 'Pending') {
          return NextResponse.json({ error: `Leave request is already "${leaveReq.status}".` }, { status: 409 });
        }
        if (!isAdminOrHr && (!requesterScope?.departmentId || leaveReq.employee.departmentId !== requesterScope.departmentId)) {
          return NextResponse.json(
            { error: 'Forbidden: Department Managers can only decide leave approvals within their department.' },
            { status: 403 },
          );
        }
      } else if (!isAdminOrHr) {
        const targetEmp = existing.requester?.employee;
        const targetDeptId = targetEmp && !targetEmp.deletedAt ? targetEmp.departmentId : null;
        if (!requesterScope?.departmentId || !targetDeptId || targetDeptId !== requesterScope.departmentId) {
          return NextResponse.json(
            { error: 'Forbidden: Department Managers can only decide approvals within their department.' },
            { status: 403 },
          );
        }
      }

      const updated = await db.$transaction(async (tx) => {
        const claim = await tx.approvalRequest.updateMany({
          where: { id, companyId: session.companyId, status: 'Pending' },
          data: {
            status: decision === 'Approved' ? 'Approved' : 'Rejected',
            approverId: session.userId,
            approverName: session.name || session.email,
            decisionNotes: decisionNotes || null,
            rejectionReason: decision === 'Rejected' ? (rejectionReason || decisionNotes || 'Rejected by policy') : null,
            decisionDate: new Date(),
          },
        });
        if (claim.count !== 1) {
          throw new Error('CONFLICT_STATUS_CHANGED');
        }
        const nextRow = await tx.approvalRequest.findUnique({ where: { id } });

        if (existing.type === 'Leave' && existing.referenceId) {
          const leaveClaim = await tx.leaveRequest.updateMany({
            where: { id: existing.referenceId, companyId: session.companyId, status: 'Pending' },
            data: {
              status: decision,
              reviewedById: session.userId,
              reviewedAt: new Date(),
              reviewRemarks: decisionNotes || rejectionReason || null,
            },
          });
          if (leaveClaim.count === 1) {
            const leaveRow = await tx.leaveRequest.findUnique({
              where: { id: existing.referenceId },
              select: { employeeId: true, leaveTypeId: true, totalDays: true },
            });
            if (leaveRow) {
              const balance = await tx.leaveBalance.findFirst({
                where: {
                  employeeId: leaveRow.employeeId,
                  leaveTypeId: leaveRow.leaveTypeId,
                  year: new Date().getFullYear(),
                },
              });
              if (balance) {
                const newPending = Math.max(0, balance.pending - leaveRow.totalDays);
                if (decision === 'Approved') {
                  const newUsed = balance.used + leaveRow.totalDays;
                  const newRemaining = Math.max(0, balance.totalAllocated - newUsed);
                  await tx.leaveBalance.update({
                    where: { id: balance.id },
                    data: { pending: newPending, used: newUsed, remaining: newRemaining },
                  });
                } else {
                  await tx.leaveBalance.update({
                    where: { id: balance.id },
                    data: { pending: newPending },
                  });
                }
              }
            }
          }
        }
        return nextRow;
      });

      if (!updated) {
        return NextResponse.json({ error: 'Approval request not found' }, { status: 404 });
      }

      // Synchronize downstream entity if linked
      if (existing.entityType === 'ProcurementRequisition' && existing.entityId) {
        await db.procurementRequisition.updateMany({
          where: { id: existing.entityId, companyId: session.companyId },
          data: {
            status: decision === 'Approved' ? 'Approved' : 'Rejected',
            approvedBy: session.name || session.email,
            approvedAt: new Date(),
          },
        }).catch(() => {});
      } else if (existing.entityType === 'PurchaseOrder' && existing.entityId) {
        await db.purchaseOrder.updateMany({
          where: { id: existing.entityId, companyId: session.companyId },
          data: { status: decision === 'Approved' ? 'Approved' : 'Cancelled' },
        }).catch(() => {});
      }

      // Write immutable audit log
      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: decision === 'Approved' ? 'APPROVAL_GRANTED' : 'APPROVAL_REJECTED',
          entity: 'Governance',
          entityType: 'ApprovalRequest',
          entityId: updated.id,
          details: JSON.stringify({
            requestNumber: existing.referenceId,
            decision,
            notes: decisionNotes,
            reason: rejectionReason,
          }),
        },
      });

      return NextResponse.json({ success: true, approval: updated });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'CONFLICT_STATUS_CHANGED') {
      return NextResponse.json({ error: 'Approval request was already decided.' }, { status: 409 });
    }
    console.error('Approvals Action error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Operation failed' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { Prisma } from '@prisma/client';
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
    const type = searchParams.get('type');
    const status = searchParams.get('status') || 'Pending';

    const isAdminOrHr = isHrOrAdminRole(session.role);
    const scope = session.role === 'Department Manager' ? await getRequesterEmployeeScope(session) : null;

    const whereClause: Prisma.ApprovalRequestWhereInput = {
      companyId: session.companyId,
      ...(type ? { type } : {}),
      ...(status !== 'all' ? { status } : {}),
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
    };

    const approvals = await db.approvalRequest.findMany({
      where: whereClause,
      include: {
        requester: { select: { id: true, name: true, email: true, role: true } },
        approver: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ approvals });
  } catch (error) {
    console.error('Approvals fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!CORRECTION_APPROVER_ROLES.has(session.role)) {
      return NextResponse.json(
        { error: 'Forbidden: Only authorized approvers may decide approval requests.' },
        { status: 403 },
      );
    }

    const body = await req.json();
    const { approvalId, decision, decisionNotes } = body; // decision: 'Approved' | 'Rejected'

    if (!approvalId || !['Approved', 'Rejected'].includes(decision)) {
      return NextResponse.json({ error: 'Approval ID and valid decision are required.' }, { status: 400 });
    }

    const approval = await db.approvalRequest.findFirst({
      where: { id: approvalId, companyId: session.companyId },
      include: {
        requester: {
          select: {
            id: true,
            employee: { select: { id: true, departmentId: true, deletedAt: true } },
          },
        },
      },
    });

    if (!approval) {
      return NextResponse.json({ error: 'Approval request not found.' }, { status: 404 });
    }

    // Unconditional self-approval ban for ALL roles including Super Admin / Owner
    if (approval.requestedById === session.userId) {
      return NextResponse.json({ error: 'Self-approval is prohibited by internal policy.' }, { status: 403 });
    }

    if (approval.status !== 'Pending') {
      return NextResponse.json(
        { error: `Approval request cannot be modified from status "${approval.status}".` },
        { status: 409 },
      );
    }

    const isAdminOrHr = isHrOrAdminRole(session.role);
    const requesterScope = !isAdminOrHr ? await getRequesterEmployeeScope(session) : null;

    let linkedLeave: {
      id: string;
      employeeId: string;
      leaveTypeId: string;
      totalDays: number;
      status: string;
      employee: { id: string; departmentId: string | null; user: { id: string } | null };
    } | null = null;

    if (approval.type === 'Leave' && approval.referenceId) {
      const leaveReq = await db.leaveRequest.findFirst({
        where: { id: approval.referenceId, companyId: session.companyId, deletedAt: null },
        select: {
          id: true,
          employeeId: true,
          leaveTypeId: true,
          totalDays: true,
          status: true,
          employee: { select: { id: true, departmentId: true, user: { select: { id: true } } } },
        },
      });
      if (!leaveReq) {
        return NextResponse.json({ error: 'Linked leave request not found.' }, { status: 404 });
      }
      if (
        (session.employeeId && leaveReq.employeeId === session.employeeId) ||
        (leaveReq.employee.user?.id && leaveReq.employee.user.id === session.userId)
      ) {
        return NextResponse.json({ error: 'Self-approval of leave requests is prohibited.' }, { status: 403 });
      }
      if (leaveReq.status !== 'Pending') {
        return NextResponse.json(
          { error: `Linked leave request is already "${leaveReq.status}".` },
          { status: 409 },
        );
      }
      if (!isAdminOrHr) {
        if (!requesterScope?.departmentId || leaveReq.employee.departmentId !== requesterScope.departmentId) {
          return NextResponse.json(
            { error: 'Forbidden: Department Managers can only decide leave requests within their department.' },
            { status: 403 },
          );
        }
      }
      linkedLeave = leaveReq;
    } else if (!isAdminOrHr) {
      const targetEmp = approval.requester?.employee;
      const targetDeptId = targetEmp && !targetEmp.deletedAt ? targetEmp.departmentId : null;
      if (!requesterScope?.departmentId || !targetDeptId || targetDeptId !== requesterScope.departmentId) {
        return NextResponse.json(
          { error: 'Forbidden: Department Managers can only decide approval requests within their department.' },
          { status: 403 },
        );
      }
    }

    const updated = await db.$transaction(async (tx) => {
      const claim = await tx.approvalRequest.updateMany({
        where: { id: approvalId, companyId: session.companyId, status: 'Pending' },
        data: {
          status: decision,
          approverId: session.userId,
          decisionNotes: decisionNotes || null,
          decisionDate: new Date(),
        },
      });
      if (claim.count !== 1) {
        throw new Error('CONFLICT_STATUS_CHANGED');
      }

      const nextApproval = await tx.approvalRequest.findUnique({ where: { id: approvalId } });

      if (linkedLeave) {
        await tx.leaveRequest.update({
          where: { id: linkedLeave.id },
          data: {
            status: decision,
            reviewedById: session.userId,
            reviewedAt: new Date(),
            reviewRemarks: decisionNotes || null,
          },
        });

        const balance = await tx.leaveBalance.findFirst({
          where: {
            employeeId: linkedLeave.employeeId,
            leaveTypeId: linkedLeave.leaveTypeId,
            year: new Date().getFullYear(),
          },
        });
        if (balance) {
          const newPending = Math.max(0, balance.pending - linkedLeave.totalDays);
          if (decision === 'Approved') {
            const newUsed = balance.used + linkedLeave.totalDays;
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

      if (approval.type === 'PurchaseRequest' && approval.referenceId) {
        await tx.purchaseRequest.updateMany({
          where: { id: approval.referenceId, companyId: session.companyId },
          data: {
            status: decision === 'Approved' ? 'Approved' : 'Rejected',
            approvedById: session.userId,
            approvedAt: new Date(),
            rejectionReason: decision === 'Rejected' ? decisionNotes || null : null,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: `${decision} Request`,
          entity: 'Approval',
          entityId: approval.id,
          details: `${session.name} ${decision.toLowerCase()} ${approval.type} request "${approval.title}"`,
        },
      });

      return nextApproval;
    });

    return NextResponse.json({ success: true, approval: updated });
  } catch (error) {
    if (error instanceof Error && error.message === 'CONFLICT_STATUS_CHANGED') {
      return NextResponse.json({ error: 'Approval request was already decided.' }, { status: 409 });
    }
    console.error('Approval action error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

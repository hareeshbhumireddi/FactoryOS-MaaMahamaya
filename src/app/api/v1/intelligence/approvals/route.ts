import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') || '';
    const type = searchParams.get('type') || '';

    const approvals = await db.approvalRequest.findMany({
      where: {
        companyId: session.companyId,
        ...(status && status !== 'ALL' ? { status } : {}),
        ...(type && type !== 'ALL' ? { workflowType: type } : {}),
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
  } catch (error: any) {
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
      if (!id || !decision) {
        return NextResponse.json({ error: 'Approval ID and decision (Approved/Rejected) are required' }, { status: 400 });
      }

      const existing = await db.approvalRequest.findUnique({
        where: { id },
      });

      if (!existing) {
        return NextResponse.json({ error: 'Approval request not found' }, { status: 404 });
      }

      // STRICT BUSINESS RULE: Prevent self-approval if user is the requester (unless Super Admin)
      if (existing.requestedById === session.userId && session.role !== 'Super Admin') {
        return NextResponse.json({
          error: 'Security Policy Violation: Self-approval is strictly prohibited. An independent approver must review.',
        }, { status: 403 });
      }

      // Check role authorization
      const allowedRoles = ['Super Admin', 'Company Admin', 'Department Manager'];
      if (!allowedRoles.includes(session.role)) {
        return NextResponse.json({ error: 'Forbidden: Insufficient role permissions to decide approvals' }, { status: 403 });
      }

      const updated = await db.approvalRequest.update({
        where: { id },
        data: {
          status: decision === 'Approved' ? 'Approved' : 'Rejected',
          approverId: session.userId,
          approverName: session.name || session.email,
          decisionNotes: decisionNotes || null,
          rejectionReason: decision === 'Rejected' ? (rejectionReason || decisionNotes || 'Rejected by policy') : null,
          decisionDate: new Date(),
        },
      });

      // Synchronize downstream entity if linked
      if (existing.entityType === 'ProcurementRequisition' && existing.entityId) {
        await db.procurementRequisition.update({
          where: { id: existing.entityId },
          data: {
            status: decision === 'Approved' ? 'Approved' : 'Rejected',
            approvedBy: session.name || session.email,
            approvedAt: new Date(),
          },
        }).catch(() => {});
      } else if (existing.entityType === 'PurchaseOrder' && existing.entityId) {
        await db.purchaseOrder.update({
          where: { id: existing.entityId },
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
  } catch (error: any) {
    console.error('Approvals Action error:', error);
    return NextResponse.json({ error: error.message || 'Operation failed' }, { status: 500 });
  }
}

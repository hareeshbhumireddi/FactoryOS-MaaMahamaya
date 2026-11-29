import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { Prisma } from '@prisma/client';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');
    const status = searchParams.get('status') || 'Pending';

    const whereClause: Prisma.ApprovalRequestWhereInput = {
      companyId: session.companyId,
      ...(type ? { type } : {}),
      ...(status !== 'all' ? { status } : {}),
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

    const body = await req.json();
    const { approvalId, decision, decisionNotes } = body; // decision: 'Approved' | 'Rejected'

    if (!approvalId || !['Approved', 'Rejected'].includes(decision)) {
      return NextResponse.json({ error: 'Approval ID and valid decision are required.' }, { status: 400 });
    }

    const approval = await db.approvalRequest.findUnique({
      where: { id: approvalId },
    });

    if (!approval || approval.companyId !== session.companyId) {
      return NextResponse.json({ error: 'Approval request not found.' }, { status: 404 });
    }

    // Prevent unauthorized self-approval
    if (approval.requestedById === session.userId && session.role !== 'Super Admin' && session.role !== 'Owner') {
      return NextResponse.json({ error: 'Self-approval is prohibited by internal policy.' }, { status: 403 });
    }

    const updated = await db.approvalRequest.update({
      where: { id: approvalId },
      data: {
        status: decision,
        approverId: session.userId,
        decisionNotes: decisionNotes || null,
        decisionDate: new Date(),
      },
    });

    // If linked to a LeaveRequest, update it as well
    if (approval.type === 'Leave' && approval.referenceId) {
      await db.leaveRequest.update({
        where: { id: approval.referenceId },
        data: {
          status: decision,
          reviewedById: session.userId,
          reviewedAt: new Date(),
          reviewRemarks: decisionNotes || null,
        },
      });
    }

    // If linked to PurchaseRequest, update it
    if (approval.type === 'PurchaseRequest' && approval.referenceId) {
      await db.purchaseRequest.update({
        where: { id: approval.referenceId },
        data: {
          status: decision === 'Approved' ? 'Approved' : 'Rejected',
          approvedById: session.userId,
          approvedAt: new Date(),
          rejectionReason: decision === 'Rejected' ? decisionNotes : null,
        },
      });
    }

    await db.auditLog.create({
      data: {
        companyId: session.companyId,
        userId: session.userId,
        action: `${decision} Request`,
        entity: 'Approval',
        entityId: approval.id,
        details: `${session.name} ${decision.toLowerCase()} ${approval.type} request "${approval.title}"`,
      },
    });

    return NextResponse.json({ success: true, approval: updated });
  } catch (error) {
    console.error('Approval action error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

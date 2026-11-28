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
    const targetEmployeeId = searchParams.get('employeeId') || session.employeeId;
    const isApprovalView = searchParams.get('approvalView') === 'true';

    // 1. Leave Types
    const leaveTypes = await db.leaveType.findMany({
      where: { companyId: session.companyId },
    });

    // 2. Approver view (HR or Manager viewing pending requests)
    if (isApprovalView && ['Department Manager', 'Supervisor', 'HR Admin', 'Company Admin', 'Super Admin'].includes(session.role)) {
      const pendingRequests = await db.leaveRequest.findMany({
        where: {
          companyId: session.companyId,
          deletedAt: null,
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

    // 3. Employee Self-Service view
    if (!targetEmployeeId) {
      return NextResponse.json({ leaveTypes, balances: [], requests: [] });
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

      const { leaveTypeId, startDate, endDate, totalDays, reason } = body;
      if (!leaveTypeId || !startDate || !endDate || !reason) {
        return NextResponse.json({ error: 'All fields are required.' }, { status: 400 });
      }

      const days = parseFloat(totalDays) || 1.0;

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
      if (!['Super Admin', 'Company Admin', 'HR Admin', 'Department Manager'].includes(session.role)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      const { requestId, decision, remarks } = body; // decision: 'Approved' | 'Rejected'
      if (!requestId || !['Approved', 'Rejected'].includes(decision)) {
        return NextResponse.json({ error: 'Valid request ID and decision are required.' }, { status: 400 });
      }

      const request = await db.leaveRequest.findUnique({
        where: { id: requestId },
        include: { leaveType: true, employee: true },
      });

      if (!request || request.companyId !== session.companyId) {
        return NextResponse.json({ error: 'Leave request not found.' }, { status: 404 });
      }

      await db.$transaction(async (tx) => {
        // Update request
        await tx.leaveRequest.update({
          where: { id: requestId },
          data: {
            status: decision,
            reviewedById: session.userId,
            reviewedAt: new Date(),
            reviewRemarks: remarks || null,
          },
        });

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
          if (decision === 'Approved') {
            const newUsed = balance.used + request.totalDays;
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
            type: 'Leave',
            referenceId: requestId,
          },
          data: {
            status: decision,
            approverId: session.userId,
            decisionNotes: remarks || null,
            decisionDate: new Date(),
          },
        });
      });

      return NextResponse.json({ success: true, message: `Leave request ${decision}.` });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (error) {
    console.error('Leave action error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

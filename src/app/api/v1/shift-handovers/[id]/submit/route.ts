import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

// POST /api/v1/shift-handovers/[id]/submit - Outgoing supervisor submits handover
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const handover = await db.shiftHandover.findUnique({
      where: { id },
    });

    if (!handover || handover.companyId !== session.companyId) {
      return NextResponse.json({ error: 'Shift handover not found' }, { status: 404 });
    }

    // Role Guard: Employee cannot submit handover
    if (session.role === 'Employee') {
      return NextResponse.json({ error: 'Forbidden: Insufficient privileges' }, { status: 403 });
    }

    if (handover.status === 'Submitted') {
      return NextResponse.json({ error: 'Handover is already submitted' }, { status: 400 });
    }

    if (handover.status === 'Acknowledged') {
      return NextResponse.json({ error: 'Handover has already been acknowledged' }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const remarks = body.remarks || null;

    const updated = await db.$transaction(async (tx) => {
      const res = await tx.shiftHandover.update({
        where: { id },
        data: {
          status: 'Submitted',
          submittedAt: new Date(),
          remarks: remarks || handover.remarks,
        },
      });

      await tx.shiftHandoverHistory.create({
        data: {
          handoverId: id,
          actorId: session.userId,
          actorName: session.name || session.email,
          actorRole: session.role,
          action: 'SUBMITTED',
          remarks: remarks ? `Submitted with remarks: ${remarks}` : 'Shift handover officially submitted to incoming supervisor',
        },
      });

      return res;
    });

    return NextResponse.json({ handover: updated, message: 'Shift handover submitted successfully' });
  } catch (error) {
    console.error('Error submitting shift handover:', error);
    return NextResponse.json({ error: 'Failed to submit shift handover' }, { status: 500 });
  }
}

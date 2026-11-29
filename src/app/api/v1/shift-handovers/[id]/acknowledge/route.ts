import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

// POST /api/v1/shift-handovers/[id]/acknowledge - Incoming supervisor confirms receipt
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const handover = await db.shiftHandover.findUnique({
      where: { id },
      include: { tasks: true },
    });

    if (!handover || handover.companyId !== session.companyId) {
      return NextResponse.json({ error: 'Shift handover not found' }, { status: 404 });
    }

    // Workflow Rule 1: Cannot acknowledge a Draft
    if (handover.status === 'Draft') {
      return NextResponse.json(
        { error: 'Cannot acknowledge a draft handover. The outgoing supervisor must submit it first.' },
        { status: 400 },
      );
    }

    if (handover.status === 'Acknowledged') {
      return NextResponse.json({ error: 'This shift handover has already been acknowledged' }, { status: 400 });
    }

    // Role Guard: Employee cannot acknowledge
    if (session.role === 'Employee') {
      return NextResponse.json({ error: 'Forbidden: Insufficient privileges' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const { acknowledgementNotes, statusOverride } = body;

    const finalStatus = statusOverride === 'RequiresAttention' ? 'RequiresAttention' : 'Acknowledged';

    const updated = await db.$transaction(async (tx) => {
      const res = await tx.shiftHandover.update({
        where: { id },
        data: {
          status: finalStatus,
          acknowledgedAt: new Date(),
          acknowledgedById: session.employeeId || session.userId,
          acknowledgementNotes: acknowledgementNotes || null,
        },
      });

      // Transfer pending tasks into active plant tasks if requested
      if (handover.tasks.length > 0) {
        for (const t of handover.tasks) {
          if (t.status === 'Pending') {
            await tx.task.create({
              data: {
                companyId: session.companyId,
                title: `[Shift Transfer] ${t.title}`,
                description: `Transferred from handover #${handover.handoverNumber}: ${t.description || ''}`,
                departmentId: handover.departmentId || null,
                createdById: session.userId,
                assignedToId: session.userId,
                priority: t.priority,
                status: 'Todo',
              },
            });
          }
        }
      }

      await tx.shiftHandoverHistory.create({
        data: {
          handoverId: id,
          actorId: session.userId,
          actorName: session.name || session.email,
          actorRole: session.role,
          action: 'ACKNOWLEDGED',
          remarks: acknowledgementNotes
            ? `Acknowledged (${finalStatus}) with note: ${acknowledgementNotes}`
            : `Shift handover officially acknowledged by incoming supervisor (${session.name || session.email})`,
        },
      });

      return res;
    });

    return NextResponse.json({
      handover: updated,
      message: `Shift handover marked as ${finalStatus} successfully`,
    });
  } catch (error) {
    console.error('Error acknowledging shift handover:', error);
    return NextResponse.json({ error: 'Failed to acknowledge shift handover' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

// POST /api/v1/shift-handovers/[id]/tasks - Add pending handover task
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

    if (handover.status === 'Acknowledged') {
      return NextResponse.json({ error: 'Cannot add tasks to an acknowledged shift handover' }, { status: 400 });
    }

    const body = await req.json();
    const { title, description, relatedModule, relatedRecordId, priority, assignedTo, assignedToId, dueAt } = body;

    if (!title) {
      return NextResponse.json({ error: 'Task title is required' }, { status: 400 });
    }

    const task = await db.$transaction(async (tx) => {
      const created = await tx.shiftHandoverTask.create({
        data: {
          handoverId: id,
          title,
          description: description || null,
          relatedModule: relatedModule || 'General',
          relatedRecordId: relatedRecordId || null,
          priority: priority || 'Medium',
          assignedTo: assignedTo || handover.incomingSupervisorName,
          assignedToId: assignedToId || handover.incomingSupervisorId,
          dueAt: dueAt ? new Date(dueAt) : null,
          status: 'Pending',
        },
      });

      await tx.shiftHandoverHistory.create({
        data: {
          handoverId: id,
          actorId: session.userId,
          actorName: session.name || session.email,
          actorRole: session.role,
          action: 'TASK_ADDED',
          remarks: `Added pending responsibility: "${title}" [Priority: ${priority || 'Medium'}]`,
        },
      });

      return created;
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    console.error('Error adding handover task:', error);
    return NextResponse.json({ error: 'Failed to add handover task' }, { status: 500 });
  }
}

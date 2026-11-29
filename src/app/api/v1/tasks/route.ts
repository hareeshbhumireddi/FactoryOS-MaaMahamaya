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
    const assignedToMe = searchParams.get('assignedToMe') === 'true';

    const whereClause: Prisma.TaskWhereInput = {
      companyId: session.companyId,
      deletedAt: null,
    };

    if (assignedToMe || session.role === 'Employee') {
      whereClause.assignedToId = session.userId;
    }

    const tasks = await db.task.findMany({
      where: whereClause,
      include: {
        creator: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true, email: true } },
        department: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ tasks });
  } catch (error) {
    console.error('Tasks fetch error:', error);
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

    // 1. Create Task
    if (action === 'create' || !action) {
      const { title, description, assignedToId, departmentId, priority = 'Medium', dueDate } = body;

      if (!title) {
        return NextResponse.json({ error: 'Task title is required.' }, { status: 400 });
      }

      const task = await db.task.create({
        data: {
          companyId: session.companyId,
          createdById: session.userId,
          title,
          description: description || null,
          assignedToId: assignedToId || null,
          departmentId: departmentId || null,
          priority,
          status: 'Todo',
          dueDate: dueDate ? new Date(dueDate) : null,
        },
        include: {
          creator: { select: { name: true } },
          assignee: { select: { name: true } },
        },
      });

      return NextResponse.json({ success: true, task }, { status: 201 });
    }

    // 2. Update Status (Kanban drag or button)
    if (action === 'updateStatus') {
      const { taskId, status } = body;
      if (!taskId || !status) {
        return NextResponse.json({ error: 'Task ID and status are required.' }, { status: 400 });
      }

      const completedAt = status === 'Completed' ? new Date() : null;

      const updated = await db.task.update({
        where: { id: taskId },
        data: {
          status,
          ...(completedAt && { completedAt }),
        },
      });

      return NextResponse.json({ success: true, task: updated });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (error) {
    console.error('Task action error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

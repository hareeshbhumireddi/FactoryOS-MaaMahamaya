import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { Prisma } from '@prisma/client';

// Generate sequential handover number
async function getNextHandoverNumber(companyId: string) {
  const count = await db.shiftHandover.count({ where: { companyId } });
  const year = new Date().getFullYear();
  return `SH-${year}-${String(count + 1).padStart(4, '0')}`;
}

// GET /api/v1/shift-handovers - List handovers with filtering
export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Role Guard: Employees cannot access shift handover list
    if (session.role === 'Employee') {
      return NextResponse.json({ error: 'Forbidden: Insufficient privileges' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const dateParam = searchParams.get('date');
    const shift = searchParams.get('shift');
    const departmentId = searchParams.get('departmentId');
    const status = searchParams.get('status');
    const riskLevel = searchParams.get('riskLevel');

    const where: Prisma.ShiftHandoverWhereInput = {
      companyId: session.companyId,
      ...(shift && shift !== 'all' ? { shift } : {}),
      ...(departmentId && departmentId !== 'all' ? { departmentId } : {}),
      ...(status && status !== 'all' ? { status } : {}),
      ...(riskLevel && riskLevel !== 'all' ? { riskLevel } : {}),
    };

    if (dateParam) {
      const targetDate = new Date(dateParam);
      if (!isNaN(targetDate.getTime())) {
        const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
        const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));
        where.date = {
          gte: startOfDay,
          lte: endOfDay,
        };
      }
    }

    const handovers = await db.shiftHandover.findMany({
      where,
      include: {
        tasks: true,
        history: {
          orderBy: { timestamp: 'desc' },
          take: 5,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ handovers });
  } catch (error) {
    console.error('Error fetching shift handovers:', error);
    return NextResponse.json({ error: 'Failed to fetch shift handovers' }, { status: 500 });
  }
}

// POST /api/v1/shift-handovers - Create new Shift Handover (Draft)
export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Only Supervisors, Department Managers, and Admins can create handovers
    const allowedRoles = ['Super Admin', 'Company Admin', 'Department Manager', 'Supervisor'];
    if (!allowedRoles.includes(session.role)) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to create handover' }, { status: 403 });
    }

    const body = await req.json();
    const {
      departmentId,
      date,
      shift,
      startTime,
      endTime,
      incomingSupervisorId,
      incomingSupervisorName,
      productionTarget,
      actualProduction,
      productionLosses,
      remarks,
      initialTasks,
    } = body;

    if (!shift || !incomingSupervisorId || !incomingSupervisorName) {
      return NextResponse.json(
        { error: 'Shift and incoming supervisor details are required' },
        { status: 400 },
      );
    }

    // Automatically retrieve current factory operational metrics for this shift context
    const [machines, productionOrders, openAlerts, safetyIncidents, pendingInspections, lowStockItems] =
      await Promise.all([
        db.machine.findMany({
          where: { companyId: session.companyId, deletedAt: null },
          select: { id: true, name: true, code: true, status: true },
        }),
        db.productionOrder.findMany({
          where: { companyId: session.companyId, deletedAt: null },
          take: 10,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            orderNumber: true,
            status: true,
            targetQuantity: true,
            actualQuantity: true,
            rejectedQuantity: true,
          },
        }),
        db.operationalAlert.findMany({
          where: { companyId: session.companyId, status: 'ACTIVE' },
          take: 10,
          select: { id: true, alertNumber: true, title: true, severity: true, category: true },
        }),
        db.safetyIncident.findMany({
          where: { companyId: session.companyId, status: { not: 'Resolved' } },
          take: 5,
          select: { id: true, referenceNo: true, type: true, severity: true, description: true },
        }),
        db.qualityInspection.findMany({
          where: { companyId: session.companyId, outcome: 'Pending' },
          take: 5,
          select: { id: true, inspectionNumber: true, inspectionType: true },
        }),
        db.rawMaterial.findMany({
          where: { companyId: session.companyId, deletedAt: null },
          take: 5,
          select: { id: true, name: true, sku: true, minStock: true },
        }),
      ]);

    const operationalSnapshot = JSON.stringify({
      retrievedAt: new Date().toISOString(),
      machines: {
        total: machines.length,
        operational: machines.filter((m) => m.status === 'Active' || m.status === 'Running').length,
        underMaintenance: machines.filter((m) => m.status !== 'Active' && m.status !== 'Running').length,
        list: machines,
      },
      production: {
        ordersCount: productionOrders.length,
        inProgress: productionOrders.filter((p) => p.status === 'In Progress').length,
        completed: productionOrders.filter((p) => p.status === 'Completed').length,
        orders: productionOrders,
      },
      alerts: {
        activeCount: openAlerts.length,
        list: openAlerts,
      },
      safety: {
        unresolvedCount: safetyIncidents.length,
        incidents: safetyIncidents,
      },
      quality: {
        pendingInspectionsCount: pendingInspections.length,
        list: pendingInspections,
      },
      materials: {
        monitoredCount: lowStockItems.length,
        list: lowStockItems,
      },
    });

    const targetQty = Number(productionTarget) || 0;
    const actualQty = Number(actualProduction) || 0;
    const achievement = targetQty > 0 ? Number(((actualQty / targetQty) * 100).toFixed(1)) : 100.0;

    const handoverNumber = await getNextHandoverNumber(session.companyId);

    // Create ShiftHandover with audit history and initial tasks in single transaction
    const handover = await db.$transaction(async (tx) => {
      const created = await tx.shiftHandover.create({
        data: {
          companyId: session.companyId,
          departmentId: departmentId || null,
          handoverNumber,
          date: date ? new Date(date) : new Date(),
          shift,
          startTime: startTime || null,
          endTime: endTime || null,
          outgoingSupervisorId: session.employeeId || session.userId,
          outgoingSupervisorName: session.name || session.email,
          incomingSupervisorId,
          incomingSupervisorName,
          productionTarget: targetQty,
          actualProduction: actualQty,
          achievementPercentage: achievement,
          productionLosses: Number(productionLosses) || 0.0,
          remarks: remarks || null,
          operationalSnapshot,
          status: 'Draft',
        },
      });

      // Log initial history
      await tx.shiftHandoverHistory.create({
        data: {
          handoverId: created.id,
          actorId: session.userId,
          actorName: session.name || session.email,
          actorRole: session.role,
          action: 'CREATED',
          remarks: `Shift handover draft ${handoverNumber} initiated for ${shift} shift`,
        },
      });

      // Add any initial tasks
      if (Array.isArray(initialTasks) && initialTasks.length > 0) {
        for (const t of initialTasks) {
          if (t.title) {
            await tx.shiftHandoverTask.create({
              data: {
                handoverId: created.id,
                title: t.title,
                description: t.description || null,
                relatedModule: t.relatedModule || 'General',
                relatedRecordId: t.relatedRecordId || null,
                priority: t.priority || 'Medium',
                assignedTo: t.assignedTo || incomingSupervisorName,
                assignedToId: t.assignedToId || incomingSupervisorId,
                status: 'Pending',
              },
            });
          }
        }
      }

      return created;
    });

    return NextResponse.json({ handover, message: 'Shift handover draft created successfully' }, { status: 201 });
  } catch (error) {
    console.error('Error creating shift handover:', error);
    return NextResponse.json({ error: 'Failed to create shift handover' }, { status: 500 });
  }
}

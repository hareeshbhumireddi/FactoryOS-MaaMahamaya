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
    const severity = searchParams.get('severity') || '';
    const status = searchParams.get('status') || '';

    // Synchronize dynamic operational alerts based on real database conditions:
    // 1. Stock shortages
    const rawMaterials = await db.rawMaterial.findMany({
      where: { companyId: session.companyId },
    });
    for (const rm of rawMaterials) {
      if (rm.currentStock <= rm.minStock) {
        const existing = await db.operationalAlert.findFirst({
          where: {
            companyId: session.companyId,
            category: 'STOCK_SHORTAGE',
            entityId: rm.id,
            status: 'ACTIVE',
          },
        });
        if (!existing) {
          const count = await db.operationalAlert.count({ where: { companyId: session.companyId } });
          await db.operationalAlert.create({
            data: {
              companyId: session.companyId,
              alertNumber: `ALT-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`,
              category: 'STOCK_SHORTAGE',
              severity: rm.currentStock === 0 ? 'CRITICAL' : 'HIGH',
              title: `Critical Stock Shortage: ${rm.name}`,
              description: `On-hand stock (${rm.currentStock} ${rm.unit}) is below safety threshold (${rm.minStock} ${rm.unit}).`,
              entityType: 'RawMaterial',
              entityId: rm.id,
              assignedRole: 'Supervisor',
            },
          });
        }
      }
    }

    // 2. Open Non-Conformance Reports
    const openNCRs = await db.nonConformanceReport.findMany({
      where: { companyId: session.companyId, status: { in: ['Open', 'UnderInvestigation'] } },
    });
    for (const ncr of openNCRs) {
      const existing = await db.operationalAlert.findFirst({
        where: {
          companyId: session.companyId,
          category: 'OPEN_NCR',
          entityId: ncr.id,
          status: 'ACTIVE',
        },
      });
      if (!existing) {
        const count = await db.operationalAlert.count({ where: { companyId: session.companyId } });
        await db.operationalAlert.create({
          data: {
            companyId: session.companyId,
            alertNumber: `ALT-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`,
            category: 'OPEN_NCR',
            severity: ncr.severity === 'Critical' ? 'CRITICAL' : 'HIGH',
            title: `Active NCR: ${ncr.ncrNumber}`,
            description: `${ncr.title}. Requires root cause investigation.`,
            entityType: 'NonConformanceReport',
            entityId: ncr.id,
            assignedRole: 'Department Manager',
          },
        });
      }
    }

    // Fetch alerts
    const alerts = await db.operationalAlert.findMany({
      where: {
        companyId: session.companyId,
        ...(severity && severity !== 'ALL' ? { severity } : {}),
        ...(status && status !== 'ALL' ? { status } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      alerts,
      stats: {
        total: alerts.length,
        critical: alerts.filter((a) => a.severity === 'CRITICAL' && a.status === 'ACTIVE').length,
        active: alerts.filter((a) => a.status === 'ACTIVE').length,
        resolved: alerts.filter((a) => a.status === 'RESOLVED').length,
      },
    });
  } catch (error: any) {
    console.error('Operational Alert GET error:', error);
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
    const { action, id, resolutionNote } = body;

    if (action === 'resolve' && id) {
      const resolved = await db.operationalAlert.update({
        where: { id },
        data: {
          status: 'RESOLVED',
          resolvedAt: new Date(),
          resolvedById: session.userId,
          resolutionNote: resolutionNote || `Resolved by ${session.name || session.email}`,
        },
      });
      return NextResponse.json({ success: true, alert: resolved });
    }

    if (action === 'markRead' && id) {
      const updated = await db.operationalAlert.update({
        where: { id },
        data: { isRead: true },
      });
      return NextResponse.json({ success: true, alert: updated });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    console.error('Operational Alert POST error:', error);
    return NextResponse.json({ error: error.message || 'Operation failed' }, { status: 500 });
  }
}

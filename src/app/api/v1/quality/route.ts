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
    const type = searchParams.get('type') || '';
    const outcome = searchParams.get('outcome') || '';

    const inspections = await db.qualityInspection.findMany({
      where: {
        companyId: session.companyId,
        ...(type && type !== 'ALL' ? { inspectionType: type } : {}),
        ...(outcome && outcome !== 'ALL' ? { outcome } : {}),
      },
      include: {
        materialBatch: {
          include: { rawMaterial: true, supplier: true },
        },
        finishedGoodsBatch: {
          include: { product: true },
        },
        ncrs: true,
      },
      orderBy: { inspectedAt: 'desc' },
    });

    const ncrs = await db.nonConformanceReport.findMany({
      where: {
        companyId: session.companyId,
      },
      include: {
        inspection: {
          include: {
            materialBatch: { include: { rawMaterial: true } },
            finishedGoodsBatch: { include: { product: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Compute QMS KPIs
    const totalInspected = inspections.length;
    const passedInspections = inspections.filter((i) => i.outcome === 'Passed' || i.outcome === 'PASS').length;
    const passRate = totalInspected > 0 ? ((passedInspections / totalInspected) * 100).toFixed(1) : '100.0';
    const openNCRs = ncrs.filter((n) => n.status === 'Open' || n.status === 'UnderInvestigation').length;

    return NextResponse.json({
      inspections,
      ncrs,
      stats: {
        totalInspected,
        passedInspections,
        failedInspections: inspections.filter((i) => i.outcome === 'Failed' || i.outcome === 'FAIL').length,
        passRate: `${passRate}%`,
        openNCRs,
        totalNCRs: ncrs.length,
      },
    });
  } catch (error: any) {
    console.error('Failed to fetch QMS data:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const allowedRoles = ['Super Admin', 'Company Admin', 'Department Manager', 'Supervisor'];
    if (!allowedRoles.includes(session.role)) {
      return NextResponse.json({ error: 'Forbidden: Insufficient privileges for Quality operations' }, { status: 403 });
    }

    const body = await req.json();
    const { action } = body;

    // Action 1: Create Quality Inspection
    if (action === 'createInspection') {
      const {
        inspectionType,
        materialBatchId,
        finishedGoodsBatchId,
        sampleSize,
        defectsFound,
        status,
        notes,
      } = body;

      if (!inspectionType || sampleSize === undefined) {
        return NextResponse.json({ error: 'Inspection type and sample size are required.' }, { status: 400 });
      }

      const count = await db.qualityInspection.count({ where: { companyId: session.companyId } });
      const inspectionNumber = `QI-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;
      const outcome = (status === 'PASS' || status === 'Passed') ? 'Passed' : 'Failed';

      const inspection = await db.qualityInspection.create({
        data: {
          inspectionNumber,
          inspectionType,
          materialBatchId: materialBatchId || null,
          finishedGoodsBatchId: finishedGoodsBatchId || null,
          sampleSize: Number(sampleSize),
          rejectedQty: Number(defectsFound || 0),
          acceptedQty: Number(sampleSize) - Number(defectsFound || 0),
          outcome,
          observations: notes || null,
          inspectorName: session.name || session.email,
          inspectorId: session.userId,
          companyId: session.companyId,
        },
      });

      // Update linked MaterialBatch status based on inspection
      if (materialBatchId) {
        if (outcome === 'Passed') {
          await db.materialBatch.update({
            where: { id: materialBatchId },
            data: { status: 'Approved', inspectionStatus: 'Approved' },
          });
        } else {
          await db.materialBatch.update({
            where: { id: materialBatchId },
            data: { status: 'Quarantined', inspectionStatus: 'Quarantined' },
          });
        }
      }

      // If inspection failed, auto create NCR
      let autoNCR = null;
      if (outcome === 'Failed' || Number(defectsFound) > 0) {
        const ncrCount = await db.nonConformanceReport.count({ where: { companyId: session.companyId } });
        const ncrNumber = `NCR-${new Date().getFullYear()}-${String(ncrCount + 1).padStart(4, '0')}`;
        autoNCR = await db.nonConformanceReport.create({
          data: {
            ncrNumber,
            inspectionId: inspection.id,
            title: `Defect identified during ${inspectionType} inspection`,
            description: notes || `Inspection ${inspectionNumber} reported ${defectsFound} defect(s).`,
            severity: outcome === 'Failed' ? 'Critical' : 'Major',
            status: 'Open',
            assignedTo: session.name || session.email,
            companyId: session.companyId,
          },
        });
      }

      return NextResponse.json({ success: true, inspection, autoNCR });
    }

    // Action 2: Create Non-Conformance Report (NCR)
    if (action === 'createNCR') {
      const { inspectionId, title, description, severity, rootCause, correctiveAction, preventiveAction } = body;
      if (!title || !severity) {
        return NextResponse.json({ error: 'Title and severity are required for an NCR.' }, { status: 400 });
      }

      const ncrCount = await db.nonConformanceReport.count({ where: { companyId: session.companyId } });
      const ncrNumber = `NCR-${new Date().getFullYear()}-${String(ncrCount + 1).padStart(4, '0')}`;

      const ncr = await db.nonConformanceReport.create({
        data: {
          ncrNumber,
          inspectionId: inspectionId || null,
          title,
          description: description || '',
          severity: severity || 'Major',
          rootCause: rootCause || null,
          correctiveAction: correctiveAction || null,
          preventiveAction: preventiveAction || null,
          status: 'Open',
          assignedTo: session.name || session.email,
          companyId: session.companyId,
        },
      });

      return NextResponse.json({ success: true, ncr });
    }

    // Action 3: Update NCR Status / CAPA Workflow
    if (action === 'updateNCR') {
      const { id, status, rootCause, correctiveAction, preventiveAction } = body;
      if (!id) {
        return NextResponse.json({ error: 'NCR ID is required.' }, { status: 400 });
      }

      const updated = await db.nonConformanceReport.update({
        where: { id },
        data: {
          ...(status ? { status } : {}),
          ...(rootCause ? { rootCause } : {}),
          ...(correctiveAction ? { correctiveAction } : {}),
          ...(preventiveAction ? { preventiveAction } : {}),
          ...(status === 'Closed' ? { closedAt: new Date() } : {}),
        },
      });

      return NextResponse.json({ success: true, ncr: updated });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    console.error('Quality Action Error:', error);
    return NextResponse.json({ error: error.message || 'Operation failed' }, { status: 500 });
  }
}

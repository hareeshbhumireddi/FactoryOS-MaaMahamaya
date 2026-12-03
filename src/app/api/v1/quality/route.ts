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
  } catch (error: unknown) {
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

      if (!inspectionType || sampleSize === undefined || Number(sampleSize) <= 0) {
        return NextResponse.json({ error: 'Inspection type and positive sample size are required.' }, { status: 400 });
      }

      if (materialBatchId) {
        const batchCheck = await db.materialBatch.findFirst({
          where: { id: materialBatchId, companyId: session.companyId },
        });
        if (!batchCheck) {
          return NextResponse.json({ error: 'Material batch not found in tenant.' }, { status: 404 });
        }
      }

      const outcome = (status === 'PASS' || status === 'Passed') ? 'Passed' : 'Failed';

      const { inspection, autoNCR } = await db.$transaction(async (tx) => {
        const count = await tx.qualityInspection.count({ where: { companyId: session.companyId } });
        const inspectionNumber = `QI-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;

        const createdInspection = await tx.qualityInspection.create({
          data: {
            inspectionNumber,
            inspectionType,
            materialBatchId: materialBatchId || null,
            finishedGoodsBatchId: finishedGoodsBatchId || null,
            sampleSize: Number(sampleSize),
            rejectedQty: Number(defectsFound || 0),
            acceptedQty: Math.max(0, Number(sampleSize) - Number(defectsFound || 0)),
            outcome,
            observations: notes || null,
            inspectorName: session.name || session.email,
            inspectorId: session.userId,
            companyId: session.companyId,
          },
        });

        // Release Quarantined MaterialBatch into active Warehouse inventory upon passing QC
        if (materialBatchId) {
          const existingBatch = await tx.materialBatch.findFirst({
            where: { id: materialBatchId, companyId: session.companyId },
          });
          if (outcome === 'Passed' && existingBatch) {
            await tx.materialBatch.update({
              where: { id: materialBatchId },
              data: { status: 'Approved', inspectionStatus: 'Approved' },
            });

            if (existingBatch.status === 'Quarantined' && existingBatch.currentQty > 0) {
              await tx.rawMaterial.update({
                where: { id: existingBatch.rawMaterialId },
                data: { currentStock: { increment: existingBatch.currentQty } },
              });

              const warehouse = await tx.warehouse.findFirst({
                where: { companyId: session.companyId, deletedAt: null },
              });
              if (warehouse) {
                const invItem = await tx.inventoryItem.findFirst({
                  where: {
                    companyId: session.companyId,
                    warehouseId: warehouse.id,
                    rawMaterialId: existingBatch.rawMaterialId,
                    deletedAt: null,
                  },
                });
                if (invItem) {
                  await tx.inventoryItem.update({
                    where: { id: invItem.id },
                    data: {
                      quantity: invItem.quantity + existingBatch.currentQty,
                      batchNumber: existingBatch.batchNumber,
                    },
                  });
                } else {
                  await tx.inventoryItem.create({
                    data: {
                      companyId: session.companyId,
                      warehouseId: warehouse.id,
                      rawMaterialId: existingBatch.rawMaterialId,
                      quantity: existingBatch.currentQty,
                      batchNumber: existingBatch.batchNumber,
                    },
                  });
                }
                await tx.stockMovement.create({
                  data: {
                    companyId: session.companyId,
                    destWarehouseId: warehouse.id,
                    rawMaterialId: existingBatch.rawMaterialId,
                    quantity: existingBatch.currentQty,
                    type: 'Receive',
                    reference: `${inspectionNumber} / ${existingBatch.batchNumber}`,
                    notes: 'QC-approved raw material batch released to warehouse stock',
                  },
                });
              }
            }
          } else if (existingBatch) {
            await tx.materialBatch.update({
              where: { id: materialBatchId },
              data: { status: 'Quarantined', inspectionStatus: 'Quarantined' },
            });
          }
        }

        let createdNCR = null;
        if (outcome === 'Failed' || Number(defectsFound) > 0) {
          const ncrCount = await tx.nonConformanceReport.count({ where: { companyId: session.companyId } });
          const ncrNumber = `NCR-${new Date().getFullYear()}-${String(ncrCount + 1).padStart(4, '0')}`;
          createdNCR = await tx.nonConformanceReport.create({
            data: {
              ncrNumber,
              inspectionId: createdInspection.id,
              title: `Defect identified during ${inspectionType} inspection`,
              description: notes || `Inspection ${inspectionNumber} reported ${defectsFound} defect(s).`,
              severity: outcome === 'Failed' ? 'Critical' : 'Major',
              status: 'Open',
              assignedTo: session.name || session.email,
              companyId: session.companyId,
            },
          });

          const alertCount = await tx.operationalAlert.count({ where: { companyId: session.companyId } });
          await tx.operationalAlert.create({
            data: {
              companyId: session.companyId,
              alertNumber: `ALT-QC-${String(alertCount + 1).padStart(5, '0')}`,
              category: 'QUALITY_FAIL',
              severity: outcome === 'Failed' ? 'CRITICAL' : 'HIGH',
              title: `Quality Inspection Alert: ${inspectionNumber}`,
              description: createdNCR.description,
              entityType: 'QualityInspection',
              entityId: createdInspection.id,
              assignedRole: 'Department Manager',
            },
          });
        }

        return { inspection: createdInspection, autoNCR: createdNCR };
      });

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
  } catch (error: unknown) {
    console.error('Quality Action Error:', error);
    const msg = error instanceof Error ? error.message : 'Operation failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

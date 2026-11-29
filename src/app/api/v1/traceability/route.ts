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
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || '';

    const batches = await db.materialBatch.findMany({
      where: {
        companyId: session.companyId,
        ...(status && status !== 'ALL' ? { status } : {}),
        ...(search
          ? {
              OR: [
                { batchNumber: { contains: search } },
                { rawMaterial: { name: { contains: search } } },
                { rawMaterial: { sku: { contains: search } } },
                { supplier: { name: { contains: search } } },
              ],
            }
          : {}),
      },
      include: {
        rawMaterial: true,
        supplier: true,
        grn: true,
        consumptions: {
          include: {
            productionOrder: {
              include: { product: true },
            },
          },
        },
        recalls: true,
        inspections: true,
      },
      orderBy: { receivedDate: 'desc' },
    });

    const finishedGoodsBatches = await db.finishedGoodsBatch.findMany({
      where: {
        companyId: session.companyId,
        ...(search
          ? {
              OR: [
                { batchNumber: { contains: search } },
                { product: { name: { contains: search } } },
                { product: { sku: { contains: search } } },
              ],
            }
          : {}),
      },
      include: {
        product: true,
        productionOrder: true,
        inspections: true,
      },
      orderBy: { productionDate: 'desc' },
    });

    const recalls = await db.batchRecall.findMany({
      where: { companyId: session.companyId },
      include: {
        materialBatch: {
          include: { rawMaterial: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      batches,
      finishedGoodsBatches,
      recalls,
    });
  } catch (error) {
    console.error('Traceability fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch traceability data' }, { status: 500 });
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

    // 1. Create Raw Material Batch from Goods Receipt
    if (action === 'createBatch') {
      const { rawMaterialId, supplierId, receivedQty, unit, storageLocation, grnNumber } = body;

      if (!rawMaterialId || !receivedQty || receivedQty <= 0) {
        return NextResponse.json({ error: 'Valid raw material and quantity are required.' }, { status: 400 });
      }

      const count = await db.materialBatch.count({ where: { companyId: session.companyId } });
      const batchNumber = `BAT-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

      // Create GRN if grnNumber provided
      let grnId: string | undefined = undefined;
      if (grnNumber) {
        const grn = await db.goodsReceiptNote.create({
          data: {
            companyId: session.companyId,
            grnNumber,
            supplierId: supplierId || null,
            receivedById: session.userId,
            status: 'PendingInspection',
          },
        });
        grnId = grn.id;
      }

      const batch = await db.materialBatch.create({
        data: {
          companyId: session.companyId,
          batchNumber,
          rawMaterialId,
          supplierId: supplierId || null,
          grnId,
          receivedQty: parseFloat(receivedQty),
          currentQty: parseFloat(receivedQty),
          unit: unit || 'kg',
          storageLocation: storageLocation || 'Bay 1',
          status: 'Awaiting Inspection',
          inspectionStatus: 'Pending',
          createdById: session.userId,
        },
      });

      return NextResponse.json({ success: true, batch });
    }

    // 2. Consume Batch in Production
    if (action === 'consumeBatch') {
      const { materialBatchId, productionOrderId, consumedQty } = body;

      const batch = await db.materialBatch.findUnique({ where: { id: materialBatchId } });
      if (!batch) return NextResponse.json({ error: 'Batch not found' }, { status: 404 });

      if (batch.status === 'Quarantined' || batch.status === 'Rejected') {
        return NextResponse.json({ error: 'Cannot consume Quarantined or Rejected material batch.' }, { status: 400 });
      }

      const qty = parseFloat(consumedQty);
      if (batch.currentQty < qty) {
        return NextResponse.json({ error: `Insufficient stock in batch. Available: ${batch.currentQty} ${batch.unit}` }, { status: 400 });
      }

      const [consumption, updatedBatch] = await db.$transaction([
        db.batchConsumption.create({
          data: {
            materialBatchId,
            productionOrderId,
            consumedQty: qty,
            unit: batch.unit,
          },
        }),
        db.materialBatch.update({
          where: { id: materialBatchId },
          data: {
            currentQty: batch.currentQty - qty,
            status: batch.currentQty - qty === 0 ? 'Consumed' : 'Approved',
          },
        }),
      ]);

      return NextResponse.json({ success: true, consumption, updatedBatch });
    }

    // 3. Register Finished Goods Batch
    if (action === 'createFinishedBatch') {
      const { productId, productionOrderId, manufacturedQty, acceptedQty, rejectedQty } = body;
      const count = await db.finishedGoodsBatch.count({ where: { companyId: session.companyId } });
      const batchNumber = `FG-BAT-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

      const fgBatch = await db.finishedGoodsBatch.create({
        data: {
          companyId: session.companyId,
          batchNumber,
          productId,
          productionOrderId: productionOrderId || null,
          manufacturedQty: parseFloat(manufacturedQty || acceptedQty),
          acceptedQty: parseFloat(acceptedQty),
          rejectedQty: parseFloat(rejectedQty || 0),
          qualityStatus: 'Approved',
        },
      });

      return NextResponse.json({ success: true, fgBatch });
    }

    // 4. Batch Recall Action
    if (action === 'createRecall') {
      const { materialBatchId, severity, reason, affectedUnits, assignedTo } = body;
      const count = await db.batchRecall.count({ where: { companyId: session.companyId } });
      const recallCode = `REC-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;

      const [recall] = await db.$transaction([
        db.batchRecall.create({
          data: {
            companyId: session.companyId,
            recallCode,
            materialBatchId: materialBatchId || null,
            severity: severity || 'High',
            reason,
            affectedUnits: parseFloat(affectedUnits || 0),
            status: 'Open',
            assignedTo: assignedTo || session.name,
          },
        }),
        ...(materialBatchId
          ? [
              db.materialBatch.update({
                where: { id: materialBatchId },
                data: { status: 'Quarantined', inspectionStatus: 'Quarantined' },
              }),
            ]
          : []),
      ]);

      return NextResponse.json({ success: true, recall });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('Traceability mutation error:', error);
    return NextResponse.json({ error: 'Failed to execute traceability operation' }, { status: 500 });
  }
}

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
    const status = searchParams.get('status') || '';

    const requisitions = await db.procurementRequisition.findMany({
      where: {
        companyId: session.companyId,
        ...(status && status !== 'ALL' ? { status } : {}),
      },
      include: {
        rawMaterial: true,
        quotations: {
          include: { supplier: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const quotations = await db.supplierQuotation.findMany({
      where: { companyId: session.companyId },
      include: {
        supplier: true,
        requisition: { include: { rawMaterial: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const purchaseOrders = await db.purchaseOrder.findMany({
      where: { companyId: session.companyId },
      include: {
        supplier: true,
        items: { include: { rawMaterial: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const suppliers = await db.supplier.findMany({
      where: { companyId: session.companyId },
      include: {
        supplierQuotations: true,
        purchaseOrders: true,
        materialBatches: true,
      },
      orderBy: { name: 'asc' },
    });

    const rawMaterials = await db.rawMaterial.findMany({
      where: { companyId: session.companyId },
      select: { id: true, name: true, sku: true, unit: true, cost: true, currentStock: true },
    });

    // Procurement Analytics
    const totalSpend = purchaseOrders.reduce((acc, po) => acc + Number(po.totalAmount || 0), 0);
    const pendingRequisitions = requisitions.filter((r) => r.status === 'Draft' || r.status === 'Submitted').length;
    const activeSuppliers = suppliers.length;

    return NextResponse.json({
      requisitions,
      quotations,
      purchaseOrders,
      suppliers,
      rawMaterials,
      stats: {
        totalSpend,
        pendingRequisitions,
        activeSuppliers,
        totalPOs: purchaseOrders.length,
      },
    });
  } catch (error: unknown) {
    console.error('Procurement GET Error:', error);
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
      return NextResponse.json({ error: 'Forbidden: Insufficient privileges for Procurement' }, { status: 403 });
    }

    const body = await req.json();
    const { action } = body;

    // Action 1: Create Purchase Requisition
    if (action === 'createRequisition') {
      const { rawMaterialId, quantity, urgency, requiredByDate, reason } = body;
      if (!rawMaterialId || !quantity) {
        return NextResponse.json({ error: 'Raw material and quantity are required.' }, { status: 400 });
      }

      const count = await db.procurementRequisition.count({ where: { companyId: session.companyId } });
      const requisitionNo = `PR-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

      const requisition = await db.procurementRequisition.create({
        data: {
          requisitionNo,
          rawMaterialId,
          requiredQty: Number(quantity),
          priority: urgency || 'Medium',
          requiredDate: requiredByDate ? new Date(requiredByDate) : new Date(Date.now() + 7 * 86400000),
          reason: reason || null,
          requestedBy: session.name || session.email,
          status: 'Submitted',
          companyId: session.companyId,
        },
        include: { rawMaterial: true },
      });

      return NextResponse.json({ success: true, requisition });
    }

    // Action 2: Approve / Reject Requisition
    if (action === 'updateRequisitionStatus') {
      const { id, status } = body;
      if (!id || !status) {
        return NextResponse.json({ error: 'Requisition ID and status are required.' }, { status: 400 });
      }

      // Verify tenant ownership before updating
      const existingReq = await db.procurementRequisition.findFirst({
        where: { id, companyId: session.companyId },
      });
      if (!existingReq) {
        return NextResponse.json({ error: 'Requisition not found.' }, { status: 404 });
      }

      const requisition = await db.procurementRequisition.update({
        where: { id },
        data: {
          status,
          approvedBy: session.name || session.email,
          approvedAt: status === 'Approved' ? new Date() : null,
        },
      });

      return NextResponse.json({ success: true, requisition });
    }

    // Action 3: Add Supplier Quotation
    if (action === 'createQuotation') {
      const { requisitionId, supplierId, unitPrice, quotedQty, deliveryDays, notes } = body;
      if (!supplierId || !unitPrice) {
        return NextResponse.json({ error: 'Supplier and unit price are required.' }, { status: 400 });
      }

      const count = await db.supplierQuotation.count({ where: { companyId: session.companyId } });
      const quotationNo = `QT-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
      const qty = Number(quotedQty || 100);
      const total = Number(unitPrice) * qty;

      const quotation = await db.supplierQuotation.create({
        data: {
          quotationNo,
          requisitionId: requisitionId || null,
          supplierId,
          quotedQty: qty,
          unitPrice: Number(unitPrice),
          totalAmount: total,
          deliveryDays: deliveryDays ? Number(deliveryDays) : 7,
          validUntil: new Date(Date.now() + 30 * 86400000),
          notes: notes || null,
          status: 'Received',
          companyId: session.companyId,
        },
        include: { supplier: true, requisition: true },
      });

      return NextResponse.json({ success: true, quotation });
    }

    // Action 4: Select / Award Quotation and optionally auto-generate PO
    if (action === 'selectQuotation') {
      const { id, generatePO } = body;
      if (!id) {
        return NextResponse.json({ error: 'Quotation ID is required.' }, { status: 400 });
      }

      const quotation = await db.supplierQuotation.findFirst({
        where: { id, companyId: session.companyId },
        include: { requisition: true, supplier: true },
      });

      if (!quotation) {
        return NextResponse.json({ error: 'Quotation not found.' }, { status: 404 });
      }

      const { po } = await db.$transaction(async (tx) => {
        if (quotation.requisitionId) {
          await tx.supplierQuotation.updateMany({
            where: { requisitionId: quotation.requisitionId, companyId: session.companyId },
            data: { status: 'Rejected' },
          });
        }
        await tx.supplierQuotation.update({
          where: { id },
          data: { status: 'Selected' },
        });

        let createdPo = null;
        if (generatePO && quotation.requisition) {
          const poCount = await tx.purchaseOrder.count({ where: { companyId: session.companyId } });
          const poNumber = `PO-${new Date().getFullYear()}-${String(poCount + 1).padStart(4, '0')}`;
          createdPo = await tx.purchaseOrder.create({
            data: {
              poNumber,
              supplierId: quotation.supplierId,
              totalAmount: quotation.totalAmount,
              status: 'Issued',
              companyId: session.companyId,
              items: {
                create: {
                  rawMaterialId: quotation.requisition.rawMaterialId,
                  quantity: quotation.requisition.requiredQty,
                  unitCost: quotation.unitPrice,
                },
              },
            },
          });

          await tx.procurementRequisition.update({
            where: { id: quotation.requisition.id },
            data: { status: 'PO_Created' },
          });
        }
        return { po: createdPo };
      });

      return NextResponse.json({ success: true, quotation, purchaseOrder: po });
    }

    // Action 5: Create Goods Receipt Note (GRN) and auto-create MaterialBatch atomically
    if (action === 'createGRN') {
      const { purchaseOrderId, supplierId, rawMaterialId, quantityReceived, deliveryChallanNo, invoiceNumber, notes } = body;
      const qtyNum = Number(quantityReceived);
      if (!supplierId || !rawMaterialId || !Number.isFinite(qtyNum) || qtyNum <= 0) {
        return NextResponse.json({ error: 'Supplier, raw material, and positive quantity are required.' }, { status: 400 });
      }

      const [supplier, rawMaterial] = await Promise.all([
        db.supplier.findFirst({ where: { id: supplierId, companyId: session.companyId, deletedAt: null } }),
        db.rawMaterial.findFirst({ where: { id: rawMaterialId, companyId: session.companyId, deletedAt: null } }),
      ]);
      if (!supplier || !rawMaterial) {
        return NextResponse.json({ error: 'Supplier or raw material not found in tenant.' }, { status: 404 });
      }

      if (purchaseOrderId) {
        const po = await db.purchaseOrder.findFirst({
          where: { id: purchaseOrderId, companyId: session.companyId, deletedAt: null },
        });
        if (!po) return NextResponse.json({ error: 'Purchase Order not found.' }, { status: 404 });
        if (po.status === 'Completed') {
          return NextResponse.json({ error: 'Purchase Order is already Completed.' }, { status: 409 });
        }
      }

      const { grn, batch } = await db.$transaction(async (tx) => {
        const grnCount = await tx.goodsReceiptNote.count({ where: { companyId: session.companyId } });
        const grnNumber = `GRN-${new Date().getFullYear()}-${String(grnCount + 1).padStart(4, '0')}`;

        const createdGrn = await tx.goodsReceiptNote.create({
          data: {
            grnNumber,
            purchaseOrderId: purchaseOrderId || null,
            supplierId,
            vehicleNumber: deliveryChallanNo || null,
            invoiceNumber: invoiceNumber || null,
            status: 'Completed',
            notes: notes || null,
            receivedById: session.userId,
            companyId: session.companyId,
          },
        });

        const batchCount = await tx.materialBatch.count({ where: { companyId: session.companyId } });
        const batchNumber = `MB-${new Date().getFullYear()}-${String(batchCount + 1).padStart(5, '0')}`;
        const createdBatch = await tx.materialBatch.create({
          data: {
            batchNumber,
            rawMaterialId,
            supplierId,
            grnId: createdGrn.id,
            receivedQty: qtyNum,
            currentQty: qtyNum,
            status: 'Quarantined',
            inspectionStatus: 'Pending',
            companyId: session.companyId,
          },
        });

        if (purchaseOrderId) {
          await tx.purchaseOrder.update({
            where: { id: purchaseOrderId },
            data: { status: 'Completed' },
          });
        }

        await tx.auditLog.create({
          data: {
            companyId: session.companyId,
            userId: session.userId,
            action: 'Create GRN',
            entity: 'GoodsReceiptNote',
            entityId: createdGrn.id,
            details: `Received ${qtyNum} ${rawMaterial.unit} of ${rawMaterial.name} -> Quarantined Batch ${batchNumber}`,
          },
        });

        return { grn: createdGrn, batch: createdBatch };
      });

      return NextResponse.json({ success: true, grn, batch });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: unknown) {
    console.error('Procurement Action Error:', error);
    const msg = error instanceof Error ? error.message : 'Operation failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

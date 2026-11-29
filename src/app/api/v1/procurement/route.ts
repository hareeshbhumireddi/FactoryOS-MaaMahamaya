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
  } catch (error: any) {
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

      const quotation = await db.supplierQuotation.findUnique({
        where: { id },
        include: { requisition: true, supplier: true },
      });

      if (!quotation) {
        return NextResponse.json({ error: 'Quotation not found.' }, { status: 404 });
      }

      // Mark this quotation selected
      if (quotation.requisitionId) {
        await db.supplierQuotation.updateMany({
          where: { requisitionId: quotation.requisitionId },
          data: { status: 'Rejected' },
        });
      }
      await db.supplierQuotation.update({
        where: { id },
        data: { status: 'Selected' },
      });

      let po = null;
      if (generatePO && quotation.requisition) {
        const poCount = await db.purchaseOrder.count({ where: { companyId: session.companyId } });
        const poNumber = `PO-${new Date().getFullYear()}-${String(poCount + 1).padStart(4, '0')}`;
        po = await db.purchaseOrder.create({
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

        // Update requisition status to PO_Created
        await db.procurementRequisition.update({
          where: { id: quotation.requisition.id },
          data: { status: 'PO_Created' },
        });
      }

      return NextResponse.json({ success: true, quotation, purchaseOrder: po });
    }

    // Action 5: Create Goods Receipt Note (GRN) and auto-create MaterialBatch
    if (action === 'createGRN') {
      const { purchaseOrderId, supplierId, rawMaterialId, quantityReceived, deliveryChallanNo, invoiceNumber, notes } = body;
      if (!supplierId || !rawMaterialId || !quantityReceived) {
        return NextResponse.json({ error: 'Supplier, raw material, and quantity are required.' }, { status: 400 });
      }

      const grnCount = await db.goodsReceiptNote.count({ where: { companyId: session.companyId } });
      const grnNumber = `GRN-${new Date().getFullYear()}-${String(grnCount + 1).padStart(4, '0')}`;

      const grn = await db.goodsReceiptNote.create({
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

      // Auto-create quarantine MaterialBatch for Quality Inspection
      const batchCount = await db.materialBatch.count({ where: { companyId: session.companyId } });
      const batchNumber = `MB-${new Date().getFullYear()}-${String(batchCount + 1).padStart(5, '0')}`;
      const batch = await db.materialBatch.create({
        data: {
          batchNumber,
          rawMaterialId,
          supplierId,
          grnId: grn.id,
          receivedQty: Number(quantityReceived),
          currentQty: Number(quantityReceived),
          status: 'Quarantined',
          inspectionStatus: 'Pending',
          companyId: session.companyId,
        },
      });

      // Update PO status if attached
      if (purchaseOrderId) {
        await db.purchaseOrder.update({
          where: { id: purchaseOrderId },
          data: { status: 'Completed' },
        });
      }

      return NextResponse.json({ success: true, grn, batch });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    console.error('Procurement Action Error:', error);
    return NextResponse.json({ error: error.message || 'Operation failed' }, { status: 500 });
  }
}

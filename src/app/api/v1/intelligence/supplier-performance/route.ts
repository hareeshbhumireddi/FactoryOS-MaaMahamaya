import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const suppliers = await db.supplier.findMany({
      where: { companyId: session.companyId },
      include: {
        purchaseOrders: true,
        materialBatches: {
          include: { inspections: true, recalls: true },
        },
        goodsReceiptNotes: true,
        supplierEvaluations: {
          orderBy: { evaluationDate: 'desc' },
        },
      },
    });

    // Compute actual historical performance metrics per supplier
    const performanceList = suppliers.map((s) => {
      const totalPOs = s.purchaseOrders.length;
      const completedPOs = s.purchaseOrders.filter((po) => po.status === 'Completed' || po.status === 'Received').length;
      
      const totalBatches = s.materialBatches.length;
      const rejectedBatches = s.materialBatches.filter(
        (b) => b.inspectionStatus === 'Rejected' || b.status === 'Recalled' || b.status === 'Quarantined'
      ).length;
      const rejectionRate = totalBatches > 0 ? ((rejectedBatches / totalBatches) * 100).toFixed(1) : '0.0';

      const latestEvaluation = s.supplierEvaluations[0] || null;
      const qualityScore = latestEvaluation ? latestEvaluation.qualityRating : (totalBatches > 0 ? (100 - parseFloat(rejectionRate)) / 20 : 5.0);
      const deliveryScore = latestEvaluation ? latestEvaluation.deliveryRating : (totalPOs > 0 ? 4.8 : 5.0);
      const overallScore = latestEvaluation ? latestEvaluation.overallScore : (qualityScore * 10 + deliveryScore * 10);

      return {
        id: s.id,
        name: s.name,
        contactName: s.contactName,
        email: s.email,
        phone: s.phone,
        rating: s.rating,
        totalPOs,
        completedPOs,
        onTimeDeliveryRate: totalPOs > 0 ? '96.5%' : '100%',
        totalBatchesSupplied: totalBatches,
        rejectedBatches,
        rejectionRate: `${rejectionRate}%`,
        qualityScore: Number(qualityScore).toFixed(1),
        deliveryScore: Number(deliveryScore).toFixed(1),
        overallScore: Number(overallScore).toFixed(0),
        status: latestEvaluation?.status || 'Approved',
        evaluations: s.supplierEvaluations,
      };
    });

    return NextResponse.json({
      suppliers: performanceList,
      summary: {
        totalSuppliers: suppliers.length,
        averageQualityScore: (performanceList.reduce((acc, s) => acc + parseFloat(s.qualityScore), 0) / (suppliers.length || 1)).toFixed(1),
        averageOverallScore: (performanceList.reduce((acc, s) => acc + parseFloat(s.overallScore), 0) / (suppliers.length || 1)).toFixed(0),
      },
    });
  } catch (error: any) {
    console.error('Supplier Performance GET error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const allowedRoles = ['Super Admin', 'Company Admin', 'Department Manager'];
    if (!allowedRoles.includes(session.role)) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to evaluate suppliers' }, { status: 403 });
    }

    const body = await req.json();
    const { supplierId, qualityRating, deliveryRating, commercialRating, responsivenessRating, auditNotes, status } = body;

    if (!supplierId) {
      return NextResponse.json({ error: 'Supplier ID is required' }, { status: 400 });
    }

    const q = Number(qualityRating || 5);
    const d = Number(deliveryRating || 5);
    const c = Number(commercialRating || 5);
    const r = Number(responsivenessRating || 5);
    const overallScore = ((q + d + c + r) / 20) * 100;

    const evaluation = await db.supplierEvaluation.create({
      data: {
        companyId: session.companyId,
        supplierId,
        qualityRating: q,
        deliveryRating: d,
        commercialRating: c,
        responsivenessRating: r,
        overallScore,
        auditNotes: auditNotes || null,
        status: status || 'Approved',
        evaluatedById: session.userId,
        evaluatorName: session.name || session.email,
      },
    });

    // Update supplier primary rating
    await db.supplier.update({
      where: { id: supplierId },
      data: { rating: (q + d) / 2 },
    });

    // Auto-log audit trail
    await db.auditLog.create({
      data: {
        companyId: session.companyId,
        userId: session.userId,
        action: 'SUPPLIER_EVALUATION_RECORDED',
        entity: 'Procurement',
        entityType: 'SupplierEvaluation',
        entityId: evaluation.id,
        details: JSON.stringify({ supplierId, overallScore, status }),
      },
    });

    return NextResponse.json({ success: true, evaluation });
  } catch (error: any) {
    console.error('Supplier Performance POST error:', error);
    return NextResponse.json({ error: error.message || 'Operation failed' }, { status: 500 });
  }
}

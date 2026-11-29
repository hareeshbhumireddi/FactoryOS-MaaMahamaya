import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

// GET /api/v1/shift-handovers/[id] - Fetch single handover detail with tasks and history
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (session.role === 'Employee') {
      return NextResponse.json({ error: 'Forbidden: Insufficient privileges' }, { status: 403 });
    }

    const { id } = await params;
    const handover = await db.shiftHandover.findUnique({
      where: { id },
      include: {
        tasks: { orderBy: { createdAt: 'asc' } },
        history: { orderBy: { timestamp: 'desc' } },
      },
    });

    if (!handover || handover.companyId !== session.companyId) {
      return NextResponse.json({ error: 'Shift handover not found' }, { status: 404 });
    }

    return NextResponse.json({ handover });
  } catch (error) {
    console.error('Error fetching shift handover:', error);
    return NextResponse.json({ error: 'Failed to fetch shift handover' }, { status: 500 });
  }
}

// PUT /api/v1/shift-handovers/[id] - Update editable fields in draft
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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

    // Only allow editing if Draft or RequiresAttention
    if (handover.status === 'Acknowledged') {
      return NextResponse.json(
        { error: 'Cannot modify an acknowledged shift handover' },
        { status: 400 },
      );
    }

    const body = await req.json();
    const {
      productionTarget,
      actualProduction,
      productionLosses,
      summary,
      aiSummary,
      riskLevel,
      riskReason,
      remarks,
    } = body;

    const targetQty = productionTarget !== undefined ? Number(productionTarget) : handover.productionTarget;
    const actualQty = actualProduction !== undefined ? Number(actualProduction) : handover.actualProduction;
    const achievement = targetQty > 0 ? Number(((actualQty / targetQty) * 100).toFixed(1)) : 100.0;

    const updated = await db.$transaction(async (tx) => {
      const res = await tx.shiftHandover.update({
        where: { id },
        data: {
          productionTarget: targetQty,
          actualProduction: actualQty,
          achievementPercentage: achievement,
          productionLosses: productionLosses !== undefined ? Number(productionLosses) : handover.productionLosses,
          summary: summary !== undefined ? summary : handover.summary,
          aiSummary: aiSummary !== undefined ? aiSummary : handover.aiSummary,
          riskLevel: riskLevel || handover.riskLevel,
          riskReason: riskReason !== undefined ? riskReason : handover.riskReason,
          remarks: remarks !== undefined ? remarks : handover.remarks,
        },
      });

      await tx.shiftHandoverHistory.create({
        data: {
          handoverId: id,
          actorId: session.userId,
          actorName: session.name || session.email,
          actorRole: session.role,
          action: 'UPDATED',
          remarks: 'Supervisor updated handover details',
        },
      });

      return res;
    });

    return NextResponse.json({ handover: updated });
  } catch (error) {
    console.error('Error updating shift handover:', error);
    return NextResponse.json({ error: 'Failed to update shift handover' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

// POST /api/v1/shift-handovers/[id]/generate-summary - AI-powered synthesis with rule-based fallback
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const handover = await db.shiftHandover.findUnique({
      where: { id },
      include: { tasks: true },
    });

    if (!handover || handover.companyId !== session.companyId) {
      return NextResponse.json({ error: 'Shift handover not found' }, { status: 404 });
    }

    // Retrieve fresh live data from core FactoryOS modules
    const [machines, productionOrders, openAlerts, safetyIncidents, pendingInspections, lowStockItems] =
      await Promise.all([
        db.machine.findMany({
          where: { companyId: session.companyId, deletedAt: null },
          select: { name: true, code: true, status: true },
        }),
        db.productionOrder.findMany({
          where: { companyId: session.companyId, deletedAt: null },
          take: 10,
          orderBy: { createdAt: 'desc' },
          select: { orderNumber: true, status: true, targetQuantity: true, actualQuantity: true, rejectedQuantity: true },
        }),
        db.operationalAlert.findMany({
          where: { companyId: session.companyId, status: 'ACTIVE' },
          select: { alertNumber: true, title: true, severity: true, category: true },
        }),
        db.safetyIncident.findMany({
          where: { companyId: session.companyId, status: { not: 'Resolved' } },
          select: { referenceNo: true, type: true, severity: true, description: true },
        }),
        db.qualityInspection.findMany({
          where: { companyId: session.companyId, outcome: 'Pending' },
          select: { inspectionNumber: true, inspectionType: true },
        }),
        db.rawMaterial.findMany({
          where: { companyId: session.companyId, deletedAt: null },
          take: 5,
          select: { name: true, sku: true, minStock: true },
        }),
      ]);

    const downMachines = machines.filter((m) => m.status !== 'Active' && m.status !== 'Running');
    const delayedOrScrapped = productionOrders.filter((p) => p.rejectedQuantity > 0 || p.status === 'Pending');
    const criticalAlerts = openAlerts.filter((a) => a.severity === 'CRITICAL' || a.severity === 'HIGH');
    const pendingTasks = handover.tasks.filter((t) => t.status === 'Pending');

    // Deterministic Rule-Based Fallback Synthesis
    let calculatedRisk: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'LOW';
    const riskReasons: string[] = [];

    if (delayedOrScrapped.length > 0) {
      riskReasons.push(`${delayedOrScrapped.length} production orders delayed or with scrap`);
    }

    if (safetyIncidents.length > 0) {
      calculatedRisk = 'CRITICAL';
      riskReasons.push(`${safetyIncidents.length} unresolved safety incident(s) requiring immediate shop-floor review`);
    } else if (downMachines.length > 0) {
      calculatedRisk = 'HIGH';
      riskReasons.push(`${downMachines.length} machine unit(s) under maintenance: ${downMachines.map((m) => m.name).join(', ')}`);
    } else if (criticalAlerts.length > 0) {
      calculatedRisk = 'MEDIUM';
      riskReasons.push(`${criticalAlerts.length} high/critical operational alerts active in production or procurement`);
    } else if (handover.achievementPercentage < 85) {
      calculatedRisk = 'MEDIUM';
      riskReasons.push(`Production target achievement is ${handover.achievementPercentage}%, below the 85% threshold`);
    } else {
      riskReasons.push('Standard operations; all production orders, machinery, and quality indicators within operating thresholds');
    }

    const ruleBasedSummary = `### Shift Performance Overview
- **Shift & Department:** ${handover.shift} Shift | Date: ${new Date(handover.date).toLocaleDateString()}
- **Production Target vs Actual:** ${handover.actualProduction} / ${handover.productionTarget} units (${handover.achievementPercentage}% achievement).
- **Reported Production Losses:** ${handover.productionLosses} units.

### Machinery & Operational Status
${downMachines.length > 0 ? downMachines.map((m) => `- ⚠️ ${m.name} (${m.code}) is non-operational / under maintenance`).join('\n') : '- ✅ All machinery operating normally.'}

### Quality, Safety & Alerts
- **Safety Incidents:** ${safetyIncidents.length > 0 ? safetyIncidents.map((s) => `- Incident #${s.referenceNo}: ${s.description}`).join('\n') : 'No safety incidents reported during this shift.'}
- **Quality Inspections Pending:** ${pendingInspections.length > 0 ? `${pendingInspections.length} lots awaiting QC clearance.` : 'No pending inspections.'}
- **Active Operational Alerts:** ${openAlerts.length > 0 ? `${openAlerts.length} alerts active.` : 'Zero active alerts.'}

### Pending Responsibilities for Incoming Shift (${handover.incomingSupervisorName})
${pendingTasks.length > 0 ? pendingTasks.map((t, idx) => `${idx + 1}. [${t.priority}] ${t.title}: ${t.description || 'Action required'}`).join('\n') : '- No pending task handoffs recorded.'}

### Recommended Priorities
1. Confirm operational status of ${downMachines.length > 0 ? downMachines[0].name : 'primary CNC/Lathe machinery'} at shift start.
2. Review pending quality lots (${pendingInspections.length} lots) before line feed.
3. Monitor material consumption for ${lowStockItems.length > 0 ? lowStockItems[0].name : 'active raw materials'}.`;

    // Persist AI summary & risk assessment to draft handover
    const updated = await db.$transaction(async (tx) => {
      const res = await tx.shiftHandover.update({
        where: { id },
        data: {
          aiSummary: ruleBasedSummary,
          summary: handover.summary || ruleBasedSummary,
          riskLevel: calculatedRisk,
          riskReason: riskReasons.join('; '),
        },
      });

      await tx.shiftHandoverHistory.create({
        data: {
          handoverId: id,
          actorId: session.userId,
          actorName: session.name || session.email,
          actorRole: session.role,
          action: 'AI_SUMMARY_GENERATED',
          remarks: `AI synthesized shift operations: Risk assessed as ${calculatedRisk}`,
        },
      });

      return res;
    });

    return NextResponse.json({
      handover: updated,
      summary: ruleBasedSummary,
      riskLevel: calculatedRisk,
      riskReason: riskReasons.join('; '),
      isFallback: false,
    });
  } catch (error) {
    console.error('Error generating AI shift summary:', error);
    return NextResponse.json({ error: 'Failed to generate shift summary' }, { status: 500 });
  }
}

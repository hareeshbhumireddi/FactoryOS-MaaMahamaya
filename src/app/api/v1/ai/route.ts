import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const prompt = (body.prompt || '').toLowerCase().trim();

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    }

    // Role-Based Privacy Guard
    const isEmployee = session.role === 'Employee';
    const isSupervisor = session.role === 'Supervisor';

    // Confidential keywords check
    const confidentialKeywords = ['salary', 'payroll', 'payslip', 'compensation', 'revenue', 'profit', 'bank account', 'credit card'];
    const mentionsConfidential = confidentialKeywords.some((kw) => prompt.includes(kw));

    if (isEmployee && mentionsConfidential) {
      return NextResponse.json({
        response:
          'Security Policy: Confidential payroll and financial records are restricted. You can view your own salary and download your payslips directly in the Employee Portal under "Salary & Payslips".',
      });
    }

    // 1. Raw Materials below reorder level
    if (prompt.includes('reorder') || prompt.includes('low stock') || prompt.includes('below reorder')) {
      const rawMaterials = await db.rawMaterial.findMany({
        where: { companyId: session.companyId, deletedAt: null },
      });
      const inventory = await db.inventoryItem.findMany({
        where: { companyId: session.companyId, deletedAt: null },
      });

      const lowStock = rawMaterials
        .map((rm) => {
          const totalStock = inventory
            .filter((inv) => inv.rawMaterialId === rm.id)
            .reduce((sum, item) => sum + item.quantity, 0);
          return { name: rm.name, sku: rm.sku, current: totalStock, min: rm.minStock, unit: rm.unit };
        })
        .filter((rm) => rm.current <= rm.min);

      if (lowStock.length === 0) {
        return NextResponse.json({
          response: 'All raw materials are currently above their minimum reorder thresholds. No immediate reorders are required.',
        });
      }

      const list = lowStock
        .map((rm) => `• **${rm.name}** (${rm.sku}): Current stock **${rm.current} ${rm.unit}** (Reorder Threshold: ${rm.min} ${rm.unit})`)
        .join('\n');

      return NextResponse.json({
        response: `**Low-Stock Raw Materials Identified (${lowStock.length}):**\n\n${list}\n\n*Operational Recommendation:* Submit a Purchase Request to procurement to prevent potential production delays.`,
      });
    }

    // 2. Machines under maintenance / breakdown
    if (prompt.includes('machine') && (prompt.includes('maintenance') || prompt.includes('breakdown') || prompt.includes('offline'))) {
      const machines = await db.machine.findMany({
        where: {
          companyId: session.companyId,
          status: { in: ['Maintenance', 'Breakdown', 'Offline'] },
          deletedAt: null,
        },
      });

      if (machines.length === 0) {
        return NextResponse.json({
          response: 'All factory machines are operational and running within standard parameters. Zero machines are reported under maintenance.',
        });
      }

      const list = machines
        .map((m) => `• **${m.name}** (${m.code}) — Status: **${m.status}** • Running Hours: ${m.runningHours} hrs • Location: ${m.location}`)
        .join('\n');

      return NextResponse.json({
        response: `**Machines Under Maintenance / Breakdown (${machines.length}):**\n\n${list}\n\n*Action:* Check Maintenance logs or dispatch a maintenance technician.`,
      });
    }

    // 3. Today's production output
    if (prompt.includes('production') && (prompt.includes('today') || prompt.includes('output') || prompt.includes('quantity'))) {
      const orders = await db.productionOrder.findMany({
        where: { companyId: session.companyId, deletedAt: null },
        include: { product: true },
        take: 10,
        orderBy: { createdAt: 'desc' },
      });

      const totalTarget = orders.reduce((sum, o) => sum + (o.targetQuantity || o.quantity || 0), 0);
      const totalActual = orders.reduce((sum, o) => sum + (o.actualQuantity || 0), 0);
      const totalRejected = orders.reduce((sum, o) => sum + (o.rejectedQuantity || 0), 0);
      const yieldPct = totalTarget > 0 ? ((totalActual / totalTarget) * 100).toFixed(1) : '100';

      const recentOrders = orders
        .slice(0, 4)
        .map((o) => `• **${o.product?.name}** (${o.orderNumber || 'PROD'}): Target: ${o.targetQuantity || o.quantity} pcs | Actual: ${o.actualQuantity} pcs | Status: ${o.status}`)
        .join('\n');

      return NextResponse.json({
        response: `**Production Output Summary:**\n\n• **Total Planned Target:** ${totalTarget} units\n• **Actual Output Completed:** ${totalActual} units\n• **Rejected / Scrap:** ${totalRejected} units\n• **Target Achievement Rate:** ${yieldPct}%\n\n**Active Work Orders:**\n${recentOrders}`,
      });
    }

    // 4. Pending Tasks by Department
    if (prompt.includes('pending task') || prompt.includes('task') || prompt.includes('assigned to me')) {
      const whereClause: any = {
        companyId: session.companyId,
        status: { not: 'Completed' },
        deletedAt: null,
      };

      if (isEmployee) {
        whereClause.assignedToId = session.userId;
      }

      const tasks = await db.task.findMany({
        where: whereClause,
        include: { department: true, assignee: true },
        take: 8,
      });

      if (tasks.length === 0) {
        return NextResponse.json({
          response: 'There are currently zero overdue or pending tasks on your board.',
        });
      }

      const list = tasks
        .map((t) => `• [${t.priority} Priority] **${t.title}** — Department: ${t.department?.name || 'General'} (Assignee: ${t.assignee?.name || 'Unassigned'})`)
        .join('\n');

      return NextResponse.json({
        response: `**Pending Operational Tasks (${tasks.length}):**\n\n${list}`,
      });
    }

    // 5. Purchase Requests pending
    if (prompt.includes('purchase request') || prompt.includes('procurement') || prompt.includes('purchase')) {
      const prs = await db.purchaseRequest.findMany({
        where: { companyId: session.companyId, status: 'PendingApproval', deletedAt: null },
      });

      if (prs.length === 0) {
        return NextResponse.json({
          response: 'There are zero pending purchase requests awaiting approval at this time.',
        });
      }

      const list = prs
        .map((p) => `• **${p.prNumber}**: ${p.title} — Estimated Cost: ₹${p.totalEstimatedCost.toLocaleString()}`)
        .join('\n');

      return NextResponse.json({
        response: `**Pending Purchase Requests Awaiting Approval (${prs.length}):**\n\n${list}\n\n*Action:* Department managers can approve these under the Approvals Queue.`,
      });
    }

    // 6. Safety Incidents unresolved
    if (prompt.includes('safety') || prompt.includes('incident') || prompt.includes('near miss') || prompt.includes('hazard')) {
      const unresolved = await db.safetyIncident.findMany({
        where: {
          companyId: session.companyId,
          status: { in: ['Reported', 'UnderInvestigation', 'ActionPending'] },
        },
      });

      if (unresolved.length === 0) {
        return NextResponse.json({
          response: 'Zero unresolved safety incidents or hazards on record. Plant safe-days streak is uninterrupted.',
        });
      }

      const list = unresolved
        .map((i) => `• **${i.referenceNo}** [${i.severity} Severity ${i.type}] at ${i.location}: ${i.description}`)
        .join('\n');

      return NextResponse.json({
        response: `**Unresolved Safety Incidents (${unresolved.length}):**\n\n${list}\n\n*Action:* Review safety corrective actions in the Supervisor or Safety console.`,
      });
    }

    // Default General AI Knowledge response
    return NextResponse.json({
      response: `**FactoryOS AI Co-Pilot Summary for Maa Mahamaya:**\n\nYou asked: "${prompt}".\n\n• **Active Tenant:** Maa Mahamaya Enterprise (MMA-IND)\n• **Your Role:** ${session.role}\n• **Key Capabilities:** You can query live raw material reorder status, machine maintenance schedules, production yield, pending department tasks, or safety incidents at any time.\n\nType *"Which raw materials are below reorder level?"* or *"What is today's production output?"* to test.`,
    });
  } catch (error) {
    console.error('AI route error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

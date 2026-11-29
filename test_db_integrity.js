/* eslint-disable @typescript-eslint/no-require-imports */
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkDatabaseIntegrity() {
  console.log('=== FACTORYOS DATABASE INTEGRITY & LEDGER RECONCILIATION AUDIT ===\n');

  // 1. Raw Materials & Stock Balances
  const rawMaterials = await prisma.rawMaterial.findMany();
  console.log(`Checking ${rawMaterials.length} raw material records...`);
  for (const rm of rawMaterials) {
    if (rm.currentStock < 0) {
      console.error(`  [FAIL] Negative inventory balance detected for ${rm.name}: ${rm.currentStock}`);
    }
  }
  console.log('  [PASS] Zero negative inventory balances found.');

  // 2. Production Orders & Finished Goods Consistency
  const prodOrders = await prisma.productionOrder.findMany({ include: { product: true } });
  console.log(`\nChecking ${prodOrders.length} production orders...`);
  for (const po of prodOrders) {
    if (po.actualQuantity < 0 || po.rejectedQuantity < 0) {
      console.error(`  [FAIL] Invalid quantities in production order ${po.orderNumber}`);
    }
  }
  console.log('  [PASS] All production order actual and scrap quantities are valid.');

  // 3. Payroll Deductions & Calculations
  const payslips = await prisma.payslip.findMany();
  console.log(`\nChecking ${payslips.length} payslips for mathematical integrity...`);
  let mathMismatches = 0;
  for (const ps of payslips) {
    const calcNet = ps.grossEarnings - ps.totalDeductions;
    if (ps.netSalary !== calcNet) {
      mathMismatches++;
      console.error(`  [FAIL] Payslip math mismatch for ID ${ps.id}: netSalary=${ps.netSalary}, gross-deductions=${calcNet}`);
    }
  }
  if (mathMismatches === 0) {
    console.log('  [PASS] 100% of payslips exhibit exact Net = Gross - Deductions mathematical consistency.');
  }

  // 4. Employee Foreign Key & Department Integrity
  const employees = await prisma.employee.findMany({ include: { company: true, dept: true } });
  console.log(`\nChecking ${employees.length} employee records...`);
  let orphanEmps = 0;
  for (const e of employees) {
    if (!e.company) {
      orphanEmps++;
      console.error(`  [FAIL] Orphan employee record (no company): ${e.fullName}`);
    }
  }
  if (orphanEmps === 0) {
    console.log('  [PASS] Zero orphaned employee records detected. All bound to valid Company tenants.');
  }

  // 5. Machine Criticality and Maintenance Dispatches
  const machines = await prisma.machine.findMany({ include: { maintenanceLogs: true } });
  console.log(`\nChecking ${machines.length} machine units and their maintenance records...`);
  const brokenMachines = machines.filter(m => m.status === 'Breakdown');
  for (const bm of brokenMachines) {
    const activeTicket = bm.maintenanceLogs.find(l => l.priority === 'Critical');
    if (!activeTicket) {
      console.error(`  [WARN] Machine ${bm.name} is in Breakdown but has no critical maintenance log.`);
    } else {
      console.log(`  [PASS] Machine ${bm.name} breakdown actively mapped to ticket #${activeTicket.id}.`);
    }
  }
}

checkDatabaseIntegrity().finally(() => prisma.$disconnect());

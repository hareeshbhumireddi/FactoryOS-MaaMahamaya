/* eslint-disable @typescript-eslint/no-require-imports */
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const roles = [
  { role: 'Super Admin', email: 'superadmin@factoryos.demo' },
  { role: 'Company Admin', email: 'admin@maa-mahamaya.demo' },
  { role: 'HR Admin', email: 'hr@maa-mahamaya.demo' },
  { role: 'Department Manager', email: 'manager@maa-mahamaya.demo' },
  { role: 'Supervisor', email: 'supervisor@maa-mahamaya.demo' },
  { role: 'Employee', email: 'employee@maa-mahamaya.demo' },
];

async function testRoleSessions() {
  console.log('=== VERIFYING ROLE AUTHENTICATION & ACCESS CONTROL VIA HTTP ===');
  for (const r of roles) {
    console.log(`\nTesting login for: ${r.role} (${r.email})`);
    const loginRes = await fetch('http://localhost:3000/api/v1/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: r.email, password: 'controlled-synthetic-password-2026' }),
    });

    const cookies = loginRes.headers.get('set-cookie');
    const data = await loginRes.json();
    console.log(`  Login Status: ${loginRes.status}, Redirect: ${data.redirectUrl}`);

    if (!cookies) {
      console.log('  [FAIL] No session cookie returned!');
      continue;
    }

    // Extract session cookie
    const tokenCookie = cookies.split(';')[0];

    // Probe role access
    const dashboardRes = await fetch('http://localhost:3000/app/dashboard', {
      headers: { Cookie: tokenCookie },
      redirect: 'manual',
    });
    console.log(`  Access /app/dashboard: HTTP ${dashboardRes.status}`);

    const portalRes = await fetch('http://localhost:3000/app/portal', {
      headers: { Cookie: tokenCookie },
      redirect: 'manual',
    });
    console.log(`  Access /app/portal: HTTP ${portalRes.status}`);

    const hrmsRes = await fetch('http://localhost:3000/app/hrms', {
      headers: { Cookie: tokenCookie },
      redirect: 'manual',
    });
    console.log(`  Access /app/hrms: HTTP ${hrmsRes.status}`);

    // Probe sensitive payroll API endpoint
    const payrollRes = await fetch('http://localhost:3000/api/v1/payroll', {
      headers: { Cookie: tokenCookie },
    });
    console.log(`  Call /api/v1/payroll API: HTTP ${payrollRes.status}`);
  }
}

testRoleSessions().finally(() => prisma.$disconnect());

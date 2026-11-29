const assert = require('assert');

async function loginAs(email) {
  const res = await fetch('http://localhost:3000/api/v1/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'controlled-synthetic-password-2026' }),
  });
  assert.strictEqual(res.status, 200, `Login failed for ${email}`);
  const cookies = res.headers.get('set-cookie');
  return cookies ? cookies.split(';')[0] : '';
}

async function runShiftHandoverTests() {
  console.log('=== TEST SUITE: AI SHIFT HANDOVER INTELLIGENCE ===\n');

  // 1. Authenticate different roles
  console.log('--- 1. AUTHENTICATION & RBAC ROLE VALIDATION ---');
  const superCookie = await loginAs('superadmin@factoryos.demo');
  const adminCookie = await loginAs('admin@maa-mahamaya.demo');
  const supervisorCookie = await loginAs('supervisor@maa-mahamaya.demo');
  const managerCookie = await loginAs('manager@maa-mahamaya.demo');
  const employeeCookie = await loginAs('employee@maa-mahamaya.demo');
  console.log('[PASS] All 5 role sessions authenticated successfully.');

  // 2. Role Restriction: Employee forbidden from accessing Shift Handover
  console.log('\n--- 2. EMPLOYEE ROLE RESTRICTION TEST ---');
  const empListRes = await fetch('http://localhost:3000/api/v1/shift-handovers', {
    headers: { Cookie: employeeCookie },
  });
  console.log(`Employee GET /api/v1/shift-handovers: HTTP ${empListRes.status} (Expected 403)`);
  assert.strictEqual(empListRes.status, 403, 'Employee must be forbidden from shift handovers');
  console.log('[PASS] Employee role restricted with HTTP 403 Forbidden.');

  // 3. Supervisor creates Draft Shift Handover
  console.log('\n--- 3. CREATE DRAFT SHIFT HANDOVER ---');
  const createPayload = {
    shift: 'Morning',
    date: new Date().toISOString(),
    startTime: '06:00',
    endTime: '14:00',
    incomingSupervisorId: 'emp-incoming-01',
    incomingSupervisorName: 'Sanjay Verma',
    productionTarget: 600,
    actualProduction: 575,
    productionLosses: 25,
    remarks: 'Tool wear on Lathe #2; tooling replacement scheduled.',
    initialTasks: [
      {
        title: 'Check Lathe #2 calibration',
        description: 'Verify dimensional tolerance on seamless tubes',
        relatedModule: 'Maintenance',
        priority: 'High',
      },
    ],
  };

  const createRes = await fetch('http://localhost:3000/api/v1/shift-handovers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: supervisorCookie },
    body: JSON.stringify(createPayload),
  });
  assert.strictEqual(createRes.status, 201, 'Supervisor draft creation failed');
  const createData = await createRes.json();
  const handoverId = createData.handover.id;
  const handoverNumber = createData.handover.handoverNumber;
  console.log(`[PASS] Handover created: ${handoverNumber} (ID: ${handoverId})`);
  assert.strictEqual(createData.handover.status, 'Draft');
  assert.strictEqual(createData.handover.achievementPercentage, 95.8);

  // 4. Add Pending Responsibility Task
  console.log('\n--- 4. ADD PENDING RESPONSIBILITY TASK ---');
  const taskRes = await fetch(`http://localhost:3000/api/v1/shift-handovers/${handoverId}/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: supervisorCookie },
    body: JSON.stringify({
      title: 'Review scrap bin #4 segregation',
      priority: 'Medium',
      relatedModule: 'Quality',
    }),
  });
  assert.strictEqual(taskRes.status, 201, 'Task creation failed');
  console.log('[PASS] Added task to handover roster.');

  // 5. Generate AI Summary & Risk Assessment
  console.log('\n--- 5. AI SHIFT SUMMARY & RISK SYNTHESIS ---');
  const aiRes = await fetch(`http://localhost:3000/api/v1/shift-handovers/${handoverId}/generate-summary`, {
    method: 'POST',
    headers: { Cookie: supervisorCookie },
  });
  assert.strictEqual(aiRes.status, 200, 'AI summary generation failed');
  const aiData = await aiRes.json();
  console.log(`[PASS] AI Summary generated. Evaluated Risk Level: ${aiData.riskLevel}`);
  console.log(`       Risk Reason: "${aiData.riskReason}"`);
  assert.ok(aiData.summary.includes('Shift Performance Overview'), 'Summary missing overview section');

  // 6. Workflow Rule: Cannot Acknowledge a Draft
  console.log('\n--- 6. WORKFLOW GUARD: REJECT ACKNOWLEDGEMENT OF DRAFT ---');
  const prematureAckRes = await fetch(`http://localhost:3000/api/v1/shift-handovers/${handoverId}/acknowledge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: managerCookie },
    body: JSON.stringify({ acknowledgementNotes: 'Premature try' }),
  });
  console.log(`Acknowledge draft response: HTTP ${prematureAckRes.status} (Expected 400)`);
  assert.strictEqual(prematureAckRes.status, 400, 'Draft handover must not be acknowledgeable');
  console.log('[PASS] System blocked premature draft acknowledgement.');

  // 7. Outgoing Supervisor Submits Handover
  console.log('\n--- 7. SUBMIT SHIFT HANDOVER ---');
  const submitRes = await fetch(`http://localhost:3000/api/v1/shift-handovers/${handoverId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: supervisorCookie },
    body: JSON.stringify({ remarks: 'Shift signed off and submitted to incoming supervisor' }),
  });
  assert.strictEqual(submitRes.status, 200, 'Submission failed');
  const submitData = await submitRes.json();
  assert.strictEqual(submitData.handover.status, 'Submitted');
  console.log('[PASS] Handover status transitioned to "Submitted".');

  // 8. Incoming Supervisor Acknowledges Handover
  console.log('\n--- 8. INCOMING SUPERVISOR ACKNOWLEDGEMENT ---');
  const ackRes = await fetch(`http://localhost:3000/api/v1/shift-handovers/${handoverId}/acknowledge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: managerCookie },
    body: JSON.stringify({ acknowledgementNotes: 'Received and confirmed line status.' }),
  });
  assert.strictEqual(ackRes.status, 200, 'Acknowledgement failed');
  const ackData = await ackRes.json();
  assert.strictEqual(ackData.handover.status, 'Acknowledged');
  console.log('[PASS] Handover acknowledged and pending tasks transferred.');

  // 9. Handover Detail View and History Verification
  console.log('\n--- 9. HANDOVER DETAIL & AUDIT HISTORY INTEGRITY ---');
  const detailRes = await fetch(`http://localhost:3000/api/v1/shift-handovers/${handoverId}`, {
    headers: { Cookie: adminCookie },
  });
  assert.strictEqual(detailRes.status, 200);
  const detailData = await detailRes.json();
  assert.strictEqual(detailData.handover.tasks.length, 2, 'Should have 2 tasks');
  assert.ok(detailData.handover.history.length >= 4, 'Should have at least 4 history audit logs');
  console.log(`[PASS] Detail retrieved with ${detailData.handover.tasks.length} tasks and ${detailData.handover.history.length} audit entries.`);

  console.log('\n=========================================================');
  console.log('ALL AI SHIFT HANDOVER INTELLIGENCE TESTS PASSED (100%)');
  console.log('=========================================================');
}

runShiftHandoverTests().catch((err) => {
  console.error('\n[FAIL] Shift Handover Test Suite Error:', err);
  process.exit(1);
});

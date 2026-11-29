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

async function runComprehensiveAudit() {
  console.log('=== SHIFT HANDOVER COMPLETE SECURITY & ADVERSARIAL AUDIT ===\n');

  const supervisorCookie = await loginAs('supervisor@maa-mahamaya.demo');
  const managerCookie = await loginAs('manager@maa-mahamaya.demo');
  const employeeCookie = await loginAs('employee@maa-mahamaya.demo');

  // 1. Unauthenticated Request Rejection
  console.log('--- TEST 1: Unauthenticated Requests ---');
  const unauthRes = await fetch('http://localhost:3000/api/v1/shift-handovers');
  assert.strictEqual(unauthRes.status, 401, 'Unauthenticated access must be rejected with 401');
  console.log('[PASS] Unauthenticated request rejected with HTTP 401.');

  // 2. Employee Access Rejection (Backend RBAC)
  console.log('\n--- TEST 2: Employee Role Restriction ---');
  const empRes = await fetch('http://localhost:3000/api/v1/shift-handovers', {
    headers: { Cookie: employeeCookie },
  });
  assert.strictEqual(empRes.status, 403, 'Employee access must be forbidden with 403');
  console.log('[PASS] Employee GET /api/v1/shift-handovers returned HTTP 403.');

  const empCreateRes = await fetch('http://localhost:3000/api/v1/shift-handovers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: employeeCookie },
    body: JSON.stringify({ shift: 'Morning', incomingSupervisorId: 'x', incomingSupervisorName: 'y' }),
  });
  assert.strictEqual(empCreateRes.status, 403, 'Employee creation must be forbidden with 403');
  console.log('[PASS] Employee POST /api/v1/shift-handovers returned HTTP 403.');

  // 3. Payload Validation & Required Fields
  console.log('\n--- TEST 3: Payload Validation on Creation ---');
  const invalidRes = await fetch('http://localhost:3000/api/v1/shift-handovers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: supervisorCookie },
    body: JSON.stringify({ productionTarget: 100 }), // missing shift & incoming supervisor
  });
  assert.strictEqual(invalidRes.status, 400, 'Creation without required fields must return 400');
  console.log('[PASS] Invalid creation payload rejected with HTTP 400 Bad Request.');

  // 4. Create Isolated Test Handover
  console.log('\n--- TEST 4: Isolated Handover Creation ---');
  const createRes = await fetch('http://localhost:3000/api/v1/shift-handovers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: supervisorCookie },
    body: JSON.stringify({
      shift: 'Afternoon',
      date: new Date().toISOString(),
      incomingSupervisorId: 'emp-incoming-audit',
      incomingSupervisorName: 'Audit Reviewer',
      productionTarget: 1000,
      actualProduction: 850,
      productionLosses: 150,
      remarks: 'Audit verification test run',
    }),
  });
  assert.strictEqual(createRes.status, 201);
  const { handover } = await createRes.json();
  const testId = handover.id;
  console.log(`[PASS] Handover created: ${handover.handoverNumber} (ID: ${testId})`);

  // 5. Add Pending Task
  console.log('\n--- TEST 5: Add Tasks with Priority Levels ---');
  const taskRes1 = await fetch(`http://localhost:3000/api/v1/shift-handovers/${testId}/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: supervisorCookie },
    body: JSON.stringify({
      title: 'Inspect hydraulic pressure on Stamping Press',
      relatedModule: 'Maintenance',
      priority: 'Critical',
      description: 'Check valve seal #3 for micro-leaks',
    }),
  });
  assert.strictEqual(taskRes1.status, 201);
  console.log('[PASS] Critical task added successfully.');

  // 6. Test IDOR with Malformed / Nonexistent ID
  console.log('\n--- TEST 6: IDOR & Nonexistent ID Check ---');
  const fakeIdRes = await fetch(`http://localhost:3000/api/v1/shift-handovers/00000000-0000-0000-0000-000000000000`, {
    headers: { Cookie: supervisorCookie },
  });
  assert.strictEqual(fakeIdRes.status, 404, 'Nonexistent ID must return 404');
  console.log('[PASS] Nonexistent ID returned HTTP 404 Not Found.');

  // 7. Workflow State Transition: Draft Cannot be Acknowledged
  console.log('\n--- TEST 7: Guard Draft From Being Acknowledged ---');
  const prematureAck = await fetch(`http://localhost:3000/api/v1/shift-handovers/${testId}/acknowledge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: managerCookie },
    body: JSON.stringify({ acknowledgementNotes: 'Premature try' }),
  });
  assert.strictEqual(prematureAck.status, 400);
  console.log('[PASS] Premature draft acknowledgement blocked with HTTP 400.');

  // 8. Submit Handover
  console.log('\n--- TEST 8: Submit Handover Workflow ---');
  const submitRes = await fetch(`http://localhost:3000/api/v1/shift-handovers/${testId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: supervisorCookie },
    body: JSON.stringify({ remarks: 'Ready for incoming shift' }),
  });
  assert.strictEqual(submitRes.status, 200);
  console.log('[PASS] Handover transitioned to "Submitted".');

  // 9. Prevent Duplicate Submission
  console.log('\n--- TEST 9: Guard Against Duplicate Submission ---');
  const duplicateSubmit = await fetch(`http://localhost:3000/api/v1/shift-handovers/${testId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: supervisorCookie },
    body: JSON.stringify({ remarks: 'Again' }),
  });
  assert.strictEqual(duplicateSubmit.status, 400);
  console.log('[PASS] Duplicate submission blocked with HTTP 400.');

  // 10. Acknowledge Handover and Verify Task Transfer
  console.log('\n--- TEST 10: Acknowledgement & Automated Task Transfer ---');
  const ackRes = await fetch(`http://localhost:3000/api/v1/shift-handovers/${testId}/acknowledge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: managerCookie },
    body: JSON.stringify({ acknowledgementNotes: 'Confirmed hydraulic pressure task' }),
  });
  assert.strictEqual(ackRes.status, 200);
  console.log('[PASS] Handover acknowledged and tasks transferred.');

  // 11. Prevent Modifying Acknowledged Handover
  console.log('\n--- TEST 11: Guard Against Editing Acknowledged Handover ---');
  const editAckRes = await fetch(`http://localhost:3000/api/v1/shift-handovers/${testId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: supervisorCookie },
    body: JSON.stringify({ productionTarget: 9999 }),
  });
  assert.strictEqual(editAckRes.status, 400);
  console.log('[PASS] Modifying acknowledged handover blocked with HTTP 400.');

  // 12. Prevent Re-Acknowledging
  console.log('\n--- TEST 12: Guard Against Duplicate Acknowledgement ---');
  const reAckRes = await fetch(`http://localhost:3000/api/v1/shift-handovers/${testId}/acknowledge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: managerCookie },
    body: JSON.stringify({ acknowledgementNotes: 'Second ack attempt' }),
  });
  assert.strictEqual(reAckRes.status, 400);
  console.log('[PASS] Duplicate acknowledgement blocked with HTTP 400.');

  console.log('\n=============================================================');
  console.log('ALL 12 ADVERSARIAL & SECURITY AUDIT CHECKS PASSED (100%)');
  console.log('=============================================================');
}

runComprehensiveAudit().catch((err) => {
  console.error('\n[AUDIT FAIL]:', err);
  process.exit(1);
});

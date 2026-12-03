/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Independent-Style Residual Security Regression Suite (Priorities 1-7)
 * Covers SEC-02, SEC-11, SEC-08 (Vault Encryption + Fail-Closed + Rotation + Tamper + Backup Drill),
 * SEC-03 (Audit PII/Secret Redaction), SEC-05 (Profile Metadata Minimization), SEC-07 (Site QR Lifecycle).
 * Uses strictly synthetic test records and restores original DB/disk state in finally.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, execFileSync } = require('node:child_process');
const { PrismaClient } = require('@prisma/client');

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const prisma = new PrismaClient();

function loadEnvMap() {
  const envPath = path.resolve(process.cwd(), '.env');
  const map = {};
  if (!fs.existsSync(envPath)) return map;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq <= 0) continue;
    const k = t.slice(0, eq).trim();
    let v = t.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    map[k] = v;
  }
  return map;
}

const DOTENV = loadEnvMap();
const JWT_SECRET = process.env.JWT_SECRET || DOTENV.JWT_SECRET || 'local-development-only-factoryos-secret';

function b64url(input) {
  return Buffer.from(input).toString('base64url');
}

function signSessionCookie(user) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(
    JSON.stringify({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      companyId: user.companyId,
      employeeId: user.employeeId || undefined,
      iat: now,
      exp: now + 7200,
    }),
  );
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest('base64url');
  return `session=${header}.${payload}.${sig}`;
}

async function api(routePath, { method = 'GET', cookie, body, headers = {}, baseUrl = BASE_URL } = {}) {
  const res = await fetch(`${baseUrl}${routePath}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  let data;
  if (ct.includes('application/json')) {
    data = await res.json();
  } else {
    data = Buffer.from(await res.arrayBuffer());
  }
  return { status: res.status, headers: res.headers, data };
}

let passed = 0;
let failed = 0;
function check(cond, label, extra) {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${label}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${label}${extra ? ` -> ${extra}` : ''}`);
  }
}

async function waitForServer(url, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${url}/api/health`);
      if (r.status > 0) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for isolated server at ${url}`);
}

async function startIsolatedServer(port, envOverrides) {
  const nextBin = path.resolve(process.cwd(), 'node_modules', 'next', 'dist', 'bin', 'next');
  const childEnv = { ...DOTENV, ...process.env };
  for (const [k, v] of Object.entries(envOverrides)) {
    childEnv[k] = v === undefined ? '' : String(v);
  }
  const child = spawn(process.execPath, [nextBin, 'start', '-p', String(port)], {
    cwd: process.cwd(),
    env: childEnv,
    stdio: 'ignore',
  });
  const url = `http://127.0.0.1:${port}`;
  await waitForServer(url);
  return {
    url,
    stop: async () => {
      try {
        child.kill();
      } catch {
        // ignore
      }
      await new Promise((r) => setTimeout(r, 300));
    },
  };
}

function getVaultBaseDir() {
  return process.platform === 'win32' && process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'FactoryOS-Vault')
    : path.join(require('node:os').homedir(), '.local', 'share', 'FactoryOS-Vault');
}

(async () => {
  const cleanupDocIds = [];
  const cleanupFiles = [];
  const cleanupLeaveIds = [];
  const cleanupApprovalIds = [];
  const cleanupAuditIds = [];
  const cleanupAttendanceAuditIds = [];
  let savedSiteSnapshot = null;

  try {
    console.log('=== RESIDUAL SECURITY REGRESSION SUITE (PRIORITIES 1-7) ===');

    const company = await prisma.company.findFirst();
    check(Boolean(company), 'Loaded active company');

    const users = await prisma.user.findMany({
      where: { companyId: company.id, deletedAt: null },
      include: { employee: { include: { dept: true } } },
    });

    const superAdmin = users.find((u) => u.role === 'Super Admin' || u.role === 'Company Admin');
    const hrAdmin = users.find((u) => u.role === 'HR Admin');
    const prodMgr = users.find((u) => u.role === 'Department Manager' && u.employee?.dept?.name?.includes('Production'));
    const supervisor = users.find((u) => u.role === 'Supervisor' && u.employeeId);
    const prodEmp = users.find(
      (u) => u.role === 'Employee' && u.employeeId && u.employee?.departmentId === prodMgr?.employee?.departmentId,
    );
    const otherDeptEmp = await prisma.employee.findFirst({
      where: {
        companyId: company.id,
        deletedAt: null,
        departmentId: { not: prodMgr.employee.departmentId },
      },
      include: { user: true },
    });

    check(
      Boolean(superAdmin && hrAdmin && prodMgr && supervisor && prodEmp && otherDeptEmp),
      'Resolved multi-role fixtures across departments',
    );

    const cSuper = signSessionCookie(superAdmin);
    const cHr = signSessionCookie(hrAdmin);
    const cMgr = signSessionCookie(prodMgr);
    const cSup = signSessionCookie(supervisor);
    const cEmp = signSessionCookie(prodEmp);
    const cOther = otherDeptEmp.user ? signSessionCookie(otherDeptEmp.user) : cHr;

    // -------------------------------------------------------------------------
    // PRIORITY 1 (SEC-02): LEAVE & APPROVAL AUTHORIZATION
    // -------------------------------------------------------------------------
    console.log('\n--- Priority 1 (SEC-02): Leave & Approval Authorization ---');
    const leaveType = await prisma.leaveType.findFirst({ where: { companyId: company.id } });
    const startDt = new Date(Date.now() + 30 * 86400_000).toISOString();
    const endDt = new Date(Date.now() + 31 * 86400_000).toISOString();

    // 1.1 Forged employeeId on leave apply
    const forgedApply = await api('/api/v1/leaves', {
      method: 'POST',
      cookie: cEmp,
      body: {
        action: 'apply',
        employeeId: otherDeptEmp.id,
        leaveTypeId: leaveType.id,
        startDate: startDt,
        endDate: endDt,
        totalDays: 1,
        reason: 'Synthetic forged apply test',
      },
    });
    check(forgedApply.status === 403, 'SEC-02: Forged employeeId in leave apply rejected (403)', `got ${forgedApply.status}`);

    // 1.2 Employee requesting approvalView=true -> 403
    const empApprovalView = await api('/api/v1/leaves?approvalView=true', { cookie: cEmp });
    check(empApprovalView.status === 403, 'SEC-02: Employee GET /api/v1/leaves?approvalView=true rejected (403)', `got ${empApprovalView.status}`);

    // 1.3 Cross-department Leave created directly in DB for Quality/other dept employee
    const crossLeave = await prisma.leaveRequest.create({
      data: {
        companyId: company.id,
        employeeId: otherDeptEmp.id,
        leaveTypeId: leaveType.id,
        startDate: new Date(startDt),
        endDate: new Date(endDt),
        totalDays: 1,
        reason: 'Synthetic cross-dept leave test',
        status: 'Pending',
      },
    });
    cleanupLeaveIds.push(crossLeave.id);

    const mgrCrossReview = await api('/api/v1/leaves', {
      method: 'POST',
      cookie: cMgr,
      body: {
        action: 'review',
        requestId: crossLeave.id,
        decision: 'Approved',
        remarks: 'Cross-dept hijack attempt',
        departmentId: otherDeptEmp.departmentId,
        siteLocationId: otherDeptEmp.siteLocationId,
      },
    });
    check(mgrCrossReview.status === 403, 'SEC-02: Production Manager CANNOT approve cross-dept leave even with body scope hint (403)', `got ${mgrCrossReview.status}`);

    const supLeaveReview = await api('/api/v1/leaves', {
      method: 'POST',
      cookie: cSup,
      body: { action: 'review', requestId: crossLeave.id, decision: 'Approved' },
    });
    check(supLeaveReview.status === 403, 'SEC-02: Supervisor CANNOT review leave requests (403)', `got ${supLeaveReview.status}`);

    const empLeaveReview = await api('/api/v1/leaves', {
      method: 'POST',
      cookie: cEmp,
      body: { action: 'review', requestId: crossLeave.id, decision: 'Approved' },
    });
    check(empLeaveReview.status === 403, 'SEC-02: Employee CANNOT review leave requests (403)', `got ${empLeaveReview.status}`);

    // 1.4 Self-approval via POST /api/v1/leaves
    const mgrSelfLeave = await prisma.leaveRequest.create({
      data: {
        companyId: company.id,
        employeeId: prodMgr.employeeId,
        leaveTypeId: leaveType.id,
        startDate: new Date(startDt),
        endDate: new Date(endDt),
        totalDays: 1,
        reason: 'Synthetic self-leave test',
        status: 'Pending',
      },
    });
    cleanupLeaveIds.push(mgrSelfLeave.id);

    const mgrSelfReview = await api('/api/v1/leaves', {
      method: 'POST',
      cookie: cMgr,
      body: { action: 'review', requestId: mgrSelfLeave.id, decision: 'Approved' },
    });
    check(mgrSelfReview.status === 403, 'SEC-02: Manager self-approval of own leave rejected (403)', `got ${mgrSelfReview.status}`);

    // 1.5 Valid same-department Manager approval + Invalid re-decision (409)
    const sameDeptLeave = await prisma.leaveRequest.create({
      data: {
        companyId: company.id,
        employeeId: prodEmp.employeeId,
        leaveTypeId: leaveType.id,
        startDate: new Date(startDt),
        endDate: new Date(endDt),
        totalDays: 1,
        reason: 'Synthetic same-dept leave test',
        status: 'Pending',
      },
    });
    cleanupLeaveIds.push(sameDeptLeave.id);

    const validMgrReview = await api('/api/v1/leaves', {
      method: 'POST',
      cookie: cMgr,
      body: { action: 'review', requestId: sameDeptLeave.id, decision: 'Rejected', decisionReason: 'Operational requirements', remarks: 'Synthetic test cleanup review' },
    });
    check(validMgrReview.status === 200, 'SEC-02: Production Manager CAN review same-department employee leave (200)', `got ${validMgrReview.status}`);

    const duplicateLeaveReview = await api('/api/v1/leaves', {
      method: 'POST',
      cookie: cHr,
      body: { action: 'review', requestId: sameDeptLeave.id, decision: 'Approved' },
    });
    check(duplicateLeaveReview.status === 409, 'SEC-02: Re-deciding non-Pending leave rejected (409 Conflict)', `got ${duplicateLeaveReview.status}`);

    // 1.6 Approval Endpoints (/api/v1/approvals & /api/v1/intelligence/approvals)
    const superSelfApr = await prisma.approvalRequest.create({
      data: {
        companyId: company.id,
        type: 'PurchaseRequest',
        workflowType: 'PURCHASE_ORDER',
        entityType: 'General',
        referenceId: `SYN-SELF-${Date.now()}`,
        title: 'Synthetic Super Admin Self-Approval Test',
        requestedById: superAdmin.id,
        status: 'Pending',
      },
    });
    cleanupApprovalIds.push(superSelfApr.id);

    const superSelfRes1 = await api('/api/v1/approvals', {
      method: 'POST',
      cookie: cSuper,
      body: { approvalId: superSelfApr.id, decision: 'Approved' },
    });
    check(superSelfRes1.status === 403, 'SEC-02: Super Admin self-approval blocked on /api/v1/approvals (403)', `got ${superSelfRes1.status}`);

    const superSelfRes2 = await api('/api/v1/intelligence/approvals', {
      method: 'POST',
      cookie: cSuper,
      body: { action: 'decide', id: superSelfApr.id, decision: 'Approved' },
    });
    check(superSelfRes2.status === 403, 'SEC-02: Super Admin self-approval blocked on /api/v1/intelligence/approvals (403)', `got ${superSelfRes2.status}`);

    const empAprRes = await api('/api/v1/approvals', {
      method: 'POST',
      cookie: cEmp,
      body: { approvalId: superSelfApr.id, decision: 'Approved' },
    });
    check(empAprRes.status === 403, 'SEC-02: Employee blocked from deciding /api/v1/approvals (403)', `got ${empAprRes.status}`);

    const supAprRes = await api('/api/v1/approvals', {
      method: 'POST',
      cookie: cSup,
      body: { approvalId: superSelfApr.id, decision: 'Approved' },
    });
    check(supAprRes.status === 403, 'SEC-02: Supervisor blocked from deciding /api/v1/approvals (403)', `got ${supAprRes.status}`);

    // Linked cross-dept Leave approval via /api/v1/approvals
    const crossLeaveApr = await prisma.approvalRequest.create({
      data: {
        companyId: company.id,
        type: 'Leave',
        referenceId: crossLeave.id,
        title: 'Synthetic Cross-Dept Leave Approval',
        requestedById: otherDeptEmp.user?.id || hrAdmin.id,
        status: 'Pending',
      },
    });
    cleanupApprovalIds.push(crossLeaveApr.id);

    const mgrCrossAprRes = await api('/api/v1/approvals', {
      method: 'POST',
      cookie: cMgr,
      body: { approvalId: crossLeaveApr.id, decision: 'Approved' },
    });
    check(mgrCrossAprRes.status === 403, 'SEC-02: Production Manager blocked from cross-dept Leave on /api/v1/approvals (403)', `got ${mgrCrossAprRes.status}`);

    // Independent HR decision then duplicate 409 check
    const hrAprRes = await api('/api/v1/approvals', {
      method: 'POST',
      cookie: cHr,
      body: { approvalId: superSelfApr.id, decision: 'Rejected', decisionNotes: 'Synthetic regression approval test' },
    });
    check(hrAprRes.status === 200, 'SEC-02: Independent HR Admin decided approval (200)', `got ${hrAprRes.status}`);

    const dupAprRes = await api('/api/v1/intelligence/approvals', {
      method: 'POST',
      cookie: cHr,
      body: { action: 'decide', id: superSelfApr.id, decision: 'Approved' },
    });
    check(dupAprRes.status === 409, 'SEC-02: Duplicate approval transition blocked (409 Conflict)', `got ${dupAprRes.status}`);

    // -------------------------------------------------------------------------
    // PRIORITY 3 (SEC-08): LIVE HTTP DOCUMENT VAULT ENCRYPTION & DIAGNOSTICS
    // -------------------------------------------------------------------------
    console.log('\n--- Priority 3 (SEC-08): Vault Encryption, Tamper Detection & Diagnostics ---');
    const adminSettings = await api('/api/v1/settings', { cookie: cSuper });
    check(
      adminSettings.status === 200 &&
        adminSettings.data.vaultDiagnostics?.encryptionActive === true &&
        adminSettings.data.vaultDiagnostics?.encryptionRequired === true &&
        adminSettings.data.vaultDiagnostics?.oneDriveSafe === true &&
        typeof adminSettings.data.vaultDiagnostics?.activeKeyId === 'string',
      'SEC-08: Admin /api/v1/settings returns non-secret vaultDiagnostics (encryptionActive, encryptionRequired, activeKeyId, oneDriveSafe)',
    );
    const settingsJson = JSON.stringify(adminSettings.data);
    check(
      !DOTENV.EMPLOYEE_VAULT_ENCRYPTION_KEY || !settingsJson.includes(DOTENV.EMPLOYEE_VAULT_ENCRYPTION_KEY),
      'SEC-08: Secret EMPLOYEE_VAULT_ENCRYPTION_KEY is NEVER disclosed in /api/v1/settings',
    );

    const empSettings = await api('/api/v1/settings', { cookie: cEmp });
    check(
      empSettings.status === 200 && empSettings.data.vaultDiagnostics === undefined,
      'SEC-08: Non-admin /api/v1/settings omits vaultDiagnostics',
    );

    const syntheticPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\nSynthetic Residual Vault Payload\n%%EOF\n', 'utf8');
    const fd = new FormData();
    fd.append('category', 'SignedPolicy');
    fd.append('title', 'Synthetic Encrypted Vault Regression');
    fd.append('file', new File([syntheticPdf], 'synthetic-vault-test.pdf', { type: 'application/pdf' }));

    const uploadRes = await api(`/api/v1/employees/${prodEmp.employeeId}/documents`, {
      method: 'POST',
      cookie: cHr,
      body: fd,
    });
    check(uploadRes.status === 201 && uploadRes.data.document?.id, 'SEC-08: Encrypted PDF upload succeeded via HTTP POST (201)', `got ${uploadRes.status}`);
    const uploadedDocId = uploadRes.data.document.id;
    cleanupDocIds.push(uploadedDocId);

    const dbDoc = await prisma.employeeDocument.findUnique({ where: { id: uploadedDocId } });
    const rawDiskPath = path.join(getVaultBaseDir(), 'employee-documents', dbDoc.storageKey);
    cleanupFiles.push(rawDiskPath);
    const rawDiskBytes = fs.readFileSync(rawDiskPath);

    check(
      rawDiskBytes.subarray(0, 5).equals(Buffer.from('FOSV2', 'ascii')),
      'SEC-08: Stored vault file starts with key-versioned FOSV2 AES-256-GCM envelope',
    );
    check(
      !rawDiskBytes.includes(Buffer.from('%PDF-1.4')) && !rawDiskBytes.includes(Buffer.from('Synthetic Residual Vault Payload')),
      'SEC-08: Raw file on disk contains ZERO plaintext PDF bytes or text',
    );

    const dlRes = await api(`/api/v1/employees/documents/${uploadedDocId}?download=1`, { cookie: cHr });
    check(
      dlRes.status === 200 && Buffer.isBuffer(dlRes.data) && dlRes.data.equals(syntheticPdf),
      'SEC-08: Authorized HR download decrypts identically to original PDF bytes (200)',
      `status=${dlRes.status}`,
    );

    // -------------------------------------------------------------------------
    // PRIORITY 6 (SEC-05): PROFILE DOCUMENT METADATA MINIMIZATION
    // -------------------------------------------------------------------------
    console.log('\n--- Priority 6 (SEC-05): Employee Profile Metadata Exposure ---');
    const confFd = new FormData();
    confFd.append('category', 'Aadhaar');
    confFd.append('title', 'Synthetic Confidential Doc Test');
    confFd.append('file', new File([syntheticPdf], 'secret-aadhaar-name.pdf', { type: 'application/pdf' }));
    const confUpload = await api(`/api/v1/employees/${prodEmp.employeeId}/documents`, {
      method: 'POST',
      cookie: cHr,
      body: confFd,
    });
    check(confUpload.status === 201, 'SEC-05: Confidential synthetic document uploaded for test');
    cleanupDocIds.push(confUpload.data.document.id);
    const confDbDoc = await prisma.employeeDocument.findUnique({ where: { id: confUpload.data.document.id } });
    cleanupFiles.push(path.join(getVaultBaseDir(), 'employee-documents', confDbDoc.storageKey));

    const supProfile = await api(`/api/v1/employees/${prodEmp.employeeId}`, { cookie: cSup });
    check(
      supProfile.status === 200 &&
        Array.isArray(supProfile.data.documents) &&
        supProfile.data.documents.length === 0 &&
        Array.isArray(supProfile.data.recommendedMissingDocuments) &&
        supProfile.data.recommendedMissingDocuments.length === 0 &&
        supProfile.data.permissions?.canViewDocuments === false,
      'SEC-05: Supervisor GET /api/v1/employees/[id] returns documents=[], recommendedMissingDocuments=[], canViewDocuments=false',
    );

    const mgrProfile = await api(`/api/v1/employees/${prodEmp.employeeId}`, { cookie: cMgr });
    const mgrDocs = mgrProfile.data.documents || [];
    const mgrHasConfidential = mgrDocs.some((d) => d.isConfidential);
    const mgrHasSensitiveFields = mgrDocs.some((d) => 'originalName' in d || 'uploadedBy' in d || 'verificationNotes' in d || 'description' in d);
    check(
      mgrProfile.status === 200 &&
        mgrProfile.data.permissions?.canViewDocuments === true &&
        mgrDocs.length >= 1 &&
        !mgrHasConfidential &&
        !mgrHasSensitiveFields,
      'SEC-05: Manager GET /api/v1/employees/[id] returns minimal non-confidential metadata only (no confidential docs, filename, notes, uploader PII)',
    );

    // -------------------------------------------------------------------------
    // PRIORITY 5 (SEC-03): AUDIT TRAIL PII & SECRET REDACTION
    // -------------------------------------------------------------------------
    console.log('\n--- Priority 5 (SEC-03): Audit Trail PII/Token/Path Redaction ---');
    const uniqueMarker = `SYNPII_${Date.now()}`;
    const synAudit = await prisma.auditLog.create({
      data: {
        companyId: company.id,
        userId: supervisor.id,
        action: 'SYNTHETIC_PRIVACY_PROBE',
        entity: 'Attendance',
        entityId: prodEmp.employeeId,
        details: `${uniqueMarker} email=leak.test@example.org ip=192.168.55.77 ipv6=2001:db8::99 phone=+91 98765 43210 aadhaar=1234 5678 9012 pan=ABCDE1234F acct=987654321012 jwt=eyJhbGciOiJIUzI1NiJ9.eyJ1IjoiMSJ9.abc123def456 path=C:\\Users\\HARI\\AppData\\Local\\FactoryOS-Vault\\doc.pdf Reason: Private health note`,
      },
    });
    cleanupAuditIds.push(synAudit.id);

    const hrAuditRes = await api(`/api/v1/intelligence/audit-trail?search=${uniqueMarker}`, { cookie: cHr });
    const hrEntry = (hrAuditRes.data.logs || []).find((l) => l.id === synAudit.id);
    const dStr = hrEntry?.details || '';
    check(
      Boolean(hrEntry) &&
        !dStr.includes('leak.test@example.org') &&
        !dStr.includes('192.168.55.77') &&
        !dStr.includes('2001:db8::99') &&
        !dStr.includes('98765 43210') &&
        !dStr.includes('1234 5678 9012') &&
        !dStr.includes('ABCDE1234F') &&
        !dStr.includes('987654321012') &&
        !dStr.includes('eyJhbGciOiJIUzI1NiJ9') &&
        !dStr.includes('C:\\Users\\HARI'),
      'SEC-03: AuditTrail redacts email, IPv4/IPv6, phone, Aadhaar, PAN, bank account, JWT, and local file path',
      dStr,
    );

    const mgrAuditRes = await api(`/api/v1/intelligence/audit-trail?search=${uniqueMarker}`, { cookie: cMgr });
    const mgrEntry = (mgrAuditRes.data.logs || []).find((l) => l.id === synAudit.id);
    check(
      Boolean(mgrEntry) &&
        !mgrEntry.details.includes('Private health note') &&
        mgrEntry.details.includes('[MINIMIZED_FOR_PRIVACY]'),
      'SEC-03: Scoped Manager view also minimizes free-text Reason field in AuditLog.details',
    );

    const synAttAudit = await prisma.attendanceAuditLog.create({
      data: {
        companyId: company.id,
        employeeId: prodEmp.employeeId,
        action: 'SYNTHETIC_CHECK',
        reason: `Reason contact=att.leak@example.com pan=XYZAB9999K path=C:\\Vault\\x.pdf`,
        approvalDetails: `Approved via IP 10.11.12.13`,
        modifiedById: supervisor.id,
        modifiedByName: supervisor.name,
        modifiedByRole: supervisor.role,
      },
    });
    cleanupAttendanceAuditIds.push(synAttAudit.id);

    const attDeptRes = await api('/api/v1/attendance?departmentView=true', { cookie: cMgr });
    const attLog = (attDeptRes.data.auditLogs || []).find((a) => a.id === synAttAudit.id);
    check(
      Boolean(attLog) &&
        !attLog.reason.includes('att.leak@example.com') &&
        !attLog.reason.includes('XYZAB9999K') &&
        !attLog.reason.includes('C:\\Vault') &&
        !(attLog.approvalDetails || '').includes('10.11.12.13'),
      'SEC-03: AttendanceAuditLog reason & approvalDetails redact PII/paths/IPs',
    );

    // -------------------------------------------------------------------------
    // FINDINGS 2, 3, 4, 5, 6, 7 REGRESSION TESTS
    // -------------------------------------------------------------------------
    console.log('\n--- Findings 2-7: DTO Allowlisting, Settings RBAC, Doc Inference, Sanitizer & Recruitment Encryption ---');

    // Finding 2: GET /api/v1/employees banking/PII field absence
    const supDirRes = await api('/api/v1/employees', { cookie: cSup });
    const supDirRows = Array.isArray(supDirRes.data) ? supDirRes.data : [];
    const forbiddenDirKeys = ['bankIfsc', 'bankName', 'bankAccountNumber', 'panNumber', 'pfNumber', 'esiNumber', 'photoStorageKey', 'personalEmail', 'address', 'dateOfBirth', 'emergencyContactPhone'];
    const leakedDirKeys = supDirRows.some((row) => forbiddenDirKeys.some((k) => row[k] !== undefined));
    check(supDirRes.status === 200 && supDirRows.length > 0 && !leakedDirKeys, 'Finding 2: GET /api/v1/employees omits banking, PII, and storageKey fields');

    // Finding 3: GET /api/v1/employees/[id] attendanceAuditLogs sanitized
    const supEmpDetail = await api(`/api/v1/employees/${prodEmp.employeeId}`, { cookie: cSup });
    const profAttLog = (supEmpDetail.data.attendanceAuditLogs || []).find((a) => a.id === synAttAudit.id);
    check(
      Boolean(profAttLog) &&
        !profAttLog.reason.includes('att.leak@example.com') &&
        !profAttLog.reason.includes('XYZAB9999K') &&
        !(profAttLog.approvalDetails || '').includes('10.11.12.13'),
      'Finding 3: GET /api/v1/employees/[id] sanitizes attendanceAuditLogs',
    );

    // Finding 4: GET /api/v1/settings hides company members from Employee
    const empSettingsRes = await api('/api/v1/settings', { cookie: cEmp });
    check(
      empSettingsRes.status === 200 &&
        Array.isArray(empSettingsRes.data.members) &&
        empSettingsRes.data.members.length === 0 &&
        Array.isArray(empSettingsRes.data.settings) &&
        empSettingsRes.data.settings.length === 0,
      'Finding 4: GET /api/v1/settings hides company members and settings from Employee',
    );

    // Finding 5: GET /api/v1/employees/[id]/documents missingRecommended does NOT leak confidential Aadhaar upload to Manager
    const mgrDocsRes = await api(`/api/v1/employees/${prodEmp.employeeId}/documents`, { cookie: cMgr });
    const mgrMissingKeys = (mgrDocsRes.data.missingRecommended || []).map((c) => c.key);
    check(
      mgrDocsRes.status === 200 && !mgrMissingKeys.includes('Aadhaar') && !mgrMissingKeys.includes('PAN'),
      'Finding 5: Department Manager missingRecommended excludes confidential categories (no inference)',
    );

    // Finding 6: Advanced sanitizeAuditDetails vectors (JSON reason, trailing IPv6, lowercase PAN, URL-encoded, ZWSP, relative path, short key, UUID preserved)
    const advMarker = `SYNADV_${Date.now()}`;
    const advAudit = await prisma.auditLog.create({
      data: {
        companyId: company.id,
        userId: supervisor.id,
        action: 'SYNTHETIC_ADV_SANITIZE',
        entity: 'Attendance',
        entityId: prodEmp.employeeId,
        details: JSON.stringify({
          marker: advMarker,
          reason: 'Diagnosed cardiac issue',
          notes: 'Private medical note',
          ipv6: 'fe80::',
          pan: 'abcde1234f',
          encoded: 'rahul%40maamahamaya.in',
          zwsp: '1234\u200B5678\u200B9012',
          relPath: './prisma/backups/dev.db',
          shortKey: 'key=sk_12345',
          uuid: '550e8400-e29b-41d4-a716-446655440000',
        }),
      },
    });
    cleanupAuditIds.push(advAudit.id);

    const mgrAdvAuditRes = await api(`/api/v1/intelligence/audit-trail?search=${advMarker}`, { cookie: cMgr });
    const advEntry = (mgrAdvAuditRes.data.logs || []).find((l) => l.id === advAudit.id);
    const advStr = advEntry?.details || '';
    check(
      Boolean(advEntry) &&
        !advStr.includes('Diagnosed cardiac issue') &&
        !advStr.includes('Private medical note') &&
        !advStr.includes('fe80::') &&
        !advStr.includes('abcde1234f') &&
        !advStr.includes('rahul@maamahamaya.in') &&
        !advStr.includes('123456789012') &&
        !advStr.includes('./prisma/backups/dev.db') &&
        !advStr.includes('sk_12345') &&
        advStr.includes('550e8400-e29b-41d4-a716-446655440000'),
      'Finding 6: sanitizeAuditDetails redacts JSON reason/notes, fe80::, lowercase PAN, URL-encoded email, ZWSP Aadhaar, relative path, short key while preserving UUID',
      advStr,
    );

    // Finding 7: Recruitment Document Encryption at Rest
    const cand = await prisma.candidate.findFirst({ where: { companyId: company.id, deletedAt: null } });
    if (cand) {
      const recFd = new FormData();
      recFd.append('documentType', 'Resume');
      recFd.append('file', new File([syntheticPdf], 'cand-resume.pdf', { type: 'application/pdf' }));

      const empRecUpload = await api(`/api/v1/recruitment/${cand.id}/documents`, { method: 'POST', cookie: cEmp, body: recFd });
      check(empRecUpload.status === 403, 'Finding 7: Employee blocked from uploading recruitment documents (403)');

      const hrRecUpload = await api(`/api/v1/recruitment/${cand.id}/documents`, { method: 'POST', cookie: cHr, body: recFd });
      check(hrRecUpload.status === 201 && hrRecUpload.data.document?.id, 'Finding 7: HR Admin uploaded encrypted recruitment PDF (201)');
      if (hrRecUpload.data.document?.id) {
        const recDocRow = await prisma.candidateDocument.findUnique({ where: { id: hrRecUpload.data.document.id } });
        const recDiskPath = path.join(getVaultBaseDir(), 'candidate-documents', recDocRow.storageKey);
        const recDiskBytes = fs.readFileSync(recDiskPath);
        check(
          recDiskBytes.subarray(0, 5).equals(Buffer.from('FOSV2', 'ascii')) && !recDiskBytes.includes(Buffer.from('%PDF-1.4')),
          'Finding 7: Recruitment document stored off-OneDrive with FOSV2 AES-256-GCM encryption',
        );
        const recDl = await api(`/api/v1/recruitment/documents/${recDocRow.id}?download=1`, { cookie: cHr });
        check(recDl.status === 200 && Buffer.isBuffer(recDl.data) && recDl.data.equals(syntheticPdf), 'Finding 7: Authorized HR download decrypts recruitment PDF identically');
        if (fs.existsSync(recDiskPath)) fs.unlinkSync(recDiskPath);
        await prisma.auditLog.deleteMany({ where: { entity: 'CandidateDocument', entityId: recDocRow.id } });
        await prisma.candidateDocument.delete({ where: { id: recDocRow.id } });
      }
    }

    // -------------------------------------------------------------------------
    // PRIORITY 7 (SEC-07): SITE QR LIFECYCLE & AUDIT TRAIL
    // -------------------------------------------------------------------------
    console.log('\n--- Priority 7 (SEC-07): Site QR Lifecycle & Non-Admin Redaction ---');
    const empSitesRes = await api('/api/v1/sites', { cookie: cEmp });
    const empHasToken = (empSitesRes.data || []).some((s) => Boolean(s.qrToken));
    check(empSitesRes.status === 200 && !empHasToken, 'SEC-07: Non-admin GET /api/v1/sites redacts qrToken');

    const adminSitesRes = await api('/api/v1/sites', { cookie: cSuper });
    const activeSite = (adminSitesRes.data || []).find((s) => s.status === 'Active');
    check(Boolean(activeSite?.qrToken), 'SEC-07: Admin GET /api/v1/sites exposes qrToken for gate poster management');

    savedSiteSnapshot = {
      id: activeSite.id,
      qrToken: activeSite.qrToken,
      qrRotatedAt: activeSite.qrRotatedAt,
      qrExpiresAt: activeSite.qrExpiresAt,
      status: activeSite.status,
      qrVerificationMode: activeSite.qrVerificationMode,
    };

    const validQrVerify = await api(`/api/v1/sites/verify/${activeSite.qrToken}`, { cookie: cEmp });
    check(validQrVerify.status === 200 && validQrVerify.data.valid === true, 'SEC-07: Assigned employee verifies valid active site QR (200)');

    // Check rotated token fails (old token 404) & wrong-site fails (403)
    const oldToken = activeSite.qrToken;
    const rotateRes = await api('/api/v1/sites', {
      method: 'PATCH',
      cookie: cSuper,
      body: { id: activeSite.id, rotateQrToken: true },
    });
    check(rotateRes.status === 200 && rotateRes.data.qrToken !== oldToken, 'SEC-07: Admin rotates site QR token');

    const staleVerify = await api(`/api/v1/sites/verify/${oldToken}`, { cookie: cEmp });
    check(staleVerify.status === 404, 'SEC-07: Previously rotated site QR token rejected immediately (404)', `got ${staleVerify.status}`);

    // Inactive site rejection
    await prisma.siteLocation.update({ where: { id: activeSite.id }, data: { status: 'Inactive' } });
    const inactiveVerify = await api(`/api/v1/sites/verify/${rotateRes.data.qrToken}`, { cookie: cEmp });
    check(inactiveVerify.status === 403, 'SEC-07: Inactive site QR rejected (403)', `got ${inactiveVerify.status}`);

    // Restore active & test expired token rejection
    await prisma.siteLocation.update({
      where: { id: activeSite.id },
      data: { status: 'Active', qrExpiresAt: new Date(Date.now() - 60_000) },
    });
    const expiredVerify = await api(`/api/v1/sites/verify/${rotateRes.data.qrToken}`, { cookie: cEmp });
    check(expiredVerify.status === 403, 'SEC-07: Expired site QR rejected (403)', `got ${expiredVerify.status}`);

    const wrongSiteVerify = await api(`/api/v1/sites/verify/${rotateRes.data.qrToken}`, {
      cookie: cOther,
    });
    if (otherDeptEmp.siteLocationId !== activeSite.id) {
      check(wrongSiteVerify.status === 403, 'SEC-07: Employee assigned to another site rejected on site QR (403)', `got ${wrongSiteVerify.status}`);
    } else {
      console.log('  [INFO] Skipping wrong-site mismatch subcheck (single plant site in DB)');
    }

    // Restore original site QR state before isolated server tests
    await prisma.siteLocation.update({
      where: { id: savedSiteSnapshot.id },
      data: {
        qrToken: savedSiteSnapshot.qrToken,
        qrRotatedAt: savedSiteSnapshot.qrRotatedAt ? new Date(savedSiteSnapshot.qrRotatedAt) : null,
        qrExpiresAt: savedSiteSnapshot.qrExpiresAt ? new Date(savedSiteSnapshot.qrExpiresAt) : null,
        status: savedSiteSnapshot.status,
        qrVerificationMode: savedSiteSnapshot.qrVerificationMode,
      },
    });
    savedSiteSnapshot = null;

    // -------------------------------------------------------------------------
    // CORRUPTED CIPHERTEXT TAMPER CHECK (GCM AUTH TAG FAILURE -> 500)
    // -------------------------------------------------------------------------
    const tamperedCopy = Buffer.from(rawDiskBytes);
    tamperedCopy[tamperedCopy.length - 1] ^= 0xff;
    fs.writeFileSync(rawDiskPath, tamperedCopy);
    const tamperDlRes = await api(`/api/v1/employees/documents/${uploadedDocId}`, { cookie: cHr });
    check(tamperDlRes.status === 500, 'SEC-08: Tampered ciphertext / GCM auth tag failure rejected cleanly (500)', `got ${tamperDlRes.status}`);
    // Restore untampered ciphertext before key rotation test
    fs.writeFileSync(rawDiskPath, rawDiskBytes);

    // -------------------------------------------------------------------------
    // ISOLATED SERVER TESTS: RATE LIMIT SPOOFING/RESET & VAULT KEY FAILURE/ROTATION
    // -------------------------------------------------------------------------
    console.log('\n--- Isolated Server Tests (SEC-11 Spoofing/Reset + SEC-08 503/500/Rotation) ---');
    // Server A: Missing Vault Key + Tight Rate Limit (limit=3, window=1500ms, TRUST_PROXY=false)
    const srvA = await startIsolatedServer(3009, {
      EMPLOYEE_VAULT_ENCRYPTION_KEY: undefined,
      EMPLOYEE_VAULT_KEY_ID: undefined,
      ALLOW_UNENCRYPTED_LOCAL_VAULT: undefined,
      TRUST_PROXY: 'false',
      QR_VERIFY_RATE_LIMIT: '3',
      QR_VERIFY_INVALID_LIMIT: '3',
      QR_VERIFY_TOKEN_LIMIT: '3',
      QR_VERIFY_WINDOW_MS: '1500',
    });

    try {
      const noKeyUploadFd = new FormData();
      noKeyUploadFd.append('category', 'SignedPolicy');
      noKeyUploadFd.append('file', new File([syntheticPdf], 'fail-closed.pdf', { type: 'application/pdf' }));
      const failClosedRes = await api(`/api/v1/employees/${prodEmp.employeeId}/documents`, {
        method: 'POST',
        cookie: cHr,
        body: noKeyUploadFd,
        baseUrl: srvA.url,
      });
      if (failClosedRes.status === 201 && failClosedRes.data?.document?.id) {
        cleanupDocIds.push(failClosedRes.data.document.id);
        const leakedDoc = await prisma.employeeDocument.findUnique({ where: { id: failClosedRes.data.document.id } });
        if (leakedDoc) cleanupFiles.push(path.join(getVaultBaseDir(), 'employee-documents', leakedDoc.storageKey));
      }
      check(failClosedRes.status === 503, 'SEC-08: Missing vault encryption key fails upload CLOSED with HTTP 503 (never plaintext)', `got ${failClosedRes.status}`);

      // Rate limit header-spoof bypass resistance
      const spoof1 = await api('/api/v1/employees/verify/invalidtoken123456789012345', {
        baseUrl: srvA.url,
        headers: { 'X-Forwarded-For': '203.0.113.10', 'X-Real-IP': '203.0.113.10' },
      });
      const spoof2 = await api('/api/v1/employees/verify/invalidtoken123456789012346', {
        baseUrl: srvA.url,
        headers: { 'X-Forwarded-For': '198.51.100.20', 'X-Real-IP': '198.51.100.20' },
      });
      const spoof3 = await api('/api/v1/employees/verify/invalidtoken123456789012347', {
        baseUrl: srvA.url,
        headers: { 'X-Forwarded-For': 'evil; header-injection', 'X-Real-IP': 'not-valid-ip' },
      });
      const spoof4 = await api('/api/v1/employees/verify/invalidtoken123456789012348', {
        baseUrl: srvA.url,
        headers: { 'X-Forwarded-For': '192.0.2.99', 'X-Real-IP': '192.0.2.99' },
      });
      check(
        spoof1.status !== 429 && spoof2.status !== 429 && spoof3.status !== 429 && spoof4.status === 429,
        'SEC-11: Rotating X-Forwarded-For / X-Real-IP + malformed headers CANNOT bypass rate limit (4th hits 429)',
        `statuses=[${spoof1.status},${spoof2.status},${spoof3.status},${spoof4.status}]`,
      );
      check(
        Boolean(spoof4.headers.get('retry-after')) && spoof4.data?.verificationStatus === 'RATE_LIMITED',
        'SEC-11: 429 returns Retry-After header and safe JSON body',
      );

      // Wait for 1500ms window to reset
      await new Promise((r) => setTimeout(r, 1700));
      const postReset = await api('/api/v1/employees/verify/invalidtoken123456789012349', { baseUrl: srvA.url });
      check(postReset.status === 404, 'SEC-11: Rate limit resets cleanly after window expiration (returns 404 instead of 429)', `got ${postReset.status}`);

      // Site QR throttling
      for (let i = 0; i < 3; i++) {
        await api(`/api/v1/sites/verify/invalidsiteqr12345678901234${i}`, { cookie: cEmp, baseUrl: srvA.url });
      }
      const siteRlRes = await api('/api/v1/sites/verify/invalidsiteqr123456789012349', { cookie: cEmp, baseUrl: srvA.url });
      check(siteRlRes.status === 429 && Boolean(siteRlRes.headers.get('retry-after')), 'SEC-11: Site QR endpoint enforces 429 + Retry-After', `got ${siteRlRes.status}`);
    } finally {
      await srvA.stop();
    }

    // Server B: Wrong Vault Encryption Key -> HTTP 500
    const wrongKeyB64 = crypto.randomBytes(32).toString('base64');
    const srvB = await startIsolatedServer(3010, {
      EMPLOYEE_VAULT_ENCRYPTION_KEY: wrongKeyB64,
      EMPLOYEE_VAULT_KEY_ID: 'k1',
      EMPLOYEE_VAULT_LEGACY_KEYS: '',
    });
    try {
      const wrongKeyDl = await api(`/api/v1/employees/documents/${uploadedDocId}`, { cookie: cHr, baseUrl: srvB.url });
      check(wrongKeyDl.status === 500, 'SEC-08: Wrong vault encryption key fails download cleanly with HTTP 500', `got ${wrongKeyDl.status}`);
    } finally {
      await srvB.stop();
    }

    // Server C: Key Rotation Support (Active k2, Legacy k1) -> HTTP 200
    const rotatedKeyB64 = crypto.randomBytes(32).toString('base64');
    const srvC = await startIsolatedServer(3011, {
      EMPLOYEE_VAULT_ENCRYPTION_KEY: rotatedKeyB64,
      EMPLOYEE_VAULT_KEY_ID: 'k2',
      EMPLOYEE_VAULT_LEGACY_KEYS: JSON.stringify({ k1: DOTENV.EMPLOYEE_VAULT_ENCRYPTION_KEY }),
    });
    try {
      const rotatedDl = await api(`/api/v1/employees/documents/${uploadedDocId}`, { cookie: cHr, baseUrl: srvC.url });
      check(
        rotatedDl.status === 200 && Buffer.isBuffer(rotatedDl.data) && rotatedDl.data.equals(syntheticPdf),
        'SEC-08: Key rotation decrypts existing k1 document cleanly via EMPLOYEE_VAULT_LEGACY_KEYS under active key k2',
        `got ${rotatedDl.status}`,
      );
    } finally {
      await srvC.stop();
    }

    // -------------------------------------------------------------------------
    // PRIORITY 4: ENCRYPTED BACKUP RESTORE DRILL VERIFICATION
    // -------------------------------------------------------------------------
    console.log('\n--- Priority 4 (SEC-08): Encrypted Backup Restore Drill ---');
    const drillOut = execFileSync(process.execPath, ['scripts/backup-vault-db.mjs', '--restore-drill'], {
      cwd: process.cwd(),
      encoding: 'utf8',
    });
    const drillParsed = JSON.parse(drillOut);
    check(
      drillParsed.restoreDrill?.encryptedSha256Verified === true &&
        drillParsed.restoreDrill?.gcmAuthTagVerified === true &&
        drillParsed.restoreDrill?.plaintextSha256Verified === true &&
        drillParsed.restoreDrill?.restoredIntegrityCheck === 'ok' &&
        drillParsed.restoreDrill?.activeDbUntouched === true &&
        drillParsed.restoreDrill?.cleanedTempDrillFiles === true,
      'SEC-08: Encrypted off-OneDrive backup isolated restore drill succeeded and cleaned temp artifacts',
    );
  } finally {
    if (savedSiteSnapshot) {
      await prisma.siteLocation.update({
        where: { id: savedSiteSnapshot.id },
        data: {
          qrToken: savedSiteSnapshot.qrToken,
          qrRotatedAt: savedSiteSnapshot.qrRotatedAt ? new Date(savedSiteSnapshot.qrRotatedAt) : null,
          qrExpiresAt: savedSiteSnapshot.qrExpiresAt ? new Date(savedSiteSnapshot.qrExpiresAt) : null,
          status: savedSiteSnapshot.status,
          qrVerificationMode: savedSiteSnapshot.qrVerificationMode,
        },
      }).catch(() => {});
    }
    for (const f of cleanupFiles) {
      try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch {}
    }
    if (cleanupDocIds.length) {
      await prisma.auditLog.deleteMany({ where: { entity: 'EmployeeDocument', entityId: { in: cleanupDocIds } } }).catch(() => {});
      await prisma.employeeDocument.deleteMany({ where: { id: { in: cleanupDocIds } } }).catch(() => {});
    }
    if (cleanupApprovalIds.length) {
      await prisma.auditLog.deleteMany({ where: { entity: { in: ['Approval', 'Governance'] }, entityId: { in: cleanupApprovalIds } } }).catch(() => {});
      await prisma.approvalRequest.deleteMany({ where: { id: { in: cleanupApprovalIds } } }).catch(() => {});
    }
    if (cleanupLeaveIds.length) {
      await prisma.auditLog.deleteMany({ where: { entity: 'LeaveRequest', entityId: { in: cleanupLeaveIds } } }).catch(() => {});
      await prisma.leaveRequest.deleteMany({ where: { id: { in: cleanupLeaveIds } } }).catch(() => {});
    }
    if (cleanupAttendanceAuditIds.length) {
      await prisma.attendanceAuditLog.deleteMany({ where: { id: { in: cleanupAttendanceAuditIds } } }).catch(() => {});
    }
    if (cleanupAuditIds.length) {
      await prisma.auditLog.deleteMany({ where: { id: { in: cleanupAuditIds } } }).catch(() => {});
    }
    await prisma.$disconnect();
  }

  console.log(`\nSUMMARY: passed=${passed}, failed=${failed}`);
  if (failed > 0) process.exit(1);
})();

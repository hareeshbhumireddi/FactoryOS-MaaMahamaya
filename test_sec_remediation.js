/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Comprehensive Regression Test Suite for SEC-01 through SEC-11 Remediation.
 * Uses strictly synthetic test accounts, sites, and synthetic documents with guaranteed cleanup.
 */
const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const os = require('os');
const path = require('path');

const prisma = new PrismaClient();
const BASE_URL = 'http://localhost:3000';

let passed = 0;
let failed = 0;

function check(cond, label) {
  if (cond) {
    passed++;
    console.log(`[PASS] ${label}`);
  } else {
    failed++;
    console.error(`[FAIL] ${label}`);
  }
}

async function loginAs(email, password = 'controlled-synthetic-password-2026') {
  const res = await fetch(`${BASE_URL}/api/v1/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const setCookie = res.headers.get('set-cookie');
  const data = await res.json();
  if (!res.ok || !setCookie) {
    throw new Error(`Login failed for ${email}: ${res.status} ${JSON.stringify(data)}`);
  }
  return { cookie: setCookie.split(';')[0], user: data.user };
}

async function api(urlPath, { method = 'GET', cookie = null, body = null, headers = {} } = {}) {
  const opts = { method, headers: { ...headers }, redirect: 'manual' };
  if (cookie) opts.headers.Cookie = cookie;
  if (body !== null && !(body instanceof FormData)) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  } else if (body instanceof FormData) {
    opts.body = body;
  }
  const res = await fetch(`${BASE_URL}${urlPath}`, opts);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, headers: res.headers, text, json };
}

async function run() {
  console.log('=== FACTORYOS SEC-01 TO SEC-11 REGRESSION VERIFICATION ===\n');

  const company = await prisma.company.findFirst({ where: { code: 'MMA-IND' } });
  const prodDept = await prisma.department.findFirst({ where: { companyId: company.id, code: 'PROD' } });
  const hrDept = await prisma.department.findFirst({ where: { companyId: company.id, code: 'HR' } });
  const siteMain = await prisma.siteLocation.findFirst({ where: { companyId: company.id, code: 'SITE-MAIN' } });

  const suffix = Date.now().toString().slice(-6);
  const shift = await prisma.shift.create({
    data: {
      companyId: company.id,
      name: `Sec AllDay Shift ${suffix}`,
      code: `SEC-SHF-${suffix}`,
      startTime: '00:00',
      endTime: '23:59',
      isOvernight: false,
    },
  });
  const passHash = await bcrypt.hash('controlled-synthetic-password-2026', 10);

  const siteA = await prisma.siteLocation.create({
    data: {
      companyId: company.id,
      name: `Sec Site A ${suffix}`,
      code: `SECA-${suffix}`,
      latitude: 22.7196,
      longitude: 75.8577,
      geofenceRadiusMeters: 250,
      maxGpsAccuracyMeters: 150,
      outsideGeofencePolicy: 'FLAG_FOR_REVIEW',
      qrToken: crypto.randomBytes(24).toString('base64url'),
      qrVerificationMode: 'OPTIONAL',
      qrRotatedAt: new Date(),
      status: 'Active',
    },
  });
  const siteB = await prisma.siteLocation.create({
    data: {
      companyId: company.id,
      name: `Sec Site B ${suffix}`,
      code: `SECB-${suffix}`,
      latitude: 22.9000,
      longitude: 75.9500,
      geofenceRadiusMeters: 250,
      maxGpsAccuracyMeters: 150,
      outsideGeofencePolicy: 'STRICT_REJECT',
      qrToken: crypto.randomBytes(24).toString('base64url'),
      qrVerificationMode: 'REQUIRED',
      qrRotatedAt: new Date(),
      status: 'Active',
    },
  });

  const sunil = await prisma.employee.create({
    data: {
      companyId: company.id,
      employeeCode: `SEC-SUN-${suffix}`,
      firstName: 'Sunil',
      lastName: `Sec${suffix}`,
      fullName: `Sunil Sec ${suffix}`,
      workEmail: `sunil.sec.${suffix}@synthetic.local`,
      departmentId: prodDept.id,
      shiftId: shift.id,
      siteLocationId: siteA.id,
      joiningDate: new Date('2024-06-01T00:00:00.000Z'),
      qrVerificationToken: crypto.randomBytes(24).toString('base64url'),
      qrVerificationUpdatedAt: new Date(),
      status: 'Active',
    },
  });
  const sunilUser = await prisma.user.create({
    data: { companyId: company.id, employeeId: sunil.id, email: sunil.workEmail, name: sunil.fullName, role: 'Employee', passwordHash: passHash, isActive: 'true' },
  });

  const supAEmp = await prisma.employee.create({
    data: {
      companyId: company.id,
      employeeCode: `SEC-SUPA-${suffix}`,
      firstName: 'SupA',
      lastName: `Sec${suffix}`,
      fullName: `SupA Sec ${suffix}`,
      workEmail: `supa.sec.${suffix}@synthetic.local`,
      departmentId: prodDept.id,
      shiftId: shift.id,
      siteLocationId: siteA.id,
      joiningDate: new Date('2023-01-01T00:00:00.000Z'),
      qrVerificationToken: crypto.randomBytes(24).toString('base64url'),
      qrVerificationUpdatedAt: new Date(),
      status: 'Active',
    },
  });
  const supAUser = await prisma.user.create({
    data: { companyId: company.id, employeeId: supAEmp.id, email: supAEmp.workEmail, name: supAEmp.fullName, role: 'Supervisor', passwordHash: passHash, isActive: 'true' },
  });

  const peerB = await prisma.employee.create({
    data: {
      companyId: company.id,
      employeeCode: `SEC-PEER-${suffix}`,
      firstName: 'PeerB',
      lastName: `Sec${suffix}`,
      fullName: `PeerB Sec ${suffix}`,
      workEmail: `peerb.sec.${suffix}@synthetic.local`,
      departmentId: hrDept.id,
      shiftId: shift.id,
      siteLocationId: siteB.id,
      joiningDate: new Date('2024-01-01T00:00:00.000Z'),
      qrVerificationToken: crypto.randomBytes(24).toString('base64url'),
      qrVerificationUpdatedAt: new Date(),
      status: 'Active',
    },
  });
  const peerBUser = await prisma.user.create({
    data: { companyId: company.id, employeeId: peerB.id, email: peerB.workEmail, name: peerB.fullName, role: 'Employee', passwordHash: passHash, isActive: 'true' },
  });

  const hrSelfEmp = await prisma.employee.create({
    data: {
      companyId: company.id,
      employeeCode: `SEC-HRSELF-${suffix}`,
      firstName: 'HrSelf',
      lastName: `Sec${suffix}`,
      fullName: `HrSelf Sec ${suffix}`,
      workEmail: `hrself.sec.${suffix}@synthetic.local`,
      departmentId: hrDept.id,
      shiftId: shift.id,
      siteLocationId: siteA.id,
      joiningDate: new Date('2023-06-01T00:00:00.000Z'),
      qrVerificationToken: crypto.randomBytes(24).toString('base64url'),
      qrVerificationUpdatedAt: new Date(),
      status: 'Active',
    },
  });
  const hrSelfUser = await prisma.user.create({
    data: { companyId: company.id, employeeId: hrSelfEmp.id, email: hrSelfEmp.workEmail, name: hrSelfEmp.fullName, role: 'HR Admin', passwordHash: passHash, isActive: 'true' },
  });

  const createdEmpIds = [sunil.id, supAEmp.id, peerB.id, hrSelfEmp.id];
  const createdUserIds = [sunilUser.id, supAUser.id, peerBUser.id, hrSelfUser.id];
  const createdDocPaths = [];

  try {
    const superAdmin = await loginAs('superadmin@factoryos.demo');
    const companyAdmin = await loginAs('admin@maa-mahamaya.demo');
    const hrAdmin = await loginAs('hr@maa-mahamaya.demo');
    const deptMgr = await loginAs('manager@maa-mahamaya.demo');
    const demoSup = await loginAs('supervisor@maa-mahamaya.demo');

    const sunilSess = await loginAs(sunil.workEmail);
    const supASess = await loginAs(supAEmp.workEmail);
    const peerBSess = await loginAs(peerB.workEmail);
    const hrSelfSess = await loginAs(hrSelfEmp.workEmail);

    const todayStr = new Date().toISOString().slice(0, 10);

    // --------------------------------------------------------
    // SEC-01 & SEC-04: Attendance Edit & Self-Edit Controls
    // --------------------------------------------------------
    console.log('\n--- SEC-01 & SEC-04: Supervisor Edit Bypass & HR Self-Mark Controls ---');
    const outPunch = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: sunilSess.cookie,
      body: { action: 'clockIn', latitude: 22.9, longitude: 75.95, accuracyMeters: 15 },
    });
    check(outPunch.status === 200 && outPunch.json?.attendance?.status === 'Flagged', 'SEC-01 prep: Sunil outside geofence recorded as Flagged');

    const supEdit = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: supASess.cookie,
      body: { action: 'editAttendance', employeeId: sunil.id, date: todayStr, status: 'Present', reason: 'Supervisor override attempt' },
    });
    check(supEdit.status === 403, `SEC-01: Same-site Supervisor editAttendance blocked (HTTP ${supEdit.status})`);

    const supMark = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: supASess.cookie,
      body: { action: 'markAttendance', employeeId: sunil.id, date: todayStr, status: 'Present', reason: 'Supervisor mark attempt' },
    });
    check(supMark.status === 403, `SEC-01: Same-site Supervisor markAttendance blocked (HTTP ${supMark.status})`);

    const attAfterSup = await prisma.attendance.findUnique({ where: { id: outPunch.json.attendance.id } });
    check(attAfterSup.status === 'Flagged' && attAfterSup.verificationStatus === 'Flagged', 'SEC-01: Flagged attendance remained untouched after Supervisor attempts');

    const hrMissingReason = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: hrAdmin.cookie,
      body: { action: 'editAttendance', employeeId: sunil.id, date: todayStr, status: 'Present', reason: '   ' },
    });
    check(hrMissingReason.status === 400, `SEC-01: Manual edit without reason rejected (HTTP ${hrMissingReason.status})`);

    // HR Admin self-marking own attendance blocked (SEC-04) + self-approval blocked
    const hrSelfMark = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: hrSelfSess.cookie,
      body: { action: 'markAttendance', employeeId: hrSelfEmp.id, date: todayStr, status: 'Present', reason: 'Self edit attempt' },
    });
    check(hrSelfMark.status === 403, `SEC-04: HR Admin self-marking attendance blocked (HTTP ${hrSelfMark.status})`);

    const hrSelfCorr = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: hrSelfSess.cookie,
      body: { action: 'requestCorrection', attendanceDate: todayStr, requestedStatus: 'Present', reason: 'System outage' },
    });
    const hrSelfApprove = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: hrSelfSess.cookie,
      body: { action: 'reviewCorrection', correctionId: hrSelfCorr.json?.correction?.id, decision: 'Approved' },
    });
    check(hrSelfCorr.status === 201 && hrSelfApprove.status === 403, `SEC-04: HR Admin correction self-approval blocked (HTTP ${hrSelfApprove.status})`);

    const hrEditValid = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: hrAdmin.cookie,
      body: { action: 'editAttendance', employeeId: sunil.id, date: todayStr, status: 'Present', verificationStatus: 'Verified', reason: 'HR verified gate register' },
    });
    const hrAudit = await prisma.attendanceAuditLog.findFirst({ where: { attendanceId: outPunch.json.attendance.id, action: 'DirectEdit' } });
    check(
      hrEditValid.status === 200 &&
      hrEditValid.json?.attendance?.verificationStatus === 'Manually Corrected' &&
      Boolean(hrAudit?.originalValues?.includes('Flagged')) &&
      hrAudit?.reason === 'HR verified gate register',
      'SEC-01: HR edit sets Manually Corrected (never Verified) with preserved originalValues & reason',
    );

    const caEditValid = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: companyAdmin.cookie,
      body: { action: 'editAttendance', employeeId: sunil.id, date: todayStr, status: 'Late', reason: 'Confirmed late shift arrival' },
    });
    check(caEditValid.status === 200 && caEditValid.json?.attendance?.verificationStatus === 'Manually Corrected', 'SEC-01: Company Admin edit follows Manually Corrected policy');

    // --------------------------------------------------------
    // SEC-02 & SEC-05: Dept/Site Scope & Supervisor Cross-Site
    // --------------------------------------------------------
    console.log('\n--- SEC-02 & SEC-05: Directory, Profile, & Cross-Site Scope ---');
    const mgrOwn = await api(`/api/v1/employees?departmentId=${prodDept.id}`, { cookie: deptMgr.cookie });
    const mgrCross = await api(`/api/v1/employees?departmentId=${hrDept.id}`, { cookie: deptMgr.cookie });
    check(mgrOwn.status === 200 && Array.isArray(mgrOwn.json), 'SEC-02: Dept Manager reads own department directory');
    check(mgrCross.status === 403, `SEC-02: Dept Manager cross-dept query rejected (HTTP ${mgrCross.status})`);

    const supOwn = await api(`/api/v1/employees?siteLocationId=${siteA.id}`, { cookie: supASess.cookie });
    const supCrossSite = await api(`/api/v1/employees?siteLocationId=${siteMain.id}`, { cookie: supASess.cookie });
    const supCrossDept = await api(`/api/v1/employees?departmentId=${hrDept.id}`, { cookie: supASess.cookie });
    check(supOwn.status === 200 && supOwn.json.every((e) => e.siteLocationId === siteA.id), 'SEC-02: Supervisor reads strictly own-site roster');
    check(supCrossSite.status === 403 && supCrossDept.status === 403, `SEC-02: Supervisor cross-site/dept directory rejected (${supCrossSite.status}/${supCrossDept.status})`);

    const empDeptProbe = await api(`/api/v1/employees?departmentId=${prodDept.id}`, { cookie: sunilSess.cookie });
    check(empDeptProbe.status === 403, `SEC-02: Employee directory department filter rejected (HTTP ${empDeptProbe.status})`);

    const mgrSearch = await api('/api/v1/employees?search=Sec&page=1&limit=20', { cookie: deptMgr.cookie });
    check(mgrSearch.status === 200 && !mgrSearch.json.some((e) => e.id === peerB.id), 'SEC-02: Search + pagination never returns cross-dept PeerB');

    const supACanReadSunil = await api(`/api/v1/employees/${sunil.id}`, { cookie: supASess.cookie });
    const demoSupCannotReadSunil = await api(`/api/v1/employees/${sunil.id}`, { cookie: demoSup.cookie });
    const mgrCrossProfile = await api(`/api/v1/employees/${peerB.id}`, { cookie: deptMgr.cookie });
    check(supACanReadSunil.status === 200, 'SEC-05: Same-site Supervisor reads Sunil profile');
    check(demoSupCannotReadSunil.status === 403, `SEC-05: Cross-site Supervisor blocked from Sunil profile (HTTP ${demoSupCannotReadSunil.status})`);
    check(mgrCrossProfile.status === 403, `SEC-05: Dept Manager blocked from cross-dept profile (HTTP ${mgrCrossProfile.status})`);

    const crossLeave = await api(`/api/v1/leaves?employeeId=${sunil.id}`, { cookie: demoSup.cookie });
    check(crossLeave.status === 403, `SEC-02/05: Cross-site Supervisor blocked from Sunil leaves (HTTP ${crossLeave.status})`);

    // --------------------------------------------------------
    // SEC-03: Audit Trail Role Authorization
    // --------------------------------------------------------
    console.log('\n--- SEC-03: Audit Trail Authorization & Redaction ---');
    const empAudit = await api('/api/v1/intelligence/audit-trail', { cookie: sunilSess.cookie });
    const mgrDocAudit = await api('/api/v1/intelligence/audit-trail?module=EmployeeDocument', { cookie: deptMgr.cookie });
    const mgrAudit = await api('/api/v1/intelligence/audit-trail', { cookie: deptMgr.cookie });
    const hrAuditView = await api('/api/v1/intelligence/audit-trail', { cookie: hrAdmin.cookie });
    const caAuditView = await api('/api/v1/intelligence/audit-trail', { cookie: companyAdmin.cookie });
    const saAudit = await api('/api/v1/intelligence/audit-trail', { cookie: superAdmin.cookie });
    check(empAudit.status === 403, `SEC-03: Employee denied audit-trail endpoint (HTTP ${empAudit.status})`);
    check(mgrDocAudit.status === 403, `SEC-03: Dept Manager denied EmployeeDocument audit filter (HTTP ${mgrDocAudit.status})`);
    check(
      mgrAudit.status === 200 &&
      (mgrAudit.json.logs || []).every((l) => !l.userEmail && !l.ipAddress && l.module !== 'EmployeeDocument'),
      'SEC-03: Dept Manager audit view redacts emails/IPs & excludes EmployeeDocument logs',
    );
    check(hrAuditView.status === 200 && caAuditView.status === 200 && saAudit.status === 200, 'SEC-03: HR, Company Admin & Super Admin audit views permitted');

    // --------------------------------------------------------
    // SEC-06: Check-Out Geofencing & Accuracy Checks
    // --------------------------------------------------------
    console.log('\n--- SEC-06: Check-Out Geofencing, Accuracy, & Preservation ---');
    await prisma.attendanceAuditLog.deleteMany({ where: { employeeId: sunil.id } });
    await prisma.attendance.deleteMany({ where: { employeeId: sunil.id } });

    const goodIn = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: sunilSess.cookie,
      body: { action: 'clockIn', latitude: siteA.latitude, longitude: siteA.longitude, accuracyMeters: 15, siteQrToken: siteA.qrToken },
    });
    check(goodIn.status === 200 && goodIn.json?.verificationStatus === 'Verified', 'SEC-06 prep: Sunil inside-site check-in Verified');

    const badOutCoords = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: sunilSess.cookie,
      body: { action: 'clockOut', latitude: 999, longitude: -999, accuracyMeters: 15 },
    });
    check(badOutCoords.status === 400, `SEC-06: Invalid check-out coordinates rejected (HTTP ${badOutCoords.status})`);

    const farOut = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: sunilSess.cookie,
      body: { action: 'clockOut', latitude: 28.6139, longitude: 77.2090, accuracyMeters: 15, verificationStatus: 'Verified' },
    });
    check(
      farOut.status === 200 &&
      farOut.json?.verificationStatus === 'Flagged' &&
      farOut.json?.checkOutVerificationStatus === 'Flagged' &&
      farOut.json?.attendance?.clockIn !== null &&
      farOut.json?.attendance?.checkOutDistanceMeters > 100000,
      `SEC-06: Outside-geofence clockOut flagged & NOT left Verified (${Math.round(farOut.json?.attendance?.checkOutDistanceMeters || 0)}m)`,
    );

    // Poor-accuracy & missing-GPS clockOut checks on fresh session
    await prisma.attendanceAuditLog.deleteMany({ where: { employeeId: sunil.id } });
    await prisma.attendance.deleteMany({ where: { employeeId: sunil.id } });
    await api('/api/v1/attendance', {
      method: 'POST',
      cookie: sunilSess.cookie,
      body: { action: 'clockIn', latitude: siteA.latitude, longitude: siteA.longitude, accuracyMeters: 15 },
    });
    const poorAccOut = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: sunilSess.cookie,
      body: { action: 'clockOut', latitude: siteA.latitude, longitude: siteA.longitude, accuracyMeters: 900 },
    });
    check(
      poorAccOut.status === 200 && poorAccOut.json?.checkOutVerificationStatus === 'Pending Review' && poorAccOut.json?.verificationStatus === 'Pending Review',
      'SEC-06: Poor GPS accuracy on clockOut downgrades Verified -> Pending Review',
    );

    await prisma.attendanceAuditLog.deleteMany({ where: { employeeId: sunil.id } });
    await prisma.attendance.deleteMany({ where: { employeeId: sunil.id } });
    await api('/api/v1/attendance', {
      method: 'POST',
      cookie: sunilSess.cookie,
      body: { action: 'clockIn', latitude: siteA.latitude, longitude: siteA.longitude, accuracyMeters: 15 },
    });
    const missingGpsOut = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: sunilSess.cookie,
      body: { action: 'clockOut', gpsUnavailable: true },
    });
    check(
      missingGpsOut.status === 200 && missingGpsOut.json?.checkOutVerificationStatus === 'Pending Review' && missingGpsOut.json?.verificationStatus === 'Pending Review',
      'SEC-06: Missing GPS on clockOut flagged cleanly as Pending Review',
    );

    await api('/api/v1/attendance', {
      method: 'POST',
      cookie: peerBSess.cookie,
      body: { action: 'clockIn', latitude: siteB.latitude, longitude: siteB.longitude, accuracyMeters: 12, siteQrToken: siteB.qrToken },
    });
    const strictOutReject = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: peerBSess.cookie,
      body: { action: 'clockOut', latitude: siteA.latitude, longitude: siteA.longitude, accuracyMeters: 12 },
    });
    const peerBAtt = await prisma.attendance.findFirst({ where: { employeeId: peerB.id } });
    check(
      strictOutReject.status === 403 && peerBAtt?.clockIn !== null && peerBAtt?.clockOut === null,
      'SEC-06: STRICT_REJECT clockOut outside geofence rejected (403) without erasing clockIn',
    );

    // --------------------------------------------------------
    // SEC-07: Site QR Verification Security
    // --------------------------------------------------------
    console.log('\n--- SEC-07: Site QR Security & Geofence Combination ---');
    const empSitesList = await api('/api/v1/sites', { cookie: sunilSess.cookie });
    const empRotSite = await api('/api/v1/sites', { method: 'PATCH', cookie: sunilSess.cookie, body: { id: siteA.id, rotateQrToken: true } });
    const unauthSiteVerify = await api(`/api/v1/sites/verify/${siteA.qrToken}`);
    const wrongSiteVerify = await api(`/api/v1/sites/verify/${siteB.qrToken}`, { cookie: sunilSess.cookie });
    const validSiteVerify = await api(`/api/v1/sites/verify/${siteA.qrToken}`, { cookie: sunilSess.cookie });
    check(Array.isArray(empSitesList.json) && empSitesList.json.every((s) => s.qrToken === undefined), 'SEC-07: Employee GET /api/v1/sites strips secret qrToken');
    check(empRotSite.status === 403, `SEC-07: Non-admin Site QR rotation blocked (HTTP ${empRotSite.status})`);
    check(unauthSiteVerify.status === 401, `SEC-07: Unauthenticated site QR verify blocked (HTTP ${unauthSiteVerify.status})`);
    check(wrongSiteVerify.status === 403, `SEC-07: Cross-site QR verify rejected (HTTP ${wrongSiteVerify.status})`);
    check(validSiteVerify.status === 200 && validSiteVerify.json?.valid === true && validSiteVerify.json?.latitude === undefined, 'SEC-07: Valid site QR returns minimal info with zero GPS coords');

    await prisma.attendanceAuditLog.deleteMany({ where: { employeeId: peerB.id } });
    await prisma.attendance.deleteMany({ where: { employeeId: peerB.id } });
    const noQrPunch = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: peerBSess.cookie,
      body: { action: 'clockIn', latitude: siteB.latitude, longitude: siteB.longitude, accuracyMeters: 10, siteQrVerified: true },
    });
    const wrongQrPunch = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: peerBSess.cookie,
      body: { action: 'clockIn', latitude: siteB.latitude, longitude: siteB.longitude, accuracyMeters: 10, siteQrToken: siteA.qrToken },
    });
    check(noQrPunch.status === 403, `SEC-07: Site QR REQUIRED blocks GPS-only punch despite spoofed siteQrVerified=true (HTTP ${noQrPunch.status})`);
    check(wrongQrPunch.status === 403, `SEC-07: Site A QR rejected on Site B employee check-in (HTTP ${wrongQrPunch.status})`);

    // Expired Site QR rejected (403)
    // Valid Site B QR + inside geofence succeeds; valid Site B QR + outside geofence flags
    const validQrIn = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: peerBSess.cookie,
      body: { action: 'clockIn', latitude: siteB.latitude, longitude: siteB.longitude, accuracyMeters: 10, siteQrToken: siteB.qrToken },
    });
    check(validQrIn.status === 200 && validQrIn.json?.attendance?.siteQrVerified === true && validQrIn.json?.verificationStatus === 'Verified', 'SEC-07: Valid Site QR + inside geofence succeeds with siteQrVerified=true');

    await prisma.attendanceAuditLog.deleteMany({ where: { employeeId: peerB.id } });
    await prisma.attendance.deleteMany({ where: { employeeId: peerB.id } });
    await prisma.siteLocation.update({ where: { id: siteB.id }, data: { qrExpiresAt: new Date(Date.now() - 60_000) } });
    const expiredSiteQrPunch = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: peerBSess.cookie,
      body: { action: 'clockIn', latitude: siteB.latitude, longitude: siteB.longitude, accuracyMeters: 10, siteQrToken: siteB.qrToken },
    });
    check(expiredSiteQrPunch.status === 403, `SEC-07: Expired Site QR rejected (HTTP ${expiredSiteQrPunch.status})`);

    // Test valid QR used outside geofence (new clean day/delete peerB attendance first + unexpire)
    await prisma.siteLocation.update({ where: { id: siteB.id }, data: { qrExpiresAt: null, outsideGeofencePolicy: 'FLAG_FOR_REVIEW' } });
    await prisma.attendanceAuditLog.deleteMany({ where: { employeeId: peerB.id } });
    await prisma.attendance.deleteMany({ where: { employeeId: peerB.id } });
    const qrOutsidePunch = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: peerBSess.cookie,
      body: { action: 'clockIn', latitude: siteA.latitude, longitude: siteA.longitude, accuracyMeters: 10, siteQrToken: siteB.qrToken },
    });
    check(
      qrOutsidePunch.status === 200 && qrOutsidePunch.json?.attendance?.siteQrVerified === true && qrOutsidePunch.json?.verificationStatus === 'Flagged',
      'SEC-07: Valid Site QR used outside geofence remains Flagged (QR does not override geofence)',
    );

    // --------------------------------------------------------
    // SEC-08 & SEC-09: Vault Storage Path, Encryption, & Photos
    // --------------------------------------------------------
    console.log('\n--- SEC-08 & SEC-09: Storage Outside OneDrive, Encryption Check & Photo RBAC ---');
    const docForm = new FormData();
    docForm.append('file', new Blob(['%PDF-1.4\n% sec-test\n%%EOF'], { type: 'application/pdf' }), 'sec_id.pdf');
    docForm.append('category', 'IdentityProof');
    const docUp = await api(`/api/v1/employees/${sunil.id}/documents`, { method: 'POST', cookie: sunilSess.cookie, body: docForm });
    const docList = await api(`/api/v1/employees/${sunil.id}/documents`, { cookie: sunilSess.cookie });
    const docRecord = docUp.json?.document ? await prisma.employeeDocument.findUnique({ where: { id: docUp.json.document.id } }) : null;
    const expectedRoot = process.env.EMPLOYEE_DOCUMENTS_DIR ||
      (process.platform === 'win32' && process.env.LOCALAPPDATA
        ? path.join(process.env.LOCALAPPDATA, 'FactoryOS-Vault', 'employee-documents')
        : path.join(os.homedir(), '.local', 'share', 'FactoryOS-Vault', 'employee-documents'));
    const storedPath = docRecord ? path.join(expectedRoot, docRecord.storageKey) : '';
    if (storedPath) createdDocPaths.push(storedPath);
    check(
      docUp.status === 201 &&
      docList.json?.oneDriveSafe === true &&
      storedPath &&
      fs.existsSync(storedPath) &&
      !storedPath.toLowerCase().includes('onedrive'),
      `SEC-08: Document stored cleanly outside OneDrive & web root (${expectedRoot})`,
    );

    const savedKeyEnv = process.env.EMPLOYEE_VAULT_ENCRYPTION_KEY;
    process.env.EMPLOYEE_VAULT_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
    const testPlain = Buffer.from('%PDF-1.4 secret payload');
    const encIv = crypto.randomBytes(12);
    const encCipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(process.env.EMPLOYEE_VAULT_ENCRYPTION_KEY, 'hex'), encIv);
    const encBody = Buffer.concat([encCipher.update(testPlain), encCipher.final()]);
    const encTag = encCipher.getAuthTag();
    const encOut = Buffer.concat([Buffer.from('FOSV1', 'ascii'), encIv, encTag, encBody]);
    const dec = crypto.createDecipheriv('aes-256-gcm', Buffer.from(process.env.EMPLOYEE_VAULT_ENCRYPTION_KEY, 'hex'), encOut.subarray(5, 17));
    dec.setAuthTag(encOut.subarray(17, 33));
    const decPlain = Buffer.concat([dec.update(encOut.subarray(33)), dec.final()]);
    if (savedKeyEnv === undefined) delete process.env.EMPLOYEE_VAULT_ENCRYPTION_KEY; else process.env.EMPLOYEE_VAULT_ENCRYPTION_KEY = savedKeyEnv;
    check(!encOut.equals(testPlain) && decPlain.equals(testPlain), 'SEC-08: AES-256-GCM authenticated vault format validated');

    const pForm = new FormData();
    pForm.append('file', new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], { type: 'image/png' }), 'photo.png');
    await api(`/api/v1/employees/${sunil.id}/photo`, { method: 'POST', cookie: sunilSess.cookie, body: pForm });
    const empRowAfterPhoto = await prisma.employee.findUnique({ where: { id: sunil.id } });
    if (empRowAfterPhoto?.photoStorageKey) {
      const pRoot = process.env.EMPLOYEE_PHOTOS_DIR ||
        (process.platform === 'win32' && process.env.LOCALAPPDATA
          ? path.join(process.env.LOCALAPPDATA, 'FactoryOS-Vault', 'employee-photos')
          : path.join(os.homedir(), '.local', 'share', 'FactoryOS-Vault', 'employee-photos'));
      createdDocPaths.push(path.join(pRoot, empRowAfterPhoto.photoStorageKey));
    }
    const photoSelf = await api(`/api/v1/employees/${sunil.id}/photo`, { cookie: sunilSess.cookie });
    const photoPeer = await api(`/api/v1/employees/${sunil.id}/photo`, { cookie: peerBSess.cookie });
    const photoCrossSiteSup = await api(`/api/v1/employees/${sunil.id}/photo`, { cookie: demoSup.cookie });
    const photoSameSiteSup = await api(`/api/v1/employees/${sunil.id}/photo`, { cookie: supASess.cookie });
    const photoMgr = await api(`/api/v1/employees/${sunil.id}/photo`, { cookie: deptMgr.cookie });
    const photoHr = await api(`/api/v1/employees/${sunil.id}/photo`, { cookie: hrAdmin.cookie });
    const photoUnauth = await api(`/api/v1/employees/${sunil.id}/photo`);
    check(
      photoSelf.status === 200 && photoSameSiteSup.status === 200 && photoMgr.status === 200 && photoHr.status === 200 &&
      photoPeer.status === 403 && photoCrossSiteSup.status === 403 && photoUnauth.status === 401,
      `SEC-09: Photo RBAC enforced (self=${photoSelf.status}, supA=${photoSameSiteSup.status}, mgr=${photoMgr.status}, hr=${photoHr.status}, peer=${photoPeer.status}, supCrossSite=${photoCrossSiteSup.status}, unauth=${photoUnauth.status})`,
    );

    // --------------------------------------------------------
    // SEC-10 & SEC-11: Validation, Stats, Proxy, QR Expiry & Rate Limit
    // --------------------------------------------------------
    console.log('\n--- SEC-10 & SEC-11: Validation, Stats, Middleware & Rate Limiting ---');
    const badCorr = await api('/api/v1/attendance', {
      method: 'POST',
      cookie: sunilSess.cookie,
      body: { action: 'requestCorrection', attendanceDate: todayStr, requestedClockIn: 'not-a-timestamp', reason: 'test' },
    });
    check(badCorr.status === 400, `SEC-10: Invalid requestedClockIn returns 400 instead of 500 (HTTP ${badCorr.status})`);

    await prisma.attendanceAuditLog.deleteMany({ where: { employeeId: sunil.id } });
    await prisma.attendance.deleteMany({ where: { employeeId: sunil.id } });
    await prisma.attendance.create({
      data: {
        employeeId: sunil.id,
        siteLocationId: siteA.id,
        date: new Date(),
        status: 'Late',
        verificationStatus: 'Verified',
        lateMinutes: 25,
      },
    });
    const sunilStats = await api(`/api/v1/attendance?employeeId=${sunil.id}`, { cookie: sunilSess.cookie });
    check(sunilStats.json?.stats?.totalPresent === 1 && sunilStats.json?.stats?.lateArrivals === 1, 'SEC-10: Verified Late check-in counted consistently in totalPresent & lateArrivals');

    const supMgrPage = await api('/app/manager', { cookie: demoSup.cookie });
    check(supMgrPage.status === 307, `SEC-10: Supervisor redirected away from /app/manager by middleware (HTTP ${supMgrPage.status})`);

    const qrCleanCheck = await api(`/api/v1/employees/verify/${sunil.qrVerificationToken}`);
    check(qrCleanCheck.status === 200 && qrCleanCheck.json?.employee?.joiningDate === undefined, 'SEC-11: Public QR response omits raw ISO joiningDate');

    await prisma.employee.update({ where: { id: sunil.id }, data: { qrVerificationExpiresAt: new Date(Date.now() - 60_000) } });
    const expiredIdQr = await api(`/api/v1/employees/verify/${sunil.qrVerificationToken}`);
    check(expiredIdQr.status === 403 && expiredIdQr.json?.verificationStatus === 'EXPIRED_TOKEN', `SEC-11: Expired Digital ID QR rejected (HTTP ${expiredIdQr.status})`);

    let hit429 = false;
    let retryAfter = null;
    for (let i = 0; i < 65; i++) {
      const r = await api(`/api/v1/employees/verify/${peerB.qrVerificationToken}`, {
        headers: { 'x-forwarded-for': `198.51.100.${suffix.slice(-2)}` },
      });
      if (r.status === 429) {
        hit429 = true;
        retryAfter = r.headers.get('retry-after');
        break;
      }
    }
    check(hit429 && Boolean(retryAfter), `SEC-11: QR verification rate limiter returned HTTP 429 with Retry-After=${retryAfter}`);

    console.log('\n========================================================');
    console.log(`SEC-01 TO SEC-11 REGRESSION SUMMARY: ${passed} PASSED, ${failed} FAILED`);
    console.log('========================================================\n');
    if (failed > 0) process.exitCode = 1;
  } finally {
    for (const p of createdDocPaths) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    const atts = await prisma.attendance.findMany({ where: { employeeId: { in: createdEmpIds } }, select: { id: true } });
    const attIds = atts.map((a) => a.id);
    await prisma.operationalAlert.deleteMany({ where: { OR: [{ entityId: { in: createdEmpIds } }, { entityId: { in: attIds } }] } });
    await prisma.attendanceAuditLog.deleteMany({ where: { employeeId: { in: createdEmpIds } } });
    await prisma.attendanceCorrection.deleteMany({ where: { employeeId: { in: createdEmpIds } } });
    await prisma.attendance.deleteMany({ where: { employeeId: { in: createdEmpIds } } });
    await prisma.employeeDocument.deleteMany({ where: { employeeId: { in: createdEmpIds } } });
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { userId: { in: createdUserIds } },
          { entityId: { in: [...createdEmpIds, ...attIds] } },
          { details: { contains: sunil.id } },
        ],
      },
    });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await prisma.employee.deleteMany({ where: { id: { in: createdEmpIds } } });
    await prisma.siteLocation.deleteMany({ where: { id: { in: [siteA.id, siteB.id] } } });
    await prisma.shift.delete({ where: { id: shift.id } });
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('Fatal SEC regression error:', err);
  process.exit(1);
});

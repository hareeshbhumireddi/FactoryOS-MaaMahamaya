/* eslint-disable @typescript-eslint/no-require-imports */
const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');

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

async function run() {
  console.log('=== FACTORYOS HRMS LIFECYCLE, DIGITAL ID, DOCUMENT VAULT & GEOFENCE SECURITY TESTS ===\n');

  const company = await prisma.company.findFirst({ where: { code: 'MMA-IND' } });
  const defaultSite = await prisma.siteLocation.findFirst({ where: { companyId: company.id, status: 'Active', deletedAt: null } });
  const generalShift = await prisma.shift.findFirst({ where: { companyId: company.id, deletedAt: null } });
  const prodDept = await prisma.department.findFirst({ where: { companyId: company.id, code: 'PROD' } });
  const hrDept = await prisma.department.findFirst({ where: { companyId: company.id, code: 'HR' } });

  const adminSession = await loginAs('admin@maa-mahamaya.demo');
  const hrSession = await loginAs('hr@maa-mahamaya.demo');
  const mgrSession = await loginAs('manager@maa-mahamaya.demo');
  const supSession = await loginAs('supervisor@maa-mahamaya.demo');

  // Create isolated test employee ("Sunil Test") + second employee ("Peer Test") so real records are untouched
  const bcrypt = require('bcryptjs');
  const passHash = await bcrypt.hash('controlled-synthetic-password-2026', 10);
  const suffix = Date.now().toString().slice(-6);

  const sunilEmp = await prisma.employee.create({
    data: {
      companyId: company.id,
      employeeCode: `MMA-TST-${suffix}-A`,
      firstName: 'Sunil',
      lastName: 'GeofenceTest',
      fullName: 'Sunil GeofenceTest',
      workEmail: `sunil.test.${suffix}@maa-mahamaya.demo`,
      departmentId: hrDept.id, // HR department so Production Manager cannot approve!
      shiftId: generalShift.id,
      siteLocationId: defaultSite.id,
      employmentType: 'FullTime',
      joiningDate: new Date('2024-07-15T00:00:00.000Z'),
      qrVerificationToken: crypto.randomBytes(24).toString('base64url'),
      status: 'Active',
    },
  });
  const sunilUser = await prisma.user.create({
    data: {
      companyId: company.id,
      employeeId: sunilEmp.id,
      email: sunilEmp.workEmail,
      name: sunilEmp.fullName,
      role: 'Employee',
      passwordHash: passHash,
      isActive: 'true',
    },
  });

  const peerEmp = await prisma.employee.create({
    data: {
      companyId: company.id,
      employeeCode: `MMA-TST-${suffix}-B`,
      firstName: 'Peer',
      lastName: 'PrivacyTest',
      fullName: 'Peer PrivacyTest',
      workEmail: `peer.test.${suffix}@maa-mahamaya.demo`,
      departmentId: prodDept.id,
      shiftId: generalShift.id,
      siteLocationId: null, // Intentionally missing site assignment for testing!
      employmentType: 'Contract',
      joiningDate: new Date('2027-02-01T00:00:00.000Z'), // Future joining date test
      qrVerificationToken: crypto.randomBytes(24).toString('base64url'),
      status: 'Active',
    },
  });
  const peerUser = await prisma.user.create({
    data: {
      companyId: company.id,
      employeeId: peerEmp.id,
      email: peerEmp.workEmail,
      name: peerEmp.fullName,
      role: 'Employee',
      passwordHash: passHash,
      isActive: 'true',
    },
  });

  try {
    const sunilSession = await loginAs(sunilEmp.workEmail);
    const peerSession = await loginAs(peerEmp.workEmail);

    // --------------------------------------------------------
    // 1. JOINING DATE & EXPERIENCE TESTS
    // --------------------------------------------------------
    console.log('\n--- 1. Joining Date & Dynamic Experience ---');
    const profRes = await fetch(`${BASE_URL}/api/v1/employees/${sunilEmp.id}`, {
      headers: { Cookie: hrSession.cookie },
    });
    const profData = await profRes.json();
    check(profRes.status === 200 && profData.joiningDateFormatted.includes('2024'), 'Employee profile returns stored joiningDate (2024)');
    check(profData.serviceDuration && profData.serviceDuration.years >= 2 && profData.serviceDuration.months >= 4, `Multi-year experience calculated dynamically: ${profData.serviceDuration?.label}`);

    const peerProfRes = await fetch(`${BASE_URL}/api/v1/employees/${peerEmp.id}`, {
      headers: { Cookie: hrSession.cookie },
    });
    const peerProfData = await peerProfRes.json();
    check(peerProfData.serviceDuration?.isFuture === true && peerProfData.serviceDuration?.years === 0, `Future joining date handled safely: ${peerProfData.serviceDuration?.label}`);

    const manualExpRes = await fetch(`${BASE_URL}/api/v1/employees/${sunilEmp.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: hrSession.cookie },
      body: JSON.stringify({ experience: '10 Years' }),
    });
    check(manualExpRes.status === 400, `Manual experience override blocked (HTTP ${manualExpRes.status})`);

    const badDateRes = await fetch(`${BASE_URL}/api/v1/employees/${sunilEmp.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: hrSession.cookie },
      body: JSON.stringify({ joiningDate: 'not-a-valid-date' }),
    });
    check(badDateRes.status === 400, `Invalid joiningDate format rejected (HTTP ${badDateRes.status})`);

    // --------------------------------------------------------
    // 2. DIGITAL ID CARD & QR VERIFICATION TESTS
    // --------------------------------------------------------
    console.log('\n--- 2. Digital ID Card & QR Verification ---');
    const qrRes = await fetch(`${BASE_URL}/api/v1/employees/verify/${sunilEmp.qrVerificationToken}`);
    const qrData = await qrRes.json();
    check(qrRes.status === 200 && qrData.valid === true && qrData.verificationStatus === 'ACTIVE_VERIFIED', 'Valid QR token verifies active employee');
    check(
      !qrData.employee.panNumber &&
      !qrData.employee.aadhaar &&
      !qrData.employee.bankAccountNumber &&
      !qrData.employee.workEmail &&
      !qrData.employee.phone &&
      !qrData.employee.id,
      'QR verification response exposes zero Aadhaar/PAN/bank/email/phone/UUID data',
    );

    const badQrRes = await fetch(`${BASE_URL}/api/v1/employees/verify/invalid-token-value`);
    check(badQrRes.status === 400 || badQrRes.status === 404, `Invalid QR token rejected safely (HTTP ${badQrRes.status})`);

    // Temporarily mark Sunil inactive and test QR verification
    await prisma.employee.update({ where: { id: sunilEmp.id }, data: { status: 'Inactive' } });
    const inactiveQrRes = await fetch(`${BASE_URL}/api/v1/employees/verify/${sunilEmp.qrVerificationToken}`);
    const inactiveQrData = await inactiveQrRes.json();
    check(inactiveQrData.valid === false && inactiveQrData.verificationStatus === 'INACTIVE_EMPLOYEE', 'QR flags Inactive employee accurately');

    // Inactive employee check-in check
    const inactiveCheckInRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sunilSession.cookie },
      body: JSON.stringify({
        action: 'clockIn',
        latitude: defaultSite.latitude,
        longitude: defaultSite.longitude,
        accuracyMeters: 20,
      }),
    });
    check(inactiveCheckInRes.status === 403, `Inactive employee check-in blocked (HTTP ${inactiveCheckInRes.status})`);
    await prisma.employee.update({ where: { id: sunilEmp.id }, data: { status: 'Active' } });

    // --------------------------------------------------------
    // 3. EMPLOYEE DOCUMENT VAULT & PRIVACY TESTS
    // --------------------------------------------------------
    console.log('\n--- 3. Employee Document Vault Security ---');
    const validPdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF');
    const uploadFd = new FormData();
    uploadFd.set('file', new Blob([validPdfBytes], { type: 'application/pdf' }), 'sunil-aadhaar.pdf');
    uploadFd.set('category', 'Aadhaar');
    uploadFd.set('title', 'Aadhaar Verification Copy');

    const upRes = await fetch(`${BASE_URL}/api/v1/employees/${sunilEmp.id}/documents`, {
      method: 'POST',
      headers: { Cookie: sunilSession.cookie },
      body: uploadFd,
    });
    const upData = await upRes.json();
    check(upRes.status === 201 && upData.document?.isConfidential === true, 'Confidential Aadhaar PDF uploaded by owning employee');
    const docId = upData.document.id;

    // Peer employee cannot list or download Sunil's documents
    const peerListDocs = await fetch(`${BASE_URL}/api/v1/employees/${sunilEmp.id}/documents`, {
      headers: { Cookie: peerSession.cookie },
    });
    check(peerListDocs.status === 403, `Peer employee blocked from listing Sunil documents (HTTP ${peerListDocs.status})`);

    const peerDlDoc = await fetch(`${BASE_URL}/api/v1/employees/documents/${docId}`, {
      headers: { Cookie: peerSession.cookie },
    });
    check(peerDlDoc.status === 403, `Peer employee blocked from downloading Sunil Aadhaar (HTTP ${peerDlDoc.status})`);

    // Production Manager cannot access Sunil's confidential Aadhaar
    const mgrDlDoc = await fetch(`${BASE_URL}/api/v1/employees/documents/${docId}`, {
      headers: { Cookie: mgrSession.cookie },
    });
    check(mgrDlDoc.status === 403, `Department Manager blocked from confidential Aadhaar download (HTTP ${mgrDlDoc.status})`);

    // Unauthenticated download blocked
    const unauthDl = await fetch(`${BASE_URL}/api/v1/employees/documents/${docId}`);
    check(unauthDl.status === 401, `Unauthenticated document download blocked (HTTP ${unauthDl.status})`);

    // Invalid file magic bytes / disguised executable rejected
    const fakeExeFd = new FormData();
    fakeExeFd.set('file', new Blob([Buffer.from('MZ\x90\x00fake-exe')], { type: 'application/pdf' }), 'malware.pdf');
    fakeExeFd.set('category', 'Resume');
    const fakeExeRes = await fetch(`${BASE_URL}/api/v1/employees/${sunilEmp.id}/documents`, {
      method: 'POST',
      headers: { Cookie: sunilSession.cookie },
      body: fakeExeFd,
    });
    check(fakeExeRes.status === 400, `Disguised non-PDF executable rejected via magic-byte check (HTTP ${fakeExeRes.status})`);

    // Path traversal filename rejected
    const travFd = new FormData();
    travFd.set('file', new Blob([validPdfBytes], { type: 'application/pdf' }), '../../etc/passwd.pdf');
    travFd.set('category', 'Resume');
    const travRes = await fetch(`${BASE_URL}/api/v1/employees/${sunilEmp.id}/documents`, {
      method: 'POST',
      headers: { Cookie: sunilSession.cookie },
      body: travFd,
    });
    check(travRes.status === 400, `Path traversal filename rejected (HTTP ${travRes.status})`);

    // Self-verification blocked for Employee
    const selfVerifyRes = await fetch(`${BASE_URL}/api/v1/employees/documents/${docId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: sunilSession.cookie },
      body: JSON.stringify({ verificationStatus: 'Verified' }),
    });
    check(selfVerifyRes.status === 403, `Employee self-verification blocked (HTTP ${selfVerifyRes.status})`);

    // HR Admin verifies document & downloads it
    const hrVerifyRes = await fetch(`${BASE_URL}/api/v1/employees/documents/${docId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: hrSession.cookie },
      body: JSON.stringify({ verificationStatus: 'Verified', verificationNotes: 'Verified against original' }),
    });
    const hrVerifyData = await hrVerifyRes.json();
    check(hrVerifyRes.status === 200 && hrVerifyData.document?.verificationStatus === 'Verified', 'HR Admin verified employee document');

    const hrDlRes = await fetch(`${BASE_URL}/api/v1/employees/documents/${docId}?download=1`, {
      headers: { Cookie: hrSession.cookie },
    });
    check(hrDlRes.status === 200 && hrDlRes.headers.get('x-content-type-options') === 'nosniff', 'HR Admin downloaded document with secure headers');

    // Document replacement (v2)
    const replaceFd = new FormData();
    replaceFd.set('file', new Blob([validPdfBytes], { type: 'application/pdf' }), 'sunil-aadhaar-v2.pdf');
    replaceFd.set('category', 'Aadhaar');
    replaceFd.set('replaceDocumentId', docId);
    const repRes = await fetch(`${BASE_URL}/api/v1/employees/${sunilEmp.id}/documents`, {
      method: 'POST',
      headers: { Cookie: sunilSession.cookie },
      body: replaceFd,
    });
    const repData = await repRes.json();
    check(repRes.status === 201 && repData.document?.version === 2, 'Document replacement incremented version to v2');

    // --------------------------------------------------------
    // 4. GEOFENCED ATTENDANCE & ANTI-ABUSE SECURITY TESTS
    // --------------------------------------------------------
    console.log('\n--- 4. Geofenced Attendance & Security ---');

    // Unauthenticated attendance blocked
    const unauthAtt = await fetch(`${BASE_URL}/api/v1/attendance`);
    check(unauthAtt.status === 401, `Unauthenticated attendance access blocked (HTTP ${unauthAtt.status})`);

    // Missing site assignment check-in (Peer has siteLocationId = null)
    const noSiteRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: peerSession.cookie },
      body: JSON.stringify({
        action: 'clockIn',
        latitude: defaultSite.latitude,
        longitude: defaultSite.longitude,
        accuracyMeters: 20,
      }),
    });
    check(noSiteRes.status === 400, `Check-in without assigned site rejected (HTTP ${noSiteRes.status})`);

    // Forged employeeId check
    const forgedIdRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sunilSession.cookie },
      body: JSON.stringify({
        action: 'clockIn',
        employeeId: peerEmp.id,
        latitude: defaultSite.latitude,
        longitude: defaultSite.longitude,
        accuracyMeters: 20,
      }),
    });
    check(forgedIdRes.status === 403, `Forged employeeId in clockIn blocked (HTTP ${forgedIdRes.status})`);

    // Invalid coordinates check
    const badCoordRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sunilSession.cookie },
      body: JSON.stringify({
        action: 'clockIn',
        latitude: 999,
        longitude: -999,
        accuracyMeters: 15,
      }),
    });
    check(badCoordRes.status === 400, `Invalid coordinates (999, -999) rejected (HTTP ${badCoordRes.status})`);

    // Outside geofence check-in (Sunil is ~5km away from factory)
    const outsideLat = defaultSite.latitude + 0.045; // ~5 km north
    const outsideRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sunilSession.cookie },
      body: JSON.stringify({
        action: 'clockIn',
        latitude: outsideLat,
        longitude: defaultSite.longitude,
        accuracyMeters: 20,
        clientTimestamp: new Date(Date.now() - 2 * 3600 * 1000).toISOString(), // also manipulated client timestamp!
        attendanceSource: 'Mobile',
      }),
    });
    const outsideData = await outsideRes.json();
    check(
      outsideRes.status === 200 &&
      outsideData.flagged === true &&
      outsideData.attendance?.status === 'Flagged' &&
      outsideData.attendance?.verificationStatus === 'Flagged' &&
      outsideData.attendance?.anomalousFlag === true &&
      outsideData.distanceMeters > defaultSite.geofenceRadiusMeters,
      `Sunil outside-geofence check-in flagged (${Math.round(outsideData.distanceMeters)}m away) & NOT marked Present`,
    );

    // Confirm flagged record NOT counted as Present in stats
    const sunilStatsRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      headers: { Cookie: sunilSession.cookie },
    });
    const sunilStatsData = await sunilStatsRes.json();
    check(sunilStatsData.stats?.totalPresent === 0 && sunilStatsData.stats?.flaggedCount === 1, 'Flagged attendance excluded from totalPresent count');

    // Duplicate check-in today blocked
    const dupRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sunilSession.cookie },
      body: JSON.stringify({
        action: 'clockIn',
        latitude: defaultSite.latitude,
        longitude: defaultSite.longitude,
        accuracyMeters: 15,
      }),
    });
    check(dupRes.status === 400, `Duplicate check-in on same day rejected (HTTP ${dupRes.status})`);

    // Employee direct markAttendance / editAttendance & DELETE blocked
    const directMarkRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sunilSession.cookie },
      body: JSON.stringify({
        action: 'markAttendance',
        employeeId: sunilEmp.id,
        status: 'Present',
        date: new Date().toISOString().split('T')[0],
      }),
    });
    check(directMarkRes.status === 403, `Employee direct attendance marking blocked (HTTP ${directMarkRes.status})`);

    const deleteAttRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'DELETE',
      headers: { Cookie: adminSession.cookie },
    });
    check(deleteAttRes.status === 403, `Attendance deletion blocked across all roles (HTTP ${deleteAttRes.status})`);

    // Attendance correction workflow & RBAC
    const todayStr = new Date().toISOString().split('T')[0];
    const reqCorrRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sunilSession.cookie },
      body: JSON.stringify({
        action: 'requestCorrection',
        attendanceDate: todayStr,
        requestedClockIn: `${todayStr}T09:00:00`,
        requestedClockOut: `${todayStr}T17:30:00`,
        reason: 'Present at plant gate; mobile GPS drifted due to metal roof.',
        supportingEvidence: 'Gate register entry #108',
      }),
    });
    const reqCorrData = await reqCorrRes.json();
    check(reqCorrRes.status === 201 && reqCorrData.correction?.status === 'Pending', 'Employee submitted attendance correction request');
    const correctionId = reqCorrData.correction.id;

    // Self-approval blocked
    const selfApproveRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sunilSession.cookie },
      body: JSON.stringify({ action: 'reviewCorrection', correctionId, decision: 'Approved' }),
    });
    check(selfApproveRes.status === 403, `Employee self-approval of correction blocked (HTTP ${selfApproveRes.status})`);

    // Supervisor approval blocked
    const supApproveRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: supSession.cookie },
      body: JSON.stringify({ action: 'reviewCorrection', correctionId, decision: 'Approved' }),
    });
    check(supApproveRes.status === 403, `Supervisor blocked from approving correction (HTTP ${supApproveRes.status})`);

    // Unrelated Department Manager (Production) blocked from approving HR department employee Sunil
    const mgrCrossDeptRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: mgrSession.cookie },
      body: JSON.stringify({ action: 'reviewCorrection', correctionId, decision: 'Approved' }),
    });
    check(mgrCrossDeptRes.status === 403, `Department Manager blocked from unrelated department correction (HTTP ${mgrCrossDeptRes.status})`);

    // HR Admin approves correction & audit trail captures before/after
    const hrApproveRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: hrSession.cookie },
      body: JSON.stringify({
        action: 'reviewCorrection',
        correctionId,
        decision: 'Approved',
        reviewNotes: 'Confirmed via physical gate log #108',
      }),
    });
    const hrApproveData = await hrApproveRes.json();
    check(hrApproveRes.status === 200 && hrApproveData.correction?.status === 'Approved', 'HR Admin approved correction cleanly');

    // Verify attendance record updated to Manually Corrected and AttendanceAuditLog has snapshot
    const updatedAtt = await prisma.attendance.findUnique({ where: { id: outsideData.attendance.id } });
    const attAuditLogs = await prisma.attendanceAuditLog.findMany({ where: { employeeId: sunilEmp.id } });
    check(
      updatedAtt.status === 'Present' &&
      updatedAtt.verificationStatus === 'Manually Corrected' &&
      attAuditLogs.some((l) => l.action === 'CorrectionApproved' && l.originalValues && l.newValues),
      'Attendance corrected to Manually Corrected with full before/after AttendanceAuditLog snapshot',
    );

    // Also test valid inside-geofence check-in on Peer after assigning Peer to defaultSite
    await prisma.employee.update({ where: { id: peerEmp.id }, data: { siteLocationId: defaultSite.id } });
    const insideRes = await fetch(`${BASE_URL}/api/v1/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: peerSession.cookie },
      body: JSON.stringify({
        action: 'clockIn',
        latitude: defaultSite.latitude,
        longitude: defaultSite.longitude,
        accuracyMeters: 18,
        clientTimestamp: new Date().toISOString(),
      }),
    });
    const insideData = await insideRes.json();
    check(
      insideRes.status === 200 &&
      insideData.attendance?.checkInDistanceMeters === 0 &&
      ['Verified', 'Pending Review'].includes(insideData.verificationStatus),
      `Inside-geofence check-in processed at 0m distance (status: ${insideData.verificationStatus})`,
    );

    console.log('\n========================================================');
    console.log(`HRMS & SECURITY TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
    console.log('========================================================\n');
    if (failed > 0) process.exitCode = 1;
  } finally {
    // Cleanup ONLY isolated test records & synthetic vault files created by this test run
    const fs = require('fs');
    const os = require('os');
    const path = require('path');
    const empIds = [sunilEmp.id, peerEmp.id];
    const userIds = [sunilUser.id, peerUser.id];
    const vaultBase = process.env.EMPLOYEE_DOCUMENTS_DIR ||
      (process.platform === 'win32' && process.env.LOCALAPPDATA
        ? path.join(process.env.LOCALAPPDATA, 'FactoryOS-Vault', 'employee-documents')
        : path.join(os.homedir(), '.local', 'share', 'FactoryOS-Vault', 'employee-documents'));
    const uploadedDocs = await prisma.employeeDocument.findMany({ where: { employeeId: { in: empIds } }, select: { storageKey: true } });
    for (const d of uploadedDocs) {
      const p = path.join(vaultBase, d.storageKey);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    await prisma.operationalAlert.deleteMany({ where: { entityId: { in: [...empIds, ...(await prisma.attendance.findMany({ where: { employeeId: { in: empIds } }, select: { id: true } })).map((a) => a.id)] } } });
    await prisma.attendanceAuditLog.deleteMany({ where: { employeeId: { in: empIds } } });
    await prisma.attendanceCorrection.deleteMany({ where: { employeeId: { in: empIds } } });
    await prisma.attendance.deleteMany({ where: { employeeId: { in: empIds } } });
    await prisma.employeeDocument.deleteMany({ where: { employeeId: { in: empIds } } });
    await prisma.auditLog.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.auditLog.deleteMany({ where: { details: { contains: sunilEmp.id } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.employee.deleteMany({ where: { id: { in: empIds } } });
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('Fatal test failure:', err);
  process.exit(1);
});

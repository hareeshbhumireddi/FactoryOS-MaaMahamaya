# HRMS SECURITY REMEDIATION REPORT (SEC-01 TO SEC-11)

**Project:** FactoryOS AI — Maa Mahamaya Industries  
**Date:** 2026-12-01  
**Pre-Migration DB Backup:** `C:\Users\HARI\AppData\Local\FactoryOS-Vault\backups\hrms_sec_remediation_2026-12-01.db` (`1,179,648` bytes, stored outside OneDrive)  
**Final Verdict:** **`SECURITY REMEDIATION COMPLETE WITH CONDITIONS`**

---

## 1. Executive Summary

All 11 findings identified during the independent HRMS security audit (`SEC-01`–`SEC-03` High, `SEC-04`–`SEC-08` Medium, `SEC-09`–`SEC-11` Low) have been remediated server-side across Prisma schema, centralized RBAC/scope helpers, attendance/site/employee/document/audit APIs, Next.js proxy middleware, UI controls, and storage vault tooling. All `48` new security regression assertions (`test_sec_remediation.js`), `37` existing HRMS security checks (`test_hrms_security.js`), and `19` Playwright browser E2E checks passed (`0` failures).

---

## 2. Finding-by-Finding Remediation Matrix

### SEC-01 — Supervisor Attendance Approval Bypass [HIGH]
- **Original Finding:** Same-site/same-department `Supervisor` received `403` on `reviewCorrection`, but could call `POST /api/v1/attendance` `editAttendance` via `'attendance:manage'` to flip a geofence-`Flagged` record to `Present` / `Manually Corrected` without supplying any reason.
- **Root Cause:** `ROLE_PERMISSIONS['Supervisor']` in `src/lib/permissions.ts` included `'attendance:manage'`, and `markAttendance`/`editAttendance` did not check `CORRECTION_APPROVER_ROLES` or require `reason`.
- **Fix Applied:** Removed `'attendance:manage'` from `Supervisor` in [`src/lib/permissions.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/permissions.ts). Updated `markAttendance`/`editAttendance` in [`src/app/api/v1/attendance/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/attendance/route.ts) to enforce `CORRECTION_APPROVER_ROLES`, require non-empty `reason` (`400`), block `Department Manager` from bypassing active pending corrections (`409`), and enforce `effectiveVerificationStatus = 'Manually Corrected'` (never `'Verified'`) with immutable `AttendanceAuditLog` before/after snapshots.
- **Files Changed:** [`src/lib/permissions.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/permissions.ts), [`src/lib/hrms-access.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/hrms-access.ts), [`src/app/api/v1/attendance/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/attendance/route.ts)
- **Test Added:** `SEC-01` checks in [`test_sec_remediation.js`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/test_sec_remediation.js)
- **Test Result:** **PASS** (Supervisor `editAttendance`/`markAttendance` -> `403`; Flagged row preserved; missing reason -> `400`; HR/Company Admin edits -> `Manually Corrected` with preserved `originalValues`).
- **Remaining Limitation:** None for authorization boundary; HR/Company Admins can still perform tenant-wide manual edits for *other* employees with reason and audit log.
- **Status:** **RESOLVED**

### SEC-02 — Department & Site Scope Bypass in Employee Directory [HIGH]
- **Original Finding:** Supplying `?departmentId=<otherDept>` overwrote server-enforced department scoping in `GET /api/v1/employees`. Sibling `GET /api/v1/leaves` also lacked scoped target checks.
- **Root Cause:** Query parameters were assigned directly to `whereClause.departmentId` after role filter assignment.
- **Fix Applied:** Rewrote `GET /api/v1/employees` in [`src/app/api/v1/employees/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/route.ts) using server-derived `AND` filters via `getRequesterEmployeeScope`. Requests attempting out-of-scope `departmentId`/`siteLocationId` return `403`. Applied matching scope guards to [`src/app/api/v1/leaves/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/leaves/route.ts).
- **Files Changed:** [`src/app/api/v1/employees/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/route.ts), [`src/app/api/v1/leaves/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/leaves/route.ts), [`src/lib/hrms-access.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/hrms-access.ts)
- **Test Added:** `SEC-02` tests in [`test_sec_remediation.js`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/test_sec_remediation.js)
- **Test Result:** **PASS** (Cross-dept Manager `403`, cross-site/dept Supervisor `403`, Employee filter `403`, search+pagination isolated to dept, cross-site leave read `403`).
- **Remaining Limitation:** None.
- **Status:** **RESOLVED**

### SEC-03 — Company-Wide Audit Log Exposure [HIGH]
- **Original Finding:** Authenticated `Employee` retrieved `100` company-wide audit log rows (including emails, IPs, document downloads) from `GET /api/v1/intelligence/audit-trail`.
- **Root Cause:** Endpoint checked `!session` only without role authorization or field redaction.
- **Fix Applied:** Updated [`src/app/api/v1/intelligence/audit-trail/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/intelligence/audit-trail/route.ts) to deny `Employee` (`403`), grant full tenant view only to HR/Company/Super Admin, restrict `Department Manager` and `Supervisor` strictly to their own department (+ site for Supervisors), exclude `EmployeeDocument`/`User`/`Payroll`/`Payslip` modules (`403` on `?module=EmployeeDocument`), redact `userEmail`/`ipAddress`, and cap `limit` (`1..200`).
- **Files Changed:** [`src/app/api/v1/intelligence/audit-trail/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/intelligence/audit-trail/route.ts)
- **Test Added:** `SEC-03` tests in [`test_sec_remediation.js`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/test_sec_remediation.js)
- **Test Result:** **PASS** (Employee -> `403`; Dept Manager `EmployeeDocument` -> `403`; Manager view redacts email/IP; HR/CA/SA -> `200`).
- **Remaining Limitation:** None.
- **Status:** **RESOLVED**

### SEC-04 — HR/Admin Self-Marking Attendance [MEDIUM]
- **Original Finding:** Self-edit check in `markAttendance`/`editAttendance` applied only inside `if (['Department Manager', 'Supervisor'].includes(session.role))`, letting an HR/Company Admin directly mark themselves `Present` + `Verified`.
- **Root Cause:** Role-specific conditional around `employee.id === session.employeeId`.
- **Fix Applied:** Enforced `employee.id === session.employeeId` -> `403` across **all roles** in [`src/app/api/v1/attendance/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/attendance/route.ts) alongside mandatory `reason` and `reviewCorrection` self-approval guard.
- **Files Changed:** [`src/app/api/v1/attendance/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/attendance/route.ts)
- **Test Added:** `SEC-04` tests in [`test_sec_remediation.js`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/test_sec_remediation.js)
- **Test Result:** **PASS** (Synthetic HR Admin with employee profile received `403` on self `markAttendance` and `403` on self `reviewCorrection`).
- **Remaining Limitation:** Standalone Admin accounts without a linked `employeeId` do not clock in; any account with a linked `employeeId` is strictly blocked from self-editing.
- **Status:** **RESOLVED**

### SEC-05 — Supervisor Cross-Site Employee Profile Access [MEDIUM]
- **Original Finding:** Cross-site Supervisor B read Factory A colleague profile/attendance via `GET /api/v1/employees/[id]`, and `departmentView` `auditLogs` lacked `siteLocationId` filtering.
- **Root Cause:** `employees/[id]` checked `departmentId` only; `departmentView` `auditLogs` omitted `siteLocationId`.
- **Fix Applied:** Centralized access check `canAccessScopedEmployeeRecord` in [`src/lib/hrms-access.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/hrms-access.ts) and applied across [`src/app/api/v1/employees/[id]/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/route.ts), [`src/app/api/v1/employees/[id]/photo/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/photo/route.ts), [`src/app/api/v1/leaves/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/leaves/route.ts), and `departmentView` `auditLogs` in [`src/app/api/v1/attendance/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/attendance/route.ts).
- **Files Changed:** `src/lib/hrms-access.ts`, `src/app/api/v1/employees/[id]/route.ts`, `src/app/api/v1/attendance/route.ts`
- **Test Added:** `SEC-05` tests in [`test_sec_remediation.js`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/test_sec_remediation.js)
- **Test Result:** **PASS** (Same-site Supervisor `200`; cross-site Supervisor `403`; cross-dept Manager `403`).
- **Remaining Limitation:** None.
- **Status:** **RESOLVED**

### SEC-06 — Check-Out Geographic & Accuracy Verification [MEDIUM]
- **Original Finding:** `clockOut` did not evaluate geofence distance, GPS accuracy, or timestamp skew and retained check-in's `Verified` status even when punching out >650 km away.
- **Root Cause:** `evaluateCheckOutSecurity` was absent.
- **Fix Applied:** Added `evaluateCheckOutSecurity` in [`src/lib/geofence.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/geofence.ts), added `checkOutDistanceMeters` and `checkOutVerificationStatus` columns in [`prisma/schema.prisma`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/prisma/schema.prisma), updated `clockOut` in [`src/app/api/v1/attendance/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/attendance/route.ts), and updated [`src/features/dashboard/components/AttendanceWidget.tsx`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/features/dashboard/components/AttendanceWidget.tsx). Under `FLAG_FOR_REVIEW`, failed check-out downgrades `Verified` -> `Flagged`/`Pending Review` without erasing check-in; under `STRICT_REJECT`, rejects (`403`) while preserving `clockIn`.
- **Files Changed:** `prisma/schema.prisma`, `src/lib/geofence.ts`, `src/app/api/v1/attendance/route.ts`, `src/features/dashboard/components/AttendanceWidget.tsx`
- **Test Added:** `SEC-06` suite in [`test_sec_remediation.js`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/test_sec_remediation.js)
- **Test Result:** **PASS** (Invalid coords `400`; far-away out -> `Flagged` (`669242m`); poor accuracy -> `Pending Review`; missing GPS -> `Pending Review`; `STRICT_REJECT` -> `403` preserving `clockIn`).
- **Remaining Limitation:** Browser GPS on check-out shares the browser geolocation trust boundary noted in `SEC-07`.
- **Status:** **RESOLVED**

### SEC-07 — Site QR Attendance Verification & GPS Spoofing Controls [MEDIUM]
- **Original Finding:** Direct HTTP spoofing of Factory A coordinates succeeded without attestation, and no Site QR verification mechanism existed.
- **Root Cause:** `SiteLocation` lacked QR tokens/policies and `clockIn` lacked server-side Site QR verification.
- **Fix Applied:** Added `qrToken` (`192-bit base64url`), `qrVerificationMode` (`DISABLED | OPTIONAL | REQUIRED`), `qrRotatedAt`, and `qrExpiresAt` on `SiteLocation` + `siteQrVerified` on `Attendance` in [`prisma/schema.prisma`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/prisma/schema.prisma); added HR/Admin QR configuration & secret `qrToken` redaction in [`src/app/api/v1/sites/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/sites/route.ts); created authenticated/rate-limited [`src/app/api/v1/sites/verify/[token]/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/sites/verify/%5Btoken%5D/route.ts); integrated server-enforced Site QR + geofence checks in `POST /api/v1/attendance`; added admin QR management in [`src/components/hrms/SiteLocationManager.tsx`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/components/hrms/SiteLocationManager.tsx) and employee Site QR input in [`src/app/app/portal/page.tsx`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/app/portal/page.tsx).
- **Files Changed:** `prisma/schema.prisma`, `src/app/api/v1/sites/route.ts`, `src/app/api/v1/sites/verify/[token]/route.ts`, `src/app/api/v1/attendance/route.ts`, `src/components/hrms/SiteLocationManager.tsx`, `src/app/app/portal/page.tsx`
- **Test Added:** `SEC-07` suite in [`test_sec_remediation.js`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/test_sec_remediation.js)
- **Test Result:** **PASS** (Token hidden from Employee `/sites`; unauth `401`; non-admin rotation `403`; wrong site `403`; expired `403`; `REQUIRED` rejects GPS-only punch `403`; valid QR + outside geofence stays `Flagged`).
- **Remaining Limitation:** Site QR tokens are static-until-rotated (or optional hour-based expiry) unless rotated by Admin; GPS alone cannot defeat OS mock location without `qrVerificationMode = 'REQUIRED'` plus rotating gate kiosk codes.
- **Status:** **RESOLVED WITH CONDITIONS**

### SEC-08 — Employee Document Storage Outside OneDrive, Encryption & Orphans [MEDIUM]
- **Original Finding:** Plaintext files stored inside OneDrive-synced `private/`, inherited Windows NTFS ACLs, and `6` unreferenced test PDFs left on disk.
- **Root Cause:** Default storage path resolved under `process.cwd()` (inside OneDrive), superseded replacement files were not unlinked, and no encryption wrapper existed.
- **Fix Applied:** Relocated default vault directories out of `OneDrive` & repo to `LOCALAPPDATA\FactoryOS-Vault\` in [`src/lib/employee-documents.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/employee-documents.ts); added runtime-env AES-256-GCM encryption (`EMPLOYEE_VAULT_ENCRYPTION_KEY`, no hardcoded key) across documents & photos; unlinked superseded `previousDoc.storageKey` on replacement; created [`scripts/vault-orphan-cleanup.mjs`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/scripts/vault-orphan-cleanup.mjs) (`--dry-run` default, `--confirm` explicit cleanup) and removed all `6` orphaned test files cleanly; backed up DB outside OneDrive.
- **Files Changed:** [`src/lib/employee-documents.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/employee-documents.ts), [`src/app/api/v1/employees/[id]/documents/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/documents/route.ts), [`src/app/api/v1/employees/documents/[documentId]/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/documents/%5BdocumentId%5D/route.ts), [`scripts/vault-orphan-cleanup.mjs`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/scripts/vault-orphan-cleanup.mjs), [`test_hrms_security.js`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/test_hrms_security.js)
- **Test Added:** `SEC-08` tests in `test_sec_remediation.js` + `vault-orphan-cleanup.mjs --dry-run` / `--confirm`
- **Test Result:** **PASS** (`oneDriveSafe: true`; path in `AppData\Local\FactoryOS-Vault`; `6` orphans cleared -> `0` remaining; AES-256-GCM round-trip verified).
- **Remaining Limitation:** Encryption at rest requires provisioning `EMPLOYEE_VAULT_ENCRYPTION_KEY` in environment (or migrating to SSE-KMS S3/GCS); older pre-existing DB snapshots in workspace `prisma/backups/` must be archived offline by ops. Real PII documents must NOT be uploaded without `EMPLOYEE_VAULT_ENCRYPTION_KEY` / cloud KMS.
- **Status:** **RESOLVED WITH CONDITIONS** (See [`DOCUMENT_STORAGE_HARDENING_REPORT.md`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/DOCUMENT_STORAGE_HARDENING_REPORT.md))

### SEC-09 — Employee Profile Photo Access Scope [LOW]
- **Original Finding:** Any company user could download any colleague's profile photo via `GET /api/v1/employees/[id]/photo`.
- **Fix Applied:** Enforced `canAccessScopedEmployeeRecord` in [`src/app/api/v1/employees/[id]/photo/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/photo/route.ts).
- **Test Result:** **PASS** (`self=200`, `sameSiteSup=200`, `mgr=200`, `hr=200`, `peer=403`, `crossSiteSup=403`, `unauth=401`).
- **Status:** **RESOLVED**

### SEC-10 — Validation, Late Count & Supervisor Middleware Route [LOW]
- **Original Finding:** Bad `requestedClockIn` returned `500`, verified `Late` excluded from `totalPresent`, and Supervisor accessed `/app/manager`.
- **Fix Applied:** Validated `requestedClockIn`/`requestedClockOut` returning `400` (`src/app/api/v1/attendance/route.ts`), included verified non-flagged `'Late'` in `totalPresent`, and added `/app/manager` to Supervisor restrictions in [`src/proxy.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/proxy.ts).
- **Test Result:** **PASS** (`400` on invalid timestamp; `totalPresent=1, lateArrivals=1`; Supervisor `/app/manager` -> `307`).
- **Status:** **RESOLVED**

### SEC-11 — Digital ID QR Hardening & Rate Limiting [LOW]
- **Original Finding:** Public `/api/v1/employees/verify/[token]` had no rate limiting, no token expiry option, and returned raw ISO `joiningDate`.
- **Fix Applied:** Added sliding-window rate limiter [`src/lib/rate-limit.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/rate-limit.ts) (`HTTP 429` + `Retry-After`), added `qrVerificationExpiresAt`/`qrVerificationUpdatedAt` support in `schema.prisma`, `employees/[id]/route.ts`, and `employees/verify/[token]/route.ts`, and removed raw ISO `joiningDate` from public payload.
- **Test Result:** **PASS** (ISO omitted; expired token `403`; burst triggered `429` with `Retry-After=60`).
- **Remaining Limitation:** In-memory sliding window resets per Node process; production clusters need Redis-backed rate limiting.
- **Status:** **RESOLVED**

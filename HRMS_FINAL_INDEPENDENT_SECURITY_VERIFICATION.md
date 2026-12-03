# FINAL INDEPENDENT HRMS SECURITY VERIFICATION REPORT

**Verification Date:** 2026-12-01  
**Project:** FactoryOS AI — Maa Mahamaya Industries  
**Executive Verdict:** **`SECURITY VERIFIED WITH CONDITIONS — PILOT NOT YET APPROVED`**

---

## 1. Executive Verdict & Audit Methodology

An independent, read-only verification audit was performed against the actual codebase (`src/`, `prisma/`, `test_sec_remediation.js`, `.env`, `next.config.ts`) and live Next.js `16.4.6` production runtime (`npm run start`) using strictly synthetic accounts, sites, and files. Zero source files, schemas, configurations, or existing database rows were modified.

All `11` remediated controls (`SEC-01` through `SEC-11`) enforce their intended primary boundaries, with **`5` controls rated `PASS — VERIFIED`** and **`6` controls rated `PASS — VERIFIED WITH CONDITIONS`** due to genuine residual edge gaps and infrastructure prerequisites discovered during independent testing:
- **Runtime Document Encryption Inactive (`SEC-08`):** `EMPLOYEE_VAULT_ENCRYPTION_KEY` is **not** configured in `.env`; live uploads write raw plaintext `%PDF-1.4` bytes to `%LOCALAPPDATA%\FactoryOS-Vault`.
- **Rate-Limiter Header Spoofing Bypass (`SEC-11`):** `src/lib/rate-limit.ts` trusts caller-supplied `X-Forwarded-For`, allowing `80` consecutive verification requests with rotating `X-Forwarded-For` values with `0` HTTP `429` blocks.
- **Sibling Cross-Department Leave Approval (`SEC-02`):** `POST /api/v1/leaves` (`action: 'review'`) allowed a `PROD` Department Manager to approve an `HR` employee's leave (`HTTP 200`), and `POST /api/v1/approvals` lacks role checks on `Leave` approvals (attendance corrections themselves remain unaffected and protected).
- **Backup & Infrastructure Prerequisites:** `5` older unencrypted `.db` backups remain inside OneDrive (`prisma/backups/`); no backup restore drill has been executed; HTTPS/security response headers are not terminated inside Next.js directly; and `dotenv` sets `NODE_ENV="development"` + `DEMO_PASSWORD`.

---

## 2. Per-Finding Independent Verification Summary (SEC-01 to SEC-11)

| ID | Control Area | Verdict |
|---|---|---|
| **SEC-01** | Supervisor attendance bypass & reason enforcement | **PASS — VERIFIED** |
| **SEC-02** | Department & site scope enforcement | **PASS — VERIFIED WITH CONDITIONS** |
| **SEC-03** | Audit trail authorization & PII minimization | **PASS — VERIFIED WITH CONDITIONS** |
| **SEC-04** | Self-attendance marking, editing & self-approval | **PASS — VERIFIED** |
| **SEC-05** | Cross-site employee profile, photo & log isolation | **PASS — VERIFIED WITH CONDITIONS** |
| **SEC-06** | Check-out geofence, accuracy & failure handling | **PASS — VERIFIED** |
| **SEC-07** | GPS trust boundary & Site QR verification | **PASS — VERIFIED WITH CONDITIONS** |
| **SEC-08** | Document vault storage, encryption, ACLs & orphans | **PASS — VERIFIED WITH CONDITIONS** |
| **SEC-09** | Employee profile photo authorization | **PASS — VERIFIED** |
| **SEC-10** | Timestamp validation, Late stats & route middleware | **PASS — VERIFIED** |
| **SEC-11** | Digital ID QR rate limit, expiry, rotation & PII | **PASS — VERIFIED WITH CONDITIONS** |

---

## 3. Exact API Scenarios, Expected vs Actual Results & Code Evidence

### SEC-01 — Supervisor Attendance Bypass: **PASS — VERIFIED**
- **Code Locations:** [`src/lib/permissions.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/permissions.ts) (`Supervisor` lacks `'attendance:manage'`), [`src/app/api/v1/attendance/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/attendance/route.ts) (`CORRECTION_APPROVER_ROLES`, mandatory `reason`, `effectiveVerificationStatus = 'Manually Corrected'`, pending correction `409`), [`src/app/api/v1/approvals/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/approvals/route.ts), [`src/app/api/v1/intelligence/approvals/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/intelligence/approvals/route.ts).
- **Scenarios Verified Live:**
  1. Same-site `Supervisor` calls `POST /api/v1/attendance` `editAttendance` / `markAttendance` / `reviewCorrection` -> Expected `403`, Actual **`403`** (`Flagged` DB state untouched).
  2. `HR Admin` calls `editAttendance` with blank `reason` -> Expected `400`, Actual **`400`**.
  3. `Department Manager` calls `editAttendance` while `Pending` correction exists -> Expected `409`, Actual **`409`**.
  4. `Department Manager` calls `editAttendance` on `HR` dept employee -> Expected `403`, Actual **`403`**.
  5. `HR Admin` / `Company Admin` valid edit passing `verificationStatus: 'Verified'` -> Expected `200` with `Manually Corrected` + `AttendanceAuditLog.originalValues` preserved -> Actual **`200`**, `Manually Corrected`, `originalValues` preserved.
  6. Alternate routes `/api/v1/approvals` and `/api/v1/intelligence/approvals` handle `ApprovalRequest` (Leaves/Purchase), not `AttendanceCorrection`.

### SEC-02 — Department & Site Scope Bypass: **PASS — VERIFIED WITH CONDITIONS**
- **Code Locations:** [`src/app/api/v1/employees/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/route.ts), [`src/app/api/v1/leaves/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/leaves/route.ts), [`src/lib/hrms-access.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/hrms-access.ts).
- **Scenarios Verified Live:**
  1. `Department Manager` (`PROD`) queries `GET /api/v1/employees?departmentId=<HR>` -> Expected `403`, Actual **`403`**.
  2. `Supervisor` queries `?departmentId=<HR>` or `?siteLocationId=<SiteMain>` -> Expected `403`, Actual **`403`**.
  3. `Employee` queries `?departmentId=<PROD>` -> Expected `403`, Actual **`403`**.
  4. `Department Manager` calls `POST /api/v1/employees` with `departmentId: <HR>` -> Expected `403`, Actual **`403`**.
  5. **Condition / Sibling Vulnerability (`leaves/route.ts` lines 194–223 & `approvals/route.ts` lines 39–75):** `PROD` Department Manager called `POST /api/v1/leaves` (`action: 'review'`) on `HR` employee `empB` -> Expected `403`, Actual **`HTTP 200`** (leave review lacks department & self-approval validation, and `POST /api/v1/approvals` lacks role checks on `Leave` `ApprovalRequest` approvals).

### SEC-03 — Audit Trail Authorization: **PASS — VERIFIED WITH CONDITIONS**
- **Code Location:** [`src/app/api/v1/intelligence/audit-trail/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/intelligence/audit-trail/route.ts).
- **Scenarios Verified Live:**
  1. `Employee` calls `GET /api/v1/intelligence/audit-trail` -> Expected `403`, Actual **`403`**.
  2. `Department Manager` calls `?module=EmployeeDocument` -> Expected `403`, Actual **`403`**.
  3. `Department Manager` & `Supervisor` (`supAudit.status: 200`, `totalCount: 0` when no matching non-restricted dept logs) exclude `EmployeeDocument`/`User`/`Payroll`/`Payslip` and omit `userEmail` and `ipAddress`.
  4. `HR Admin`, `Company Admin`, `Super Admin` -> **`200`**.
  5. **Condition:** Unredacted `details` strings inside allowed `AuditLog` entries are returned verbatim to scoped Managers/Supervisors.

### SEC-04 — Self-Attendance Controls: **PASS — VERIFIED**
- **Code Location:** [`src/app/api/v1/attendance/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/attendance/route.ts) (lines 336–340 & `reviewCorrection` lines 975–980).
- **Scenarios Verified Live:** `HR Admin` with linked `employeeId` calling `markAttendance` on own ID -> Expected `403`, Actual **`403`**; self `reviewCorrection` -> **`403`**. (Leaves sibling `POST /api/v1/leaves` noted under SEC-02.)

### SEC-05 — Cross-Site Employee Access: **PASS — VERIFIED WITH CONDITIONS**
- **Code Locations:** [`src/lib/hrms-access.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/hrms-access.ts), [`src/app/api/v1/employees/[id]/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/route.ts), [`src/app/api/v1/employees/[id]/photo/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/photo/route.ts).
- **Scenarios Verified Live:**
  1. Cross-site `Supervisor` (`SITE-MAIN`) reading Site A employee across `/employees/[id]`, `/photo`, `/attendance`, `/leaves` -> Expected `403`, Actual **`403`**.
  2. **Condition (Low metadata inconsistency):** Same-site `Supervisor` receives `200` on `GET /api/v1/employees/[id]` with `documents` array containing non-confidential doc titles/filenames (`sameSiteSupCanSeeDocsArray: true`), whereas `GET /api/v1/employees/[id]/documents` denies `Supervisor` with **`403`**.

### SEC-06 — Check-Out Geofence: **PASS — VERIFIED**
- **Code Locations:** [`src/lib/geofence.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/geofence.ts) (`evaluateCheckOutSecurity`), [`src/app/api/v1/attendance/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/attendance/route.ts).
- **Scenarios Verified Live:** Invalid coords `(999,-999)` -> **`400`**; far outside geofence under `FLAG_FOR_REVIEW` -> **`200`**, downgrades `Verified` to **`Flagged`** (`checkOutDistanceMeters: 669242`, `clockIn` preserved); poor accuracy (`900m`) -> **`Pending Review`**; missing GPS -> **`Pending Review`**; `STRICT_REJECT` outside geofence -> **`403`** preserving legitimate `clockIn`.

### SEC-07 — GPS & Site QR Verification: **PASS — VERIFIED WITH CONDITIONS**
- **Code Locations:** [`src/app/api/v1/sites/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/sites/route.ts), [`src/app/api/v1/sites/verify/[token]/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/sites/verify/%5Btoken%5D/route.ts), [`src/app/api/v1/attendance/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/attendance/route.ts).
- **Scenarios Verified Live:**
  1. GPS-only punch on `REQUIRED` site (even passing spoofed `siteQrVerified: true`) -> **`403`**.
  2. Wrong-site QR -> **`403`**; expired QR -> **`403`**; rotated old QR -> **`404`** (`/sites/verify`) & **`400`** (`clockIn`); inactive site QR -> **`403`** (`/sites/verify` & `clockIn`).
  3. Reused valid QR across `empA` and `supA` on Site A -> **`200`** (static-until-rotated reusable gate token).
  4. Valid QR outside geofence -> stays **`Flagged`** (QR does not override geofence).
  5. **Browser GPS Disclosure:** Browser geolocation (`latitude`/`longitude`) cannot prevent OS-level or HTTP coordinate spoofing by itself; `qrVerificationMode = 'REQUIRED'` mitigates remote GPS spoofing when physical QR tokens remain guarded on site.

### SEC-08 — Document Vault: **PASS — VERIFIED WITH CONDITIONS**
- **Code Locations:** [`src/lib/employee-documents.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/employee-documents.ts), [`src/app/api/v1/employees/[id]/documents/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/documents/route.ts), [`src/app/api/v1/employees/documents/[documentId]/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/documents/%5BdocumentId%5D/route.ts), [`scripts/vault-orphan-cleanup.mjs`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/scripts/vault-orphan-cleanup.mjs).
- **Scenarios Verified Live:**
  1. Synthetic PDF stored at `%LOCALAPPDATA%\FactoryOS-Vault\employee-documents` (`outsideRepoAndOneDrive: true`, `oneDriveSafeApiFlag: true`, `0` orphan files on `--dry-run`).
  2. **Actual Encryption Check Without Key:** Uploaded synthetic PDF under live runtime -> `encryptionActiveApiFlag: false`; inspecting raw disk bytes confirmed **`rawDiskBytesArePlaintextPdf: true`** (`%PDF-1.4`, no `FOSV1` ciphertext header). Notice `mode: 0o600` on Windows NTFS leaves inherited ACLs (`HARISH\HARI (F)`, `SYSTEM (F)`, `Administrators (F)`, `CodexSandboxUsers (RX)`).
  3. **Key Rotation Implication:** AES-256-GCM uses a single raw key from `EMPLOYEE_VAULT_ENCRYPTION_KEY` without key versioning/wrapping (`FOSV1` has no key ID byte), meaning rotating the key would render previously encrypted documents unreadable unless re-encrypted in batch.
  4. Path traversal (`400`), disguised `MZ` PDF (`400`), `>10MB` oversize (`400`), unauthorized downloads (`401`/`403`), zero `storageKey`/path leaks in JSON/audit verified.

### SEC-09 — Employee Photos: **PASS — VERIFIED**
- **Code Location:** [`src/app/api/v1/employees/[id]/photo/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/photo/route.ts).
- **Result:** `self=200`, `sameSiteSup=200`, `mgr=200`, `hr=200`, `peer=403`, `crossSiteSup=403`, `unauth=401`.

### SEC-10 — Validation & Middleware: **PASS — VERIFIED**
- **Code Locations:** [`src/app/api/v1/attendance/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/attendance/route.ts), [`src/proxy.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/proxy.ts).
- **Result:** Invalid `requestedClockIn` -> **`400`**; verified `Late` counted in `totalPresent` & `lateArrivals`; Supervisor requests to `/app/manager`, `/app/hrms`, `/app/employees`, `/app/employees/[id]` all return **`307 -> /app/supervisor`**, agreeing with backend `403` enforcement.

### SEC-11 — Digital ID QR: **PASS — VERIFIED WITH CONDITIONS**
- **Code Locations:** [`src/app/api/v1/employees/verify/[token]/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/verify/%5Btoken%5D/route.ts), [`src/lib/rate-limit.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/rate-limit.ts).
- **Scenarios Verified Live:**
  1. Expired token -> **`403`** (`EXPIRED_TOKEN`); rotated old token -> **`404`**; inactive employee -> **`200` with `valid: false` (`INACTIVE_EMPLOYEE`)**; raw ISO `joiningDate` and internal UUIDs omitted (`employeeCode`, `fullName`, `designation`, `department`, `employmentType`, `joiningDateFormatted`, `tenureLabel`, `status`, `siteName`, `siteCode` only).
  2. Fixed-IP burst -> **`429`** on both `/employees/verify` and `/sites/verify`.
  3. **Condition (Rate-Limit Spoofing Bypass):** `getClientIpKey()` trusts caller-supplied `X-Forwarded-For`; sending `80` consecutive requests rotating `X-Forwarded-For: 203.0.113.10..89` yielded **`0` HTTP `429` blocks** (`requests80WithRotatingXffBlockedCount: 0`).

---

## 4. Test Quality Audit of `test_sec_remediation.js` (`48` Assertions)

Inspection of all `638` lines of [`test_sec_remediation.js`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/test_sec_remediation.js) shows genuine server HTTP assertions backed by direct Prisma verification, zero test skips, and full synthetic cleanup. Identified weaknesses/gaps:

1. **False Confidence on Encryption at Rest (`lines 515–527`):** Sets `process.env.EMPLOYEE_VAULT_ENCRYPTION_KEY` locally inside the test script process and calls Node `crypto.createCipheriv` directly instead of testing the Next.js server's `encryptVaultBytesIfConfigured()` / `decryptVaultBytesIfNeeded()` I/O path over HTTP. Never asserts `encryptionActive === false` in live default `.env`.
2. **Self-Spoofing Rate-Limit Test (`lines 589–601`):** Supplies `x-forwarded-for` manually (`198.51.100.XX`) to trigger `429`, masking the real vulnerability that arbitrary callers can rotate `X-Forwarded-For` to bypass throttling, and omits testing `/api/v1/sites/verify/[token]` rate limiting.
3. **Omitted Negative Scenarios in `test_sec_remediation.js`:** Did not test Supervisor access on `/api/v1/intelligence/audit-trail`, Department Manager `409` pending-correction guard or `403` cross-dept `editAttendance`, Site QR token rotation (`rotateQrToken: true`) or `Inactive` site QR checks, or Supervisor `/app/employees/[id]` `307` redirect (all newly tested live by this audit).
4. **Direct DB Shortcut Assertions:** `SEC-10` `Late` test (`line 566`) inserts a row via `prisma.attendance.create` directly rather than via `clockIn`; `SEC-11` expiry test (`line 585`) mutates `qrVerificationExpiresAt` via `prisma.employee.update` rather than `PATCH /api/v1/employees/[id]` (`qrExpiresInDays`).

---

## 5. Infrastructure & Production Conditions

| Infrastructure Check | Observed State |
|---|---|
| `EMPLOYEE_VAULT_ENCRYPTION_KEY` configured in `.env`? | **No (`False`)** — documents are written as plaintext on local disk. |
| Encryption actually used for stored documents? | **No** in current runtime (`rawDiskBytesArePlaintextPdf: true`, `encryptionActive: false`). |
| Rate limiting mechanism | Process-local in-memory `Map` (`globalThis.__factoryOsRateBuckets`), bypassable via `X-Forwarded-For` spoofing and ineffective across multiple Node instances. |
| Backup encryption & restore testing | Current off-OneDrive backup (`C:\Users\HARI\AppData\Local\FactoryOS-Vault\backups\hrms_sec_remediation_2026-12-01.db`, `1,179,648` bytes) and `5` legacy `prisma/backups/*.db` files inside OneDrive are **unencrypted** SQLite files. **No restore verification test has been performed.** |
| Production HTTPS / security configuration | Session cookie sets `HttpOnly; SameSite=lax; Secure` under `next start` (`NODE_ENV=production` runtime), while `.env` currently has `NODE_ENV="development"` and `DEMO_PASSWORD`. `next.config.ts` / `src/proxy.ts` do not configure TLS termination, HSTS, or app-wide CSP/frame-ancestors security headers (relies on reverse proxy). |
| Key & secret management | `JWT_SECRET` is configured in `.env` (fallback literal exists in `src/lib/auth.ts` only if unset in non-production); `EMPLOYEE_VAULT_ENCRYPTION_KEY` supports hex/base64 env injection without KMS versioning. |

---

## 6. Residual Vulnerabilities & Pre-Pilot Remediation Queue

1. **High / Operational — Unencrypted Document Vault & OneDrive Backups (`SEC-08`):** Provision `EMPLOYEE_VAULT_ENCRYPTION_KEY` (or migrate to KMS-backed S3/GCS with key versioning) and relocate the `5` legacy `prisma/backups/*.db` snapshots out of OneDrive; complete a verified backup restore test.
2. **Medium — `X-Forwarded-For` Rate-Limit Bypass (`SEC-11`):** Ignore untrusted `X-Forwarded-For` headers unless explicitly behind a trusted reverse proxy (`TRUST_PROXY=true`), or move rate limiting to reverse proxy / Redis.
3. **Medium — Leave Review Cross-Dept & Self-Approval Gap (`SEC-02`/`SEC-04` sibling):** Enforce department scoping and non-self-approval inside `POST /api/v1/leaves` (`action: 'review'`) and role authorization inside `POST /api/v1/approvals`.
4. **Low — Supervisor Profile Doc Metadata & Test Hardening (`SEC-05`):** Align `GET /api/v1/employees/[id]` `documents` array suppression for `Supervisor` with `GET /api/v1/employees/[id]/documents` (`403`), and harden `test_sec_remediation.js` assertions noted in Section 4.

---

## 7. Production Readiness Verdict

**`SECURITY VERIFIED WITH CONDITIONS — PILOT NOT YET APPROVED`**

Core `SEC-01`–`SEC-11` HRMS APIs and UI middleware boundaries passed live verification, **but pilot approval must wait until** `EMPLOYEE_VAULT_ENCRYPTION_KEY` (or KMS object storage) is provisioned, historical unencrypted backups are removed from OneDrive and restore-tested, `X-Forwarded-For` spoofing on public QR rate limiting is closed behind a trusted proxy, and the sibling `POST /api/v1/leaves` / `POST /api/v1/approvals` authorization gaps are patched.

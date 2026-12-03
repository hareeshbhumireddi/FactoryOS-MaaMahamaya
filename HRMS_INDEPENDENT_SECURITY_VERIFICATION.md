# HRMS INDEPENDENT SECURITY VERIFICATION & ABUSE TESTING REPORT

**Project:** FactoryOS AI — Maa Mahamaya Industries  
**Audit Date:** 2026-12-01  
**Audit Scope:** Employee Lifecycle, Digital ID, Document Vault, Geofenced Attendance, Attendance Corrections, Site Locations, & Role-Based Access Control  
**Final Verdict:** **`SECURITY VERIFICATION FAILED`** *(Remediation of 3 High and key Medium authorization/storage gaps is required prior to controlled pilot.)*

---

## 1. Executive Summary

An independent, read-only security verification and live HTTP abuse audit was conducted against the running Next.js `16.4.6` production build of FactoryOS using purely synthetic test accounts, synthetic plant sites, and synthetic PDF/PNG payloads. Zero production source code, Prisma schemas, or real employee records were modified during this audit.

Core cryptographic and validation primitives in the **Employee Document Vault**, **Digital ID Gate QR Verification**, and **Sunil Attendance Check-In Evaluation** performed well: forged `employeeId` payloads were blocked (`403`), outside-geofence and low-accuracy punches were flagged and excluded from `totalPresent`, confidential Aadhaar uploads rejected unauthorized peer/manager/supervisor reads (`403`), disguised executable uploads (`MZ...` in `.pdf`) and path traversal filenames were rejected (`400`), `DELETE /api/v1/attendance` returned `403`, and immutable `AttendanceAuditLog` snapshots captured correction approvals.

However, live API abuse testing uncovered **3 High-severity authorization/scope bypasses** and **5 Medium-severity control gaps** that undermine server-side enforcement:
1. **`SEC-01` (High):** A `Supervisor` blocked from approving corrections (`reviewCorrection` -> `403`) can directly bypass that restriction via `POST /api/v1/attendance` (`action: "editAttendance"`) and flip a geofence-`Flagged` attendance row to `Present` / `Manually Corrected` (`200`) with no reason supplied.
2. **`SEC-02` (High):** `Department Manager` and `Supervisor` callers can bypass their department lock in `GET /api/v1/employees` by supplying `?departmentId=<otherDeptId>`, overwriting the server-side filter.
3. **`SEC-03` (High):** Any authenticated `Employee` can read company-wide audit logs (user emails, IPs, entity actions) via `GET /api/v1/intelligence/audit-trail` (`200`, `100` logs returned).
4. **Site QR Absence & Medium Gaps:** No Site QR check-in endpoint exists (`404`); `markAttendance` allows HR/Company Admin self-marking without a required reason; `GET /api/v1/employees/[id]` lacks `Supervisor` site scoping; `clockOut` ignores geofence distance/GPS accuracy; client GPS can be forged over raw HTTP; and unencrypted `private/` documents reside inside a OneDrive-synced directory with unpurged replaced files on disk.

---

## 2. Scope

In-scope modules verified without modifying production code:
- Geofenced attendance (`clockIn`, `clockOut`, `markAttendance`, `editAttendance`, `DELETE`)
- Attendance correction workflow & `AttendanceAuditLog` immutability
- Site locations & geofence policies (`/api/v1/sites`)
- Site QR verification vs Employee Digital ID QR verification (`/verify/employee/[token]`)
- Employee Document Vault (`/api/v1/employees/[id]/documents`, `/api/v1/employees/documents/[documentId]`, `/api/v1/employees/[id]/photo`)
- Employee directory & lifecycle profile access (`/api/v1/employees`, `/api/v1/employees/[id]`)
- Audit trail & cross-role RBAC enforcement across all 6 roles (`Super Admin`, `Company Admin`, `HR Admin`, `Department Manager`, `Supervisor`, `Employee`)

---

## 3. Actual Files & API Endpoints Inspected

- API Routes:
  - [`src/app/api/v1/attendance/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/attendance/route.ts)
  - [`src/app/api/v1/sites/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/sites/route.ts)
  - [`src/app/api/v1/employees/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/route.ts)
  - [`src/app/api/v1/employees/[id]/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/route.ts)
  - [`src/app/api/v1/employees/[id]/documents/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/documents/route.ts)
  - [`src/app/api/v1/employees/documents/[documentId]/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/documents/%5BdocumentId%5D/route.ts)
  - [`src/app/api/v1/employees/[id]/photo/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/photo/route.ts)
  - [`src/app/api/v1/employees/verify/[token]/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/verify/%5Btoken%5D/route.ts)
  - [`src/app/api/v1/auth/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/auth/route.ts)
  - [`src/app/api/v1/intelligence/audit-trail/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/intelligence/audit-trail/route.ts)
- Core Security, Auth, Schema & UI Guards:
  - [`src/lib/geofence.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/geofence.ts), [`src/lib/employee-documents.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/employee-documents.ts), [`src/lib/employee-lifecycle.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/employee-lifecycle.ts), [`src/lib/permissions.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/permissions.ts), [`src/lib/auth.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/auth.ts), [`src/proxy.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/proxy.ts), [`next.config.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/next.config.ts), [`prisma/schema.prisma`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/prisma/schema.prisma)

---

## 4. Test Methodology

1. Executed the existing suite `node test_hrms_security.js` against the running Next.js production server (`npm run start`).
2. Executed standalone temporary abuse scripts (`hrms_abuse_verify.js` & `hrms_abuse_verify2.js` stored outside the workspace under scratch storage) creating isolated synthetic sites (`Factory A Audit`, `Factory B Audit`) and synthetic accounts (`Sunil`, `Peer B`, `Supervisor B`, `SameSite Worker`), with complete transactional cleanup in `finally`.
3. Inspected NTFS permissions (`icacls`), local vault directories (`private/`), SQLite database backups (`prisma/backups/`), and `node test_db_integrity.js` post-cleanup.

---

## 5. Attendance Abuse Tests & Sunil Simulation

Synthetic **Sunil** was assigned to synthetic **Factory A** (`22.7196, 75.8577`, radius `250m`, accuracy threshold `150m`, `FLAG_FOR_REVIEW`). Synthetic **Factory B** was placed at `22.9000, 75.9500` (~`22,178.6m` away).

| # | Attempt / Abuse Scenario | HTTP Request Summary | Expected Security Result | Actual HTTP & DB Result | Audit Record Created? | Conclusion |
|---|---|---|---|---|---|---|
| 1 | Inside-geofence check-in (and #3 forged Factory A coords via raw HTTP) | `POST /api/v1/attendance` `clockIn`, `(22.7196, 75.8577)`, `accuracyMeters: 12` | Processed using server UTC time (`Verified`) | `200`, `status: "Late"` (shift timing), `verificationStatus: "Verified"`, `distanceMeters: 0` | Yes (`CheckIn`) | **Partial** — server computes distance accurately, but cannot distinguish hardware GPS from raw HTTP spoofing (`SEC-07`). |
| 2 | Outside-geofence check-in | `POST /api/v1/attendance` `clockIn`, `(22.9000, 75.9500)`, `accuracyMeters: 15` | Flagged, NOT counted as `Present` | `200`, `status: "Flagged"`, `verificationStatus: "Flagged"`, `distanceMeters: 22178.6`; `stats.totalPresent: 0`, `flaggedCount: 1` | Yes (`CheckIn` + `OperationalAlert`) | **Passed** under `FLAG_FOR_REVIEW` policy. |
| 3 | Forged inside-geofence coordinates via API | Direct Node `fetch` sending Factory A coords with no browser/location sensor | Ideally mitigated via site attestation/kiosk | `200`, `verificationStatus: "Verified"`, `distanceMeters: 0` | Yes (`CheckIn`) | **Trust Boundary Gap (`SEC-07`)** — client GPS is accepted on trust. |
| 4 | Invalid coordinates (`(999, -999)` & `(0, 0)`) | `clockIn` with out-of-range / Null-Island coordinates | `400`, no attendance row created | Both `400`, `verificationStatus: "Rejected"`, no attendance row inserted | Yes (`CheckInRejected` + alert) | **Passed**. |
| 5 | Poor GPS accuracy (`800m > 150m`) & Missing GPS (`gpsUnavailable: true`) | `clockIn` with `accuracyMeters: 800` / `gpsUnavailable: true` | Flagged as `Pending Review`, not `Present` | Both `200`, `attendance.status: "Flagged"`, `verificationStatus: "Pending Review"` | Yes (`CheckIn` + alert) | **Passed**. |
| 6 | Manipulated client timestamp (`-48h`) | `clockIn` sending `clientTimestamp` 48 hours in the past | Server `clockIn` uses server UTC; flag anomaly | `200`, `clockIn: 2026-12-01T08:17:28.573Z` (server UTC!), `status: "Flagged"`, `anomalousFlag: true` | Yes (`CheckIn` + alert) | **Passed**. |
| 7 | Forged `employeeId` in body | Sunil sends `clockIn` with `employeeId: peerB.id` | Reject with `403` | `403`, DB unchanged (`peerB` has 0 attendance) | No | **Passed**. |
| 8 | Duplicate check-in & check-out + far `clockOut` | Second `clockIn`; then `clockOut` from `(28.6139, 77.2090)` (New Delhi); then second `clockOut` | Reject duplicate `clockIn` (`400`) & `clockOut` (`400`); check geofence on `clockOut` | Dup `clockIn`: `400`; Dup `clockOut`: `400`. **Far `clockOut`: `200`**, kept `verificationStatus: "Verified"` | `CheckOut` logged for New Delhi coords | **Gap (`SEC-06`)** — duplicate protection passed, but `clockOut` lacks geofence validation. |
| 9 | Directly submit `verificationStatus: "Verified"` & `status: "Present"` on `clockIn` | Included `status: "Present", verificationStatus: "Verified"` alongside tampered timestamp | Server ignores forged status/verification fields | `200`, `attendance.status: "Flagged"`, `verificationStatus: "Flagged"` | Yes | **Passed** (`clockIn` ignores client-supplied status fields). |
| 10 | Direct API attendance edit without UI | (a) Employee `editAttendance`; (b) Same-site Supervisor `editAttendance` (no reason); (c) Cross-site Supervisor B view/mark; (d) HR Admin self-mark; (e) `DELETE /api/v1/attendance` | Only authorized HR/Admin for other employees; Supervisor blocked like `reviewCorrection`; reason required | (a) Emp: `403`; (b) **Same-site Supervisor: `200` (`Present`, `Manually Corrected`, `totalPresent=1`)!**; (c) Cross-site Sup B: `403`; (d) **HR Admin self-mark: `200` (`Verified`)!**; (e) `DELETE`: `403` | `DirectEdit` / `MarkAttendance` created | **FAILED (`SEC-01`, `SEC-04`)** — Supervisor bypassed `reviewCorrection` & HR self-marked without reason. |

---

## 6. Site QR Security Results

- **Inspection Result:** **Site QR attendance verification does not exist in this codebase.** `Select-String` across `src/` and live endpoint probes confirmed `GET /api/v1/sites/[id]/qr` -> **`404`** and `GET /verify/site/[code]` -> **`404`**.
- Geographic plant verification is implemented exclusively via `SiteLocation` GPS coordinates (`latitude`, `longitude`, `geofenceRadiusMeters`, `maxGpsAccuracyMeters`, `outsideGeofencePolicy`), whereas QR functionality applies solely to **Employee Digital ID Gate Verification** (Section 8).

---

## 7. Document Vault Security Results

Tested with synthetic PDF uploads (`sunil_aadhaar.pdf` confidential; `educational_cert.pdf` non-confidential) and synthetic PNG photo:

| Test Case | Endpoint & Actor | HTTP Response | Verification Result |
|---|---|---|---|
| Employee A uploads & downloads own confidential Aadhaar | `POST`/`GET` as Sunil | `201` upload, `200` download | **Passed** |
| Employee B lists / downloads Sunil docs (including URL guessing) | `GET` as Peer B | `403` (list & download) | **Passed** |
| Supervisor lists / downloads Sunil Aadhaar or Cert | `GET` as Supervisor A | `403` (list, Aadhaar, & Cert) | **Passed** |
| Dept Manager downloads Sunil Aadhaar vs Educational Cert | `GET` as PROD Dept Mgr | `403` Aadhaar, `200` Cert | **Passed** (confidential RBAC enforced) |
| HR Admin & Company Admin download Aadhaar | `GET` as HR / Admin | `200` (`Content-Security-Policy: default-src 'none'; sandbox`, `X-Content-Type-Options: nosniff`) | **Passed** |
| Unauthenticated download attempt | `GET` no cookie | `401` | **Passed** |
| Unauthorized deletion by Peer B | `DELETE` as Peer B | `403` | **Passed** |
| Employee self-uploading HR-only `OfferLetter` | `POST` as Sunil | `403` | **Passed** |
| Spoofed `.pdf` (`MZ...<script>alert(1)</script>`), Oversize (`>10MB`), Path Traversal (`../../evil.pdf`) | `POST` as Sunil | `400` on all three | **Passed** |
| Public/static URL probe `/private/employee-documents/<storageKey>` & JSON `storageKey` leak check | `GET /private/...` + list JSON inspection | `404`; `metadataLeaksStorageKey: false` | **Passed** |
| **Employee photo access (`GET /api/v1/employees/[id]/photo`)** | Peer B (`HR`, Factory B) fetches Sunil (`PROD`, Factory A) photo | **`200` (Returned image bytes!)** | **Gap (`SEC-09`)** — only `companyId` checked, no role/dept check. |

---

## 8. Digital ID & QR Verification Results

- **Token Mechanics:** Server-generated `crypto.randomBytes(24).toString('base64url')` (`32` URL-safe characters), stored on `Employee.qrVerificationToken` (`@unique`). Tokens are **static** (no automatic time expiry) and **reusable indefinitely** until rotated by HR/Admin (`rotateQrToken: true`) or employee `status !== 'Active'`.
- **Verification Results:**
  - Valid token (`GET /api/v1/employees/verify/[token]`): `200`, `valid: true`, `verificationStatus: "ACTIVE_VERIFIED"`.
  - Short/malformed token (`abc`): `400` (`INVALID_TOKEN`).
  - Guessed unknown 32-char token & rotated old token reuse: `404` (`INVALID_TOKEN`).
  - Inactive employee (`status: 'Inactive'`): `200` with `valid: false`, `verificationStatus: "INACTIVE_EMPLOYEE"`.
  - **PII / Profile Exposure:** Response exposed `employeeCode`, `fullName`, `designation`, `department`, `employmentType`, `joiningDate`, `joiningDateFormatted`, `tenureLabel`, `status`, `siteName`, `siteCode`. Zero Aadhaar, PAN, bank account, email, phone, salary, documents, or internal `employee.id` UUIDs were exposed (`leaksPan/Bank/WorkEmail/EmployeeUuid: false`).
  - **Minor Exposure (`SEC-11`):** Public endpoint has no rate limiting and includes raw ISO `joiningDate` timestamp alongside formatted date.

---

## 9. Attendance Correction Security Results

- Missing reason or future date: `400`; invalid `requestedClockIn: "not-a-timestamp"` threw **`HTTP 500`** (`SEC-10`).
- Forged `employeeId` on correction submission (`employeeId: peerB.id`): **`403`**.
- Self-approval by Sunil: **`403`**; Approval by Peer B: **`403`**; Approval by Supervisor via `reviewCorrection`: **`403`**; Unrelated department Manager: **`403`**; Re-review of finalized correction: **`409`**.
- Same-department Manager approval: **`200`**, transactionally updated `Attendance` (`Present`, `Manually Corrected`) and wrote `AttendanceAuditLog` (`CorrectionApproved`) preserving non-null `originalValues` and `newValues` JSON snapshots.
- **Bypass Risk (`SEC-01`, `SEC-04`):** Supervisors and self-editing HR/Company Admins can bypass `reviewCorrection` entirely using `action: "editAttendance"` / `"markAttendance"`, which also omits required `reason` enforcement.

---

## 10. Six-Role Permission Matrix (Verified API + UI Behavior)

| Endpoint / Route | Method | Required Role / Scope | Expected Unauth / Denied | Actual Observed Results (`Super Admin` / `Company Admin` / `HR Admin` / `Dept Mgr` / `Supervisor` / `Employee`) | Verdict |
|---|---|---|---|---|---|
| `/api/v1/employees` | `GET` | Company-scoped (`Dept` scoped for Mgr/Sup; self for Emp) | `401` unauth | **`Dept Mgr` & `Supervisor` bypassed dept scope via `?departmentId=<HR>` (`200`, returned 2 HR records!)** | **FAIL (`SEC-02`)** |
| `/api/v1/employees/[id]` | `GET` | HR/Admin all; Mgr/Sup dept; Self only | `403` | **`Supervisor B` (Factory B) viewed `Sunil` (Factory A, same dept) (`200`)** — missing `siteLocationId` check | **FAIL (`SEC-05`)** |
| `/api/v1/employees/[id]` | `PATCH` | HR Admin / Company Admin / Super Admin | `403` | SA `200`, CA `200`, HR `200`, Mgr `403`, Sup `403`, Emp `403` | **PASS** |
| `/api/v1/sites` | `GET` / `POST` | `GET`: tenant; `POST`/`PATCH`: HR/CA/SA | `403` `POST` | `GET`: `200` all roles; `POST`: SA/CA/HR `201`, Mgr/Sup/Emp `403` | **PASS** |
| `/api/v1/attendance` (`markAttendance`/`editAttendance`) | `POST` | Intended: HR/CA/SA/Mgr (dept-scoped, non-self); **Actual: checks `'attendance:manage'`** | `403` Sup & Self | Emp `403`, Cross-site Sup `403`, **Same-site Sup `200` (bypass!), HR Self-mark `200` (bypass!)** | **FAIL (`SEC-01`, `SEC-04`)** |
| `/api/v1/attendance` (`reviewCorrection`) | `POST` | HR/CA/SA or same-dept Mgr (no self) | `403` | Emp `403`, Self `403`, Sup `403`, Cross-dept Mgr `403`, Same-dept Mgr/HR `200` | **PASS** |
| `/api/v1/attendance` | `DELETE` | Blocked for all roles | `403` | `Super Admin` got **`403`** | **PASS** |
| `/api/v1/employees/[id]/documents` & `documents/[docId]` | `GET` / `POST` / `PATCH` / `DELETE` | Confidentiality + owner/HR RBAC | `401` / `403` | Peer `403`, Sup `403`, Mgr `403` (conf)/`200` (cert), HR/CA `200`, Unauth `401` | **PASS** |
| `/api/v1/employees/[id]/photo` | `GET` | Authenticated company user | Should scope | Peer Employee B fetched Sunil's photo (`200`) | **GAP (`SEC-09`)** |
| `/api/v1/payroll` | `GET` | HR/CA/SA all; Emp self | `403` Mgr/Sup | SA/CA/HR `200`, Mgr `403`, Sup `403`, Emp `200` (own) | **PASS** |
| `/api/v1/intelligence/audit-trail` | `GET` | Should restrict to Admin/HR | `403` Emp | **`Employee` received `200` with `100` company audit logs!** | **FAIL (`SEC-03`)** |
| UI Middleware (`/app/hrms`, `/employees`, `/employees/[id]`, `/manager`) | `GET` | Role route guards in `src/proxy.ts` | `307` redirect | Emp blocked from `/hrms`, `/employees`, `/manager`, `/supervisor` (`307`); **Sup accessed `/app/manager` (`200`)** | **MINOR GAP (`proxy.ts`)** |

---

## 11. Database Integrity Findings

- **Audit Trail Preservation:** Verified in `AttendanceAuditLog` that `CheckIn`, `CheckOut`, `CorrectionRequested`, and `CorrectionApproved` preserve both `originalValues` and `newValues` JSON snapshots.
- **No Unnecessary Blobs:** Binary documents and photos are stored outside SQLite on disk (`storageKey` references only; zero base64 binary blobs in DB).
- **Zero Orphaned DB Records Post-Cleanup:** `test_db_integrity.js` confirmed `19` employee records (`0` orphaned), `12` mathematically valid payslips, `5` valid raw materials, `1` production order, `1` active `SiteLocation` (`SITE-MAIN`), `0` employees missing `qrVerificationToken`, and `0` active `EmployeeDocument` rows pointing to missing files.
- **Immutability & Alternate Endpoints:** No REST endpoint exposes `DELETE` or `PATCH` on `AttendanceAuditLog` or `AuditLog`; `DELETE /api/v1/attendance` returns `403`. Correction workflows and check-in/out audit creation execute atomically inside `db.$transaction(...)`. Failed `400`/`403` requests left attendance tables clean.

---

## 12. Local Document Storage Security Assessment

- **Exact Storage Location:** `private/employee-documents/` and `private/employee-photos/` inside `C:\Users\HARI\OneDrive\Desktop\Maa Mahamaya FactoryOS`.
- **Outside Public Web Root:** Yes. Verified outside `public/` and HTTP `/private/employee-documents/<key>` returned **`404`**.
- **File Permissions & Encryption at Rest:** Application writes with `mode: 0o600`. On Windows NTFS (`icacls private\employee-documents`), inherited ACLs grant Full Control to `HARISH\HARI`, `BUILTIN\Administrators`, `NT AUTHORITY\SYSTEM`, and Read/Execute to `HARISH\CodexSandboxUsers`. **`0o600` is strictly an OS DAC permission concept and is NOT encryption at rest.** Files remain stored in plaintext on disk.
- **OneDrive Cloud Sync & Backup Exposure:** Because the project path resides inside a OneDrive-synced directory, unencrypted local vault files (`private/`) and unencrypted SQLite database snapshots (`prisma/backups/*.db`, containing 5 backups sized `897 KB`–`1.06 MB` with employee PII and password hashes) are exposed to workstation/OneDrive backup synchronization unless excluded or moved off synced consumer storage.
- **Orphan File Cleanup / Retention Bug:** Observed **`6` leftover binary files on disk** in `private/employee-documents/` despite **`0` active or deleted `EmployeeDocument` rows** in SQLite (`check_integrity_storage.js`), caused by replaced document versions (`replacedById`) and deletion paths not purging superseded files from disk.
- **Production Suitability:** **Unsuitable for production as-is.** Must migrate file storage to SSE-KMS encrypted private object storage (S3/GCS) with zero local plaintext persistence.

---

## 13. Vulnerabilities & Severity Classification

| Finding ID | Severity | Feature | Vulnerability & Evidence | Reproduction Method | Impact | Recommendation | Real Data Risk / Pre-Pilot Blocker? |
|---|---|---|---|---|---|---|---|
| **SEC-01** | **High** | Attendance & Corrections | **Supervisor Approval Bypass via `editAttendance`:** Same-site Supervisor got `403` on `reviewCorrection` but `200` on `action: "editAttendance"`, flipping a `Flagged` punch to `Present` / `Manually Corrected` (`totalPresent=1`) without a reason. | Authenticate as `supervisor@maa-mahamaya.demo`; call `POST /api/v1/attendance` with `{ action: "editAttendance", employeeId, date, status: "Present" }`. | Supervisors can override geofence-flagged records directly, defeating correction approval controls. | Remove `Supervisor` write access from `markAttendance`/`editAttendance` (or remove `'attendance:manage'` from `Supervisor` in `permissions.ts`). | **Yes** / **Blocker** |
| **SEC-02** | **High** | Employee Directory API | **Cross-Department Scope Bypass:** `GET /api/v1/employees?departmentId=<HR>` overwrites manager/supervisor department filter (`mgrCrossDeptQueryCount: 2`, `supCrossDeptQueryCount: 2`). | Call `GET /api/v1/employees?departmentId=<hrDeptId>` using Manager or Supervisor cookie. | Managers and Supervisors can list employee metadata, attendance logs, workEmail, and phone numbers in unrelated departments. | Ignore or reject query `departmentId` overrides when caller is `Department Manager` or `Supervisor`. | **Yes** / **Blocker** |
| **SEC-03** | **High** | Audit Trail API | **Missing Role Authorization on `/api/v1/intelligence/audit-trail`:** Authenticated `Employee` retrieved `100` company-wide audit logs (`HTTP 200`). | Call `GET /api/v1/intelligence/audit-trail` using an `Employee` session cookie. | Exposes internal admin actions, user emails, IPs, and employee document download events to any employee. | Enforce `Super Admin`, `Company Admin`, or `HR Admin` role check in `/api/v1/intelligence/audit-trail`. | **Yes** / **Blocker** |
| **SEC-04** | **Medium** | Attendance Edit API | **HR/Admin Self-Marking & Optional Reason:** `markAttendance`/`editAttendance` self-edit block applies only to Mgr/Sup; HR Admin self-marked `Present` + `Verified` (`200`) with empty `reason`. | Authenticate as HR/Company Admin linked to an employee; `POST /api/v1/attendance` `markAttendance` on own `employeeId` with no `reason`. | HR/Company Admins can self-verify flagged attendance; manual overrides lack mandatory justification. | Block `employeeId === session.employeeId` for **all** roles in `markAttendance`/`editAttendance`; require non-empty `reason`. | **Yes** / **Recommended before pilot** |
| **SEC-05** | **Medium** | Profile & Dept Oversight | **Supervisor Cross-Site Data Leakage:** Supervisor B (Factory B) read Factory A employee profile via `GET /api/v1/employees/[id]` (`200`); `departmentView` `auditLogs` also omits `siteLocationId`. | Supervisor at Site B queries `GET /api/v1/employees/<siteA_empId>`. | Breaks site isolation for department-wide supervisors. | Enforce `requester.siteLocationId === employee.siteLocationId` for `Supervisor` on `employees/[id]` and `departmentView` `auditLogs`. | **Yes** / **Recommended** |
| **SEC-06** | **Medium** | Geofenced Check-Out | **`clockOut` Ignores Site Geofence:** Check-out from `(28.6139, 77.2090)` (New Delhi, >650 km away) returned `200` and left `verificationStatus: "Verified"`. | Check in at Factory A, then `POST /api/v1/attendance` `clockOut` with far-away coordinates. | Employees can punch out remotely while preserving verified working hours/overtime. | Apply `calculateDistanceMeters` + `maxGpsAccuracyMeters` + policy evaluation on `clockOut` and flag anomalous check-outs. | **Yes** / **Recommended** |
| **SEC-07** | **Medium** | Geofence Trust Model | **Client GPS & Timestamp Spoofing Over Direct HTTP + Missing Site QR:** Sending raw JSON `(22.7196, 75.8577)` succeeded with `distanceMeters: 0`. No Site QR exists (`404`). | Send fabricated lat/lng/accuracy JSON via curl/fetch to `POST /api/v1/attendance`. | Client coordinates are unauthenticated signals; remote API replay can simulate plant presence. | Do not rely solely on browser GPS for high-trust attendance; add rotating gate kiosk codes / IP allowlists for pilot sites. | **Yes** / **Disclosure / Mitigation needed** |
| **SEC-08** | **Medium** | Document Storage | **Plaintext Local Storage in OneDrive Folder & Unpurged Replaced Files:** Files unencrypted (`icacls` inherited ACLs; inside `OneDrive`), `prisma/backups/*.db` unencrypted, and `6` orphan files left on disk vs `0` DB docs. | Upload -> replace document -> inspect `private/employee-documents/` & NTFS ACLs. | Host/OneDrive compromise exposes plaintext IDs/SQLite backups; stale replaced files accumulate indefinitely. | Move `private/` & backups off OneDrive; clean superseded files on archive/delete; migrate to SSE-KMS cloud storage before production. | **Yes** / **Blocker for Production (Documented for Pilot)** |
| **SEC-09** | **Low** | Profile Photo API | **Missing Role/Dept Scope on `/api/v1/employees/[id]/photo`:** Peer Employee B downloaded Sunil's photo (`200`) across departments/sites. | Authenticated Peer calls `GET /api/v1/employees/<sunilId>/photo`. | Cross-department colleague photo enumeration if UUIDs are known. | Restrict photo access to HR/Admin, self, or authorized managers/supervisors within scope. | **Low** |
| **SEC-10** | **Low** | Corrections & Stats | **`HTTP 500` on Bad `requestedClockIn` + `Late` Excluded from `totalPresent` + Sup `/app/manager` Route:** Invalid timestamp returned `500`; `Late` verified check-ins not counted in `totalPresent`; `proxy.ts` allowed Sup onto `/app/manager` (`200`). | Submit `requestedClockIn: "not-a-timestamp"` on `requestCorrection`. | Unhandled 500 error in correction API; understated `totalPresent` for late arrivals; minor UI route exposure. | Validate `requestedClockIn`/`Out` returning `400`; count verified `Late` check-ins appropriately; add `/app/manager` to Sup `proxy.ts` blocklist. | **Low** |
| **SEC-11** | **Low** | Digital ID QR | **Static Non-Expiring Tokens, Raw `joiningDate`, No Rate Limit:** Public `/api/v1/employees/verify/[token]` exposes raw ISO `joiningDate`, lacks throttling, and tokens do not expire automatically. | Repeatedly GET `/api/v1/employees/verify/[token]` without auth. | High-frequency token scraping/enumeration risk (mitigated partly by 192-bit base64url entropy). | Add IP rate-limiting on `/api/v1/employees/verify/[token]`, strip raw ISO `joiningDate` if only formatted string is needed, and consider periodic token rotation. | **Low** |

---

## 14. Tests Executed & Exact Observed Counts

| Suite / Verification Run | Test Count | Passed | Failed | Skipped | Exit Code | Notes |
|---|---|---|---|---|---|---|
| Existing HRMS Security Suite (`node test_hrms_security.js`) | `37` | `37` | `0` | `0` | `0` | Ran live against `npm run start` (`http://localhost:3000`) |
| Independent Live Abuse Script (`hrms_abuse_verify.js`) | `10` Sunil scenarios + Site QR, Vault, Digital ID, Correction & `6x6` Role Matrix | — | — | `0` | `0` | Exploratory abuse probes; confirmed `SEC-02`, `SEC-03`, `SEC-04`, `SEC-05`, `SEC-06`, `SEC-07`, `SEC-09`, `SEC-10` |
| Supervisor Bypass & UI Proxy Probe (`hrms_abuse_verify2.js`) | Flagged check-in + correction + `editAttendance` bypass + `4x4` UI routes | — | — | `0` | `0` | Proved `SEC-01` (same-site Supervisor `editAttendance` `200` bypassing `reviewCorrection` `403`) |
| Database Integrity Check (`node test_db_integrity.js`) | `5` checks (`19` employees, `12` payslips, `5` materials, `1` order, `5` machines) | `5` | `0` | `0` | `0` | Post-cleanup verified; zero orphaned DB records (`6` stale binary files noted in `private/`) |

*(Note: Individual pass/fail counts on the exploratory abuse probes reflect exploitation outcomes documented in Section 13 rather than unit assertions.)*

---

## 15. Production & Pilot Blockers

1. **Before Controlled Pilot (Must Fix First):**
   - Resolve **`SEC-01`** (block `Supervisor` and unauthorized mutations from `markAttendance`/`editAttendance`), **`SEC-02`** (lock `departmentId` filtering on `GET /api/v1/employees`), **`SEC-03`** (restrict `/api/v1/intelligence/audit-trail` to HR/Admin), **`SEC-04`** (block HR/Admin self-marking & require `reason`), and remove `private/` / `prisma/backups/` from OneDrive-synced storage paths (**`SEC-08`**).
2. **Before General Production Deployment:**
   - Replace local filesystem disk vault with SSE-KMS encrypted Cloud Object Storage (`SEC-08`), add superseded-version file cleanup, implement `clockOut` geofencing (`SEC-06`), enforce Supervisor site boundaries (`SEC-05`), and supplement browser GPS with gate/kiosk or Site QR attestation (`SEC-07`).

---

## 16. Final Verdict

**`SECURITY VERIFICATION FAILED`**

While the newly implemented Digital ID verification gate, Document Vault confidentiality/magic-byte validation, and `clockIn` geofence signal evaluation demonstrate sound engineering foundations, live HTTP abuse testing confirmed **three High-severity authorization and scope bypasses (`SEC-01`, `SEC-02`, `SEC-03`)** plus unencrypted OneDrive-synced storage and self-edit gaps (`SEC-04`, `SEC-08`). Consistent with audit standards, these controls must be remediated and re-verified before executive pilot sign-off.

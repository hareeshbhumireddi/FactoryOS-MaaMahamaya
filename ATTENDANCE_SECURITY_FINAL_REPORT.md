# ATTENDANCE & SITE QR SECURITY FINAL REPORT

**Project:** FactoryOS AI — Maa Mahamaya Industries  
**Date:** 2026-12-01  
**Primary Modules:** `src/app/api/v1/attendance/route.ts`, `src/lib/geofence.ts`, `src/app/api/v1/sites/route.ts`, `src/app/api/v1/sites/verify/[token]/route.ts`, `src/lib/hrms-access.ts`, `src/proxy.ts`  

---

## 1. End-to-End Attendance Verification & Authorization Policy

### 1.1 Check-In & Check-Out Telemetry Pipeline
- **Identity & Timestamp Authority:** `employeeId` is derived strictly from signed `session.employeeId` (`403` on forged body `employeeId`); `clockIn`, `clockOut`, and attendance `date` are always written using server UTC time. Client timestamp skew `> 5 minutes` raises `anomalousFlag = true` and `OperationalAlert`.
- **Geofence & Accuracy Evaluation (Check-In + Check-Out):** Both `evaluateCheckInSecurity` and `evaluateCheckOutSecurity` reject malformed / out-of-bounds / Null-Island `(0,0)` coordinates (`400`), compute WGS-84 Haversine distance against `employee.siteLocation`, enforce `maxGpsAccuracyMeters`, and evaluate `outsideGeofencePolicy` (`FLAG_FOR_REVIEW` vs `STRICT_REJECT`).
  - Failed **check-out** location checks NEVER silently retain check-in's `Verified` status: `FLAG_FOR_REVIEW` logs `checkOutVerificationStatus` and downgrades overall `verificationStatus` to `Flagged` or `Pending Review`; `STRICT_REJECT` rejects `403` while preserving the legitimate `clockIn` record.
- **Counting Policy (`GET /api/v1/attendance`):** Verified non-flagged `Present` and `Late` records both increment `totalPresent` (`lateArrivals` tracked separately), whereas any record with `status === 'Flagged'` or `verificationStatus` in `['Flagged', 'Pending Review', 'Rejected']` is excluded from `totalPresent`, `totalWorkingHours`, and `overtimeHours`.

### 1.2 Role-Based Corrections & Edit Restrictions
- **Supervisors (`SEC-01`, `SEC-05`, `SEC-10`):** Blocked (`403`) from `reviewCorrection`, `markAttendance`, and `editAttendance`; redirected away from `/app/manager` (`307`); strictly restricted to their assigned `departmentId` AND `siteLocationId` across attendance views, `auditLogs`, employee directory, employee profiles, photo reads, and leave oversight.
- **Self-Edit Prohibition (`SEC-04`):** No user (including HR Admin, Company Admin, Super Admin, Department Manager) may call `markAttendance`/`editAttendance` on their own `employeeId` (`403`), nor self-approve a correction (`403`).
- **Mandatory Reason & Non-Verified Manual Edits:** All `markAttendance`/`editAttendance` requests require non-empty `reason` (`400`) and enforce `verificationStatus: 'Manually Corrected'` (never `'Verified'`), writing atomic `AttendanceAuditLog` before/after JSON snapshots. `DELETE /api/v1/attendance` returns `403` for all roles.

---

## 2. Site QR Attendance Verification Model (`SEC-07`)

- **Token Lifecycle (Accurately Documented):** Each `SiteLocation` holds a `192-bit` server-generated `qrToken` (`crypto.randomBytes(24).toString('base64url')`, `@unique`). Depending on admin configuration in `SiteLocationManager`, Site QR is either **static & reusable until rotated** (`qrRotatedAt` updated on rotation, invalidating previous tokens immediately) OR **time-limited** (`qrExpiresAt` enforced with `403` when expired).
- **Combination Modes (`qrVerificationMode`):**
  - `DISABLED`: Site QR verification disabled.
  - `OPTIONAL`: Optional attestation signal (`siteQrVerified: true` recorded if valid QR matches active assigned site).
  - `REQUIRED`: Server rejects check-in (`403`) unless a valid, non-expired, active `siteQrToken` matching the employee's assigned `siteLocationId` is verified alongside geofence rules. Valid QR + outside geofence remains `Flagged`.
- **Secret Isolation:** `GET /api/v1/sites` strips `qrToken` for non-admin roles (`Employee`, `Supervisor`, `Department Manager`). `GET /api/v1/sites/verify/[token]` requires authentication (`401`), enforces rate limiting (`429`), checks site assignment (`403` on wrong/inactive/expired site), and never leaks coordinates or employee details.

---

## 3. Residual Limitations & Pilot Guidance

- **Browser GPS Spoofing Limitation:** Browser Geolocation (`latitude`, `longitude`, `accuracyMeters`) remains a client-originated telemetry signal and cannot be cryptographically trusted by itself against OS-level location spoofing. Enabling `qrVerificationMode = 'REQUIRED'` with periodic gate QR rotation / optional expiry (`24h`), paired with `STRICT_REJECT` or physical supervisor gate verification (`/verify/employee/[token]`), is recommended for unattended factory gates.
- **No Biometric Verification:** No facial/fingerprint hardware attestation is implemented or claimed.

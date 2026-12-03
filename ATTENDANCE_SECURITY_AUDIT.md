# ATTENDANCE SECURITY AUDIT

**Project:** FactoryOS AI — Maa Mahamaya Industries  
**Scope:** Geofenced Check-In/Out, Spoofing & Tampering Mitigations, Server Time Authority, & Immutable Correction Audit Trail  
**Date:** 2026-12-01  

---

## 1. Site Location & Geofencing Engine

Implemented in [`src/lib/geofence.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/geofence.ts) and [`src/app/api/v1/sites/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/sites/route.ts):

- Configurable `SiteLocation` entities hold `latitude`, `longitude`, `geofenceRadiusMeters` (e.g., `250m` for `SITE-MAIN`), `maxGpsAccuracyMeters` (e.g., `150m`), and `outsideGeofencePolicy` (`'FLAG_FOR_REVIEW'` or `'STRICT_REJECT'`).
- Distance calculation uses the WGS-84 spherical Haversine formula (`calculateDistanceMeters`).
- Coordinate sanitization (`validateCoordinates`) rejects non-numeric/infinite values, out-of-range lat/lng (`[-90, 90]` / `[-180, 180]`), and Null Island `(0, 0)` with `HTTP 400`.
- Missing site assignment or inactive employee status (`Inactive`, `Resigned`, `Terminated`) blocks check-in (`HTTP 400` / `HTTP 403`).

---

## 2. Check-In Security Flow & Tampering Mitigations

Enforced server-side in [`src/app/api/v1/attendance/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/attendance/route.ts):

| Security Threat | Mitigation Implemented | Outcome / HTTP Status |
|---|---|---|
| **Identity Impersonation** | Server derives actor strictly from `session.employeeId`; any forged `body.employeeId !== session.employeeId` is rejected. | `HTTP 403` |
| **Client Clock Spoofing** | Server always writes `clockIn` / `clockOut` / `date` from `new Date()` UTC server time; `clientTimestamp` skew `> 5 minutes` triggers `anomalousFlag = true` and flags attendance. | Flagged + Alert logged |
| **Outside Geofence Check-In** | Under `FLAG_FOR_REVIEW`: creates `status: 'Flagged'`, `verificationStatus: 'Flagged'`, logs distance/coordinates & high-severity `OperationalAlert`. Under `STRICT_REJECT`: blocks creation. | `HTTP 200` (Flagged, NOT Present) or `HTTP 403` |
| **Low GPS Accuracy / Missing GPS** | Under `FLAG_FOR_REVIEW`: logs `status: 'Flagged'`, `verificationStatus: 'Pending Review'`. Under `STRICT_REJECT`: rejects punch-in. | `HTTP 200` (Flagged) or `HTTP 403` |
| **Flagged Attendance Counting Abuse** | `GET /api/v1/attendance` explicitly excludes records with `status: 'Flagged'` or `verificationStatus` in `['Flagged', 'Pending Review', 'Rejected']` from `totalPresent`, `totalWorkingHours`, `lateArrivals`, and `overtimeHours`. | Not counted as Present |
| **Duplicate Same-Day Check-In** | Rejects second `clockIn` on the same factory date unless prior correction/shift logic allows. | `HTTP 400` |
| **Unauthorized Attendance Deletion** | `DELETE /api/v1/attendance` is blocked across **all roles** to preserve attendance & audit integrity. | `HTTP 403` |

---

## 3. Immutable Correction Audit Trail & Self-Approval Prevention

- Every direct edit, flagged punch, correction submission, approval, and rejection appends an immutable record to `AttendanceAuditLog` capturing:
  - `attendanceId`, `companyId`, `action`, `modifiedById`, `modifiedByName`, `modifiedByRole`
  - `originalValues` (JSON before-snapshot)
  - `newValues` (JSON after-snapshot)
  - `reason`, `approvalDetails`, `verificationStatus`, `createdAt`
- **RBAC Approval Guards:**
  - Employees **cannot** self-approve their own correction requests (`HTTP 403`).
  - Supervisors can view shift/dept alerts and flagged logs (`canApproveCorrections={false}` in UI), and are **blocked** from approving/rejecting corrections server-side (`HTTP 403`).
  - Department Managers can approve/reject corrections **only** for employees within their own `departmentId`; cross-department attempts return `HTTP 403`.
  - HR Admin / Company Admin / Super Admin retain tenant-wide correction oversight (still blocked from self-approval).

---

## 4. Honest Security Boundaries & Limitations

- **GPS Is a Location Signal, Not Cryptographic Proof:** Browser Geolocation API coordinates (`navigator.geolocation`) come from the client OS/browser and can be spoofed by developer tools, mock-location apps, or HTTP proxies.
- **No Biometric Verification Claimed:** FactoryOS does not include hardware biometric / liveness authentication.
- **Residual Mitigations Recommended for Production:** Pair browser geofencing with plant kiosk/Wi-Fi IP allowlists or supervised badge gate scanning (`/verify/employee/[token]`) for high-assurance factory floor presence.

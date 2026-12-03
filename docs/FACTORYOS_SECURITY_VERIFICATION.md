# FACTORYOS — SECURITY VERIFICATION REPORT

## 1. Security Hardening Applied
- **Eliminated Stale `checkRole()` Role Bypass Gaps & False `403`s:** Normalized legacy aliases in `src/lib/auth.ts` and replaced ad-hoc string lists across 7 ERP APIs with explicit `hasPermission()` checks.
- **Secured `/api/v1/contacts`:** Closed unguarded `GET` exposure (now rejects `Employee` with `403`) and enforced tenant `companyId` + `contacts:manage` on `POST`, `PUT`, and `DELETE`.
- **Removed Hardcoded Default Passwords (`password123`) from Settings UI/API:** Unified `POST /api/v1/settings` `inviteUser` onto atomic `Employee` + inactive `User` + single-use crypto `Invitation` tokens, blocking `Super Admin` assignment by non-Super Admins (`403`).
- **Tenant Isolation on Procurement & Quality:** Added missing `companyId` ownership verification on `updateRequisitionStatus`, `selectQuotation`, `createGRN`, and `createInspection` (`materialBatchId`).
- **Aligned UI Proxy Middleware (`src/proxy.ts`):** Normalized roles and restricted `Employee` to `/app/portal` and `Supervisor`/`Department Manager` from `/app/settings` & `/app/finance`.

## 2. Preserved Security Controls (Verified via `test_residual_security.js`)
- `SEC-02`: Self-approval prohibition across all roles (`403`), cross-dept manager rejection (`403`), atomic leave/approval claims (`409`).
- `SEC-03`: PII/PAN/Aadhaar/IP/token/path redaction in `AuditLog` and `AttendanceAuditLog`.
- `SEC-05`: Allowlisted employee directory DTOs omitting salary, banking, and vault storage keys.
- `SEC-07`: Rotating Site QR validation (`404` on rotated token, `403` inactive/expired, `400` out-of-range GPS geofence).
- `SEC-08`: Off-OneDrive AES-256-GCM (`FOSV2`) encryption, fail-closed (`503` if key missing), tamper detection (`500`).
- `SEC-11`: Header-spoof-hardened rate limiting (`429` + `Retry-After`).

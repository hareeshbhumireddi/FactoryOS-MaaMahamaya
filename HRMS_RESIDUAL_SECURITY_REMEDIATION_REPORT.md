# HRMS Residual Security Remediation Report (Priorities 1–7)

**Date:** 2026-12-01  
**Project:** Maa Mahamaya FactoryOS (Single-Tenant Pilot Workspace)  
**Triggering Audit:** `HRMS_FINAL_INDEPENDENT_SECURITY_VERIFICATION.md` (`SECURITY VERIFIED WITH CONDITIONS — PILOT NOT YET APPROVED`)  
**Scope:** Strictly targeted security remediation of Priorities 1–7 identified by the independent read-only audit; zero unrelated UI redesign, zero feature bloat, zero database resets, and zero secrets disclosed.

---

## Executive Summary

All 7 residual security priorities discovered in the prior independent security audit have been remediated in the backend APIs, security utilities, vault configuration, and backup tooling:

| Priority | Finding ID | Vulnerability / Gap | Remediation Implemented | Primary Files |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **SEC-02** | Cross-department leave approval by `Department Manager`, missing status transition checks, and `Super Admin` / `Owner` self-approval exemptions in `/api/v1/leaves`, `/api/v1/approvals`, and `/api/v1/intelligence/approvals` | Role allowlist (`CORRECTION_APPROVER_ROLES`), server-resolved `getRequesterEmployeeScope(session)` dept enforcement, unconditional self-approval ban for all roles, atomic `Pending` state transition claim (`409` on conflict), forged `employeeId` rejection (`403`), and transactional `LeaveBalance` + `AuditLog` updates | `src/app/api/v1/leaves/route.ts`, `src/app/api/v1/approvals/route.ts`, `src/app/api/v1/intelligence/approvals/route.ts` |
| **2** | **SEC-11** | Rate limiter trusted client-controlled `X-Forwarded-For` and `X-Real-IP` headers unconditionally, allowing trivial throttling bypass via header rotation | Added `TRUST_PROXY === 'true'` gate (default ignored -> `'direct-client'`), IPv4/IPv6 syntax validation on trusted rightmost hop, separate client/user/per-token/enumeration sliding-window buckets, `429` + `Retry-After`, and explicit single-instance process-local documentation | `src/lib/rate-limit.ts`, `src/app/api/v1/employees/verify/[token]/route.ts`, `src/app/api/v1/sites/verify/[token]/route.ts` |
| **3** | **SEC-08** | Document vault had no runtime key in `.env` and silently degraded to plaintext storage on upload | Provisioned 256-bit `EMPLOYEE_VAULT_ENCRYPTION_KEY` + `EMPLOYEE_VAULT_KEY_ID="k1"` in gitignored `.env`; upgraded vault envelope to key-versioned AES-256-GCM (`FOSV2` with AAD header) + `EMPLOYEE_VAULT_LEGACY_KEYS` rotation support; enforced fail-closed `503` on upload if key missing and `500` on wrong/tampered/plaintext reads; added non-secret `vaultDiagnostics` to Admin `/api/v1/settings` and `/api/v1/employees/[id]/documents` | `.env` (gitignored), `src/lib/employee-documents.ts`, `src/app/api/v1/employees/[id]/documents/route.ts`, `src/app/api/v1/employees/documents/[documentId]/route.ts`, `src/app/api/v1/employees/[id]/photo/route.ts`, `src/app/api/v1/settings/route.ts` |
| **4** | **SEC-08 / Backup** | Historical unencrypted `.db` backups inside OneDrive-synced `prisma/backups/` + lack of encrypted off-OneDrive backup script and tested restore drill | Inventoried all 5 legacy `prisma/backups/*.db` files and off-OneDrive backups read-only without deleting/modifying them; built `scripts/backup-vault-db.mjs` producing AES-256-GCM encrypted `.db.enc` snapshots (`FOSBK1`) + `.sha256.json` manifests outside OneDrive and validated a full isolated `%TEMP%` restore drill (`PRAGMA integrity_check = ok`, SHA-256 & live DB counts match) | `scripts/backup-vault-db.mjs`, `C:\Users\HARI\AppData\Local\FactoryOS-Vault\backups\` |
| **5** | **SEC-03** | Raw `AuditLog.details` returned unsanitized, risking disclosure of embedded PII, IPs, tokens, or local filesystem paths | Implemented `sanitizeAuditDetails()` redacting emails, IPv4/IPv6 addresses, phone numbers, Aadhaar, PAN, 9–18 digit account numbers, JWT/Bearer/token patterns, and Windows/UNC/Unix local paths, plus free-text `Reason`/`Notes`/`Remarks` minimization for non-HR/Admin scoped roles; applied to `/api/v1/intelligence/audit-trail` and `AttendanceAuditLog` outputs in `/api/v1/attendance` | `src/lib/hrms-access.ts`, `src/app/api/v1/intelligence/audit-trail/route.ts`, `src/app/api/v1/attendance/route.ts` |
| **6** | **SEC-05** | `GET /api/v1/employees/[id]` exposed document lists and onboarding gaps to `Supervisor`, inconsistent with `403` on `/documents`, and exposed rich filename/uploader fields to `Department Manager` | Aligned `GET /api/v1/employees/[id]` with `/documents`: `Supervisor` receives `documents: []`, `recommendedMissingDocuments: []`, and `permissions.canViewDocuments: false`; `Department Manager` receives only minimal non-confidential metadata (`id, category, title, verificationStatus, expiryDate, isConfidential, version, createdAt`) on both profile and `/documents` | `src/app/api/v1/employees/[id]/route.ts`, `src/app/api/v1/employees/[id]/documents/route.ts` |
| **7** | **SEC-07** | Site QR lifecycle policy, exposure boundaries, and verification audit trail needed explicit verification and audit logging | Documented static vs expiring/rotating poster token lifecycle (`SiteLocation.qrToken`, `qrExpiresAt`, `qrRotatedAt`, `qrVerificationMode`), verified `GET /api/v1/sites` redacts `qrToken` for non-admins while HR/Admin sees management controls in `SiteLocationManager`, and added non-secret `SITE_QR_VERIFIED` / `SITE_QR_VERIFY_REJECTED` `AuditLog` events in `/api/v1/sites/verify/[token]` | `src/app/api/v1/sites/verify/[token]/route.ts`, `src/app/api/v1/sites/route.ts`, `src/components/hrms/SiteLocationManager.tsx` |

---

## Detailed Engineering Notes by Priority

### Priority 2 (`SEC-11`) Deployment Limitation Notice
- `src/lib/rate-limit.ts` maintains sliding-window buckets in `globalThis.__factoryOsRateBuckets` strictly inside a single Node.js server process.
- This is suitable for single-instance pilot deployment, **not** horizontally scaled multi-node clusters. Production multi-instance deployments must swap `buckets` for a shared atomic store (e.g., Redis `INCR`/`ZREMRANGEBYSCORE`).
- `TRUST_PROXY` defaults to disabled (`'direct-client'`). When enabled (`TRUST_PROXY=true`), only the rightmost trusted-hop IP (`TRUST_PROXY_HOPS`, default `1`) matching strict IPv4/IPv6 syntax is accepted.

### Priority 7 (`SEC-07`) Site QR Lifecycle Policy
1. **Token Model:** Cryptographically random 24-byte `base64url` token (`32` chars) stored per `SiteLocation`, configured per plant site by HR/Admin (`POST`/`PATCH /api/v1/sites`). Default gate posture uses static poster tokens (`qrExpiresAt: null`) that stay active until rotated/deactivated, with optional 1–8760 hour TTL (`qrExpiresInHours`).
2. **Rotation & Revocation:** Triggering `rotateQrToken: true` immediately replaces `qrToken` and timestamps `qrRotatedAt`, causing prior scanned posters to fail with HTTP `404` on `/api/v1/sites/verify/[token]` and attendance check-in.
3. **Inactive / Disabled / Expired / Cross-Site Handling:** Inactive sites (`status !== 'Active'`), disabled mode (`qrVerificationMode === 'DISABLED'`), expired tokens (`qrExpiresAt < now`), and employees assigned to another `siteLocationId` are rejected with HTTP `403`.
4. **Exposure Boundaries:** `GET /api/v1/sites` strips `qrToken` (`undefined`) for non-admin sessions (`Employee`, `Supervisor`, `Department Manager`) and provides `qrToken` only to `SITE_ADMIN_ROLES` (`Super Admin`, `Company Admin`, `HR Admin`, `Owner`, `Admin`). Verification responses omit GPS coordinates.
5. **Dual-Factor Geofence Policy:** `REQUIRED` mandates both a valid scanned site QR and valid GPS check within geofence radius (`POST /api/v1/attendance`); `OPTIONAL` records `siteQrVerified: true` as an additional verification signal; QR alone never overrides an out-of-geofence coordinate (`SEC-06`/`SEC-07`).

---

**Remediation Status:** `RESIDUAL SECURITY ISSUES FIXED — READY FOR INDEPENDENT RE-VERIFICATION`

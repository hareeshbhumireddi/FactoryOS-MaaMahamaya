# FACTORYOS — SECURITY & RELIABILITY AUDIT

## 1. Verified Security Controls (Strong)
- **Authentication & Sessions:** `HS256` JWT stored in `httpOnly`, `sameSite: 'lax'`, `secure` (in prod) `session` cookie; passwords hashed with `bcryptjs` (salt rounds `10`). Production enforces `JWT_SECRET` presence (`src/lib/auth.ts:6-8`).
- **HRMS & Approval Authorization (`SEC-02`):** Verified by `test_residual_security.js` (`51 passed, 0 failed`):
  - Forged `employeeId` on leave application rejected (`403`).
  - Unconditional self-approval prohibition (`403`) across ALL roles on `/api/v1/leaves`, `/api/v1/approvals`, and `/api/v1/intelligence/approvals`.
  - Department-scoped leave review enforced authoritatively from DB (`403` cross-dept for `Department Manager`).
  - Atomic `Pending` update prevents concurrent double-approval (`409 Conflict`).
- **Encrypted Document Vault (`SEC-08`):** Employee & candidate documents stored off-OneDrive with key-versioned `FOSV2` AES-256-GCM encryption, fail-closed (`503` if key missing), and legacy key rotation (`EMPLOYEE_VAULT_LEGACY_KEYS`).
- **Metadata & PII Privacy (`SEC-03` / `SEC-05`):** Allowlisted employee directory DTOs omit salary/banking/storage keys; `sanitizeAuditDetails` redacts emails, PAN, Aadhaar, phones, bank accounts, JWTs, IPv4/IPv6, and file paths.
- **Rate Limiting (`SEC-11`):** Public token/QR endpoints reject header-spoof bypasses (`X-Forwarded-For` / `X-Real-IP`) and return `429` + `Retry-After`.
- **Site QR & Geofencing (`SEC-07`):** Site QR tokens support admin rotation (immediate `404` on rotated token), expiry/inactive `403`, and GPS geofence check (`400` out-of-range).

## 2. Identified Vulnerabilities & Reliability Gaps
| Severity | Finding | Location | Details |
|---|---|---|---|
| **HIGH** | Legacy `checkRole()` mismatch blocks active roles & relies on `Super Admin` bypass | `src/lib/auth.ts:59-62`, `finance`, `orders`, `contacts`, `inventory`, `machines`, `production`, `raw-materials` | `checkRole` checks `'Admin'`, `'Manager'`, `'Production'`, `'Warehouse'`, `'Accountant'` instead of calling `normalizeRole()` or accepting `Company Admin`, `Department Manager`, `Supervisor`. |
| **HIGH** | `POST /api/v1/settings` blocks `Super Admin` & `Company Admin` + allows legacy role injection (`Admin`, `Viewer`, etc.) without `Employee` linkage | `src/app/api/v1/settings/route.ts:79,128` | Checks `role !== 'Owner' && role !== 'Admin'`; allows inviting unlinked `User` accounts with `password123` default in Settings UI. |
| **MEDIUM** | `GET /api/v1/contacts` lacks role restrictions | `src/app/api/v1/contacts/route.ts:5-28` | Any authenticated session (`Employee` included) can fetch the supplier & customer directory via API (`src/proxy.ts` blocks UI `/app/contacts` for Employee, but API lacks role guard). |
| **MEDIUM** | In-memory fixed-window rate limiter | `src/lib/rate-limit.ts` | Resets on restart and is per-process (would require Redis in clustered production). |
| **MEDIUM** | Single-node SQLite (`prisma/dev.db`) | `prisma/schema.prisma` | Fine for single-plant pilot on single process; not suited for multi-region HA or heavy concurrent writes without PostgreSQL migration. |
| **LOW** | Password reset & invitations have no SMTP delivery | `src/app/api/v1/auth/password-reset`, `invitations` | Requires manual link sharing or UI handling until SMTP is integrated. |
| **LOW** | Unused legacy `Settings` invitation flow vs HRMS onboarding | `src/app/app/settings/page.tsx:35-36` | Default invite state uses `Viewer` + `password123` while HRMS uses secure single-use `/activate` tokens. |

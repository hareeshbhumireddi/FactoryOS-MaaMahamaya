# HRMS Residual Security Regression & Verification Report

**Date:** 2026-12-01  
**Project:** Maa Mahamaya FactoryOS  
**Verification Scope:** Post-remediation static checks, production build, synthetic multi-role HTTP security tests (`test_residual_security.js`, `test_hrms_security.js`, `test_sec_remediation.js`), isolated backup/restore drill, legacy ERP/HRMS regression suites, and Playwright E2E suite.  
**Honest Disclosure:** The checks below are developer/remediation verification runs executed immediately after the final source edit; independent third-party/read-only re-verification is still recommended prior to pilot approval.

---

## 1. Execution Matrix (All Commands Run After Final Edit)

| Verification Command | Mode | Exit Code | Result / Scope |
| :--- | :--- | :--- | :--- |
| `npx prisma validate` | Sandboxed | `0` | Schema `prisma\schema.prisma` valid |
| `npx tsc --noEmit` | Sandboxed | `0` | 0 TypeScript errors across project |
| Targeted `npx eslint <15 touched/added files>` | Sandboxed | `0` | **0 errors, 0 warnings** across all modified & new files (`src/lib/*`, modified `/api/v1/*`, `scripts/backup-vault-db.mjs`, `test_residual_security.js`) |
| `npm run lint` (repo-wide baseline) | Sandboxed | `1` | `228` pre-existing legacy issues (`133` errors, `95` warnings) in untouched legacy UI/test/AI files; 0 issues in remediation files |
| `npx next build --webpack` | Unsandboxed (`BypassSandbox: true`, Windows OneDrive `.next` mkdir workaround) | `0` | Compiled successfully; TypeScript verified; 72 static/dynamic routes generated cleanly |
| `node scripts/backup-vault-db.mjs` | Unsandboxed (`BypassSandbox: true`, writes outside workspace to `%LOCALAPPDATA%`) | `0` | Created `dev_backup_2026-12-01T15-54-01-768Z.db.enc`, `.sha256.json` manifest, passed `%TEMP%` restore drill (`PRAGMA integrity_check = ok`, counts match `prisma\dev.db`), and inventoried 7 backups |
| `node test_residual_security.js` | Unsandboxed (`BypassSandbox: true`) | `0` | **46 passed, 0 failed** across Priorities 1–7 (`1` subcheck informational skip: wrong-site mismatch skipped because `prisma/dev.db` has 1 plant site) |
| `node test_hrms_security.js` | Unsandboxed (`BypassSandbox: true`) | `0` | **37 passed, 0 failed** |
| `node test_sec_remediation.js` | Unsandboxed (`BypassSandbox: true`) | `0` | **48 passed, 0 failed** |
| `node test_db_integrity.js` | Unsandboxed | `0` | All database ledger/payroll/inventory checks passed |
| `node test_roles.js` | Unsandboxed | `0` | All 6 role login & HTTP access checks passed |
| `node test_workflows.js` | Unsandboxed | `0` | **43 passed, 0 failed** |
| `node test_advanced_modules.js` | Unsandboxed | `0` | Passed 100% (Procurement, QMS, Traceability, Activation tokens) |
| `node test_intelligence.js` | Unsandboxed | `0` | Passed 100% (Supplier perf, Approval self-ban, Inventory reservation, Alerts, Audit) |
| `node test_shift_handover.js` | Unsandboxed | `0` | Passed 100% (RBAC, AI shift summary, Draft/Submit/Acknowledge workflow) |
| `npx playwright test --reporter=list` | Unsandboxed (`BypassSandbox: true`) | `0` | **19 passed, 0 failed** (`40.7s`) across desktop, mobile (`360px`–`1920px`), dashboard audit, HRMS lifecycle, Digital ID, and shift handover |

---

## 2. Priority 1–7 Regression Coverage (`test_residual_security.js`)

- **Priority 1 (`SEC-02`) Leave & Approval Authorization (15 checks):** Verified forged `employeeId` on leave apply rejected (`403`); `Employee` denied `GET /api/v1/leaves?approvalView=true` (`403`); cross-department `Department Manager` approval blocked (`403`) even when caller injects `departmentId` and `siteLocationId` overrides; `Supervisor` and `Employee` blocked from leave/approval decisions (`403`); self-approval blocked for `Department Manager` and `Super Admin` (`403`); valid same-department manager decision permitted (`200`); duplicate decision after `Pending` rejected (`409 Conflict`).
- **Priority 2 (`SEC-11`) Rate Limiter Spoofing & Reset (4 checks, isolated `next start` port `3009` with `TRUST_PROXY=false`, `QR_VERIFY_RATE_LIMIT=3`, `QR_VERIFY_WINDOW_MS=1500`):** Verified rotating `X-Forwarded-For`, `X-Real-IP`, and malformed header strings cannot bypass limits (`429` on 4th probe + `Retry-After` + safe JSON), verified recovery (`404`) after `1700ms` window expiration, and verified `GET /api/v1/sites/verify/[token]` `429` + `Retry-After`.
- **Priority 3 (`SEC-08`) Document Vault Encryption & Fail-Closed Diagnostics (11 checks across main port `3000` and isolated ports `3009`/`3010`/`3011`):** Verified Admin `GET /api/v1/settings` returns non-secret `vaultDiagnostics` while non-admin omits it and secret key material is never leaked; uploaded synthetic PDF over HTTP (`201`); verified disk blob starts with `FOSV2` magic header with zero `%PDF-1.4` / plaintext leakage; verified authorized download matches original bytes; verified corrupted ciphertext/GCM tag fails with HTTP `500`; verified missing key blocks upload fail-closed with HTTP `503`; verified wrong key fails download cleanly with HTTP `500`; verified key rotation (`k1` -> active `k2` + `EMPLOYEE_VAULT_LEGACY_KEYS`) decrypts `k1` document (`200`).
- **Priority 4 (`SEC-08`) Encrypted Backup Restore Drill (1 check):** Invoked `scripts/backup-vault-db.mjs --restore-drill` and confirmed SHA-256 + GCM auth-tag + `PRAGMA integrity_check = ok` + active `prisma/dev.db` untouched + `%TEMP%` staging directory cleaned.
- **Priority 5 (`SEC-03`) Audit Trail PII/Token/Path Redaction (3 checks):** Inserted temporary synthetic `AuditLog` and `AttendanceAuditLog` entries containing email, IPv4, IPv6 (`2001:db8::99`), phone (`+91 98765 43210`), Aadhaar (`1234 5678 9012`), PAN (`ABCDE1234F`), 12-digit account number, JWT, and Windows file path (`C:\Users\HARI\...`); verified all sensitive tokens redacted on both HR Admin and Manager queries, plus Manager free-text `Reason` minimization.
- **Priority 6 (`SEC-05`) Profile Metadata Exposure (3 checks):** Confirmed `Supervisor` calling `GET /api/v1/employees/[id]` receives `documents: []`, `recommendedMissingDocuments: []`, and `permissions.canViewDocuments: false`; confirmed `Department Manager` receives only minimal non-confidential metadata without `originalName`, `description`, `verificationNotes`, `uploadedBy`, or `verifiedBy`.
- **Priority 7 (`SEC-07`) Site QR Lifecycle & Redaction (7 checks + 1 informational skip):** Confirmed non-admin `GET /api/v1/sites` omits `qrToken`, Admin receives `qrToken`, valid assigned employee scan returns `200`, rotated old token fails (`404`), inactive site fails (`403`), and expired `qrExpiresAt` fails (`403`). Note: wrong-site mismatch check in `test_residual_security.js` skipped cleanly due to single seeded plant site (`SITE-MAIN`); cross-site QR verification rejection was separately exercised in `test_sec_remediation.js` with temporary multi-site fixture.

---

## 3. Cleanliness & Post-Test Hygiene
- Synthetic rows, temporary vault blobs, and temporary `%TEMP%` drill directories created by `test_residual_security.js` and `scripts/backup-vault-db.mjs` were cleaned up in `finally` blocks (`activeDocRows: 0`, `activePhotoRows: 0` pre-existing state preserved).
- Active production server daemon (`next start`) was stopped cleanly after Playwright verification completed.

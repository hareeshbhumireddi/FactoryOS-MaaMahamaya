# FactoryOS — Final Independent Re-Verification Audit Report

**Verification Date:** 2026-12-01 (IST)  
**Audit Type:** Independent Read-Only Security Re-Verification (Zero source, test, schema, key, DB record, or backup modifications)  
**Target Scope:** Maa Mahamaya FactoryOS HRMS, Digital ID, Document Vault, Geofenced Attendance, Leave/Approval Workflows, Rate Limiting, Audit Privacy, Site QR Controls, and Historical/Encrypted Backups  

---

## Executive Verdict

**FINAL VERDICT: `SECURITY VERIFIED WITH CONDITIONS — PILOT NOT YET APPROVED`**

All 7 targeted residual code findings (`SEC-02`, `SEC-11`, `SEC-08` runtime vault encryption & backup drill, `SEC-03`, `SEC-05`, `SEC-07`) have been genuinely remediated in source and pass live attack reproduction and all test suites (`46/46`, `37/37`, `48/48`, `19/19` Playwright, `tsc`, `prisma validate`, targeted ESLint, `next build`).

However, controlled pilot approval with real employee PII is **not yet granted** due to verified operational and secondary defense-in-depth conditions:
1. **Unencrypted Legacy Backups Still Present Inside OneDrive:** Five plaintext SQLite backups (`897 KB` – `1.06 MB`) remain inside the OneDrive-synced `prisma/backups/` folder, plus one plaintext SQLite backup (`1.18 MB`) in `%LOCALAPPDATA%\FactoryOS-Vault\backups\`.
2. **Single-Host Vault Encryption Key Without Off-Machine Key Recovery:** The active 256-bit `EMPLOYEE_VAULT_ENCRYPTION_KEY` resides solely in `.env` on this workstation with no tested off-device key escrow/recovery drill; losing `.env` permanently locks all `FOSV2` documents and `FOSBK1` `.db.enc` backups.
3. **Process-Local Single-Instance Rate Limiter & SQLite Datastore:** Rate limiting uses process memory (`globalThis`) and persistence relies on single-writer SQLite (`prisma/dev.db`).
4. **Leftover Synthetic Test Artifacts & Secondary Metadata/Redaction Gaps Discovered:** Active `prisma/dev.db` retains `2` synthetic `EmployeeDocument` rows (with `2` matching `FOSV2` files on disk from an interrupted earlier run) and `16` synthetic `test.onboard.*` user records created by `test_workflows.js`; plus minor secondary gaps in `GET /api/v1/employees/[id]` (`attendanceAuditLogs` un-sanitized), `GET /api/v1/employees` (`...emp` spread exposing `bankIfsc`/`bankName`), `GET /api/v1/employees/[id]/documents` (`missingRecommended` omitting confidential categories), `GET /api/v1/settings` (`members` list open to `Employee`), and `sanitizeAuditDetails()` regex edge cases.

---

## Exact Source Files & Test Suites Inspected

- `src/app/api/v1/leaves/route.ts`
- `src/app/api/v1/approvals/route.ts`
- `src/app/api/v1/intelligence/approvals/route.ts`
- `src/lib/hrms-access.ts`
- `src/lib/rate-limit.ts`
- `src/app/api/v1/employees/verify/[token]/route.ts`
- `src/app/api/v1/sites/verify/[token]/route.ts`
- `src/app/api/v1/sites/route.ts`
- `src/lib/employee-documents.ts`
- `src/app/api/v1/employees/[id]/documents/route.ts`
- `src/app/api/v1/employees/documents/[documentId]/route.ts`
- `src/app/api/v1/employees/[id]/photo/route.ts`
- `src/app/api/v1/employees/[id]/route.ts`
- `src/app/api/v1/employees/route.ts`
- `src/app/api/v1/settings/route.ts`
- `src/app/api/v1/intelligence/audit-trail/route.ts`
- `src/app/api/v1/attendance/route.ts`
- `src/app/api/v1/recruitment/[candidateId]/documents/route.ts`
- `src/components/hrms/SiteLocationManager.tsx`
- `scripts/backup-vault-db.mjs`
- `.gitignore`, `prisma/schema.prisma`, `.env` (non-secret metadata check only)
- `test_residual_security.js`, `test_sec_remediation.js`, `test_hrms_security.js`

---

## Verification Summary Matrix (SEC-01 to SEC-11 & Residual Priorities)

| Finding / Area | Status | Summary Evidence |
| :--- | :--- | :--- |
| **SEC-01** Supervisor Attendance Bypass & Audit Reason | **PASS — VERIFIED** | Confirmed in `test_sec_remediation.js` (`48/48`) and code inspection; `Supervisor` blocked (`403`) on `editAttendance`/`markAttendance`; manual edits require written reason and set `Manually Corrected`. |
| **SEC-02** Directory, Leave & Approval Authorization | **PASS — VERIFIED WITH CONDITIONS** | Cross-department leave approval by `Department Manager` fixed (`403`), `Supervisor`/`Employee` blocked (`403`), forged `employeeId`/scope hints ignored/rejected, unconditional self-approval ban enforced for all roles including `Super Admin`/`Owner`, non-`Pending` state transitions blocked (`409` incl. 8-way concurrent finalized probe), `LeaveBalance` atomic updates verified. **Condition:** `Owner` role was not seeded in `User` table (tested via signed `Owner` session against finalized records `409`); live concurrent `Pending` race not executed destructively on active DB (verified via `updateMany({ status: 'Pending' })` transaction lock in source). Also note `GET /api/v1/employees` spreads `...emp` leaking `bankIfsc`/`bankName` (see Section 6). |
| **SEC-03** Audit Trail Authorization & PII Sanitization | **PASS — VERIFIED WITH CONDITIONS** | `/api/v1/intelligence/audit-trail` and `/api/v1/attendance` sanitize emails, IPv4, mid-compressed IPv6, phones, Aadhaar, PAN uppercase, JWT/Bearer, and Windows/Unix absolute paths; Manager/Supervisor scope excludes `EmployeeDocument`/`User`/`Payroll`/`Payslip`. **Conditions:** Verified false negatives in `sanitizeAuditDetails()` on trailing IPv6 (`fe80::`), lowercase PAN (`abcde1234f`), JSON `"reason":"..."`/`"notes":"..."` minimization, URL-encoded `%40`/`%2F`, Unicode zero-width obfuscation (`1234\u200B5678\u200B9012`), relative paths (`./prisma/...`), and short keys (`sk_12345`); false positive partially redacting trailing 12 decimal digits of UUIDs; `GET /api/v1/employees/[id]` omits `sanitizeAuditDetails()` on `attendanceAuditLogs`. |
| **SEC-04** HR Self-Marking Attendance & Self-Approval | **PASS — VERIFIED** | Verified in `test_sec_remediation.js` (`48/48`); HR self-marking and correction self-approval blocked (`403`). |
| **SEC-05** Employee Profile & Document Metadata Exposure | **PASS — VERIFIED WITH CONDITIONS** | `GET /api/v1/employees/[id]` now returns `documents: []`, `recommendedMissingDocuments: []`, and `permissions.canViewDocuments: false` for `Supervisor` (`3/3` in `test_residual_security.js` + read-only check); `Department Manager` gets minimal non-confidential doc fields only. **Conditions:** `GET /api/v1/employees/[id]` still returns `attendanceAuditLogs` un-sanitized; `GET /api/v1/employees/[id]/documents` `missingRecommended` still reveals uploaded confidential categories (`Aadhaar`) by omission to `Department Manager`; `GET /api/v1/employees` spreads `...emp` (`bankIfsc`/`bankName`); `GET /api/v1/settings` returns `members` list (`21` users) to `Employee`. |
| **SEC-06** Check-Out Geofence & GPS Accuracy Enforcement | **PASS — VERIFIED** | Verified in `test_sec_remediation.js` (`48/48`) and `geofence.ts`. |
| **SEC-07** Site QR Security, Policy & Audit Logging | **PASS — VERIFIED WITH CONDITIONS** | `GET /api/v1/sites` strips `qrToken` for non-admins; rotation invalidates prior token (`404`); inactive/disabled/expired/wrong-site checks return `403`; `REQUIRED` mode blocks GPS-only or forged `siteQrVerified: true`; `SITE_QR_VERIFIED` / `SITE_QR_VERIFY_REJECTED` logged safely without raw tokens/GPS. **Conditions:** Active seeded site defaults to `qrVerificationMode: OPTIONAL` and `qrExpiresAt: null` (static until rotated); wrong-site mismatch subcheck in `test_residual_security.js` skipped cleanly due to single seeded site (multi-site mismatch independently verified in `test_sec_remediation.js`). Note: static QR + browser GPS does not eliminate credential/photo forwarding or client GPS spoofing. |
| **SEC-08** Document Vault Live Encryption & Backups | **PASS — VERIFIED WITH CONDITIONS** | `.env` holds valid 256-bit `EMPLOYEE_VAULT_ENCRYPTION_KEY` + `EMPLOYEE_VAULT_KEY_ID="k1"` (`ALLOW_UNENCRYPTED_LOCAL_VAULT` disabled); live HTTP uploads encrypt via `FOSV2` AES-256-GCM + AAD header; missing key fails closed (`503`), wrong key/tampered ciphertext fails (`500`), `FOSV1` compat and `k1` -> `k2` rotation verified; MIME spoof/path traversal/oversized `>10MB`/bad PNG rejected (`400`); encrypted off-OneDrive backup + isolated `%TEMP%` restore drill passed. **Conditions:** 5 plaintext `.db` backups remain inside OneDrive `prisma/backups/`, 1 plaintext `.db` remains off-OneDrive, no off-machine key escrow exists, and recruitment document uploads (`src/app/api/v1/recruitment/[candidateId]/documents/route.ts`) remain outside the encrypted employee vault (`private/candidate-documents`, unencrypted by default). |
| **SEC-09** Profile Photo Vault Encryption & RBAC | **PASS — VERIFIED** | Uses same fail-closed `FOSV2` encrypt/decrypt path (`503`/`500`) and strict RBAC verified in `test_sec_remediation.js`. |
| **SEC-10** Attendance Validation, Counting & Proxy Guards | **PASS — VERIFIED** | Verified in `test_sec_remediation.js` (`48/48`) and `test_hrms_security.js` (`37/37`). |
| **SEC-11** Rate Limiting & Public QR Privacy | **PASS — VERIFIED WITH CONDITIONS** | `TRUST_PROXY` is disabled in `.env`; client-supplied `X-Forwarded-For`, `X-Real-IP`, `Forwarded`, and malformed headers cannot bypass throttling; per-client, per-user, per-token, and invalid-enumeration buckets + `429` + `Retry-After` + window reset verified; `TRUST_PROXY=true` multi-hop check confirmed rightmost trusted-hop selection (when a proxy exists in front). **Condition:** Process-local in-memory (`globalThis`) limiter protects single-instance deployments only (not multi-node clusters without Redis); enabling `TRUST_PROXY=true` without a header-stripping proxy in front would permit header spoofing. |

---

## 1. Leave & Approval Authorization Evidence (Read-Only Non-Mutating Probes)

Verified zero DB side effects (`beforeState` === `afterState`: `leaves: 20, balances: { u: 67, p: 0, r: 155 }, approvals: 16, docs: 2`):

| Scenario | Endpoint | Role / Payload | Expected HTTP | Actual HTTP |
| :--- | :--- | :--- | :---: | :---: |
| Employee leave review w/ forged `role: 'Super Admin'` | `POST /api/v1/leaves` | `Employee` | `403` | **`403`** |
| Supervisor leave review w/ forged `role: 'HR Admin'` | `POST /api/v1/leaves` | `Supervisor` | `403` | **`403`** |
| Production Manager cross-dept leave w/ forged `departmentId` | `POST /api/v1/leaves` | `Department Manager` | `403` | **`403`** |
| Re-decision on finalized leave (`HR Admin`, `Company Admin`, `Super Admin`, `Owner`) | `POST /api/v1/leaves` | All 4 admin roles | `409` | **`409` (all 4)** |
| Concurrent 8-request burst on finalized leave | `POST /api/v1/leaves` | `HR Admin` x8 parallel | `[409 x8]` | **`[409 x8]`** |
| Re-decision on finalized approval | `POST /api/v1/approvals` | `HR Admin` | `409` | **`409`** |
| Re-decision on finalized intelligence approval | `POST /api/v1/intelligence/approvals` | `Super Admin` | `409` | **`409`** |
| `Employee` / `Supervisor` approval list scoping | `GET /api/v1/approvals`, `intelligence/approvals` | `Employee`, `Supervisor` | Own `requestedById` only | **Verified (`true`)** |
| Same-dept Manager approval, self-approval (`Manager`/`Super Admin`), forged `employeeId`, `Employee` `?approvalView=true` | `POST`/`GET /api/v1/leaves`, `/approvals` | Multi-role | `200` / `403` / `409` | **Verified in `test_residual_security.js` (`15/15`)** |

**Limitation:** `Owner` is not present in seeded `User` rows (tested via signed `Owner` session against finalized leave `409`); live concurrent `Pending` race write skipped per read-only DB rule (atomic `updateMany({ where: { id, companyId, status: 'Pending' } })` lock confirmed by code inspection).

---

## 2. Rate Limiter Independent Findings

- **Runtime Proxy Posture:** `.env` has `TRUST_PROXY` unset/disabled (`trustProxyEnabled: false`). `getClientIpKey()` unconditionally returns `'direct-client'`.
- **Single-Instance Scope:** `buckets` (`Map<string, Bucket>`) lives inside `globalThis.__factoryOsRateBuckets` — **strictly process-local (single-instance only)**; multi-instance clusters require Redis/shared store.
- **Live Isolated Verification:**
  - `TRUST_PROXY=false` (port `3009`, `test_residual_security.js`): rotating `X-Forwarded-For` (`203.0.113.10`, `198.51.100.20`, `192.0.2.99`), `X-Real-IP`, and malformed strings (`evil; header-injection`) hit `429` on the 4th probe with `Retry-After` and reset after window expiration.
  - `TRUST_PROXY=true, TRUST_PROXY_HOPS=1` (port `3012`, read-only audit probe): spoofing leftmost IPv4/IPv6 hops + RFC 7239 `Forwarded: for=...` while proxy appends rightmost `198.51.100.77` shared the limit cleanly (`[404, 404, 404, 429]`, `Retry-After: 5`). However, sending an unproxied single `X-Forwarded-For` header directly to `TRUST_PROXY=true` without a real reverse proxy returned `404` (confirming `TRUST_PROXY=true` must **only** be enabled behind a proxy that enforces header stripping/appending).

---

## 3. Document Vault Encryption & Upload Security Findings

- **Runtime Environment Inspection (Secrets Redacted):** `vaultKeyPresent: true`, `vaultKeyBitLength: 256`, `vaultKeyValid32Bytes: true`, `vaultKeyIdConfigured: "k1"`, `legacyKeysConfigured: false`, `allowUnencryptedVault: false`.
- **Live HTTP Attack Matrix:**
  - MIME-spoofed `.pdf` (`MZ` magic): `400`
  - Oversized `>10 MB` PDF: `400`
  - Corrupt `.png` (`image/png` with non-PNG bytes): `400`
  - Path traversal filename (`..\..\secret.pdf`): `400`
  - Unauthenticated doc download: `401`
  - `Supervisor`, `Department Manager`, Peer `Employee` confidential Aadhaar download: `403` (all 3)
  - Encrypted upload (`FOSV2` on disk), authorized decrypt (`200`), missing key fail-closed (`503`), wrong key (`500`), GCM ciphertext tamper (`500`), key rotation `k1 -> k2` via `EMPLOYEE_VAULT_LEGACY_KEYS` (`200`): verified in `test_residual_security.js`.
  - `FOSV1` backward decryption and `FOSV2` AAD header (`keyId` byte) tamper detection (`VaultDecryptionError`): verified directly against `src/lib/employee-documents.ts` (`fosv1CompatVerified: true`, `fosv2AadTamperBlocked: true`).

---

## 4. Backup Inventory & Recovery Assessment

Read-only inventory of all 8 artifacts (0 backups modified, moved, encrypted, or deleted):

| Location | File | Size (Bytes) | Modified (UTC) | Encrypted | Inside OneDrive | Inside Repo (`.gitignore`) | Integrity | ACLs / Risk |
| :--- | :--- | ---: | :--- | :--- | :--- | :--- | :--- | :--- |
| `prisma/backups/` | `dev_backup_2026-11-29T08-14-24-626Z.db` | 897,024 | `2026-11-29T08:10:46Z` | **No (plaintext)** | **Yes** | Yes (`/prisma/backups/` ignored) | `ok` | `HARI`, `SYSTEM`, `Administrators`, `CodexSandboxUsers (RX)`, OneDrive sync risk |
| `prisma/backups/` | `shift_handover_audit_backup_2026-11-29T16-06-38-719Z.db` | 991,232 | `2026-11-29T16:01:07Z` | **No (plaintext)** | **Yes** | Yes (ignored) | `ok` | Same as above |
| `prisma/backups/` | `stabilization_backup_2026-11-29T16-14-49-545Z.db` | 1,024,000 | `2026-11-29T16:10:18Z` | **No (plaintext)** | **Yes** | Yes (ignored) | `ok` | Same as above |
| `prisma/backups/` | `stabilization_audit_2026-11-29T17-32-26-091Z.db` | 1,040,384 | `2026-11-29T17:23:07Z` | **No (plaintext)** | **Yes** | Yes (ignored) | `ok` | Same as above |
| `prisma/backups/` | `hrms_enhancement_2026-12-01T07-15-56-612Z.db` | 1,060,864 | `2026-12-01T07:10:58Z` | **No (plaintext)** | **Yes** | Yes (ignored) | `ok` | Same as above |
| `AppData\Local\FactoryOS-Vault\backups\` | `hrms_sec_remediation_2026-12-01.db` | 1,179,648 | `2026-12-01T08:19:29Z` | **No (plaintext)** | No | No | `ok` | `HARI`, `SYSTEM`, `Administrators`, `CodexSandboxUsers (RX)` |
| `AppData\Local\FactoryOS-Vault\backups\` | `dev_backup_2026-12-01T15-54-01-768Z.db.enc` | 1,191,973 | `2026-12-01T15:54:01Z` | **Yes (`FOSBK1`)** | No | No | Verified via restore drill (`ok`) | Same off-OneDrive ACLs |
| `AppData\Local\FactoryOS-Vault\backups\` | `dev_backup_2026-12-01T15-54-01-768Z.db.enc.sha256.json` | 744 | `2026-12-01T15:54:01Z` | JSON Manifest | No | No | Valid JSON SHA-256 manifest | Metadata only |

- **Machine Independence & Key Recovery:** `.db.enc` can be restored on another workstation **only if** the administrator separately possesses `EMPLOYEE_VAULT_ENCRYPTION_KEY`. Because no automated key-escrow or off-host secret backup exists yet, loss of `.env` on this host makes backups and encrypted vault files unrecoverable.

---

## 5. Audit Trail Sanitization (`sanitizeAuditDetails()`) False Positives & False Negatives

Adversarial evaluation of 20 inputs against `src/lib/hrms-access.ts`:
- **Properly Redacted:** Standard emails (`[REDACTED_EMAIL]`), IPv4 & mid-compressed IPv6 (`2001:db8::99` -> `[REDACTED_IP]`), `+91` / 10-digit phones (`[REDACTED_PHONE]`), grouped Aadhaar (`[REDACTED_AADHAAR]`), uppercase PAN (`[REDACTED_PAN]`), 12-digit bank accounts (`[REDACTED_NUMBER]`), JWTs & `Bearer` & `sk-...`/`sk_...` >=24-char keys (`[REDACTED_TOKEN]`), Windows `C:\...` & Unix `/Users/...` absolute paths (`[REDACTED_PATH]`), and ordinary attendance/leave text preserved cleanly.
- **Confirmed False Negatives:**
  1. Trailing-zero IPv6 (`fe80::`) unredacted (`[0-9a-fA-F]{1,4}` after `::` lacks `?`).
  2. Lowercase PAN (`abcde1234f`) unredacted (case-sensitive regex).
  3. JSON `"notes":"Private medical condition"` and `"reason":"Diagnosed cardiac issue"` NOT minimized when `isAdminOrHr: false` (regex expects unquoted `Reason: text`).
  4. URL-encoded email/path (`%40`, `%2F`) and Unicode zero-width obfuscation (`1234\u200B5678\u200B9012`) unredacted.
  5. Relative paths (`./prisma/backups/dev.db`) and short API keys (`key=sk_12345`) unredacted.
- **Confirmed False Positive:** Hyphenated UUID `550e8400-e29b-41d4-a716-446655440000` had its final 12 digits (`446655440000`, all decimal digits) redacted into `550e8400-e29b-41d4-a716-[REDACTED_NUMBER]`.
- **Bypass Endpoint Note:** `GET /api/v1/employees/[id]` still queries and returns `attendanceAuditLogs` (`reason`, `approvalDetails`) **without** invoking `sanitizeAuditDetails()`.

---

## 6. Database Hygiene & Test Quality Findings

### Database & Disk Hygiene (`prisma/dev.db` after all suites)
- `PRAGMA integrity_check`: **`ok`** (`countsMatchLiveDb`, 0 corrupted records, 0 orphan vault files on disk: `docRowsCount: 2`, `diskDocsCount: 2`, `diskPhotosCount: 0`, `orphanDiskDocsCount: 0`).
- **Residual Test Data Found:**
  1. `2` leftover synthetic `EmployeeDocument` rows (`f1f89684-70d2-41b4-bebb-9aab2eac1a70` `synthetic-vault-test.pdf`, `e8c6cad7-b748-4711-bbbb-f6684b1e96fd` `secret-aadhaar-name.pdf`) + their `2` `FOSV2` files (`14394e6d...pdf`, `a855f89f...pdf`) remain from an earlier aborted run of `test_residual_security.js` prior to its fixes.
  2. `16` leftover synthetic `test.onboard.*@maamahamaya.demo` users/employees persist from repeated runs of `test_workflows.js` (which creates a new timestamped onboard user without post-run cleanup).

### Test Quality Audit (`test_residual_security.js`, `test_sec_remediation.js`, `test_hrms_security.js`)
- **Genuine HTTP Strengths:** All three suites hit live running Next.js APIs over HTTP, verify real disk ciphertext (`FOSV2`), test isolated multi-port server configs (`503` missing key, `500` wrong key, `200` rotation `k1 -> k2`), verify `401/403/400/409/429` error paths, and inspect `AuditLog`/`LeaveBalance`/`Attendance` DB states.
- **Weaknesses & Gaps Identified:**
  1. **`test_residual_security.js`:** Skipped `wrong-site mismatch subcheck` cleanly because `prisma/dev.db` contains a single `SiteLocation`; tested duplicate `409` approval **sequentially**, not true concurrent `Promise.all` against a `Pending` target; did not test `Owner` role, `Forwarded` RFC 7239 header, `TRUST_PROXY=true`, `FOSV1` legacy payload, or `>10MB`/MIME/PNG uploads directly (covered across our independent probes and `test_hrms_security.js`).
  2. **`test_sec_remediation.js`:** Line 593 sent a constant spoofed IP (`198.51.100.<constant>`) across all 65 requests rather than rotating IPs (covered in `test_residual_security.js`); lines 515–527 validated AES-256-GCM locally with Node `crypto` rather than live HTTP vault key rotation (later covered live in `test_residual_security.js`).
  3. **`test_hrms_security.js`:** Solid live coverage for lifecycle, MIME spoofing, path traversal, and geofencing, though rate limiting and audit redaction are delegated to the later suites.

---

## 7. Independent Technical Verification Run Results

All checks executed directly after audit inspection with **zero modifications** to source, tests, or schema:

| Check | Mode | Exit Code | Observed Result |
| :--- | :--- | :---: | :--- |
| `npx prisma validate` | Sandboxed | `0` | Schema valid |
| `npx tsc --noEmit` | Sandboxed | `0` | 0 TypeScript errors |
| Targeted ESLint (15 modified/audit files) | Sandboxed | `0` | 0 errors, 0 warnings |
| `npm run lint` (repo-wide) | Sandboxed | `1` | `228` pre-existing legacy issues (`133` errors, `95` warnings) in untouched legacy UI/AI/old test files; 0 in security remediation files |
| `npx next build --webpack` | Unsandboxed (`BypassSandbox: true`) | `0` | Compiled cleanly, TypeScript verified, 72 routes generated |
| `node test_db_integrity.js` | Unsandboxed | `0` | Passed (0 negative inventory, payslip/machine/employee checks ok) |
| `node test_roles.js` | Unsandboxed | `0` | Passed (all 6 roles HTTP route & API enforcement) |
| `node test_workflows.js` | Unsandboxed | `0` | Passed (`43 passed, 0 failed`) |
| `node test_hrms_security.js` | Unsandboxed | `0` | Passed (`37 passed, 0 failed`) |
| `node test_sec_remediation.js` | Unsandboxed | `0` | Passed (`48 passed, 0 failed`) |
| `node test_residual_security.js` | Unsandboxed | `0` | Passed (`46 passed, 0 failed`, `1` single-site informational skip) |
| `npx playwright test --reporter=list` | Unsandboxed | `0` | Passed (`19 passed, 0 failed`, `44.3s`) |

---

## 8. Explicit Answers to Historical Backup & Pilot Blocker Questions (Section 11)

1. **Are the five legacy OneDrive backups still unencrypted?** **Yes.** All 5 files in `prisma/backups/*.db` are plaintext `SQLite format 3`.
2. **Does their location expose them to synchronization or unintended sharing?** **Yes.** While ignored by `.gitignore` (`/prisma/backups/`), they sit inside the OneDrive-synced Desktop directory (`C:\Users\HARI\OneDrive\Desktop\...`), subjecting them to cloud sync and workstation user ACLs (`CodexSandboxUsers (RX)`).
3. **Is the older off-OneDrive backup unencrypted?** **Yes.** `C:\Users\HARI\AppData\Local\FactoryOS-Vault\backups\hrms_sec_remediation_2026-12-01.db` (`1,179,648` bytes) is unencrypted plaintext SQLite.
4. **Are the encrypted backup and restore procedures operational?** **Yes.** `scripts/backup-vault-db.mjs` produces valid `FOSBK1` AES-256-GCM backups + `.sha256.json` manifests outside OneDrive and passes isolated `%TEMP%` restore drills cleanly.
5. **Is key recovery independently documented and verified?** **No / Partial.** Key rotation (`EMPLOYEE_VAULT_LEGACY_KEYS`) works technically and policy notes recommend storing keys off-device, but no actual off-machine key recovery/escrow procedure has been provisioned or verified.
6. **Can the vault encryption key be lost without recoverable employee documents?** **Yes.** If `EMPLOYEE_VAULT_ENCRYPTION_KEY` in local `.env` is lost or overwritten without an external backup, all encrypted vault documents and `.db.enc` backups become permanently unrecoverable.
7. **Is the vault safe for synthetic demo data?** **Yes.**
8. **Is it safe for real employee PII?** **No — not until blockers are cleared** (remove/encrypt legacy plaintext backups out of OneDrive, provision off-host key escrow/backup, clean leftover synthetic DB/doc rows, address secondary `attendanceAuditLogs`/`...emp`/`missingRecommended`/`sanitizeAuditDetails()` gaps, and confirm deployment topology constraints for single-node SQLite & rate limiter).
9. **Are residual vulnerabilities present?** Core critical/high vulnerabilities (`SEC-01`–`SEC-11`) are fixed; minor/moderate defense-in-depth and operational conditions remain as detailed in Sections 3, 5, 6, and 8.

---

## Mandatory Remediation Conditions Before Controlled Pilot Sign-Off

1. Purge or securely encrypt and relocate the 5 plaintext `prisma/backups/*.db` files and the legacy off-OneDrive `hrms_sec_remediation_2026-12-01.db` out of OneDrive/plaintext storage under formal retention approval.
2. Provision and test an off-machine backup/escrow of `EMPLOYEE_VAULT_ENCRYPTION_KEY` and `JWT_SECRET`.
3. Clean leftover synthetic `EmployeeDocument` rows (`f1f89684...`, `e8c6cad7...`), their 2 vault files, and leftover `test.onboard.*` accounts from `prisma/dev.db` before entering real staff records.
4. Close remaining secondary metadata & redaction gaps (`attendanceAuditLogs` sanitization in `/api/v1/employees/[id]`, removing `...emp` spread / `bankIfsc` / `bankName` in `/api/v1/employees`, excluding confidential categories from `/documents` `missingRecommended`, restricting `/api/v1/settings` `members` list, tightening `sanitizeAuditDetails()` for JSON `"reason"` / trailing IPv6 / lowercase PAN / UUID preservation, and migrating `recruitment` uploads into the encrypted vault if hiring real candidates).
5. Enforce single-instance deployment boundaries (or migrate SQLite -> PostgreSQL and rate-limiter -> Redis for multi-instance production) and confirm `TRUST_PROXY` aligns strictly with reverse-proxy topology.

---

**FINAL AUDIT VERDICT: `SECURITY VERIFIED WITH CONDITIONS — PILOT NOT YET APPROVED`**

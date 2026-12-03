# Document Vault Encryption, Key Rotation, Historical Backup Inventory & Restore Drill Report

**Date:** 2026-12-01  
**Project:** Maa Mahamaya FactoryOS  
**Finding Addressed:** `SEC-08` (Priorities 3 & 4 — Vault Encryption At Rest, Fail-Closed Policy, Key Rotation & Off-OneDrive Encrypted Backups)

---

## 1. Document Vault Runtime Encryption & Key Rotation (`src/lib/employee-documents.ts`)

### Runtime Configuration (Non-Secret Summary)
- **Active Environment Variables (stored in gitignored `.env`, verified via `git check-ignore -v .env` -> `.gitignore:35:.env*`):**
  - `EMPLOYEE_VAULT_ENCRYPTION_KEY`: Configured (`256-bit` random key; never logged or exposed)
  - `EMPLOYEE_VAULT_KEY_ID`: `"k1"`
  - `EMPLOYEE_VAULT_LEGACY_KEYS`: Optional keyring supporting JSON (`{"k0":"<key>"}`), JSON array, or comma-separated `keyId:key` entries for zero-downtime key rotation reads
- **Storage Paths:**
  - Documents: `C:\Users\HARI\AppData\Local\FactoryOS-Vault\employee-documents` (`oneDriveSafe: true`)
  - Photos: `C:\Users\HARI\AppData\Local\FactoryOS-Vault\employee-photos` (`oneDriveSafe: true`)

### Cryptographic Envelope (`FOSV2`)
- **Format:** `FOSV2` (5-byte ASCII magic) || `keyIdLen` (1 byte, 1–16) || `keyId` (UTF-8) || `iv` (12-byte random GCM nonce) || `authTag` (16-byte GCM authentication tag) || AES-256-GCM ciphertext.
- **Additional Authenticated Data (AAD):** `FOSV2 || keyIdLen || keyId` header is authenticated via `cipher.setAAD(header)` so `keyId` spoofing or header tampering fails GCM authentication.
- **Backward Legacy Ciphertext Support:** `FOSV1` encrypted files continue decrypting using active/legacy keys, whereas unencrypted plaintext reads fail closed unless explicit migration opt-in `ALLOW_LEGACY_PLAINTEXT_VAULT_READ=true` is set.

### Fail-Closed Error Semantics & Diagnostics
- **Upload without Key:** Throws `VaultEncryptionUnavailableError` -> `POST /api/v1/employees/[id]/documents` and `POST /api/v1/employees/[id]/photo` return **HTTP `503 Service Unavailable`** (no plaintext fallback unless explicit `ALLOW_UNENCRYPTED_LOCAL_VAULT=true`).
- **Wrong Key / Corrupted Ciphertext / Auth Tag Mismatch:** Throws `VaultDecryptionError` -> `GET /api/v1/employees/documents/[documentId]` and `GET /api/v1/employees/[id]/photo` return **HTTP `500 Internal Server Error`** cleanly without falling back to `404` or returning unverified bytes.
- **Non-Secret Diagnostics (`getVaultDiagnostics()`):** Exposed to Admin/HR on `GET /api/v1/settings` and `GET /api/v1/employees/[id]/documents`:
  - `encryptionActive: true`
  - `encryptionRequired: true`
  - `activeKeyId: "k1"`
  - `legacyKeyCount: 0`
  - `oneDriveSafe: true`
  - Zero secret key material or filesystem paths exposed.

### Verified Live HTTP Evidence (`test_residual_security.js`)
- Live HTTP PDF upload stored `FOSV2`-prefixed encrypted bytes on disk containing zero `%PDF-1.4` or plaintext bytes.
- Authorized HR download decrypted byte-for-byte identically (`200`).
- Tampering 1 ciphertext byte caused `500` GCM authentication failure.
- Isolated `next start` (`port 3009`) with missing key failed upload closed (`503`).
- Isolated `next start` (`port 3010`) with wrong key failed download cleanly (`500`).
- Isolated `next start` (`port 3011`) rotated to active key `k2` + `EMPLOYEE_VAULT_LEGACY_KEYS={"k1": ...}` decrypted the `k1` file (`200`).

---

## 2. Historical Backup Inventory (Read-Only Non-Destructive Audit)

Existing backup files in `prisma\backups\` and `C:\Users\HARI\AppData\Local\FactoryOS-Vault\backups\` were **preserved intact** (zero deleted or altered) and checked via read-only temp copies using `scripts/backup-vault-db.mjs`:

| Location | File Name | Size (Bytes) | Modified (UTC) | Encrypted | Inside OneDrive | SQLite `PRAGMA integrity_check` | Tables | Employees / Users / AuditLogs |
| :--- | :--- | ---: | :--- | :--- | :--- | :--- | ---: | :--- |
| `prisma/backups/` | `dev_backup_2026-11-29T08-14-24-626Z.db` | 897,024 | `2026-11-29T08:10:46Z` | No (legacy) | **Yes** | `ok` | 66 | 14 / 14 / 378 |
| `prisma/backups/` | `shift_handover_audit_backup_2026-11-29T16-06-38-719Z.db` | 991,232 | `2026-11-29T16:01:07Z` | No (legacy) | **Yes** | `ok` | 69 | 16 / 16 / 420 |
| `prisma/backups/` | `stabilization_backup_2026-11-29T16-14-49-545Z.db` | 1,024,000 | `2026-11-29T16:10:18Z` | No (legacy) | **Yes** | `ok` | 69 | 17 / 17 / 444 |
| `prisma/backups/` | `stabilization_audit_2026-11-29T17-32-26-091Z.db` | 1,040,384 | `2026-11-29T17:23:07Z` | No (legacy) | **Yes** | `ok` | 69 | 17 / 17 / 498 |
| `prisma/backups/` | `hrms_enhancement_2026-12-01T07-15-56-612Z.db` | 1,060,864 | `2026-12-01T07:10:58Z` | No (legacy) | **Yes** | `ok` | 69 | 18 / 18 / 541 |
| `AppData\Local\FactoryOS-Vault\backups\` | `hrms_sec_remediation_2026-12-01.db` | 1,179,648 | `2026-12-01T08:19:29Z` | No (legacy off-OneDrive) | No | `ok` | 72 | 19 / 19 / 638 |
| `AppData\Local\FactoryOS-Vault\backups\` | **`dev_backup_2026-12-01T15-54-01-768Z.db.enc`** | **1,191,973** | **`2026-12-01T15:54:01Z`** | **Yes (`FOSBK1` AES-256-GCM)** | **No (`oneDriveSafe: true`)** | `ok` (verified via snapshot & restore drill) | **72** | **20 / 20 / 691** |

**Data Classification & Risk Note:**
- Active `prisma\dev.db` and all historical snapshots above belong to the local pilot/demo workspace (`Maa Mahamaya Industries`, seeded + synthetic test transactions); zero real external employee documents exist in the vault (`employeeDocuments: 0`, `docFilesOnDisk: 0`, `photoFilesOnDisk: 0`).
- **OneDrive Sync Risk:** The 5 historical unencrypted `.db` files under `prisma\backups\` reside inside an OneDrive-synced folder (`Desktop`). As an audit/retention rule, this remediation preserved them untouched; before pilot deployment on any workstation with real personnel data, an administrator should archive/encrypt or purge legacy plaintext `prisma/backups/*.db` outside OneDrive according to retention approval and retain `.gitignore`/vault policies so backups never land inside OneDrive.

---

## 3. New Encrypted Off-OneDrive Backup & Isolated Restore Drill (`scripts/backup-vault-db.mjs`)

- **Encrypted Backup Output:** `C:\Users\HARI\AppData\Local\FactoryOS-Vault\backups\dev_backup_2026-12-01T15-54-01-768Z.db.enc` (`1,191,973` bytes) + detached integrity manifest `dev_backup_2026-12-01T15-54-01-768Z.db.enc.sha256.json`.
  - Snapshot created via SQLite `VACUUM INTO` into an ephemeral staging directory (immediately deleted after encryption), `plaintextBytes: 1,191,936`, `plaintextSha256: 1c7d0927fb77bfc4f8ce265924f4a990949e87dbeacb96e9620a29d056b99570`, `encryptedSha256: c6f2edf2014a9060630a399b7d587e1cd3add818fb06bdf70348cec63b7895dc`.
- **Isolated Restore Drill Output (`--restore-drill`):**
  - Decrypted cleanly into `%TEMP%\factoryos-restore-drill-Bo9R9B\restored_drill.db` with active `prisma\dev.db` completely untouched.
  - Verified: `encryptedSha256Verified: true`, `gcmAuthTagVerified: true`, `plaintextSha256Verified: true`, `restoredIntegrityCheck: "ok"`, `restoredTableCount: 72`, `countsMatchLiveDb: true` (`companies: 1, users: 20, employees: 20, attendance: 89, attendanceAuditLogs: 0, siteLocations: 1, leaveRequests: 16, employeeDocuments: 0, auditLogs: 691`), and `cleanedTempDrillFiles: true`.
- **Recommended Pilot Backup Retention Policy:** Run `node scripts/backup-vault-db.mjs --backup --restore-drill` daily outside OneDrive (`%LOCALAPPDATA%\FactoryOS-Vault\backups\`), keep key backups strictly separated from ciphertext backups (e.g., encrypted password manager / KMS), rotate `EMPLOYEE_VAULT_KEY_ID` + `EMPLOYEE_VAULT_LEGACY_KEYS` semi-annually, and re-verify a restore drill before any schema migration.

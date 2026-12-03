# DOCUMENT STORAGE HARDENING REPORT (SEC-08)

**Project:** FactoryOS AI — Maa Mahamaya Industries  
**Date:** 2026-12-01  
**Component:** `src/lib/employee-documents.ts`, `scripts/vault-orphan-cleanup.mjs`, Document & Photo APIs  

---

## 1. Storage Relocation Outside Web Root & OneDrive

- **Previous Path:** `C:\Users\HARI\OneDrive\Desktop\Maa Mahamaya FactoryOS\private\employee-documents\` (inside OneDrive-synced repository folder).
- **Hardened Default Path:** Resolved dynamically via `defaultLocalVaultBase()` in `src/lib/employee-documents.ts`:
  - Windows: `C:\Users\HARI\AppData\Local\FactoryOS-Vault\employee-documents` and `employee-photos` (`%LOCALAPPDATA%\FactoryOS-Vault\...`, **excluded from OneDrive sync** and outside web `public/` root).
  - Non-Windows: `~/.local/share/FactoryOS-Vault/...`
  - Overrideable via `EMPLOYEE_DOCUMENTS_DIR` and `EMPLOYEE_PHOTOS_DIR` environment variables.
- **Database Backups:** Pre-remediation DB backup saved outside OneDrive at `C:\Users\HARI\AppData\Local\FactoryOS-Vault\backups\hrms_sec_remediation_2026-12-01.db` (`1,179,648` bytes). Operational recommendation: relocate historical snapshots currently inside workspace `prisma/backups/` to offline/non-OneDrive storage before real onboarding.
- **Git & API Hygiene:** `.gitignore` ignores `/private/`, `/prisma/backups/`, `/prisma/dev.db`. List/detail APIs omit raw `storageKey` and filesystem paths, returning only sanitized boolean flags (`encryptionActive`, `oneDriveSafe`).

---

## 2. Cryptographic At-Rest Encryption Analysis & Limitations

- **OS ACLs vs Encryption:** File creation continues passing `mode: 0o600`, which is a POSIX permission flag and does **not** encrypt file contents or override inherited Windows NTFS ACLs.
- **Optional AES-256-GCM Layer Implemented:** `encryptVaultBytesIfConfigured()` and `decryptVaultBytesIfNeeded()` in `src/lib/employee-documents.ts` read `process.env.EMPLOYEE_VAULT_ENCRYPTION_KEY` (32-byte hex or base64 key, **never hardcoded in source code**) and store authenticated ciphertext (`FOSV1` + 12-byte random IV + 16-byte GCM auth tag + ciphertext).
- **Key Management & Production Suitability Disclosure:**
  - When `EMPLOYEE_VAULT_ENCRYPTION_KEY` is **not provisioned** (current default local `.env`), local files remain **unencrypted on disk** and the API surfaces an explicit warning: **real employee PII documents (Aadhaar, PAN, bank proofs) MUST NOT be uploaded in unencrypted local mode**.
  - Key rotation/recovery in production requires managed KMS/Vault infrastructure (e.g., AWS KMS + S3 SSE-KMS or GCP Cloud KMS + GCS) with versioned envelope keys rather than single workstation env vars.

---

## 3. Orphan File Inventory & Safe Cleanup Tooling

Implemented `scripts/vault-orphan-cleanup.mjs`:
- Defaults strictly to **`--dry-run`** mode (read-only audit comparing active DB `EmployeeDocument.storageKey` and `Employee.photoStorageKey` against vault + legacy `private/` folders).
- Requires explicit **`--confirm`** flag to delete verified orphaned files.
- Updated `POST /api/v1/employees/[id]/documents` replacement flow and `test_hrms_security.js` cleanup to unlink superseded/test binaries so new orphans do not accumulate.

### Observed Cleanup Execution Record
1. **Dry-Run (`--dry-run` before cleanup):** Found `6` orphaned 76-byte `%PDF-1.4` test files in legacy `private/employee-documents/` with `0` active DB document references (`deletedCount: 0`).
2. **Confirmed Cleanup (`--confirm`):** Deleted all `6` verified test orphans (`deletedCount: 6`), zero real documents touched.
3. **Post-Test Verification (`--dry-run` after all Playwright & regression runs):** `totalFilesFound: 0`, `orphanedCount: 0`.

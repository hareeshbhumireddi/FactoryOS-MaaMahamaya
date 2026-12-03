# Backup Protection and Legacy Quarantine Report

**Date:** 2026-12-01  
**Finding:** Finding 1 — Historical Unencrypted Database Backups  

## 1. Inventory & Quarantine Execution

All 6 legacy plaintext SQLite backups (5 inside OneDrive-synced `prisma/backups/`, 1 inside `%LOCALAPPDATA%\FactoryOS-Vault\backups\`) were hashed, encrypted with `FOSBK1` (AES-256-GCM + AAD header, `keyId="k1"`), verified via isolated `%TEMP%` restore (`PRAGMA integrity_check = ok` and SHA-256 match), and **moved** (not deleted) to `%LOCALAPPDATA%\FactoryOS-Vault\backups\quarantine-plaintext\`:

| Original File | Original Location | Size (Bytes) | Plaintext SHA-256 Prefix | Encrypted SHA-256 Prefix | Isolated Restore | Quarantined Outside OneDrive |
| :--- | :--- | ---: | :--- | :--- | :---: | :---: |
| `dev_backup_2026-11-29T08-14-24-626Z.db` | `prisma/backups` (OneDrive) | 897,024 | `5d6e2f9a682c49df` | `528ca1ae58545843` | `ok` | Yes |
| `hrms_enhancement_2026-12-01T07-15-56-612Z.db` | `prisma/backups` (OneDrive) | 1,060,864 | `4beb9bf360474c91` | `9a07c4f457d9049e` | `ok` | Yes |
| `shift_handover_audit_backup_2026-11-29T16-06-38-719Z.db` | `prisma/backups` (OneDrive) | 991,232 | `04f1b191c1faabbb` | `386321eb50ffa339` | `ok` | Yes |
| `stabilization_audit_2026-11-29T17-32-26-091Z.db` | `prisma/backups` (OneDrive) | 1,040,384 | `f7094f37d52e4013` | `25e7767d0243c222` | `ok` | Yes |
| `stabilization_backup_2026-11-29T16-14-49-545Z.db` | `prisma/backups` (OneDrive) | 1,024,000 | `158653c52906bfdf` | `f140d963749c62f9` | `ok` | Yes |
| `hrms_sec_remediation_2026-12-01.db` | `FactoryOS-Vault/backups` | 1,179,648 | `f092d839f33daa78` | `daf5d895d76f30c3` | `ok` | Yes |

- Encrypted copies + `.sha256.json` manifests are stored in `C:\Users\HARI\AppData\Local\FactoryOS-Vault\backups\quarantine-encrypted\`.
- Zero plaintext `.db` backups remain inside OneDrive `prisma/backups/`.
- **Status:** **Resolved** (quarantined outside OneDrive; active `prisma/dev.db` untouched).

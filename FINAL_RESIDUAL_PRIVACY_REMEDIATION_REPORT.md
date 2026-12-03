# Final Residual Privacy, Data Exposure & Backup Remediation Report

**Date:** 2026-12-01  
**Project:** Maa Mahamaya FactoryOS  
**Scope:** Remediation of all remaining findings (`Findings 1–10`) from `HRMS_FINAL_INDEPENDENT_REVERIFICATION.md`.

## Summary of Findings & Resolutions

| Finding | Area | Status | Primary Change |
| :--- | :--- | :--- | :--- |
| **1** | Historical Unencrypted Backups | **Resolved (Quarantined)** | All 5 OneDrive `prisma/backups/*.db` files + 1 off-OneDrive legacy `.db` encrypted (`FOSBK1`), verified via isolated `%TEMP%` restore (`PRAGMA integrity_check = ok`), and moved to `%LOCALAPPDATA%\FactoryOS-Vault\backups\quarantine-plaintext\` |
| **2** | Employee API Banking Exposure | **Resolved** | Removed `...emp` spread in `src/app/api/v1/employees/route.ts`; replaced with explicit role-aware allowlisted DTO (zero `bankIfsc`, `bankName`, `bankAccountNumber`, `panNumber`, `pfNumber`, `esiNumber`, `photoStorageKey`, `personalEmail`) |
| **3** | Unsanitized Attendance Audit Details | **Resolved** | `GET /api/v1/employees/[id]` now maps `attendanceAuditLogs` through explicit allowlisted DTO + `sanitizeAuditDetails()` |
| **4** | Settings API Company Member Exposure | **Resolved** | `GET /api/v1/settings` returns `members: []`, `settings: []`, and minimal `company` fields for non-HR/Admin roles |
| **5** | Document Metadata Inference | **Resolved** | `GET /api/v1/employees/[id]/documents` computes `missingRecommended` from `visibleDocs` and `!c.isConfidential` for `Department Manager` |
| **6** | Audit Sanitizer False Negatives | **Resolved** | Rebuilt `sanitizeAuditDetails()` in `src/lib/hrms-access.ts` with NFKC normalization, zero-width strip, safe URL decode, recursive JSON key/value redaction, trailing IPv6 (`fe80::`), lowercase PAN, relative paths, short keyed tokens, UUID preservation, and fail-closed `try/catch` |
| **7** | Recruitment Document Encryption | **Resolved** | Migrated `src/app/api/v1/recruitment/[candidateId]/documents/route.ts` and `documents/[documentId]/route.ts` to off-OneDrive `candidateDocumentsRoot()` + `FOSV2` AES-256-GCM + AAD (`503`/`500` fail-closed) |
| **8** | Off-Host Key Recovery | **Open Operational Condition** | Documented off-host escrow procedure and passed synthetic key-recovery simulation; active `.env` key has no operational off-host KMS/escrow yet |
| **9** | Database Test Hygiene | **Open Cleanup Condition** | Added `finally` cleanup to `test_workflows.js`; preserved existing `2` synthetic `EmployeeDocument` rows/files and `16` `test.onboard.*` accounts per non-deletion rule with reversible cleanup plan |
| **10** | Single-Node Limitations | **Documented** | SQLite, process-local rate limiter, `TRUST_PROXY`, local key, and HTTPS/HSTS/CSP deployment requirements documented |

**Final Verdict:** **`SECURITY VERIFIED WITH CONDITIONS — PILOT NOT YET APPROVED`**

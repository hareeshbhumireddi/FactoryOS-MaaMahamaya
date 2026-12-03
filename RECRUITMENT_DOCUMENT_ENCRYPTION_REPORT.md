# Recruitment Document Encryption Report

**Date:** 2026-12-01  
**Finding:** Finding 7 — Recruitment Document Storage Encryption  

## 1. Root Cause & Remediation
- **Before:** `src/app/api/v1/recruitment/[candidateId]/documents/route.ts` and `src/app/api/v1/recruitment/documents/[documentId]/route.ts` stored candidate resumes/supporting PDFs in plaintext inside `private/candidate-documents/` (inside OneDrive-synced workspace).
- **After:**
  - Added `candidateDocumentsRoot()` in `src/lib/employee-documents.ts` defaulting to `%LOCALAPPDATA%\FactoryOS-Vault\candidate-documents` (outside OneDrive and web root).
  - Enforced `encryptVaultBytesIfConfigured()` (`FOSV2` AES-256-GCM + AAD header, fail-closed `503` if key missing) on upload and `decryptVaultBytesIfNeeded()` (`500` on wrong key/tampered ciphertext) on download, plus `resolveSafeStoragePath()`.
  - Checked `private/candidate-documents/`: `0` legacy files existed on disk.
- **Verification (`test_residual_security.js`):**
  - `Employee` upload blocked (`403`).
  - `HR Admin` upload succeeded (`201`), disk file verified `FOSV2`-encrypted with zero `%PDF-1.4` bytes, and `HR Admin` download decrypted identically (`200`).
- **Status:** **Resolved**.

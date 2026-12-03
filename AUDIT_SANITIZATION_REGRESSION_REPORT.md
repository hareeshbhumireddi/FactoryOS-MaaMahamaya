# Audit Sanitization Regression Report

**Date:** 2026-12-01  
**Finding:** Finding 6 — `sanitizeAuditDetails()` False Negatives & UUID Preservation  

## 1. Root Cause & Remediation (`src/lib/hrms-access.ts`)
- Replaced brittle flat regexes with:
  1. `NFKC` Unicode normalization + zero-width/format character stripping (`[\u200B-\u200D\uFEFF\u00AD]`).
  2. Single-pass safe URL decoding (`safeUrlDecodeOnce`) for `%40`/`%2F`/`%3A` obfuscation.
  3. Recursive JSON traversal (`sanitizeJsonNode`) redacting sensitive keys (`SENSITIVE_JSON_KEY_REGEX`) and minimizing `reason`/`notes`/`remarks`/`description`/`details` for non-HR/Admin callers.
  4. UUID preservation placeholders before numeric redaction so `550e8400-e29b-41d4-a716-446655440000` is intact.
  5. Updated patterns for trailing IPv6 (`fe80::`), case-insensitive PAN (`abcde1234f`), relative paths (`./prisma/backups/dev.db`), and short keyed tokens (`sk_12345`), wrapped in fail-closed `try/catch` returning `'[REDACTED_AUDIT_DETAILS]'`.
- **Verification (`test_residual_security.js`):** Passed (`55/55`) including adversarial JSON, `fe80::`, lowercase PAN, `%40` URL-encoding, `\u200B` ZWSP Aadhaar, relative path, short key, and UUID preservation.
- **Status:** **Resolved**.

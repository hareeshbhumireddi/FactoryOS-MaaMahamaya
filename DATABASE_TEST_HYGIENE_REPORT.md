# Database Test Hygiene Report

**Date:** 2026-12-01  
**Finding:** Finding 9 — Residual Synthetic Test Artifacts in `prisma/dev.db`  

## 1. Inventory & Root Cause
- **2 Synthetic `EmployeeDocument` rows & 2 `FOSV2` files:** `f1f89684-70d2-41b4-bebb-9aab2eac1a70` (`synthetic-vault-test.pdf`) and `e8c6cad7-b748-4711-bbbb-f6684b1e96fd` (`secret-aadhaar-name.pdf`) left from an earlier aborted `test_residual_security.js` run.
- **16 `test.onboard.*@maamahamaya.demo` users/employees:** Left from repeated runs of `test_workflows.js` which previously lacked a `.finally()` cleanup block.
- **Remediation Implemented:** Added isolated `.finally()` cleanup to `test_workflows.js` for newly created `test.onboard.*` records; re-ran `test_workflows.js` (`43 passed, 0 failed`) and `test_residual_security.js` (`55 passed, 0 failed`) with zero new leaked artifacts.
- **Reversible Cleanup Plan (Not Auto-Executed per Rule 8):**
  1. Run `node scripts/backup-vault-db.mjs` to snapshot `prisma/dev.db` before cleanup.
  2. Archive/remove the 2 synthetic `EmployeeDocument` rows + matching 2 `FOSV2` files and the 16 `test.onboard.*` synthetic users/employees in a reviewed maintenance script.
- **Status:** **Open Cleanup Condition** (new leaks prevented; historical synthetic rows preserved per non-deletion rule).

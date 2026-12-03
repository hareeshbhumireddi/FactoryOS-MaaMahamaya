# Attendance History Duplicate Root Cause Report

**Date:** 2026-12-01  
**Issue:** Duplicate Attendance History rows (e.g., `Thu, 03 Dec, 2026 | General Shift | 06:00 AM | 03:00 PM | 9 hrs | +0.5 hrs | Present | Verified` appearing repeatedly).

## Root Cause
1. **Database-Level Test Residue (Not UI Duplication):** Direct read-only inspection of `prisma/dev.db` confirmed `Sunil Kumar` (`7bc800f5-cafe-4d73-8ad1-52f593b3defd`) had `7` identical `Attendance` rows on `2026-12-03` (`clockIn: 06:00 AM`, `clockOut: 03:00 PM`, `workingHours: 9`, `overtimeHours: 0.5`, `status: Present`, `verificationStatus: Verified`, `shiftId: null`), plus `7` on `2026-12-01`, `4` on `2026-11-30`, and `2` on `2026-11-27`.
2. **Source of Duplicates:** `test_workflows.js` (`Workflow 8`) inserted a future-dated (`Date.now() + 2 days`) `Attendance` row on every run without cleaning it up in `.finally()`.
3. **Resolution:** Removed the `16` exact duplicate synthetic rows for `Sunil Kumar` inside `prisma.$transaction` (retaining `32` legitimate unique records) and added `global.__wfCreatedAttId` + `prisma.invitation` cleanup in `test_workflows.js`.

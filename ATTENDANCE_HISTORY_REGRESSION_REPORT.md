# Attendance History Regression Report

**Date:** 2026-12-01  
**Verification:**
- `GET /api/v1/attendance?employeeId=...&month=12&year=2026` confirmed **`0`** duplicate `2026-12-03` rows for `Sunil Kumar`.
- Legitimate historical attendance records (`32` rows for `Sunil Kumar`) remain intact with accurate `clockIn`, `clockOut`, `workingHours`, `overtimeHours`, `status`, and `verificationStatus`.
- `test_workflows.js` now cleans up its synthetic `Attendance` and `Invitation` records in `.finally()`.

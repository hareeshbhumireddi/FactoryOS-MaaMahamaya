# Monthly Shift Configuration Report

- **Models**: `MonthlyShiftConfig` and `ShiftAssignmentHistory` in `prisma/schema.prisma`.
- **Capabilities**: Month/Year, Department, Plant Location, Shift Name (`Morning`, `Afternoon`, `Night`, `General`, `Custom`), Start/End Time, Break Duration, Weekly Off, and Effective Dates.
- **Approval Workflow**: `SUBMITTED` → `APPROVED` / `REJECTED`. Employees only see `APPROVED` schedules.
- **Historical Preservation**: New monthly configurations do not overwrite previous months or alter historical attendance records.
- **UI & API**: `/app/hrms/monthly-shifts` and `/api/v1/hrms/monthly-shifts`.

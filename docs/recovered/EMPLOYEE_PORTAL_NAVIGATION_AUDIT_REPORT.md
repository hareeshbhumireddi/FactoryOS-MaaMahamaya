# Employee Portal Navigation Audit Report

## 1. Root Cause Identified
In `src/proxy.ts`, the `Employee` role guard restricted `Employee` users to `allowedEmployeeRoutes = ['/app/portal']`. When an Employee clicked **My Complaints** (`/app/complaints`) in the sidebar, `proxy.ts` intercepted the request and redirected it back to `/app/portal`, which renders Attendance & Shifts by default.

## 2. Fix Applied
- **File Modified**: `src/proxy.ts` (lines 40-42)
- **Change**: Updated `allowedEmployeeRoutes` to `['/app/portal', '/app/complaints']` so authenticated `Employee` users can access `/app/complaints` and `/app/complaints/[id]` directly, while still blocking all management-only routes (`/app/hrms`, `/app/finance`, `/app/employees`, `/app/manager`, `/app/settings`, etc.).

## 3. Employee Portal Route-to-Module Mapping
| Module | Route | Status |
|---|---|---|
| My Portal | `/app/portal` | Working |
| Attendance & Shifts | `/app/portal#attendance` | Working |
| Leave Portal | `/app/portal#leaves` | Working |
| Salary & Payslips | `/app/portal#salary` | Working |
| Assigned Tasks | `/app/portal#tasks` | Working |
| Digital ID Card | `/app/portal#id-card` | Working |
| My Documents | `/app/portal#documents` | Working |
| My Complaints | `/app/complaints` | Fixed (`proxy.ts` allowlist updated) |
| My Profile | `/app/portal#profile` | Working |

## 4. Verification
- `npx tsc --noEmit`: Passed (exit code 0).
- `npx eslint src/proxy.ts`: Passed (0 errors).

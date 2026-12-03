# FACTORYOS — ROLE & PERMISSION MATRIX

## 1. Active Roles in `prisma/dev.db` vs Codebase Legacy Roles
- **Database Active Roles (6):** `Super Admin`, `Company Admin`, `HR Admin`, `Department Manager`, `Supervisor`, `Employee`
- **Permission Definitions (`src/lib/permissions.ts`) Also Include:** `Owner`, `Admin`, `Manager`

## 2. Capability & Authorization Matrix (Verified Backend + UI)

| Capability | Super Admin | Company Admin | HR Admin | Dept Manager | Supervisor | Employee | Enforcement Reality |
|---|---|---|---|---|---|---|---|
| Executive Dashboard (`/app/dashboard`) | Yes | Yes | Redirects `/app/hrms` | Redirects `/app/manager` | Redirects `/app/supervisor` | Blocked (`proxy.ts`) | Verified in `src/proxy.ts` & `sidebar.tsx` |
| Manage Users (`POST /api/v1/settings` `inviteUser`) | **BLOCKED (403)** | **BLOCKED (403)** | Blocked (403) | Blocked (403) | Blocked (403) | Blocked (403) | **Defect:** `settings/route.ts:79` checks `role !== 'Owner' && role !== 'Admin'` (misses `Super Admin` / `Company Admin`) |
| Onboard Employees & Invites (`/api/v1/employees`) | Yes | Yes | Yes | Blocked (403) | Blocked (403) | Blocked (403) | Works via HRMS onboarding |
| View Employee Directory (`/api/v1/employees`) | Yes | Yes | Yes | Scoped Dept | Blocked (`proxy.ts` UI) | Own Only | Allowlisted DTO omits PII/banking |
| Own Attendance Clock-In/Out & History (`/app/portal`) | Yes | Yes | Yes | Yes | Yes | Yes | Verified live `200` for all 6 DB roles; geofence `400` enforced |
| Own Leave Application & Balance (`/app/portal`) | Yes | Yes | Yes | Yes | Yes | Yes | Verified live `200` for all 6 DB roles |
| Approve / Partial Approve / Reject Other's Leave | Yes | Yes | Yes | Same Dept Only (`403` cross-dept) | **Blocked (403)** | **Blocked (403)** | Self-approval blocked `403` across ALL roles; mandatory reason on Reject/Partial |
| Manage Payroll (`/api/v1/payroll`) | Yes | Yes | Yes | Blocked (403) | Blocked (403) | Own Payslips Only | Salary isolation verified |
| Manage Recruitment (`/api/v1/recruitment`) | Yes | Yes | Yes | Restricted | Blocked (403) | Blocked (403) | Verified via regression suite |
| Write Production / Machines / Inventory / Finance / Orders | Yes (`Super Admin` bypass) | **BLOCKED (403)** | Blocked (403) | **BLOCKED (403)** | **BLOCKED (403)** | Blocked (403) | **Defect:** `checkRole()` in `src/lib/auth.ts` checks `'Admin'`, `'Manager'`, `'Production'`, `'Warehouse'`, `'Accountant'` without `normalizeRole()` |
| Manage Company Settings (`POST /api/v1/settings`) | **BLOCKED (403)** | **BLOCKED (403)** | Blocked (403) | Blocked (403) | Blocked (403) | Blocked (403) | **Defect:** Legacy `'Owner'`/`'Admin'` check |

## 3. Critical Permission Findings
1. **HRMS & Self-Service RBAC is Sound:** `/api/v1/attendance`, `/api/v1/leaves`, `/api/v1/employees`, `/api/v1/approvals`, `/api/v1/intelligence/*`, and `/app/portal` properly enforce canonical roles (`Super Admin`, `Company Admin`, `HR Admin`, `Department Manager`, `Supervisor`, `Employee`), department/site scoping, self-approval blocks, and employee isolation.
2. **Legacy ERP Routes Have Stale Role Names (`checkRole` Mismatch):** `finance`, `orders`, `contacts` (`POST`), `inventory`, `machines`, `production`, and `raw-materials` pass `'Admin'`, `'Manager'`, `'Production'`, `'Warehouse'`, `'Accountant'`, `'Sales'` to `checkRole()`, which rejects `Company Admin`, `Department Manager`, and `Supervisor` with `403`.
3. **Settings `POST` Broken for Active Admin Roles:** `src/app/api/v1/settings/route.ts` line 79 rejects `Super Admin` and `Company Admin`.

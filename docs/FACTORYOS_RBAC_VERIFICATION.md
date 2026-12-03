# FACTORYOS — RBAC VERIFICATION REPORT

## 1. Unified Canonical Roles & Permissions (`src/lib/auth.ts`, `src/lib/permissions.ts`)
- Active roles: `Super Admin`, `Company Admin`, `HR Admin`, `Department Manager`, `Supervisor`, `Employee`.
- Legacy aliases normalized automatically: `Owner`/`Admin` → `Company Admin`, `Manager` → `Department Manager`, `HR` → `HR Admin`, `Production` → `Supervisor`.

## 2. Verified Live Authorization Matrix (Isolated Test Server)
| Endpoint / Action | Super Admin | Company Admin | HR Admin | Dept Manager | Supervisor | Employee |
|---|---|---|---|---|---|---|
| `GET /app/portal` & Self-Service Attendance/Leaves | 200 | 200 | 200 | 200 | 200 | 200 |
| `POST /api/v1/leaves` (`apply` own) | Allowed | Allowed | 200 | Allowed | Allowed | Allowed |
| `POST /api/v1/leaves` (`review` own request) | 403 | 403 | 403 | 403 | 403 | 403 |
| `POST /api/v1/settings` (`updateCompany`, `inviteUser`) | Allowed | **200 / 201 (Fixed)** | 403 | 403 | 403 | **403** |
| `POST /api/v1/settings` (assign `Super Admin`) | Allowed | **403 (Escalation blocked)** | 403 | 403 | 403 | 403 |
| `GET /api/v1/contacts` | Allowed | **200** | 403 | Allowed | Allowed (`inventory:view`) | **403 (Fixed)** |
| `POST / PUT / DELETE /api/v1/contacts` | Allowed | **201 (Fixed)** | 403 | **200 (Fixed)** | 403 | **403** |
| `GET /api/v1/finance` | Allowed | Allowed | 403 | **403** | 403 | **403** |
| `POST /api/v1/finance` (`createExpense`) | Allowed | **201 (Fixed)** | 403 | 403 | 403 | 403 |
| `GET /api/v1/orders` | Allowed | Allowed | 403 | Allowed | Allowed | **403 (Fixed)** |
| `POST /api/v1/production` (`createOrder` / `updateStatus`) | Allowed | **201 (Fixed)** | 403 | Allowed | **200 (Fixed)** | 403 |
| `GET /api/v1/reports` | Allowed | Full | HRMS/Staff | **200 (financial isolated)** | 403 | **403** |

## 3. Issues Fixed vs Remaining
- Fixed `checkRole()` alias drift across all 7 ERP routes, `settings/route.ts`, and `proxy.ts`.
- Verified `verify_fixes.js`: **29/29 passed, 0 failed**.
- Remaining minor gap: `Supervisor` can read `GET /api/v1/contacts` because `contacts` GET allows `inventory:view` for supplier lookups; can be tightened to `contacts:view` only if shop-floor supervisors shouldn't view supplier emails/phones.

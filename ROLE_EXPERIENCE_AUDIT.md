# ROLE EXPERIENCE & PERMISSIONS AUDIT REPORT
**Product:** FactoryOS AI — Maa Mahamaya  
**Auditor:** Senior Enterprise Systems Architect & Security Auditor  
**Audit Date:** November 28, 2026  

---

## 1. Six User Roles Verification & Journey Analysis

### Role 1: Super Admin (`superadmin@factoryos.demo`)
* **Default Landing:** `/app/dashboard`
* **Sidebar Profile:** Full master navigation (14 distinct modules).
* **Permissions:** Platform-wide governance, tenant management, global configuration, database monitoring, and full cross-module access.
* **Verified Actions:** Successfully accessed executive dashboard, financial ledgers, system settings, and HRMS records.

### Role 2: Company Admin (`admin@maa-mahamaya.demo`)
* **Default Landing:** `/app/dashboard`
* **Sidebar Profile:** Full enterprise management suite (Executive Dashboard, Products, Inventory, Production, Machinery, HRMS, Finance, Reports).
* **Permissions:** Executive oversight of Maa Mahamaya; views company revenue vs expenses, initiates production orders, reviews high-level headcounts.
* **Verified Actions:** Validated financial KPI cards, triggered AI insights, viewed company-wide attendance and inventory valuation.

### Role 3: HR Admin (`hr@maa-mahamaya.demo`)
* **Default Landing:** `/app/hrms`
* **Sidebar Profile:** HR-specific navigation (HRMS Center, Employee Directory, Recruitment Pipeline, Candidates, Leave Approvals, Payroll Processing, Attendance Oversight).
* **Permissions:** Employee onboarding, single-use activation invitations, candidate interviews, statutory payroll calculation and approval.
* **Restrictions Enforced:** Direct URL access to `/app/finance` properly redirects to authorized workspace.

### Role 4: Department Manager (`manager@maa-mahamaya.demo`)
* **Default Landing:** `/app/manager`
* **Sidebar Profile:** Manager Operations Desk (Manager Desk, Approvals Queue, Production Plan, Department Team, Attendance History, Machinery, Inventory Requests, Reports).
* **Permissions:** Reviewing department attendance corrections, approving casual/paid leaves, assigning department tasks, creating purchase requests.
* **Restrictions Enforced:** Direct access to `/app/hrms` and `/app/finance` yields immediate HTTP 307 redirect to `/app/manager`. API calls to `/api/v1/payroll` return HTTP 403 Forbidden.

### Role 5: Supervisor (`supervisor@maa-mahamaya.demo`)
* **Default Landing:** `/app/supervisor`
* **Sidebar Profile:** Shopfloor Supervision (Supervisor Desk, Production, Machines & Breakdowns, Inventory & Stock, Team Shift Log, Safety Incident Logger).
* **Permissions:** Live machine telemetry monitoring, logging breakdowns with severity and symptoms, verifying BOM material stock, logging scrap quantities.
* **Restrictions Enforced:** Direct access to `/app/hrms` and `/app/finance` yields immediate HTTP 307 redirect to `/app/supervisor`. API calls to `/api/v1/payroll` return HTTP 403 Forbidden.

### Role 6: Employee (`employee@maa-mahamaya.demo`)
* **Default Landing:** `/app/portal`
* **Sidebar Profile:** Self-Service Portal (My Portal, Attendance & Shifts, Leave Portal, Salary & Payslips, Assigned Tasks, My Profile).
* **Permissions:** Daily biometric clock-in/out, viewing personal attendance calendar, applying for leave, viewing transparent monthly salary breakdown, printable PDF payslip download.
* **Restrictions Enforced:** Direct URL access to any management dashboard (`/app/dashboard`, `/app/hrms`, `/app/manager`, `/app/supervisor`) yields immediate HTTP 307 redirect to `/app/portal`. Accessing another employee's payslip or salary data is strictly blocked server-side (HTTP 403).

---

## 2. Role Navigation & Journey Test Summary

```
Role                 | Default Landing   | Prohibited Routes Blocked | API Data Shielding
-----------------------------------------------------------------------------------------
Super Admin          | /app/dashboard    | None (Superuser)          | Full Access
Company Admin        | /app/dashboard    | None (Company Head)       | Full Company Scope
HR Admin             | /app/hrms         | /app/finance              | HR Scope
Department Manager   | /app/manager      | /app/hrms, /app/finance   | Department Scope
Supervisor           | /app/supervisor   | /app/hrms, /app/finance   | Shop Floor Scope
Employee             | /app/portal       | All Management Dashboards | Self Scope Only (Strict)
```

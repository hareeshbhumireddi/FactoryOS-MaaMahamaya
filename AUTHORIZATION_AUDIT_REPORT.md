# FACTORYOS AI — ROLE & AUTHORIZATION AUDIT REPORT

**Scope:** Role-Based Access Control (RBAC), multi-tenant isolation, and route access validation.  
**Audited Roles:** `Super Admin`, `Company Admin`, `HR Admin`, `Department Manager`, `Supervisor`, `Employee`.  
**Date:** November 29, 2026  

---

## 1. ROLE-BASED ACCESS CONTROL (RBAC) MATRIX

| Feature / URL Route | Super Admin | Company Admin | HR Admin | Department Manager | Supervisor | Employee |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **`/app/dashboard` (Executive)** | Allowed | Allowed | Allowed | Allowed | Allowed | Blocked (307) |
| **`/app/portal` (Self-Service)**| Allowed | Allowed | Allowed | Allowed | Allowed | Allowed |
| **`/app/hrms` (HR & Payroll)** | Allowed | Allowed | Allowed | Blocked (307) | Blocked (307) | Blocked (307) |
| **`/app/manager` (Operations)** | Allowed | Allowed | Blocked | Allowed | Blocked | Blocked |
| **`/app/supervisor` (Floor)** | Allowed | Allowed | Blocked | Blocked | Allowed | Blocked |
| **`/app/shift-handover`** | Allowed | Allowed | Blocked | Allowed | Allowed | Blocked (403) |
| **`/app/production`** | Allowed | Allowed | Blocked | Allowed | Allowed | Blocked |
| **`/app/procurement`** | Allowed | Allowed | Blocked | Allowed | Blocked | Blocked |
| **`/app/quality`** | Allowed | Allowed | Blocked | Allowed | Allowed | Blocked |
| **`/app/traceability`** | Allowed | Allowed | Blocked | Allowed | Allowed | Blocked |
| **`/app/finance`** | Allowed | Allowed | Blocked | Blocked | Blocked | Blocked |
| **`/api/v1/payroll` (Full Company)** | Allowed | Allowed | Allowed | Blocked (403) | Blocked (403) | Blocked (403) |
| **`/api/v1/payroll` (Self Payslip)** | Allowed | Allowed | Allowed | Allowed (Self) | Allowed (Self) | Allowed (Self) |

---

## 2. PRIVILEGE ESCALATION & IDOR RESISTANCE

1. **Self-Approval Prevention:**
   - In `/api/v1/intelligence/approvals`, the approving user ID is strictly compared against the requesting user ID.
   - When an approver attempts to approve their own requisition, the API immediately rejects the request with HTTP 403 Forbidden: `"Self-approval is strictly prohibited by governance policy."`
2. **Employee Privacy Isolation:**
   - In `/api/v1/payroll`, an employee attempting to supply an arbitrary `?employeeId=` parameter belonging to a peer receives HTTP 403 Forbidden: `"Forbidden: You can only access your own salary records."`
3. **Department Manager Boundary:**
   - Managers querying `/api/v1/attendance` with `departmentView=true` are strictly scoped to `employee: { departmentId: manager.departmentId }`.
4. **Tenant Scoping:**
   - All database lookups require `where: { companyId: session.companyId }`, completely blocking cross-company record manipulation.

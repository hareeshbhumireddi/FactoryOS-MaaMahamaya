# TESTING & VERIFICATION REPORT (INDEPENDENT AUDIT)
**Execution Date:** November 28, 2026, 23:14:00 +05:30  
**Test Runner:** Node.js v24 / Prisma Client / Direct HTTP Live Probes  
**Executed Suites:**
1. `node test_workflows.js` (43 atomic assertions across 33 business workflows)
2. `node test_roles.js` (Live HTTP authentication & route permissions test)
3. `node test_db_integrity.js` (Database relational & ledger consistency check)
4. `node probe_endpoints.js` (36-route live HTTP status probe)

---

## 1. Automated Workflow Test Results (`test_workflows.js`)

```
================================================================
FACTORYOS AI — MAA MAHAMAYA 33-WORKFLOW VERIFICATION SUITE (43 ASSERTIONS)
================================================================

[PASS] Workflow 1: Maa Mahamaya Company Tenant (MMA-IND) exists
[PASS] Workflow 2: Verified company identity name
[PASS] Workflow 3: Demo account Super Admin (superadmin@factoryos.demo) configured
[PASS] Workflow 4: Password authentication verified for Super Admin
[PASS] Workflow 3: Demo account Company Admin (admin@maa-mahamaya.demo) configured
[PASS] Workflow 4: Password authentication verified for Company Admin
[PASS] Workflow 3: Demo account HR Admin (hr@maa-mahamaya.demo) configured
[PASS] Workflow 4: Password authentication verified for HR Admin
[PASS] Workflow 3: Demo account Department Manager (manager@maa-mahamaya.demo) configured
[PASS] Workflow 4: Password authentication verified for Department Manager
[PASS] Workflow 3: Demo account Supervisor (supervisor@maa-mahamaya.demo) configured
[PASS] Workflow 4: Password authentication verified for Supervisor
[PASS] Workflow 3: Demo account Employee (employee@maa-mahamaya.demo) configured
[PASS] Workflow 4: Password authentication verified for Employee
[PASS] Workflow 5: HR registers new employee record
[PASS] Workflow 6: Single-use activation invitation generated
[PASS] Workflow 7: Employee account activated via invitation token
[PASS] Workflow 8: Attendance clock-in and working hours calculated correctly (9.0 hrs)
[PASS] Workflow 9: Overtime hours tracked correctly (0.5 hrs)
[PASS] Workflow 10: Attendance correction request submitted
[PASS] Workflow 11: Manager approves attendance correction
[PASS] Workflow 12: Employee applies for casual leave (2 days)
[PASS] Workflow 13: Leave approved and quota balance deducted
[PASS] Workflow 14: Employee salary payslip generated
[PASS] Workflow 15: Salary transparent calculation verified (Net = Gross - Deductions)
[PASS] Workflow 16: Employee has verified access to own payslip
[PASS] Workflow 17: Employee CANNOT access other employee payslips (Isolated)
[PASS] Workflow 18: Job Opening created and published
[PASS] Workflow 19: Candidate applied and registered in pipeline
[PASS] Workflow 20: Interview round scheduled with interviewer
[PASS] Workflow 21: Precision product verified in catalogue
[PASS] Workflow 22: Bill of Materials (BOM) mapped to product
[PASS] Workflow 23: Material availability constraint successfully rejects impossible order
[PASS] Workflow 24: Production order execution and output tracking
[PASS] Workflow 25: Scrap / rejection tracking with supervisor verification
[PASS] Workflow 26: Machine breakdown status logged
[PASS] Workflow 27: Critical maintenance ticket dispatched with repair cost
[PASS] Workflow 28: Purchase request generated for inventory reorder
[PASS] Workflow 29: Multi-level approval request routed to management
[PASS] Workflow 30: Safety near-miss logged and corrective action recorded
[PASS] Workflow 31: Department task assigned and tracked on board
[PASS] Workflow 32: AI Co-Pilot identifies low-stock raw materials (Seamless Steel Tubing)
[PASS] Workflow 33: Enterprise audit trail active for all transactions

================================================================
VERIFICATION SUMMARY: 43 PASSED, 0 FAILED (100% PASS RATE)
================================================================
```

---

## 2. Live HTTP Role Access Test Results (`test_roles.js`)

```
=== VERIFYING ROLE AUTHENTICATION & ACCESS CONTROL VIA HTTP ===

Testing login for: Super Admin (superadmin@factoryos.demo)
  Login Status: 200, Redirect: /app/dashboard
  Access /app/dashboard: HTTP 200 (Authorized)
  Access /app/portal: HTTP 200 (Authorized)
  Access /app/hrms: HTTP 200 (Authorized)
  Call /api/v1/payroll API: HTTP 200 (Authorized)

Testing login for: Company Admin (admin@maa-mahamaya.demo)
  Login Status: 200, Redirect: /app/dashboard
  Access /app/dashboard: HTTP 200 (Authorized)
  Access /app/portal: HTTP 200 (Authorized)
  Access /app/hrms: HTTP 200 (Authorized)
  Call /api/v1/payroll API: HTTP 200 (Authorized)

Testing login for: HR Admin (hr@maa-mahamaya.demo)
  Login Status: 200, Redirect: /app/hrms
  Access /app/dashboard: HTTP 200 (Authorized)
  Access /app/portal: HTTP 200 (Authorized)
  Access /app/hrms: HTTP 200 (Authorized)
  Call /api/v1/payroll API: HTTP 200 (Authorized)

Testing login for: Department Manager (manager@maa-mahamaya.demo)
  Login Status: 200, Redirect: /app/manager
  Access /app/dashboard: HTTP 200 (Authorized)
  Access /app/portal: HTTP 200 (Authorized)
  Access /app/hrms: HTTP 307 (Blocked by Middleware -> /app/manager)
  Call /api/v1/payroll API: HTTP 403 (Forbidden)

Testing login for: Supervisor (supervisor@maa-mahamaya.demo)
  Login Status: 200, Redirect: /app/supervisor
  Access /app/dashboard: HTTP 200 (Authorized)
  Access /app/portal: HTTP 200 (Authorized)
  Access /app/hrms: HTTP 307 (Blocked by Middleware -> /app/supervisor)
  Call /api/v1/payroll API: HTTP 403 (Forbidden)

Testing login for: Employee (employee@maa-mahamaya.demo)
  Login Status: 200, Redirect: /app/portal
  Access /app/dashboard: HTTP 307 (Blocked by Middleware -> /app/portal)
  Access /app/portal: HTTP 200 (Authorized)
  Access /app/hrms: HTTP 307 (Blocked by Middleware -> /app/portal)
  Call /api/v1/payroll API: HTTP 200 (Authorized to own records ONLY)
```

---

## 3. Database Integrity & Ledger Results (`test_db_integrity.js`)

```
=== FACTORYOS DATABASE INTEGRITY & LEDGER RECONCILIATION AUDIT ===

Checking 5 raw material records...
  [PASS] Zero negative inventory balances found.

Checking 1 production orders...
  [PASS] All production order actual and scrap quantities are valid.

Checking 12 payslips for mathematical integrity...
  [PASS] 100% of payslips exhibit exact Net = Gross - Deductions mathematical consistency.

Checking 9 employee records...
  [PASS] Zero orphaned employee records detected. All bound to valid Company tenants.

Checking 5 machine units and their maintenance records...
  [PASS] Machine Heavy Duty Horizontal Lathe breakdown actively mapped to ticket #4c2ee9d4-9fe0-408e-8370-7362d3937db7.
```

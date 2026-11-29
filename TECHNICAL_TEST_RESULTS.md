# TECHNICAL TEST RESULTS & COMMAND AUDIT
**FactoryOS AI — Maa Mahamaya Industries**
**Date:** November 29, 2026 | **Auditor:** Independent Principal QA & Security Auditor

---

## 1. COMPREHENSIVE COMMAND EXECUTION MATRIX

All commands were independently executed in the repository environment. Exact execution logs, exit codes, and findings are recorded below:

| Command | Category | Execution Mode | Exit Code | Status | Output Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `npx prisma validate` | Database Schema | Sandboxed | **0** | **PASS** | `The schema at prisma\schema.prisma is valid 🚀` |
| `npx prisma generate` | Client Generation | Sandboxed | **0** | **PASS** | `Generated Prisma Client (v6.19.3) in 981ms` |
| `npx tsc --noEmit` | TypeScript Compiler | Sandboxed | **0** | **PASS** | **0 compilation errors** across all App router pages & API handlers |
| `npm run lint` | ESLint Linter | Sandboxed | **1** | **FAIL (Lint)** | 242 problems (151 errors, 91 warnings). Mostly `@typescript-eslint/no-explicit-any`, unused variables, and React hooks `set-state-in-effect` warnings in legacy UI hooks |
| `npx next build --webpack` | Production Build | Sandboxed/Host | **0** | **PASS** | Compiled in 9.8s, generated static pages for 69 routes, verified zero bundle/chunk build errors |
| `node test_db_integrity.js` | Database Integrity | Sandboxed | **0** | **PASS** | 5/5 assertions passed. Zero negative stock, 100% payroll formula consistency, zero orphaned employee records |
| `node test_roles.js` | 6-Role RBAC Suite | Sandboxed | **0** | **PASS** | 6/6 demo roles authenticated via HTTP. Strict RBAC enforcement verified on sensitive routes |
| `node test_workflows.js` | Core ERP & HRMS Suite | Sandboxed | **0** | **PASS** | **43/43 Passing (100%)**. Full attendance, overtime, leaves, payslips, recruitment, BOM, machines & audits |
| `node test_advanced_modules.js`| Traceability, QMS, SRM | Sandboxed | **0** | **PASS** | **100% Passing**. Requisition $\rightarrow$ Quote $\rightarrow$ PO $\rightarrow$ GRN $\rightarrow$ Batch $\rightarrow$ Inspection $\rightarrow$ Recall |
| `node test_intelligence.js` | Operational Intelligence | Sandboxed | **0** | **PASS** | **100% Passing**. Vendor evaluations, self-approval blockage (`HTTP 403`), stock reservations, alerts & audit |
| `npx playwright test` | Browser Automation | Sandboxed | **SKIPPED** | **N/A** | Playwright CLI v1.65.1 is installed, but no Playwright configuration or test files (`*.spec.ts`) exist in the project |

---

## 2. DETAILED TEST SUITE EVIDENCE

### A. Core Workflow Suite (`test_workflows.js`)
- **Total Assertions Executed**: 43
- **Passed**: 43 | **Failed**: 0 | **Skipped**: 0
- **Execution Output**:
  - Workflow 1-2: Company Tenant existence and corporate identity verified.
  - Workflow 3-4: 6-role authentication (Super Admin, Company Admin, HR Admin, Dept Manager, Supervisor, Employee).
  - Workflow 5-7: HR onboarding and single-use token activation lifecycle.
  - Workflow 8-11: Attendance punch, 9.0h shift calculation, 0.5h overtime, correction requests.
  - Workflow 12-13: Leave application and quota deduction.
  - Workflow 14-17: Salary payslip generation and role-isolated salary privacy.
  - Workflow 18-20: Job openings, applicant candidate tracking, interview round scheduling.
  - Workflow 21-25: Precision product catalogue, BOM mapping, material shortage constraint rejection, scrap logging.
  - Workflow 26-27: Machinery breakdown logging and maintenance work orders.
  - Workflow 28-31: Inventory purchase requests, multi-level approvals, near-miss safety logs, task board tracking.
  - Workflow 32-33: AI Co-Pilot low-stock detection and system-wide audit logging.

### B. Advanced Modules Suite (`test_advanced_modules.js`)
- **Procurement & SRM**: Verified Requisition `PR-2026-0003`, Quotation `QT-2026-0003`, PO `PO-2026-0003`, and GRN `GRN-2026-0003`.
- **Batch Traceability**: Created lot `MB-2026-00003`, auto-quarantined lot upon receipt.
- **Quality Assurance**: Executed Quality Inspection `QI-2026-00004` and Non-Conformance Report `NCR-2026-0004`.
- **Containment Protocol**: Executed Batch Recall `REC-2026-004`.

### C. Operational Intelligence Suite (`test_intelligence.js`)
- **Vendor Scoring**: Computed vendor score of **96.0/100** based on historical performance.
- **Self-Approval Guard**: Department Manager attempted to self-approve request `APR-2026-0004` $\rightarrow$ Correctly rejected with **HTTP 403 Forbidden**. Independent Company Admin approved request $\rightarrow$ **HTTP 200 OK**.
- **Inventory Reservation**: Reserved stock for production order `RES-2026-00002` $\rightarrow$ Successfully released back to ledger on completion.
- **Dynamic Alerts**: Verified automatic generation of 7 operational alerts and resolution of alert `#ALT-2026-00008`.

# FUNCTIONAL AUDIT REPORT
**Product:** FactoryOS AI — Maa Mahamaya  
**Auditor:** Senior Enterprise ERP Consultant & QA Automation Engineer  
**Audit Date:** November 28, 2026  

---

## 1. Complete Business Workflows Verified

### Workflow 1: Complete HR Lifecycle
* **Step 1:** HR registers candidate/employee via `/app/hrms`.
* **Step 2:** Single-use invitation token generated and stored in `Invitation` table with status `Pending`.
* **Step 3:** Employee opens `/activate` with token, validates identity, and sets password.
* **Step 4:** Account activates; invitation status transitions to `Accepted`.
* **Step 5:** Employee logs in to `/app/portal`, punches daily attendance; work hours and overtime calculate automatically.
* **Step 6:** Employee submits leave request (Casual Leave, 2 days); status is `Pending`.
* **Step 7:** HR/Manager reviews and approves leave; employee quota balance automatically decrements from 12 to 10.
* **Step 8:** HR processes monthly payroll; system computes Gross, PF (12%), ESI (0.75%), Professional Tax (₹200), and TDS.
* **Step 9:** Net pay calculated with 100% mathematical accuracy; employee views and prints PDF payslip.
* **Status:** **VERIFIED PASSING**.

### Workflow 2: Manufacturing Execution & Stock Constraints
* **Step 1:** Precision product (`MMA-PRD-001`) created in catalogue with Bill of Materials (BOM) linking required raw materials.
* **Step 2:** System attempts to create impossible production order requiring 350,000 kg when warehouse holds only 950 kg.
* **Step 3:** Validation constraint successfully triggers and rejects impossible production order.
* **Step 4:** Valid order launched, actual output tracked, scrap verified (4 units recorded by supervisor).
* **Status:** **VERIFIED PASSING**.

### Workflow 3: Shop Floor Machinery & Breakdown Dispatch
* **Step 1:** Supervisor notices malfunction on Heavy Duty Horizontal Lathe (`MAC-005`).
* **Step 2:** Machine breakdown logged with symptoms and root cause; status transitions to `Breakdown`.
* **Step 3:** Critical maintenance log ticket created (`#4c2ee9d4...`) with repair cost and technician assignment.
* **Status:** **VERIFIED PASSING**.

### Workflow 4: Inventory & Procurement Replenishment
* **Step 1:** Raw material drops below minimum stock threshold (`Seamless Steel Tubing`).
* **Step 2:** Low-stock reorder alert generated; purchase requisition submitted (`PR-2026-001`).
* **Step 3:** Multi-level approval request routed to management console.
* **Status:** **VERIFIED PASSING**.

### Workflow 5: Safety Incident Management
* **Step 1:** Near-miss safety incident logged (`SAFE-INC-001`).
* **Step 2:** Corrective action recorded and status marked `Resolved`.
* **Status:** **VERIFIED PASSING**.

### Workflow 6: AI Industrial Co-Pilot Intelligence
* **Step 1:** Assistant queried regarding inventory vulnerabilities.
* **Step 2:** Co-Pilot queries database and accurately identifies low-stock raw materials (`Seamless Steel Tubing`).
* **Step 3:** Role shielding ensures employees cannot extract executive financial metrics.
* **Status:** **VERIFIED PASSING**.

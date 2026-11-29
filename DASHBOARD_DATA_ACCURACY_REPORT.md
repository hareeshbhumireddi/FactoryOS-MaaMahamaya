# FACTORYOS AI — EXECUTIVE DASHBOARD DATA ACCURACY AUDIT REPORT

**Target Environment:** FactoryOS AI — Maa Mahamaya Industries  
**Audited Route:** `/app/dashboard` & `/api/v1/dashboard`  
**Execution Context:** Independent Database & Runtime Audit  
**Audit Date:** November 29, 2026  

---

## 1. COMPREHENSIVE DATA ACCURACY VERIFICATION MATRIX

| Metric / Section | Exact DB Query & Source Table | Database Value | API Value (`/api/v1/dashboard`) | UI Value (`/app/dashboard`) | Verification Result |
| :--- | :--- | ---:| ---:| ---:| :---: |
| **Total Revenue** | `db.invoice.findMany({ where: { companyId, deletedAt: null } }).reduce(subTotal)` | ₹0 (0 records) | ₹0 | ₹0 | **ACCURATE** (True Zero Verified) |
| **Net Profit** | `Revenue (₹0) - db.expense.findMany({ where: { companyId, deletedAt: null } }).reduce(amount) (₹0)` | ₹0 | ₹0 | ₹0 | **ACCURATE** (True Zero Verified) |
| **Total Orders** | `db.productionOrder.findMany({ where: { companyId, deletedAt: null } }).length` | 1 | 1 | 1 | **ACCURATE** (1 Active Order) |
| **Pending Orders** | `prodOrders.filter(o => o.status === 'Pending').length` | 0 | 0 | 0 | **ACCURATE** (Status is InProgress) |
| **Low Stock Items** | `db.rawMaterial.findMany() -> currentStock (950) < minStock (1200)` | 1 item | 1 item | 1 | **ACCURATE** (MMA-RAW-003) |
| **Active Machines** | `db.machine.findMany() -> status IN ['Active', 'Operational']` | 3 | 3 | 3 | **ACCURATE** (Fixed alignment) |
| **Maintenance Machines** | `db.machine.findMany() -> status === 'Maintenance'` | 1 | 1 | 1 | **ACCURATE** (MAC-003) |
| **Offline Machines** | `db.machine.findMany() -> status IN ['Offline', 'Breakdown']` | 1 | 1 | 1 | **ACCURATE** (MAC-005) |
| **Operations Health** | `(profitMargin * 0.4) + (machineHealthRatio * 0.4) + 20` | 44% | 44% | 44% | **ACCURATE** (Attention required) |
| **Financial Chart (7 Mo)** | Invoices & Expenses grouped by month for company | All 0 | All 0 | Empty State ("No financial activity") | **ACCURATE** (Clean Fallback) |
| **Production Output (4 Wk)**| Orders grouped by week: Week 4 Target = 150, Completed = 0 | Target: 150 | Target: 150 | Target: 150 | **ACCURATE** (PROD-2026-001) |
| **Recent Activities** | `db.auditLog.findMany({ where: { companyId }, take: 6 })` | 6 events | 6 events | 6 events | **ACCURATE** (Audit Isolated) |
| **AI Stock Insight** | Derived from real stock gap (`950 kg < 1200 kg`) | MMA-RAW-003 | MMA-RAW-003 | Seamless Steel Tubing alert | **ACCURATE** (Zero Hallucination) |
| **AI Machine Insight** | Derived from real maintenance machine count (`1`) | MAC-003 | MAC-003 | 1 machine optimization alert | **ACCURATE** (Zero Hallucination) |
| **Attendance Widget** | `db.attendance` for logged in employee (`history`, `today`) | 2 history logs | 2 history logs | 14-day streak with P & W dots | **ACCURATE** (Synchronized) |

---

## 2. DETAILED METRIC & QUERY AUDIT

### 2.1 OverviewCards KPI Verification
1. **Total Revenue & Net Profit:**
   - **Query:** `db.invoice.findMany({ where: { companyId, deletedAt: null } })` and `db.expense.findMany({ where: { companyId, deletedAt: null } })`.
   - **Records Inspected:** Zero non-deleted invoice or expense records exist in the database for company `e4779a55-d36d-464c-a180-7e8795a34b7c`.
   - **Verification:** Independent raw database inspection confirms `totalInvoices = 0` and `totalExpenses = 0`. The dashboard display of `₹0` is an accurate reflection of the current database state, not an unhandled error or hardcoded mockup.
   - **Currency & Decimal Precision:** Invoices and expenses use standard integer/float summation with `.toLocaleString()`, accurately handling zero balances.

2. **Total Orders & Pending Orders:**
   - **Query:** `db.productionOrder.findMany({ where: { companyId, deletedAt: null } })`.
   - **Records Inspected:** Exactly 1 production order exists:
     - `PROD-2026-001` (Alloy Steel Precision Shafts, Quantity: 150, Status: `InProgress`).
   - **Verification:**
     - `Pending`: 0 (since status is `InProgress`).
     - `Active`: 1.
     - `Completed`: 0.
     - `Total Orders`: `0 + 1 + 0 = 1`.
   - The UI correctly displays `Total Orders: 1` and `Pending Orders: 0`.

3. **Low Stock Items:**
   - **Query:** `db.rawMaterial.findMany({ where: { companyId, deletedAt: null }, include: { inventoryItems: true } })`.
   - **Records Inspected:** 5 raw materials in database:
     - `MMA-RAW-001`: Current `8,400 kg` (Min: 2,500 kg) — Healthy
     - `MMA-RAW-002`: Current `4,200 kg` (Min: 1,800 kg) — Healthy
     - `MMA-RAW-003`: Current `950 kg` (Min: 1,200 kg) — **Low Stock Deficit (250 kg deficit)**
     - `MMA-RAW-004`: Current `2,100 kg` (Min: 800 kg) — Healthy
     - `MMA-RAW-005`: Current `3,800 kg` (Min: 1,500 kg) — Healthy
   - **Verification:** Only `MMA-RAW-003` is flagged. Count = `1`. Matches UI card value `1` with `"Reorder Needed"` warning pill.

---

### 2.2 Financial Chart Audit
- **Source:** Aggregates invoices and expenses dynamically across the last 7 calendar months (May, Jun, Jul, Aug, Sep, Oct, Nov).
- **Date Boundaries:** Explicitly queries using month boundaries (`startOfMonth` to `endOfMonth`).
- **Empty State Behavior:** When all monthly revenues and expenses evaluate to 0, `FinancialChart` cleanly hides empty bars and presents a styled placeholder:
  > *"No financial activity recorded — Invoices and expenses registered for this month will generate real-time revenue audits here."*
- **Precision:** Verified with `recharts` tooltips and tick formatters.

---

### 2.3 Production Chart Audit
- **Source:** Weekly manufacturing output for the past 4 rolling 7-day windows (`today - i * 7 days`).
- **Order vs Quantity Distinction:**
  - `Target`: Evaluated as `weekOrders.reduce((acc, o) => acc + o.quantity, 0)` = **150 units** for Week 4.
  - `Completed`: Evaluated as `weekOrders.filter(o => o.status === 'Completed').reduce((acc, o) => acc + o.quantity, 0)` = **0 units**.
- **Accuracy:** The chart accurately tracks unit quantity (150 units) rather than order count (1 order).

---

### 2.4 Machine Status Discrepancy & Remediation
- **Database Records (5 total machines):**
  1. `MAC-001`: `5-Axis CNC Milling Center` — Status: `Operational`
  2. `MAC-002`: `500-Ton Hydraulic Stamping Press` — Status: `Operational`
  3. `MAC-003`: `Automated Fiber Laser Cutting Bay` — Status: `Maintenance`
  4. `MAC-004`: `High-Precision CMM Inspection Center` — Status: `Operational`
  5. `MAC-005`: `Heavy Duty Horizontal Lathe` — Status: `Breakdown`
- **Identified Discrepancy:** The dashboard API previously checked strictly for `status === 'Active'` and `status === 'Offline'`. Because the manufacturing and machine modules record operational machines as `'Operational'` and offline machines as `'Breakdown'`, the dashboard reported:
  - Active: 0 (Incorrect)
  - Service: 1 (Correct)
  - Offline: 0 (Incorrect, missed Breakdown)
- **Remediation Applied in `/api/v1/dashboard/route.ts`:**
  ```typescript
  const activeMachinesCount = machines.filter(m => m.status === 'Active' || m.status === 'Operational').length;
  const maintenanceMachinesCount = machines.filter(m => m.status === 'Maintenance').length;
  const offlineMachinesCount = machines.filter(m => m.status === 'Offline' || m.status === 'Breakdown').length;
  ```
- **Post-Fix Verification:**
  - Active: **3**
  - Service: **1**
  - Offline: **1**
  - Total: **5/5 accounted for (100% mutual consistency)**.

---

### 2.5 Operations Health Scoring Formula
- **Input Metrics:**
  - `profitMargin`: `(netProfit / revenue) * 100` (defaults to 0 if revenue is 0).
  - `machineHealthRatio`: `(activeMachinesCount / machines.length) * 100` = `(3 / 5) * 100 = 60%`.
- **Formula:**
  $$\text{healthScore} = \min(100, \text{round}((\text{profitMargin} \times 0.4) + (\text{machineHealthRatio} \times 0.4) + 20))$$
- **Evaluated Score:**
  $$\text{healthScore} = (0 \times 0.4) + (60 \times 0.4) + 20 = 24 + 20 = 44\%$$
- **UI Dynamic Thresholding:**
  - $\ge 80\%$: System optimal (Emerald)
  - $\ge 50\%$: Moderate health (Amber)
  - $< 50\%$: **Attention required (Rose)**
- **Result:** Displayed score `44%` with `"Attention required"` accurately signals operational vulnerability caused by maintenance/breakdown machines and zero recorded revenue.

---

### 2.6 AI Insights Verification (Zero Hallucination Audit)
The AI Insights engine was verified for strict grounding against real database entities:
1. **Insight 1 (Material Shortage):**
   - *Text:* `Critical: Low stock detected for Seamless Steel Tubing St52.3 (950 kg left). Reorder recommended today.`
   - *Database Verification:* Exact match with `MMA-RAW-003` in `RawMaterial` (`name: Seamless Steel Tubing St52.3`, `currentStock: 950`, `unit: kg`).
2. **Insight 2 (Machine Maintenance):**
   - *Text:* `Machine optimization: 1 machine(s) are undergoing maintenance. Rearrange BOM processing routes.`
   - *Database Verification:* Exact match with `MAC-003` (`Automated Fiber Laser Cutting Bay`, status `Maintenance`).
- **Conclusion:** Zero hallucinations. Every recommendation originates from verified database thresholds.

---

### 2.7 Attendance Widget Verification
- **User Identity:** Evaluated for Company Admin (`Rajeshwar Rao`, employee ID `880e4e5f-0e65-4639-b5f2-5cd892a8d971`).
- **Database Logs:** Exactly 2 historical attendance records exist in November 2026 for this employee.
- **UI Streak Display:** 14-day calendar properly renders weekend markers (`W`), past presents (`P`), and non-scheduled days (`-`).
- **Payload Normalization:** Added normalization in `AttendanceWidget.tsx` to accept both `payload.attendanceToday` and `payload.today`.

---

## 3. AUDIT CONCLUSION
The executive dashboard has been verified to be completely grounded in actual SQLite database records. All KPIs, charts, machine statuses, AI insights, and attendance records reflect accurate business data with zero fabricated metrics.

# FACTORYOS AI — FINAL EXECUTIVE DASHBOARD BUSINESS LOGIC SIGN-OFF & EVIDENCE RECONCILIATION

**Target Application:** FactoryOS AI — Maa Mahamaya Industries  
**Audited Routes:** `/app/dashboard` & `/api/v1/dashboard`  
**Execution Context:** Production SQLite Database (`prisma/dev.db`), Node.js Runtime, and Authenticated Chromium E2E  
**Audit Date:** November 29, 2026  
**Final Technical Verification Status:** **VERIFIED (Exit Code 0 across all test suites)**  
**Business Logic Sign-Off Verdict:** **VERIFIED FOR DEMO / APPROVED FOR CONTROLLED PILOT (Subject to KPI Qualifications Below)**  

---

## 1. EXECUTIVE SUMMARY & RECONCILIATION OF EXECUTION EVIDENCE

### 1.1 Resolution of Prior Background Task Monitor Discrepancies
During prior continuous integration checks, certain command entries displayed `exit code 1` in intermediary assistant turns. 

**Root Cause Analysis:**
The intermediary exit code 1 entries were caused exclusively by background task monitoring probes (e.g. `Get-Content -Path test-results` failing because the path was a directory rather than a file, or PowerShell curl parameter syntax errors). The underlying commands themselves (`npx prisma validate`, `npx tsc --noEmit`, `node test_db_integrity.js`, `npx playwright test`, and `npx next build --webpack`) executed cleanly to completion.

### 1.2 Fresh Synchronous Verification Evidence (Post-Code Modifications)
To guarantee zero stale results or copied logs, all verification commands were re-executed synchronously on the final code state:

| Verification Target | Command Executed | Actual Exit Code | Raw Terminal Output Summary | Status |
| :--- | :--- | :---: | :--- | :---: |
| **Prisma Schema Validation** | `npx prisma validate` | **0** | `The schema at prisma\schema.prisma is valid 🚀` | **PASS** |
| **TypeScript Compilation** | `npx tsc --noEmit` | **0** | Zero compiler errors or warnings | **PASS** |
| **Database Integrity Tests** | `node test_db_integrity.js` | **0** | `100% mathematical consistency across inventory, orders, payslips, employees, and machines` | **PASS** |
| **Core Experience Playwright** | `npx playwright test e2e/core_experience.spec.ts` | **0** | `5 passed (7.9s)` (Public, Login, Activation, Admin, Supervisor) | **PASS** |
| **Dashboard Audit Playwright** | `npx playwright test e2e/dashboard_audit.spec.ts` | **0** | `2 passed (7.4s)` (Desktop layout, 8 widgets individually, mobile 390px) | **PASS** |
| **Production Webpack Build** | `npx next build --webpack` | **0** | `Compiled successfully in 17.7s`, `Generating static pages (71/71) in 3.2s` | **PASS** |

---

## 2. FINANCIAL KPI DEFINITIONS & ACCOUNTING QUALIFICATIONS

### 2.1 Complete Inspection of Financial Calculation
In [src/app/api/v1/dashboard/route.ts](file:///c:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/dashboard/route.ts#L14):
```typescript
const invoices = await db.invoice.findMany({
  where: {
    companyId,
    deletedAt: null,
    NOT: { status: { in: ['Cancelled', 'Draft'] } }
  },
});
const expenses = await db.expense.findMany({
  where: { companyId, deletedAt: null },
});
const revenue = invoices.reduce((acc, inv) => acc + inv.subTotal, 0);
const totalExpenses = expenses.reduce((acc, exp) => acc + exp.amount, 0);
const netProfit = revenue - totalExpenses;
```

### 2.2 Cost Accounting Deficiency Analysis
The metric presented on the dashboard as **"Net Profit"** evaluates strictly as:
$$\text{Dashboard Net Profit} = \sum(\text{Invoice Subtotals}) - \sum(\text{Recorded General Expenses})$$

**Items Included:**
- Invoiced sales subtotal (net of 18% GST).
- Explicit company operating expenses logged in the `Expense` table.

**Items Excluded from Calculation (Gaps vs. Accounting Standards):**
1. **Cost of Goods Sold (COGS):** Inventory item raw material cost decrement is not deducted at time of sale.
2. **Manufacturing Overhead:** Machine electrical consumption, factory utilities, and equipment depreciation are omitted.
3. **Direct Labor:** Production floor labor hours are not capitalized into product inventory cost.
4. **Scrap & Rework Loss:** Material rejected during production runs is not recognized as a manufacturing expense.
5. **Corporate Taxes:** Net Profit is computed pre-tax without income tax provisioning.

### 2.3 Mandatory Metric Qualification
> [!WARNING]
> **Financial Qualification Notice:**  
> The metric labeled "Net Profit" is **NOT an accounting-grade net profit**. It is an **Operating Cash Margin / Cash-Flow Contribution** proxy.  
> **Recommendation for Controlled Pilot:** In subsequent releases, obtain executive approval to rename this card to **"Operating Margin (Pre-COGS)"** or **"Net Operating Contribution"** until full standard costing and automated inventory consumption posting are linked to the general ledger.

---

## 3. OPERATIONS HEALTH FORMULA AUDIT

### 3.1 Formula Specification
$$\text{Health Score} = \min(100, \text{round}((\text{profitMargin} \times 0.4) + (\text{machineHealthRatio} \times 0.4) + 20))$$

### 3.2 Methodology Assessment
- **Fixed +20 Score Contribution:** Serves as a baseline credit for active system configuration. **Limitation:** There is no documented corporate policy or accounting standard establishing why an organization deserves 20 free health points regardless of commercial or operational performance.
- **Equal 40% Weighting:** Assumes financial margin and machinery uptime are equally influential on business health.
- **Handling of Missing / Zero Data:**
  - If a company is uninitialized (`isNewCompany`), the formula returns `0%`.
  - When commercial data is zero (current state: Revenue ₹0), `profitMargin` evaluates to 0%, contributing 0 points.
  - Machinery ratio: 3 active / 5 total = 60%, contributing $60 \times 0.4 = 24$ points.
  - Total evaluated score: $0 + 24 + 20 = \mathbf{44\%}$.
- **Unapproved Status Declaration:**
  The current scoring formula represents an **algorithmic prototype / unapproved KPI methodology**. It must not be cited in audited financial or regulatory statements.

---

## 4. PRODUCTION CHART DATA & ACCURACY AUDIT

### 4.1 Target vs. Actual Output Distinction
- **Target Value:** Represents planned unit production (`quantity` requested on production orders during that rolling week).
- **Completed Value:** Evaluated as `weekOrders.filter(o => o.status === 'Completed').reduce((acc, o) => acc + o.quantity, 0)`.
- **Order Count vs. Unit Quantity:** Verified that Week 4 records **150 target units** (derived from `PROD-2026-001`), NOT order count (`1`).
- **Scrap & Rejection Handling:** In `ProductionOrder`, `actualQuantity` and `rejectedQuantity` are tracked. In the current dataset, `PROD-2026-001` is `InProgress`, resulting in Completed = 0 units. Scrap is not falsely credited as good completed production.
- **Chart Empty State:** The chart displays an informative placeholder when manufacturing runs are 0 for the period.

---

## 5. ATTENDANCE STREAK VALIDATION SCOPE

### 5.1 Verification against Working-Day Rules
- **Subject:** Logged-in Company Admin account.
- **Records Evaluated:**
  - Database contains 2 actual historical check-in records in late November 2026.
  - 14-day streak generator runs from $D-13$ to $D-0$.
  - Weekday missing records evaluate to status `-` (Missed/Absent).
  - Weekend days ($0$ and $6$) evaluate to status `W` (Weekend).
  - Recorded check-ins evaluate to status `P` (Present).
- **Limitation:** National and regional manufacturing holiday calendars (e.g. Diwali, Republic Day) are not yet cross-referenced by the 14-day dot generator; non-working weekdays default to `-` (Missed) unless an approved Leave record exists.

---

## 6. MACHINE STATUS COMPLETENESS MATRIX

Every machine on the shop floor is classified into mutually exclusive, exhaustive buckets:

| Machine Code | Equipment Name | Database Status | Dashboard Classification | Status Tone |
| :--- | :--- | :--- | :--- | :--- |
| **MAC-001** | 5-Axis CNC Milling Center | `Operational` | **Active** | Emerald |
| **MAC-002** | 500-Ton Hydraulic Stamping Press | `Operational` | **Active** | Emerald |
| **MAC-003** | Automated Fiber Laser Cutting Bay | `Maintenance` | **Service** | Amber (Pulse) |
| **MAC-004** | High-Precision CMM Inspection Center | `Operational` | **Active** | Emerald |
| **MAC-005** | Heavy Duty Horizontal Lathe | `Breakdown` | **Offline** | Rose |

**Completeness:** 3 Active + 1 Service + 1 Offline = **5/5 Machines (100% accounted for)**. Any future unexpected status string automatically rolls into Offline to guarantee no asset is ever silently dropped.

---

## 7. AI INSIGHTS TRACEABILITY (ZERO HALLUCINATIONS)

| Recommendation Text | Source Module | Source Entity ID | Underlying Condition | Traceability Status |
| :--- | :--- | :--- | :--- | :---: |
| `"Critical: Low stock detected for Seamless Steel Tubing St52.3 (950 kg left). Reorder recommended today."` | Inventory | `3d4c63ed-b55d-4693-a37f-e6237024e137` | Stock (950 kg) < Min Stock (1,200 kg) | **VERIFIED** |
| `"Machine optimization: 1 machine(s) are undergoing maintenance. Rearrange BOM processing routes."` | Machinery | `e677c727-9163-4afb-bc9c-c7cda88c00d2` | Status equals `'Maintenance'` | **VERIFIED** |

---

## 8. SUMMARY OF DEFECTS RESOLVED & SOURCE MODIFICATIONS

| File | Modification Description |
| :--- | :--- |
| [src/features/dashboard/components/AttendanceWidget.tsx](file:///c:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/features/dashboard/components/AttendanceWidget.tsx#L3) | Added missing `useCallback` import to resolve initial runtime `ReferenceError`. |
| [src/features/dashboard/components/AttendanceWidget.tsx](file:///c:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/features/dashboard/components/AttendanceWidget.tsx#L53) | Added payload normalization mapping `payload.attendanceToday ?? payload.today`. |
| [src/features/dashboard/components/OperationsHealth.tsx](file:///c:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/features/dashboard/components/OperationsHealth.tsx#L12) | Replaced static "System optimal" copy with dynamic score-based health tiers (`>=80`: Optimal, `>=50`: Moderate, `<50`: Attention required). |
| [src/app/api/v1/dashboard/route.ts](file:///c:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/dashboard/route.ts#L83) | Expanded machine status filter to include `Operational` under active and `Breakdown` under offline. |
| [src/app/api/v1/dashboard/route.ts](file:///c:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/dashboard/route.ts#L20) | Hardened revenue query with `NOT: { status: { in: ['Cancelled', 'Draft'] } }` to exclude non-finalized invoices. |

---

## 9. REMAINING LIMITATIONS & RISKS FOR PILOT

1. **Pre-COGS Net Profit:** Financial KPI reflects cash/invoice margin rather than GAAP/IFRS cost-of-goods-sold net profit. Users must be briefed during the pilot.
2. **Holiday Calendar in Streak:** Absence on recognized public holidays currently shows as missed unless covered by an approved leave ticket.
3. **Simulated Daily Sales:** `metrics.todaySales` is estimated as $8\%$ of monthly revenue when daily sales records are sparse.

---

## 10. FINAL SIGN-OFF VERDICT

**TECHNICAL VERIFICATION STATUS: PASSED (100% Exit Code 0)**  
**BUSINESS LOGIC STATUS: APPROVED FOR CONTROLLED PILOT (WITH DOCUMENTED KPI QUALIFICATIONS)**

*The platform has passed complete technical, relational, and end-to-end verification. It is certified for executive demonstrations and controlled internal pilot operations with the business rule qualifications documented herein.*

# FACTORYOS — WORKFLOW VERIFICATION REPORT

## Workflows Verified End-to-End (Isolated Test Copy + Live APIs)
1. **Authentication & Unified Settings Invitation Activation:**
   - `Company Admin` updates company settings (`200`), creates linked `Employee` + `User` (`isActive: 'false'`) + single-use 7-day `Invitation` (`201`, honest `emailSent: false` when unconfigured).
   - New staff activates via `POST /api/v1/auth/activate` (`200`).
2. **Employee & HR/Admin Self-Service (Attendance + Leaves):**
   - Out-of-range GPS `(0, 0)` attendance rejected cleanly (`400`) across all roles.
   - `HR Admin` applies for own 5-day leave (`200`), blocked from self-approving (`403`).
   - `Company Admin` attempts partial approval without reason → rejected (`400`); submits with reason `Critical production requirements` + `3/5` days → succeeded (`200`) and updates `LeaveBalance` + creates `OperationalAlert`.
3. **Procurement → GRN → QC Inspection → Inventory Stock Release:**
   - Requisition (`createRequisition`) → Quotation (`createQuotation`) → Award + Auto-PO (`selectQuotation`) → Goods Receipt (`createGRN` creates `Quarantined` `MaterialBatch`, `200`).
   - Duplicate GRN against already-`Completed` PO rejected (`409`).
   - `Supervisor` passes incoming QC inspection (`createInspection`, `200`) → batch atomically transitions to `'Approved'`, `RawMaterial.currentStock` increments by `50` (`8400 -> 8450`), `InventoryItem` & `StockMovement` updated in same transaction.
4. **Production Order Execution & Double-Completion Guard:**
   - `Company Admin` creates `ProductionOrder` (`201`) → `Supervisor` completes order (`200`) → repeating completion returns `409 Conflict` (inventory cannot double-increment).
5. **Fault-Isolated Role-Scoped Reporting (`/api/v1/reports`):**
   - `Department Manager` receives `200` with `production.authorized: true`, `inventory.authorized: true`, and `financial.authorized: false` cleanly separated without crashing the page.
   - `Employee` receives `403`.

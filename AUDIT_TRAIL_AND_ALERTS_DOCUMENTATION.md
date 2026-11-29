# AUDIT TRAIL & OPERATIONAL ALERTS DOCUMENTATION
**FactoryOS AI — Maa Mahamaya Industries**

## 1. Immutable Audit Trail
The `AuditLog` entity logs state changes, approvals, evaluations, and inventory movements:
- **Captured Metadata**:
  - `userId` & `userRole`: Attribution to the authenticated actor.
  - `action`: Standardized semantic verb (e.g. `INVENTORY_RESERVED`, `APPROVAL_GRANTED`, `SUPPLIER_EVALUATION_RECORDED`).
  - `entity` & `entityType`: Targeted domain module (e.g. `Procurement`, `Inventory`, `Governance`).
  - `entityId`: Foreign key identifier of affected record.
  - `details`: Serialized JSON payload containing state snapshots.
  - `timestamp`: UTC creation timestamp (`DateTime @default(now())`).
- **Security**: Prohibits ordinary user editing or deletion via strict API boundaries.

## 2. Intelligent Operational Alerts Engine
Continuously monitors active business operations and generates prioritized alerts:
- **`STOCK_SHORTAGE`**: Triggered when free available inventory drops below `minStock`.
- **`OPEN_NCR`**: Triggered upon quality defect detection requiring root-cause remediation.
- **`PENDING_APPROVAL`**: Dispatched to managers when purchase orders or requisitions await review.
- **`BATCH_RECALL`**: Critical alert when a material lot is quarantined.

## 3. Verification Evidence
- Tested via `test_intelligence.js`:
  - Verified retrieval of audit logs: `HTTP 200` (10 verified entries).
  - Verified dynamic operational alert generation: `HTTP 200` (4 active alerts detected).
  - Verified resolution action: `HTTP 200` for alert `#ALT-2026-00004`.

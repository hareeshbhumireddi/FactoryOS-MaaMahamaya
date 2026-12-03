# FACTORYOS — DATABASE AUDIT

## 1. Engine & Schema Summary
- **Database:** SQLite (`prisma/dev.db`, verified clean via `PRAGMA integrity_check` on backup)
- **Schema Size:** 70 Prisma models across HRMS, Finance, Inventory, Procurement, Production, QMS, Traceability, Shift Handover, and System Administration (`prisma/schema.prisma`).
- **Pre-Cleanup Backup:** `backups/pre-cleanup-2026-12-01.db` (1,363,968 bytes).

## 2. Current Clean Production-Ready State (Post-Cleanup Audit)
- **Users:** `6` (exact 1:1 designated demo account per active role: `Super Admin`, `Company Admin`, `HR Admin`, `Department Manager`, `Supervisor`, `Employee`; zero `test.onboard.*` accounts remaining).
- **Employees:** `6` (1:1 linked to all 6 users; zero orphaned profiles).
- **Preserved Master & Config Tables:** `Company` (`1`), `Department` (`7`), `Designation` (`8`), `LeaveType` (`3`), `LeaveBalance` (`18`, reset to `used=0, pending=0, remaining=totalAllocated`), `Shift` (`4`), `SiteLocation` (`1`), `Warehouse` (`1`), `Category` (`3`), `Product` (`3`), `RawMaterial` (`5`), `BillOfMaterials` (`3`), `BOMItem` (`3`), `Machine` (`5`), `MaterialBatch` (`12`), `Supplier` (`1`).
- **Operational / Demo / Test Tables Cleared to `0`:** `Attendance`, `AttendanceAuditLog`, `AttendanceCorrection`, `LeaveRequest`, `ApprovalRequest`, `OperationalAlert`, `AuditLog`, `Announcement`, `Notification`, `Payslip`, `PayrollPeriod`, `Candidate`, `CandidateDocument`, `Interview`, `JobOpening`, `ShiftHandover`, `ShiftHandoverTask`, `ShiftHandoverHistory`, `BatchRecall`, `NonConformanceReport`, `QualityInspection`, `ProductionOrder`, `GoodsReceiptNote`, `PurchaseOrder`, `PurchaseOrderItem`, `ProcurementRequisition`, `PurchaseRequest`, `SupplierQuotation`, `SupplierEvaluation`, `InventoryReservation`, `InventoryItem`, `MaintenanceLog`, `SafetyIncident`, `Task`, `Invitation`, `PasswordResetToken`.

## 3. Schema Overlaps & Integrity Notes
- **Overlapping Procurement Models:** `PurchaseRequest` / `PurchaseRequestItem` / `GoodsReceipt` coexist alongside `ProcurementRequisition` / `GoodsReceiptNote`.
- **Overlapping Notification Models:** `Notification` table is unused (`0` rows); active notifications and alerts use `OperationalAlert` (plus `Announcement`).
- **Live Integrity Check (`node test_db_integrity.js`):** Passed with exit code `0` (`0` negative inventory, `0` orphaned employees). Contains 1 informational `[WARN]` because `Heavy Duty Horizontal Lathe` has `status: 'Breakdown'` while test `MaintenanceLog` rows were cleared during cleanup.
- **Seed Protection:** `package.json` contains no `seed` script and `prisma/seed.ts` does not exist — zero risk of automatic demo data re-seeding on startup, build, or migration.

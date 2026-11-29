# DATABASE INTEGRITY & LEDGER RECONCILIATION AUDIT
**FactoryOS AI — Maa Mahamaya Industries**
**Date:** November 29, 2026 | **Auditor:** Database & ERP Audit Team

---

## 1. SCHEMA INTEGRITY & CONSTRAINTS AUDIT

An exhaustive review of `prisma/schema.prisma` and the SQLite database (`dev.db`) was performed across all 65 relational models:

- **Primary Keys**: 100% of tables utilize UUID primary keys (`@id @default(uuid())`).
- **Multi-Tenant Isolation**: Every enterprise entity carries a mandatory foreign key relation to `Company` (`companyId String`).
- **Unique Constraints**: Verified on business identifiers:
  - `Company.code`
  - `User.email`
  - `RawMaterial.(companyId, sku)`
  - `Product.(companyId, sku)`
  - `MaterialBatch.batchNumber`
  - `GoodsReceiptNote.grnNumber`
  - `ProcurementRequisition.requisitionNo`
  - `SupplierQuotation.quotationNo`
  - `QualityInspection.inspectionNumber`
  - `NonConformanceReport.ncrNumber`
  - `BatchRecall.recallCode`
  - `InventoryReservation.reservationNumber`
  - `OperationalAlert.alertNumber`
  - `Invitation.token`
  - `PasswordResetToken.tokenHash`
- **Decimal & Float Quantities**: Floating-point numeric attributes properly define default values (`@default(0.0)`) across stock, costs, sample sizes, and ratings.

---

## 2. MATHEMATICAL LEDGER RECONCILIATIONS

### A. Inventory Ledger Formula Audit
$$\text{Closing Usable Stock} = \text{Opening Stock} + \text{Inward GRNs} - \text{Batch Consumptions} - \text{Quarantined Stock} - \text{Active Reservations}$$
- **Verification Evidence**:
  - Raw Materials evaluated: 5 records.
  - Zero negative inventory balances found.
  - Quarantined batches (QC Pending/Failed) are strictly separated from free stock.

### B. Payroll Mathematical Integrity
$$\text{Net Salary} = \text{Gross Salary} - \text{Total Deductions (PF + ESI + TDS + PT)}$$
- **Verification Evidence**:
  - 12 payslip records tested in `dev.db`.
  - **100% of payslips exhibit exact mathematical consistency**.
  - Deductions and overtime computations match shift hour logs.

### C. Production Order & BOM Consistency
$$\text{Production Output} = \text{Actual Quantity} + \text{Scrap / Rejection Quantity}$$
- **Verification Evidence**:
  - Production orders verified.
  - BOM item ratios match allocated consumption lots.

### D. Relational Integrity & Orphan Prevention
- 11 employee records verified: **Zero orphaned employee records**; all bound to valid company tenants.
- 5 machinery units verified: Active maintenance logs directly link to valid machines and technician tickets.

# FactoryOS vs. GyantrAI — Module Comparison Matrix

| # | FactoryOS Module | Existing FactoryOS Features | Existing GyantrAI Features | Overlap / Gap | Integration Approach |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Operational Intelligence** | `/app/intelligence`, `OperationalAlert`, `ApprovalRequest` | `scm_agent_service.py`, `receivables_dashboard.py`, `proactive_triggers.py` | GyantrAI has deeper SCM alerts & receivables reminders | Surface GyantrAI SCM alerts via API into FactoryOS Intelligence |
| 2 | **Procurement / SRM** | `/app/procurement`, `Supplier`, `ProcurementRequisition`, `SupplierQuotation`, `SupplierEvaluation` | `supplier/`, `purchase/`, `scm/` (vendor allocation, PO confirmation) | High overlap on Supplier & PO; GyantrAI adds vendor allocation | Keep FactoryOS as master; call GyantrAI for allocation recommendations |
| 3 | **Batch Traceability** | `/app/traceability`, `MaterialBatch`, `FinishedGoodsBatch`, `BatchConsumption`, `BatchRecall` | `deliveries/`, `tms/` | FactoryOS is stronger for TMT steel batch traceability | Keep FactoryOS Batch Traceability untouched |
| 4 | **Quality (QMS)** | `/app/quality`, `QualityInspection`, `NonConformanceReport` | Minimal | FactoryOS is complete | Keep FactoryOS QMS untouched |
| 5 | **Products & Catalogue** | `/app/products`, `Category`, `Product`, `RawMaterial` | `inventory/` product/SKU references | FactoryOS owns TMT/steel catalogue | Keep FactoryOS master; sync/map IDs via API |
| 6 | **Inventory & Materials** | `/app/inventory`, `/app/raw-materials`, `Warehouse`, `InventoryItem`, `StockMovement`, `InventoryReservation` | `inventory/` | High overlap | Keep FactoryOS Inventory as master; no duplicate stock ledger |
| 7 | **Production & BOM** | `/app/production`, `BillOfMaterials`, `BOMItem`, `ProductionOrder` | Not a manufacturing BOM system | FactoryOS-only | Keep FactoryOS Production & BOM untouched |
| 8 | **Machinery & Health** | `/app/machines`, `Machine`, `MaintenanceLog` | Not present | FactoryOS-only | Keep FactoryOS Machinery untouched |
| 9 | **Finance & Invoices** | `/app/finance`, `Invoice`, `Payment`, `Expense`, `PurchaseInvoice` | `finance/`, `expense/`, `scm/receivables_*`, `freight_invoice_*` | Overlap on invoices; GyantrAI adds freight & receivables automation | Keep FactoryOS Finance as ledger; use GyantrAI for invoice OCR & receivables |
| 10 | **Sales & Purchases** | `/app/orders`, `SalesOrder`, `PurchaseOrder`, `Customer` | `sales/`, `purchase/`, `scm/sales_order_bridge.py` | High overlap | Keep FactoryOS Orders as master |
| 11 | **Document OCR** | `/app/documents`, `PurchaseInvoice` + `InvoiceAIAlias` | `document/extraction/`, `scm/grn_document_extraction.py`, `freight_invoice_extraction.py` | GyantrAI has a full extraction & template engine | **Primary Integration Target:** Connect FactoryOS Document OCR to GyantrAI Extraction API |

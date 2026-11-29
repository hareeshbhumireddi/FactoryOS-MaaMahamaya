# FEATURE VERIFICATION MATRIX
**FactoryOS AI — Maa Mahamaya Industries**
**Date:** November 29, 2026 | **Auditor:** Independent Release Auditor

---

| Module | Feature | Page Route | API Route | Database Model | Role Security | Tested | Status | Findings / Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Public Site** | Corporate Showcase | `/` | Static | `Product` | Public | YES | **VERIFIED WORKING** | Hero, company overview, live product showcase |
| **Auth** | Sign-In Console | `/login` | `/api/v1/auth` | `User` | Public | YES | **VERIFIED WORKING** | 1-Click demo accounts, dark/light theme switch |
| **Auth** | Account Activation | `/activate` | `/api/v1/auth/activate` | `Invitation` | Public | YES | **VERIFIED WORKING** | Single-use token validation & interactive input form |
| **Auth** | Password Recovery | `/forgot-password` | `/api/v1/auth/password-reset` | `PasswordResetToken` | Public | YES | **VERIFIED WORKING** | Token hash tracking with expiry guard |
| **Executive** | Executive Dashboard | `/app/dashboard` | `/api/v1/dashboard` | `Company` | Admin/Manager | YES | **VERIFIED WORKING** | Production, finance, and plant telemetry KPIs |
| **HRMS** | Employee Directory | `/app/employees` | `/api/v1/employees` | `Employee` | HR/Admin | YES | **VERIFIED WORKING** | Search bar & department/designation filters active |
| **HRMS** | Shift & Attendance | `/app/hrms#attendance`| `/api/v1/attendance` | `Attendance` | HR/Admin | YES | **VERIFIED WORKING** | 9h shift duration & 0.5h overtime tracking |
| **HRMS** | Leave Management | `/app/hrms#leaves` | `/api/v1/leaves` | `LeaveRequest` | HR/Admin | YES | **VERIFIED WORKING** | Leave quota balance deductions verified |
| **HRMS** | Payroll Processing | `/app/hrms#payroll` | `/api/v1/payroll` | `Payslip` | HR/Admin | YES | **VERIFIED WORKING** | 100% mathematical formula consistency (Net = Gross - Deductions) |
| **HRMS** | Recruitment & Jobs | `/app/hrms#recruitment`| `/api/v1/recruitment` | `JobOpening`, `Candidate` | HR/Admin | YES | **VERIFIED WORKING** | Job postings & candidate interview scheduling |
| **Portal** | Employee Self-Service| `/app/portal` | `/api/v1/auth` | `Employee` | All (Employee) | YES | **VERIFIED WORKING** | Isolated employee view; prevents cross-user access |
| **Production**| Manufacturing Orders| `/app/production` | `/api/v1/production` | `ProductionOrder` | Admin/Manager/Sup | YES | **VERIFIED WORKING** | BOM mapping, output tracking, scrap recording |
| **Production**| Bill of Materials | `/app/production` | `/api/v1/production` | `BillOfMaterials`, `BOMItem`| Admin/Manager/Sup | YES | **VERIFIED WORKING** | Multi-material recipe constraint checks |
| **Inventory** | Stock Management | `/app/inventory` | `/api/v1/inventory` | `InventoryItem`, `StockMovement`| Admin/Manager/Sup | YES | **VERIFIED WORKING** | Zero negative balances, low-stock notifications |
| **Inventory** | Stock Reservations | `/app/intelligence#reservations`| `/api/v1/intelligence/inventory-planning`| `InventoryReservation` | Admin/Manager | YES | **VERIFIED WORKING** | Transaction-safe concurrency safeguards active |
| **Machinery** | Asset & Health Logs | `/app/machines` | `/api/v1/machines` | `Machine`, `MaintenanceLog` | Admin/Manager/Sup | YES | **VERIFIED WORKING** | Breakdown logging & repair ticket dispatch |
| **Procurement**| Purchase Requisitions| `/app/procurement` | `/api/v1/procurement` | `ProcurementRequisition` | Admin/Manager | YES | **VERIFIED WORKING** | Urgency levels & departmental reorder requests |
| **Procurement**| Vendor Quotations | `/app/procurement` | `/api/v1/procurement` | `SupplierQuotation` | Admin/Manager | YES | **VERIFIED WORKING** | Multi-vendor bidding & quotation award matrix |
| **Procurement**| Purchase Orders (PO) | `/app/procurement` | `/api/v1/procurement` | `PurchaseOrder` | Admin/Manager | YES | **VERIFIED WORKING** | Auto-generation upon quotation award |
| **Procurement**| Goods Receipt (GRN) | `/app/procurement` | `/api/v1/procurement` | `GoodsReceiptNote` | Admin/Manager/Sup | YES | **VERIFIED WORKING** | Inward challan entry & auto-quarantine batch spawn |
| **Traceability**| Material Batches | `/app/traceability` | `/api/v1/traceability` | `MaterialBatch` | Admin/Manager/Sup | YES | **VERIFIED WORKING** | Inward lot tracking & genealogy tree explorer |
| **Traceability**| Batch Recall Protocol| `/app/traceability` | `/api/v1/traceability` | `BatchRecall` | Admin/Manager | YES | **VERIFIED WORKING** | Instant quarantine & affected production containment |
| **Quality** | Inspections Register| `/app/quality` | `/api/v1/quality` | `QualityInspection` | Admin/Manager/Sup | YES | **VERIFIED WORKING** | Incoming, in-process, and final inspection logs |
| **Quality** | Non-Conformance (NCR)| `/app/quality` | `/api/v1/quality` | `NonConformanceReport` | Admin/Manager/Sup | YES | **VERIFIED WORKING** | Root-cause analysis & CAPA tracking |
| **SRM** | Supplier Performance | `/app/intelligence#suppliers`| `/api/v1/intelligence/supplier-performance`| `SupplierEvaluation` | Admin/Manager | YES | **VERIFIED WORKING** | Scoring from actual PO, GRN, and rejection records |
| **Governance** | Approvals Centre | `/app/intelligence#approvals`| `/api/v1/intelligence/approvals` | `ApprovalRequest` | Admin/Manager | YES | **VERIFIED WORKING** | Strict self-approval prevention rule enforced |
| **Governance** | Immutable Audit Trail| `/app/intelligence#audit` | `/api/v1/intelligence/audit-trail` | `AuditLog` | Admin Only | YES | **VERIFIED WORKING** | Immutable event logs with actor attribution |
| **Governance** | Operational Alerts | `/app/intelligence#alerts` | `/api/v1/intelligence/alerts` | `OperationalAlert` | Admin/Manager/Sup | YES | **VERIFIED WORKING** | Real-time threshold alerts & resolution tracking |
| **Finance** | Invoices & Ledgers | `/app/finance` | `/api/v1/finance` | `Invoice`, `Payment` | Admin/Finance | YES | **VERIFIED WORKING** | Strict RBAC prevents unauthorized employee access |
| **Sales** | Sales Orders & Inquiries| `/app/orders` | `/api/v1/orders` | `SalesOrder`, `Customer` | Admin/Sales | YES | **VERIFIED WORKING** | Customer accounts & order dispatch status |
| **Documents** | Invoice OCR AI | `/app/documents` | `/api/v1/documents/extract` | `PurchaseInvoice` | Admin/Manager | YES | **VERIFIED WORKING** | Gemini Vision API integration with .env guard |
| **AI** | Industrial Co-Pilot | Floating Widget | `/api/v1/ai` | `AIConversation` | All Roles (Guarded)| YES | **VERIFIED WORKING** | Role-based privacy filters confidential payroll data |

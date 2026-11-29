# FACTORYOS AI — COMPLETE SYSTEM INVENTORY
**Enterprise:** Maa Mahamaya Industries  
**Platform:** FactoryOS AI Manufacturing ERP + HRMS + Operations Intelligence  
**Audit Date:** November 29, 2026  
**Auditor:** Senior Enterprise Software Architect & Systems Auditor  

---

## 1. User Interface Pages & App Router Routes (29 Routes)

### Public & Authentication Entry Points (5):
1. `/` (`src/app/page.tsx`) — Public Industrial Landing Page with Product Showcase and Company Branding.
2. `/login` (`src/app/login/page.tsx`) — Enterprise Console Sign-In with 1-click Role Demo Buttons and Theme Toggle.
3. `/activate` (`src/app/activate/page.tsx`) — Single-Use Employee Invitation & Account Activation Portal.
4. `/forgot-password` (`src/app/forgot-password/page.tsx`) — Password Reset Request Form.
5. `/reset-password` (`src/app/reset-password/page.tsx`) — Password Reset Completion Form.

### Authenticated Workspace Modules (24):
1. `/app/dashboard` (`src/app/app/dashboard/page.tsx`) — Plant Executive Dashboard with real-time KPIs, attendance punch widget, quick actions, and recent activities.
2. `/app/portal` (`src/app/app/portal/page.tsx`) — Self-service Employee Portal for clocking in/out, viewing assigned tasks, submitting leave requests, and reviewing personal payslips.
3. `/app/shift-handover` (`src/app/app/shift-handover/page.tsx`) — AI Shift Handover Intelligence module with live factory snapshot aggregation, risk evaluation, and pending task transfer.
4. `/app/production` (`src/app/app/production/page.tsx`) — Shop-floor production orders, BOM mapping, batch run tracking, and scrap recording.
5. `/app/products` (`src/app/app/products/page.tsx`) — Precision engineering finished goods catalogue and SKU definitions.
6. `/app/raw-materials` (`src/app/app/raw-materials/page.tsx`) — Raw material inventory specifications, reorder levels, and unit definitions.
7. `/app/inventory` (`src/app/app/inventory/page.tsx`) — Warehouse stock tracking, multi-warehouse allocations, and lot adjustments.
8. `/app/traceability` (`src/app/app/traceability/page.tsx`) — Material and finished goods batch traceability with recall protocol engine.
9. `/app/quality` (`src/app/app/quality/page.tsx`) — Quality Management System (QMS) with inspections, NCR logging, and CAPA resolution.
10. `/app/procurement` (`src/app/app/procurement/page.tsx`) — Supplier Relationship Management (SRM), purchase requisitions, quotations, and PO issuance.
11. `/app/machines` (`src/app/app/machines/page.tsx`) — Machinery health status, running hours, breakdown logging, and maintenance tickets.
12. `/app/hrms` (`src/app/app/hrms/page.tsx`) — Comprehensive HRMS oversight: recruitment pipeline, candidate resumes, payroll processing, and attendance overview.
13. `/app/employees` (`src/app/app/employees/page.tsx`) — Employee directory, profile editing, department mapping, and attendance history drawer.
14. `/app/finance` (`src/app/app/finance/page.tsx`) — Customer invoices, GST billing, and accounts receivable tracking.
15. `/app/orders` (`src/app/app/orders/page.tsx`) — Sales order execution, customer purchase orders, and shipment dispatch.
16. `/app/intelligence` (`src/app/app/intelligence/page.tsx`) — Management Intelligence: supplier scorecards, multi-level approval matrix, material planning matrix, and operational alerts.
17. `/app/reports` (`src/app/app/reports/page.tsx`) — Plant performance reports and operational analytics.
18. `/app/manager` (`src/app/app/manager/page.tsx`) — Department Manager Desk: attendance corrections, leave approvals, and department team oversight.
19. `/app/supervisor` (`src/app/app/supervisor/page.tsx`) — Shift Supervisor Desk: team shifts, production logs, and safety near-miss incident reporting.
20. `/app/documents` (`src/app/app/documents/page.tsx`) — Document AI OCR extraction and automated PO/Invoice matching.
21. `/app/documents/purchase-invoice` (`src/app/app/documents/purchase-invoice/page.tsx`) — Purchase invoice matching and receipt approval.
22. `/app/contacts` (`src/app/app/contacts/page.tsx`) — Vendor and customer directory.
23. `/app/settings` (`src/app/app/settings/page.tsx`) — Company tenant configuration, plant locations, and template layout customization.
24. `/register` (`src/app/register/page.tsx`) — Tenant company registration.

---

## 2. API Endpoints Surface (46 RESTful Endpoints)

| API Route | Method(s) | Role Authorization | Scope / Functionality |
| :--- | :---: | :---: | :--- |
| `/api/v1/auth` | `GET`, `POST`, `DELETE` | Public / Session | User login, active session inspection, and logout. |
| `/api/v1/auth/activate` | `POST` | Public (Token-gated) | Validates single-use invitation token and sets password. |
| `/api/v1/auth/invitations` | `GET`, `POST` | HR Admin, Admin | Generates cryptographically secure employee activation links. |
| `/api/v1/auth/password-reset`| `POST` | Public | Initiates password reset sequence. |
| `/api/v1/auth/register` | `POST` | Public | Registers new tenant enterprise company. |
| `/api/v1/dashboard` | `GET` | Authenticated | Aggregates executive KPIs, production volume, and recent activity. |
| `/api/v1/shift-handovers` | `GET`, `POST` | Supervisor, Manager, Admin | Lists and creates shift handover drafts with live factory snapshots. |
| `/api/v1/shift-handovers/:id` | `GET`, `PUT` | Supervisor, Manager, Admin | Fetches handover details, task roster, and updates draft metrics. |
| `/api/v1/shift-handovers/:id/generate-summary` | `POST` | Supervisor, Manager, Admin | Generates AI shift synthesis and operational risk evaluation. |
| `/api/v1/shift-handovers/:id/submit` | `POST` | Supervisor, Manager, Admin | Formally submits handover to incoming shift. |
| `/api/v1/shift-handovers/:id/acknowledge` | `POST` | Supervisor, Manager, Admin | Signs off on handover and transfers pending tasks to plant queue. |
| `/api/v1/shift-handovers/:id/tasks` | `POST` | Supervisor, Manager, Admin | Adds pending responsibility items to shift transition roster. |
| `/api/v1/production` | `GET`, `POST` | Supervisor, Manager, Admin | Creates production orders, logs runs, and tracks scrap output. |
| `/api/v1/products` | `GET`, `POST` | Authenticated | Catalogue management and product SKU specifications. |
| `/api/v1/raw-materials` | `GET`, `POST` | Authenticated | Raw material inventory items and reorder thresholds. |
| `/api/v1/inventory` | `GET`, `POST` | Authenticated | Stock balances, warehouse locations, and inventory adjustments. |
| `/api/v1/traceability` | `GET`, `POST` | Supervisor, Manager, Admin | Forward and backward batch genealogy and recall actions. |
| `/api/v1/quality` | `GET`, `POST` | Supervisor, Manager, Admin | Quality inspections, defect categories, NCRs, and CAPAs. |
| `/api/v1/procurement` | `GET`, `POST` | Manager, Admin | Purchase requisitions, quotations, and PO generation. |
| `/api/v1/machines` | `GET`, `POST` | Authenticated | Machine operating state, breakdown reports, and repair tickets. |
| `/api/v1/attendance` | `GET`, `POST` | Authenticated | Clock in/out, working hours calculation, and correction requests. |
| `/api/v1/leaves` | `GET`, `POST` | Authenticated | Leave applications, quota checks, and approval routing. |
| `/api/v1/employees` | `GET`, `POST` | HR Admin, Admin | Employee directory, profile updates, and onboarding. |
| `/api/v1/payroll` | `GET`, `POST` | HR Admin, Admin, Self | Formulaic salary payslips with strict employee-level isolation. |
| `/api/v1/recruitment` | `GET`, `POST` | HR Admin, Admin | Job openings and candidate recruitment stages. |
| `/api/v1/finance` | `GET`, `POST` | Company Admin, Super Admin | Customer invoices, GST calculations, and payments. |
| `/api/v1/orders` | `GET`, `POST` | Company Admin, Super Admin | Customer sales orders and fulfillment tracking. |
| `/api/v1/intelligence/supplier-performance` | `GET`, `POST` | Manager, Admin | Vendor scorecards, lead times, and quality rejection metrics. |
| `/api/v1/intelligence/approvals` | `GET`, `POST` | Manager, Admin | Multi-level approval routing with anti-self-approval enforcement. |
| `/api/v1/intelligence/inventory-planning` | `GET`, `POST` | Manager, Admin | Material matrix and lot reservation/release routines. |
| `/api/v1/intelligence/audit-trail` | `GET` | Admin | Immutable sequential audit log of critical enterprise actions. |
| `/api/v1/intelligence/alerts` | `GET`, `POST` | Supervisor, Manager, Admin | Plant-wide operational alert monitoring and resolution. |
| `/api/v1/safety` | `GET`, `POST` | Supervisor, Manager, Admin | Safety near-miss and incident reports with corrective actions. |
| `/api/v1/tasks` | `GET`, `POST` | Authenticated | Plant-wide task board assignments and status updates. |
| `/api/v1/ai` | `POST` | Authenticated | Natural language plant assistant (Co-Pilot) with privacy filtering. |
| `/api/v1/documents/*` | `POST` | Authenticated | AI document extraction and PO/GRN matching engines. |
| `/api/v1/settings` | `GET`, `POST` | Company Admin, Super Admin | Company branding and document template customization. |

---

## 3. Database Schema: 68 Prisma Models

1. **Enterprise Identity & Tenant:** `Company`, `User`, `Department`, `Designation`, `Shift`, `Settings`.
2. **HRMS & Workforce:** `Employee`, `Attendance`, `AttendanceCorrection`, `LeaveType`, `LeaveBalance`, `LeaveRequest`, `PayrollPeriod`, `Payslip`, `Invitation`, `PasswordResetToken`.
3. **Recruitment:** `JobOpening`, `Candidate`, `CandidateDocument`, `Interview`.
4. **Manufacturing & Assets:** `Category`, `Product`, `RawMaterial`, `BillOfMaterials`, `BOMItem`, `ProductionOrder`, `Machine`, `MaintenanceLog`.
5. **Inventory & Warehousing:** `Warehouse`, `InventoryItem`, `StockMovement`, `InventoryReservation`.
6. **Supply Chain & Traceability:** `MaterialBatch`, `GoodsReceiptNote`, `FinishedGoodsBatch`, `BatchConsumption`, `BatchRecall`.
7. **Quality Management:** `QualityInspection`, `NonConformanceReport`.
8. **Procurement & SRM:** `Supplier`, `PurchaseRequest`, `PurchaseRequestItem`, `SupplierQuotation`, `PurchaseOrder`, `PurchaseOrderItem`, `ProcurementRequisition`, `SupplierEvaluation`.
9. **Sales & Finance:** `Customer`, `SalesOrder`, `SalesOrderItem`, `Invoice`, `PurchaseInvoice`, `PurchaseInvoiceItem`, `GoodsReceipt`, `Payment`, `Expense`.
10. **Operations Intelligence & Security:** `Task`, `ApprovalRequest`, `SafetyIncident`, `OperationalAlert`, `AuditLog`, `AIConversation`, `Notification`, `InvoiceAIAlias`, `Announcement`.
11. **Shift Handover Intelligence:** `ShiftHandover`, `ShiftHandoverTask`, `ShiftHandoverHistory`.

---

## 4. Role-Based Access Control Matrix

| Role | Default Landing | Permitted Capabilities & Scopes | Restricted Boundaries |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `/app/dashboard` | Unrestricted platform access across all modules and tenants. | None |
| **Company Admin** | `/app/dashboard` | Full executive management of Maa Mahamaya Industries tenant. | Other tenants |
| **HR Admin** | `/app/hrms` | Employee onboarding, attendance oversight, leaves, payroll, recruitment. | Finance invoices, machinery, production BOM |
| **Department Manager**| `/app/manager` | Department team oversight, approvals queue, production plan, shift handovers. | Financial ledger, sensitive company-wide payroll |
| **Supervisor** | `/app/supervisor` | Shift supervisor desk, team shift logs, safety reporting, shift handovers. | HRMS payroll processing, executive company finance |
| **Employee** | `/app/portal` | Clock-in/out, personal leave applications, own payslips, assigned tasks. | Management dashboards, other employee payroll (IDOR) |

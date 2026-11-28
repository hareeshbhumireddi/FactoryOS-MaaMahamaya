# FactoryOS AI — Database Architecture & Schema

## Database Engine
- **Local Development / Demonstration**: SQLite (self-contained `prisma/dev.db`)
- **Production Target**: PostgreSQL 15+

## Schema Summary (38 Models)
- **Company**: Multi-tenant company configuration, GST, plant location, branding
- **User**: Authentication, role assignment, status, hashed passwords, session logs
- **Department**: Organizational units (PROD, MAINT, QA, INV, HR, FIN, HSE)
- **Designation**: Job hierarchy with level mapping (GM, Manager, Supervisor, Machinist)
- **Shift**: Operational shifts (Morning A, Evening B, Night C, General)
- **Employee**: Comprehensive employee records, manager relations, allowances, banking
- **Attendance & AttendanceCorrection**: Punch logs, overtime, late arrival calculations, correction approval
- **LeaveType, LeaveBalance, LeaveRequest**: Entitlement tracking, deduction on approval
- **PayrollPeriod & Payslip**: Monthly cycle calculation, Gross, PF, ESI, PT, TDS, Net, NEFT reference
- **JobOpening, Candidate, Interview**: Recruitment pipeline, ratings, interview scoring
- **Category, Product, RawMaterial**: Finished components and raw materials with low-stock thresholds
- **Warehouse, InventoryItem, StockMovement**: Multi-location stock ledger and audit transactions
- **BillOfMaterials & BOMItem**: Manufacturing recipe formulas
- **ProductionOrder**: Planned vs actual production, scrap rejection tracking, supervisor verification
- **Machine & MaintenanceLog**: Equipment inventory, breakdown reports, downtime hours, repair costs
- **Customer, Supplier, PurchaseRequest, PurchaseOrder, SalesOrder, Invoice, Payment, Expense**
- **Task & ApprovalRequest**: Department tasks and multi-level approval workflows
- **SafetyIncident**: Near-miss, injury, and hazard containment records
- **Invitation**: Single-use time-limited employee onboarding tokens
- **Announcement, Notification, AuditLog, AIConversation, Settings**
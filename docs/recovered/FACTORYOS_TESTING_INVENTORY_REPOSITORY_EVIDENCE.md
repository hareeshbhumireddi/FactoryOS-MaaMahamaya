# FactoryOS Testing Inventory (Repository Evidence)

## 1. User Roles (6)
`Super Admin`, `Company Admin`, `HR Admin`, `Department Manager`, `Supervisor`, `Employee`

## 2. Application Routes (`src/app/`)
- **Public**: `/` (Homepage), `/careers`, `/complaints`, `/login`, `/register`, `/activate`, `/forgot-password`, `/reset-password`, `/verify`
- **Internal ERP (`/app/*`)**: `/app/dashboard`, `/app/portal`, `/app/hrms`, `/app/hrms/bank-details`, `/app/hrms/monthly-shifts`, `/app/hrms/leave-policies`, `/app/hrms/lifecycle`, `/app/employees`, `/app/complaints`, `/app/complaints/[id]`, `/app/production`, `/app/inventory`, `/app/products`, `/app/quality`, `/app/machines`, `/app/procurement`, `/app/orders`, `/app/finance`, `/app/intelligence`, `/app/reports`, `/app/settings`, `/app/manager`, `/app/supervisor`, `/app/shift-handover`, `/app/traceability`, `/app/documents`, `/app/contacts`

## 3. Core APIs (`src/app/api/v1/`)
`auth`, `employees`, `attendance`, `leaves`, `payroll`, `recruitment`, `careers`, `complaints`, `public/complaints`, `hrms/bank-details`, `hrms/monthly-shifts`, `hrms/leave-policies`, `hrms/lifecycle`, `hrms/settlements`, `production`, `products`, `raw-materials`, `inventory`, `machines`, `orders`, `finance`, `procurement`, `intelligence`, `dashboard`, `sites`, `tasks`, `reports`, `settings`, `ai`

## 4. Database & Integrations
- **Database**: SQLite (`prisma/prisma/dev.db`) via Prisma ORM (`prisma/schema.prisma`)
- **Email**: Gmail SMTP via `nodemailer` (`src/lib/email.ts`)
- **AI**: FactoryOS Co-Pilot (`src/components/ai-assistant.tsx`, `/api/v1/ai`)

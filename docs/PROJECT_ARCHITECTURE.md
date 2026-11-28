# FactoryOS AI — Project Architecture

## Overview
FactoryOS AI is a next-generation Enterprise Resource Planning (ERP) and Human Resource Management System (HRMS) custom-engineered for **Maa Mahamaya**, an industrial manufacturing enterprise.

## Technical Architecture
- **Framework**: Next.js 16 (App Router, Server Actions, React 19)
- **Styling**: Tailwind CSS v4, Lucide React Icons, Framer Motion
- **ORM & Database**: Prisma ORM with SQLite (local development/demonstration) and seamless PostgreSQL support (production deployment target)
- **Authentication**: Stateless HTTPOnly secure cookies with JSON Web Tokens (jose HS256) and bcryptjs password hashing
- **Security & Authorization**: Centralized role-based access control (RBAC) enforced on backend API endpoints and database queries
- **Charts & Metrology**: Recharts with dark/light theme support
- **AI Engine**: Context-aware natural language Co-Pilot with role-based data shielding

## Subsystem Layout
1. **Public Industrial Website (`/`)**: High-converting showcase with 4-slide carousel, verified product portfolio, manufacturing operations, quality standards, announcements, contact desk, and employee portal gateway.
2. **Authentication & Activation (`/login`, `/activate`)**: Secure sign-in with 1-click demo role accounts, single-use activation invitation tokens, password strength verification, and automatic role redirection.
3. **Role-Based Portals**:
   - **Employee Portal (`/app/portal`)**: Self-service clock-in/out, working hours, attendance correction requests, leave balances, transparent salary breakdown, and downloadable PDF payslips.
   - **HRMS Center (`/app/hrms`)**: Employee directory, onboarding with single-use invites, recruitment pipeline, leave approval queue, attendance oversight, and monthly payroll calculation with NEFT disbursement.
   - **Supervisor Desk (`/app/supervisor`)**: Shopfloor shift crew attendance, live production orders with scrap/rejection verification, machine breakdown logger, and safety incident reporting.
   - **Manager Desk (`/app/manager`)**: Department KPIs, multi-level approvals queue, department task assignment board, and production schedules.
   - **Executive Dashboard (`/app/dashboard`)**: Company-wide operational health, revenue, inventory low-stock alerts, machine availability, and AI insights.
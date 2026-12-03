# FACTORYOS — COMPLETE PROJECT OVERVIEW

**Company:** Maa Mahamaya Industries Limited (MMIL) — *Mangal TMT*  
**Plant Location:** R.G. Peta Village, L. Kota Mandal, Vizianagaram District, Andhra Pradesh, India  
**Audit Date:** December 2, 2026  

---

## 1. What is FactoryOS?
FactoryOS is a unified industrial web platform built for **Maa Mahamaya Industries Limited (MMIL / Mangal TMT)** combining two tightly connected planes:
1. **Public Corporate Website & Careers Portal (`/`, `/careers`):** Showcases Mangal TMT steel manufacturing, quality standards, sustainability, product catalog, and a live job application portal feeding directly into internal HR recruitment.
2. **Internal FactoryOS ERP & HRMS Platform (`/app/*`):** A multi-role operational portal managing People/HRMS, Attendance (GPS geofence + Site QR), Leave Management (including partial approval & mandatory reasons), Payroll, Encrypted Employee/Candidate Documents, Production & BOM, Machine Maintenance, Quality (QMS) & Batch Traceability, Procurement & Inventory, Shift Handover, and Executive Dashboards.

## 2. Business Problems Solved
- **Centralized Plant Operations:** Replaces disconnected spreadsheets and paper logs across production, quality control, raw materials, procurement, and machine maintenance.
- **Workforce Accountability & Geofenced Attendance:** Enforces GPS geofencing (`Haversine` distance check), rotating Site QR tokens, shift timing evaluation, overtime tracking, and manager-approved attendance corrections.
- **Structured Leave Governance:** Supports multi-level leave applications, department-scoped/HR approvals, mandatory rejection/partial-approval reasons, partial-day approvals with exact balance deductions, and employee notifications (`OperationalAlert`).
- **Confidential Document Protection:** Stores employee KYC/HR documents and candidate resumes outside OneDrive synced folders using AES-256-GCM (`FOSV2`) envelope encryption with key rotation support.
- **Zero-Disruption Public Recruitment Funnel:** Public `/careers` applications automatically create internal `Candidate` records and encrypted `CandidateDocument` resumes for HR screening and interview scheduling.

## 3. Intended Users
- **Super Admin / Company Admin / Owner:** Plant leadership overseeing operations, company settings, approvals, and cross-module telemetry.
- **HR Admin:** Human Resources team managing employee onboarding, encrypted document vaults, attendance oversight, leave approvals, payroll generation, and recruitment.
- **Department Manager:** Functional managers reviewing team attendance, department-scoped leave approvals, production, maintenance, and procurement.
- **Supervisor:** Shop-floor leads handling Shift Handovers, machine breakdown logging, safety incident logging, and team shift oversight.
- **Employee:** Plant & office staff marking personal attendance, applying for leave, viewing payslips/leave balances, and downloading personal digital ID cards.
*(Note: All employee-linked roles—including HR Admin, Department Manager, Supervisor, Company Admin, and Super Admin—have self-service access via `/app/portal`.)*

## 4. Major Functional Modules
1. **Public Website & Careers** (`/`, `/careers`)
2. **Authentication, Invitations & Session Management** (`/login`, `/register`, `/activate`, `/forgot-password`, `/reset-password`)
3. **Employee Self-Service Portal** (`/app/portal`, `/verify/employee/[token]`)
4. **HRMS & Payroll Console** (`/app/hrms`, `/app/employees`, `/app/employees/[id]`)
5. **Manager & Supervisor Operational Desks** (`/app/manager`, `/app/supervisor`, `/app/shift-handover`)
6. **Manufacturing, QMS, Traceability & Machines** (`/app/production`, `/app/quality`, `/app/traceability`, `/app/machines`, `/app/products`, `/app/raw-materials`)
7. **Procurement, Inventory, Orders & Finance** (`/app/procurement`, `/app/inventory`, `/app/orders`, `/app/finance`, `/app/contacts`, `/app/documents`)
8. **Executive Telemetry, Intelligence, Reports & Settings** (`/app/dashboard`, `/app/intelligence`, `/app/reports`, `/app/settings`)

## 5. Technology Stack
- **Framework:** Next.js `16.4.6` (App Router, Webpack build)
- **UI:** React `19.2.4`, Tailwind CSS `v4`, `lucide-react`, `recharts`, `framer-motion`, `qrcode`
- **Validation & Forms:** `zod` `^4.6.7`, `react-hook-form`
- **Database & ORM:** SQLite (`prisma/dev.db`) via Prisma `6.19.3` (70 models)
- **Security:** `jose` (`HS256` JWT HttpOnly cookies), `bcryptjs`, Node `crypto` AES-256-GCM (`FOSV2` vault), custom IP/header-spoof-hardened rate limiter (`src/lib/rate-limit.ts`), PII redaction (`AuditLog` / `AttendanceAuditLog`).

## 6. Daily Flow: Login to Operations
1. Users sign in via `/login` (`POST /api/v1/auth`); `src/proxy.ts` verifies the `HS256` session JWT cookie and routes users by role (`getHomeRouteForRole`) while enforcing page-level guards.
2. Employees check in/out from `/app/portal` using GPS + Site QR verification (`/api/v1/sites/verify/[token]` + `/api/v1/attendance`).
3. Supervisors log shop-floor status and shift handovers (`/app/shift-handover`).
4. HR & Managers review department/company leave applications and attendance corrections (`/app/hrms`, `/app/manager`), triggering automatic `LeaveBalance` adjustments, `OperationalAlert` entries, and `AuditLog` entries.
5. Leadership monitors operational health and approvals on `/app/dashboard` and `/app/intelligence`.

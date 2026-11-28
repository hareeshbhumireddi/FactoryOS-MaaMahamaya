# FactoryOS AI — Maa Mahamaya Enterprise Manufacturing & HRMS Platform

<p align="center">
  <img src="public/images/maa-mahamaya/plant-aerial-overview.png" alt="Maa Mahamaya Factory Aerial Overview" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/hareeshbhumireddi/FactoryOS-MaaMahamaya">
    <img src="https://img.shields.io/badge/Status-Production--Ready-success?style=flat-square" alt="Status" />
  </a>
  <a href="https://typescriptlang.org">
    <img src="https://img.shields.io/badge/TypeScript-5.x-blue?style=flat-square&logo=typescript" alt="TypeScript" />
  </a>
  <a href="https://nextjs.org">
    <img src="https://img.shields.io/badge/Next.js-16.4-black?style=flat-square&logo=next.js" alt="Next.js" />
  </a>
  <a href="https://prisma.io">
    <img src="https://img.shields.io/badge/Prisma-6.19-123456?style=flat-square&logo=prisma" alt="Prisma" />
  </a>
  <a href="https://tailwindcss.com">
    <img src="https://img.shields.io/badge/Tailwind-CSS_v4-38B2AC?style=flat-square&logo=tailwind-css" alt="Tailwind" />
  </a>
</p>

An enterprise-grade, AI-powered Manufacturing ERP (Enterprise Resource Planning) and comprehensive HRMS platform custom-engineered for **Maa Mahamaya Industries**. FactoryOS AI unifies public corporate branding, multi-tier employee authentication, role-based self-service portals, automated payroll with statutory deductions, production planning with Bill of Materials (BOM) stock validation, machinery health telemetry & breakdown logging, multi-location inventory, department task management, safety tracking, and an AI Co-Pilot with role-based privacy shielding.

---

## 📋 Table of Contents

- [Overview](#-overview)
- [System Architecture](#-system-architecture)
- [Multi-Tenant Architecture](#-multi-tenant-architecture)
- [Visual Screenshots & Interface](#-visual-screenshots--interface)
- [Industrial Plant Showcase](#-industrial-plant-showcase)
- [Key Modules & Workflows](#-key-modules--workflows)
- [Tech Stack](#-tech-stack)
- [Database Schema & Models](#-database-schema--models)
- [Authentication & Role-Based Access Control (RBAC)](#-authentication--role-based-access-control-rbac)
- [AI Co-Pilot Assistant](#-ai-co-pilot-assistant)
- [Verification & Audit Metrics](#-verification--audit-metrics)
- [Quick Start & Installation](#-quick-start--installation)
- [Available Scripts](#-available-scripts)
- [Default Demo Credentials](#-default-demo-credentials)
- [License & Maintainer](#-license--maintainer)

---

## 🌐 Overview

Manufacturing companies traditionally operate using disconnected systems: inventory is tracked in manual spreadsheets, machine logs run on paper records, attendance is taken on punch cards, and payroll calculations are delayed.

**FactoryOS AI** bridges the physical plant floor and business operations into a single real-time platform:
* **Public Industrial Front**: Live showcase of Maa Mahamaya's manufacturing infrastructure, rolled products, structural steel, quality certifications, and RFQ desk.
* **Shop-floor Telemetry**: Live machine health, breakdown notifications, and preventive maintenance tracking.
* **Production Validation**: Real-time validation of materials against Bill of Materials (BOM) recipes during production run execution.
* **Complete HRMS & Biometrics**: Daily biometric check-in/out, geo-fenced logs, leave request approval chains, and automated payroll with Indian statutory deductions (PF, ESI, Professional Tax, TDS).
* **Predictive AI Co-Pilot**: Role-shielded AI Assistant that answers queries on low-stock raw materials, machine downtime risk, and operational bottleneck resolution.

---

## ⚙️ System Architecture

```mermaid
graph TD
    Client[Next.js Client Components / Portals]
    Middleware[Next.js Session Proxy & Guard]
    API[REST API Routes /api/v1/*]
    AuthLib[JWT Session Library /lib/auth]
    Prisma[Prisma ORM /lib/db]
    Database[(PostgreSQL / SQLite Database)]
    AICoPilot[Embedded Industrial AI Engine]

    Client -->|Protected Requests /app/*| Middleware
    Middleware -->|Verifies JWT Cookie| AuthLib
    AuthLib -->|Appends User & Company Context| API
    API -->|Typed Schema Operations| Prisma
    API -->|Operational Context & Shielding| AICoPilot
    Prisma -->|Executes Isolated SQL| Database
```

---

## 🔒 Multi-Tenant Architecture

FactoryOS AI uses a **shared-database, isolated-schema** model. Every enterprise entity (Company, Department, Employees, Inventory, Machines) has strict logical isolation enforced at the database layer. Cross-tenant leakage is prevented via cryptographic session tokens that bind every query to the authenticated `companyId`.

---

## 📸 Visual Screenshots & Interface

### 1. Executive Operations & Telemetry Dashboard
![Dashboard Top](assets/dashboard.png)

### 2. High-Contrast Dark Mode Visualizer
![Dark Mode View](assets/dark_mode.png)

### 3. Financial Ledger & Revenue Reconciliation
![Finance Ledger](assets/finance.png)

### 4. Real-Time Inventory & Material Valuation
![Inventory](assets/inventory.png)

### 5. Invoice Generation & Billing Interface
![Billing](assets/bill.png)

### 6. Operational Reports & Analytics
![Reports](assets/reports.png)

### 7. Cyber-Physical Authentication Portal
![Login Page](assets/login_page.png)

### 8. System Preferences & Role Permissions
![Settings](assets/settings.png)

---

## 🏭 Industrial Plant Showcase (Maa Mahamaya)

| Plant Aerial Overview | Rolling Mill Processing | Hot Steel Billet Handling | High-Tensile Steel Bundles |
| :---: | :---: | :---: | :---: |
| <img src="public/images/maa-mahamaya/plant-aerial-overview.png" width="220" /> | <img src="public/images/maa-mahamaya/plant-aerial-rolling-mill.png" width="220" /> | <img src="public/images/maa-mahamaya/hot-steel-processing.png" width="220" /> | <img src="public/images/maa-mahamaya/steel-product-bundle.png" width="220" /> |

---

## 🛠 Tech Stack

| Layer | Technology | Usage in Repository |
| :--- | :--- | :--- |
| **Frontend Framework** | Next.js 16.4.6 (App Router) | Server Components, dynamic client views, and route handlers |
| **Language** | TypeScript 5.x | Strict end-to-end type safety across schemas, API payloads, and state |
| **Styling** | Tailwind CSS v4 | Responsive utility classes with industrial color palettes |
| **Database** | SQLite (Dev) / PostgreSQL (Production) | Relational persistence with foreign keys and multi-tenant indexes |
| **ORM** | Prisma 6.19.3 | Schema definition, automated migrations, and client generation |
| **Authentication** | Custom JWT (`jose`) + HTTPOnly Cookies | Stateless session state, cryptographically signed cookies, and RBAC |
| **Security** | bcryptjs (10 rounds) | Password hashing with cryptographic salt rounds |
| **Data Visualization** | Recharts 3.8.1 | Interactive operational output, payroll distribution, and revenue charts |
| **AI Integration** | Embedded Industrial AI Co-Pilot | Context-aware operational analysis with strict role-based data shielding |

---

## 🗄️ Database Schema & Models

The system includes 24 relational models organized into operational domains:

* **Authentication & Access**: `User`, `Company`, `AccountSecurity`, `InvitationToken`, `PasswordResetToken`
* **HRMS & Employees**: `Employee`, `Attendance`, `LeaveRequest`, `PayrollSlip`, `JobPosting`, `Candidate`, `CandidateDocument`
* **Manufacturing & Machinery**: `Product`, `RawMaterial`, `BillOfMaterial`, `BOMItem`, `ProductionOrder`, `Machine`, `MaintenanceLog`
* **Inventory & Purchasing**: `Warehouse`, `StockMovement`, `PurchaseOrder`, `PurchaseOrderItem`
* **Operations & Safety**: `Task`, `ApprovalRequest`, `SafetyIncident`

---

## 👥 Authentication & Role-Based Access Control (RBAC)

The application enforces 6 distinct user roles with full frontend and backend authorization:

1. **Super Admin**: Complete platform-wide governance and multi-tenant management.
2. **Company Admin**: Full operational, financial, and organizational control for Maa Mahamaya.
3. **HR Admin**: Employee directory, candidate onboarding, leave approvals, and monthly statutory payroll execution.
4. **Department Manager**: Team allocation, attendance corrections review, task boards, and purchase requests.
5. **Supervisor**: Shift-level machine telemetry, breakdown reporting, and production run quality verification.
6. **Employee**: Self-service portal (`/app/portal`), biometric punch clock, leave requests, attendance calendar, and downloadable payslips.

---

## 📊 Default Demo Credentials

All demonstration accounts share the demo password:
```
controlled-synthetic-password-2026
```

| Role | Email | Accessible Portal |
| :--- | :--- | :--- |
| **Super Admin** | `superadmin@factoryos.demo` | Full System `/app/dashboard` |
| **Company Admin** | `admin@maa-mahamaya.demo` | Executive Management `/app/dashboard` |
| **HR Admin** | `hr@maa-mahamaya.demo` | Complete HRMS Suite `/app/hrms` |
| **Department Manager** | `manager@maa-mahamaya.demo` | Manager Console `/app/manager` |
| **Supervisor** | `supervisor@maa-mahamaya.demo` | Plant Floor `/app/supervisor` |
| **Employee** | `employee@maa-mahamaya.demo` | Self-Service Portal `/app/portal` |

---

## 🚀 Quick Start & Installation

### 1. Clone the repository
```bash
git clone https://github.com/hareeshbhumireddi/FactoryOS-MaaMahamaya.git
cd FactoryOS-MaaMahamaya
```

### 2. Install dependencies
```bash
npm install
```

### 3. Initialize database & seed demo data
```bash
npx prisma migrate dev
node prisma/seed.js
```

### 4. Start development server
```bash
npm run dev
```

The application will be live at `http://localhost:3000`.

---

## 📜 Available Scripts

* `npm run dev` — Launch Next.js development server.
* `npm run build` — Build production application bundle.
* `npm run start` — Run production server.
* `npm run lint` — Run ESLint code checks.
* `node test_workflows.js` — Execute automated end-to-end audit testing all 38 workflow endpoints.

---

## 📄 License & Maintainer

Maintained and developed by **Bhumireddi Harish** for **Maa Mahamaya Industries**.
Licensed under the [MIT License](LICENSE).

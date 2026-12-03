# FACTORYOS — IMPLEMENTATION REPORT

**Company:** Maa Mahamaya Industries Limited (MMIL — Mangal TMT)  
**Date:** December 3, 2026  

---

## 1. Summary of Implemented Fixes & Improvements
1. **Canonical Unified RBAC (`src/lib/auth.ts`, `src/lib/permissions.ts`, `src/proxy.ts`, `src/components/sidebar.tsx`):**
   - Updated `checkRole()` in `src/lib/auth.ts` to normalize legacy role aliases (`Admin`/`Owner` → `Company Admin`, `Manager` → `Department Manager`, `HR` → `HR Admin`, `Production` → `Supervisor`) cleanly.
   - Updated `hasPermission()` in `src/lib/permissions.ts` to normalize roles before permission lookup and explicitly granted self-service permissions (`employees:view_own`, `payroll:view_own`, `attendance:view_own`, `leaves:apply`) to all employee-linked roles (`Company Admin`, `HR Admin`, `Department Manager`, `Supervisor`, `Employee`, `Owner`, `Super Admin`).
   - Added `contacts:view` and `contacts:manage` permissions and assigned them consistently.
   - Updated `src/proxy.ts` and `src/components/sidebar.tsx` to use `normalizeRole()` consistently and eliminate unused/any TypeScript lint errors.
2. **Unified RBAC Enforcement Across All ERP Endpoints:**
   - Replaced legacy `checkRole(['Owner', 'Admin', ...])` checks with `hasPermission(session.role, ...)` across:
     - `src/app/api/v1/finance/route.ts` (`GET`: `finance:view`, `POST`: `finance:manage`)
     - `src/app/api/v1/orders/route.ts` (`GET`: `finance:view` / `inventory:view`, `POST`: `finance:manage` / `inventory:manage`)
     - `src/app/api/v1/inventory/route.ts` (`POST`: `inventory:manage`)
     - `src/app/api/v1/raw-materials/route.ts` (`POST`: `inventory:manage`)
     - `src/app/api/v1/machines/route.ts` (`POST`: `maintenance:manage` / `machines:manage` / `machines:report_breakdown`)
     - `src/app/api/v1/production/route.ts` (`POST`: `production:manage` / `production:update`)
3. **Contacts API Security & Full CRUD (`src/app/api/v1/contacts/route.ts`):**
   - Protected `GET /api/v1/contacts` with `hasPermission(session.role, 'contacts:view') || hasPermission(session.role, 'inventory:view')` (`403` for `Employee`).
   - Implemented `PUT` and `DELETE` (soft-delete with `companyId` tenant check & `AuditLog`) protected by `contacts:manage`.
4. **Settings Fix & Unified Linked Employee Onboarding (`src/app/api/v1/settings/route.ts`, `src/app/app/settings/page.tsx`):**
   - Fixed `POST /api/v1/settings` to use `hasPermission(session.role, 'company:manage')` so `Super Admin` and `Company Admin` are no longer blocked (`403`).
   - Replaced unlinked `User` + `password123` invites with atomic creation of linked `Employee` + inactive `User` (`isActive: 'false'`) + single-use 7-day `Invitation` token (`/activate?token=...`) + privilege escalation block (`Company Admin` cannot assign `Super Admin`).
   - Updated `src/app/app/settings/page.tsx` invite modal to use canonical roles and display activation link / honest email status.
5. **Maintainable Transactional Email Provider (`src/lib/email.ts`):**
   - Created `src/lib/email.ts` supporting `RESEND_API_KEY` or `EMAIL_WEBHOOK_URL` with retry logic and structured failure logging; never reports an email as sent when unconfigured.
   - Integrated into `src/app/api/v1/settings/route.ts`, `src/app/api/v1/auth/invitations/route.ts`, and `src/app/api/v1/auth/password-reset/route.ts`.
6. **Reports API & Fault-Isolated UI (`src/app/api/v1/reports/route.ts`, `src/app/app/reports/page.tsx`):**
   - Created `GET /api/v1/reports` enforcing `reports:view` and returning independent per-section authorization/error objects (`financial`, `production`, `inventory`) with `startDate` / `endDate` filtering.
   - Updated `src/app/app/reports/page.tsx` to consume `/api/v1/reports` cleanly with date-range filters and per-tab error/authorization states instead of silent zeros or whole-page failure.
7. **Manufacturing, Procurement & Quality Atomicity (`src/app/api/v1/procurement/route.ts`, `src/app/api/v1/quality/route.ts`, `src/app/api/v1/production/route.ts`):**
   - `procurement/route.ts`: Enforced tenant `companyId` ownership, wrapped `selectQuotation` and `createGRN` inside `db.$transaction`, blocked duplicate GRNs on already `'Completed'` POs (`409`), and logged `AuditLog`.
   - `quality/route.ts`: Wrapped `createInspection` inside `db.$transaction`; passing QC on a `Quarantined` `MaterialBatch` atomically releases it to `'Approved'`, increments `RawMaterial.currentStock` + `InventoryItem`, and writes a `StockMovement` + `OperationalAlert` on NCR failures.
   - `production/route.ts`: Added atomic state claim guard preventing double-completion or re-cancellation (`409 Conflict`).

## 2. Database Schema Changes
- **None.** No destructive migrations or database resets were executed; all enhancements operate cleanly on the existing `prisma/schema.prisma` schema.

## 3. Required Environment Variables
- `DATABASE_URL` (SQLite path — configured)
- `JWT_SECRET` (configured)
- `EMPLOYEE_VAULT_ENCRYPTION_KEY`, `EMPLOYEE_VAULT_KEY_ID` (configured; optional `EMPLOYEE_VAULT_LEGACY_KEYS`, `EMPLOYEE_VAULT_STORAGE_ROOT`)
- Optional Email Delivery: `RESEND_API_KEY` or `EMAIL_WEBHOOK_URL`, `EMAIL_FROM` / `SMTP_FROM`, `NEXT_PUBLIC_APP_URL`
- Optional Invoice AI OCR: `GEMINI_API_KEY`
- Optional Google Sign-In: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`

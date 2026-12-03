# FACTORYOS — MISSING FEATURES & RECOMMENDATIONS

## 1. Essential Pre-Deployment Priorities (Must Fix Before Live Go-Live)
1. **Unify `checkRole()` with Canonical Roles (`src/lib/auth.ts`):** Update `checkRole()` to apply `normalizeRole()` or migrate `finance`, `orders`, `contacts`, `inventory`, `machines`, `production`, and `raw-materials` to use normalized permission helpers (`hasPermission`) from `src/lib/permissions.ts`. Currently `Company Admin`, `Department Manager`, and `Supervisor` are unintentionally blocked (`403`) on ERP writes.
2. **Fix `POST /api/v1/settings` Authorization & Invite Flow (`src/app/api/v1/settings/route.ts`):** Replace `session.role !== 'Owner' && session.role !== 'Admin'` with `Super Admin` / `Company Admin` support, and align user invitation with HRMS `/api/v1/employees` + `/api/v1/auth/invitations` so every invited user receives a linked `Employee` profile and single-use `/activate` token rather than unlinked `password123` accounts.
3. **Add `GET` RBAC Guard on `/api/v1/contacts`:** Restrict supplier/customer listings to management/procurement roles rather than allowing `Employee` sessions to query them via API.
4. **Harden `/app/reports` Partial Failures (`src/app/app/reports/page.tsx`):** Handle per-API role scoping gracefully instead of requiring all 4 APIs (`dashboard`, `finance`, `inventory`, `production`) to succeed together.
5. **Provision Missing External Service Keys (If Desired):**
   - `GEMINI_API_KEY` -> enables Invoice AI OCR (`/api/v1/documents/extract` & `/match`).
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` -> enables Google Sign-In.
   - SMTP credentials (`nodemailer` / Resend) -> enables automated email delivery for employee activation invites & password resets.

## 2. Structural Simplifications & Optional Enhancements (Post-Launch)
- **Consolidate Duplicate Prisma Models:** Retire legacy `PurchaseRequest` / `GoodsReceipt` / `Notification` in favor of active `ProcurementRequisition` / `GoodsReceiptNote` / `OperationalAlert`.
- **PostgreSQL Migration Path:** Plan migration from SQLite (`prisma/dev.db`) to managed PostgreSQL when scaling beyond a single plant server or concurrent worker pool.
- **Persistent Rate Limiting:** Replace in-memory `Map` rate limiting (`src/lib/rate-limit.ts`) with Redis if deploying behind load-balanced containers.
- **Automated Off-Host Encrypted Backup Cron:** Schedule encrypted DB + Vault backup synchronization (`EMPLOYEE_VAULT_ENCRYPTION_KEY`) to off-host storage.
- **Fix Pre-existing ESLint Issues:** Clean up `no-explicit-any` in `src/components/sidebar.tsx` and UI pages (`hrms`, `portal`) so global `npm run lint` exits `0`.

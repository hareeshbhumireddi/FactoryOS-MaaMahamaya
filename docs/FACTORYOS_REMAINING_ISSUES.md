# FACTORYOS — REMAINING ISSUES & POST-PILOT BACKLOG

## Non-Blocking Limitations (Documented Honestly)
1. **External Service Keys Not Configured in `.env`:**
   - **Email Delivery (`src/lib/email.ts`):** `RESEND_API_KEY` / `EMAIL_WEBHOOK_URL` are unset; activation and reset links work manually and fail honestly (`emailSent: false`), never pretending delivery occurred.
   - **Invoice AI OCR (`/api/v1/documents/extract`):** `GEMINI_API_KEY` is unset, returning a graceful `503` configuration message.
   - **Google OAuth (`/api/v1/auth/google`):** `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` are unset, returning `503`.
2. **Infrastructure Scaling Limits (Single-Node Only Today):**
   - `prisma/dev.db` (SQLite) is appropriate for a single-plant single-process pilot, not multi-instance clustering; plan PostgreSQL migration prior to horizontal scaling.
   - `src/lib/rate-limit.ts` uses an in-memory `Map`, which resets on process restart and does not coordinate across clustered workers.
3. **Unmodified UI ESLint Tech Debt:**
   - Global lint on untouched legacy UI files (`src/app/app/hrms/page.tsx`, `src/app/app/portal/page.tsx`, etc.) still contains `@typescript-eslint/no-explicit-any` warnings/errors, whereas all 19 core security/RBAC/API/navigation files touched in this cycle pass ESLint with `0` errors and `0` warnings.
4. **Overlapping Legacy Database Tables (Schema Preserved):**
   - `PurchaseRequest` / `GoodsReceipt` / `Notification` remain in `prisma/schema.prisma` alongside the active `ProcurementRequisition` / `GoodsReceiptNote` / `OperationalAlert` models to preserve zero-migration stability during pilot.
5. **`Supervisor` Read Access on `/api/v1/contacts`:**
   - `GET /api/v1/contacts` allows `inventory:view` roles (including `Supervisor`) so shop-floor leads can reference supplier metadata; writes remain restricted to `contacts:manage`.
6. **Hardware Lathe Status Notice:**
   - `Heavy Duty Horizontal Lathe` remains flagged `'Breakdown'` with 0 active maintenance logs after test cleanup (`node test_db_integrity.js` `[WARN]`) — operational staff should either log a real repair ticket or set it operational.

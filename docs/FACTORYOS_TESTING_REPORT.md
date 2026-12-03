# FACTORYOS — TESTING REPORT (NON-DESTRUCTIVE AUDIT RUN)

> Executed on December 2, 2026 under strict non-destructive audit constraints (existing DB records preserved, application code untouched).

| Check | Command | Exit Code | Result & Exact Observations |
|---|---|---|---|
| **TypeScript Check** | `npx tsc --noEmit` | `0` | **PASS** — 0 TypeScript errors across the project |
| **Prisma Validation** | `npx prisma validate` | `0` | **PASS** — `prisma/schema.prisma` (70 models) valid |
| **Production Build** | `npx next build --webpack` | `0` | **PASS** — Compiled in `26.4s`, TypeScript in `14.7s`, `78/78` static pages generated |
| **ESLint (Targeted)** | `npx eslint src/components/sidebar.tsx src/app/api/v1/leaves/route.ts src/components/hrms/LeaveDecisionModal.tsx` | `1` | **FAIL (Pre-existing)** — `LeaveDecisionModal.tsx`: 0 issues; `leaves/route.ts`: 1 warning (`alertSeverity` unused); `sidebar.tsx`: 2 errors (`no-explicit-any` on lines 39, 86), 1 warning (`Users2` unused) |
| **Database Integrity Audit** | `node test_db_integrity.js` | `0` | **PASS** — 5 raw materials (`0` negative inventory), 0 production orders, 0 payslips, 6 employees (`0` orphans), 5 machines (1 `[WARN]`: `Heavy Duty Horizontal Lathe` in Breakdown with no MaintenanceLog post-cleanup) |
| **Residual Security Regression Suite** | `node test_residual_security.js` | `0` | **PASS** — `SUMMARY: passed=51, failed=0` (covers `SEC-02`, `SEC-03`, `SEC-05`, `SEC-07`, `SEC-08`, `SEC-11`, Findings 2–7, encrypted backup restore drill; skips 2-site mismatch check since single `SiteLocation` in DB) |
| **Playwright & Mutating Workflow Suites** | `test_workflows.js`, `e2e/*.spec.ts` | *Not Run* | Skipped intentionally during this read-only audit to avoid mutating the cleaned pre-production database (`prisma/dev.db`) |

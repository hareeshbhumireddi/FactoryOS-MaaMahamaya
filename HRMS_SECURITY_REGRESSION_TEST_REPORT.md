# HRMS SECURITY REGRESSION TEST REPORT

**Project:** FactoryOS AI — Maa Mahamaya Industries  
**Execution Date:** 2026-12-01  
**Target Server:** Fresh Next.js `16.4.6` production build (`npx next build --webpack` + `npm run start`)  

---

## 1. Exact Test & Verification Matrix (All 15 Required Checks Executed)

| # | Requirement / Command | Discovered | Executed | Passed | Failed | Skipped | Exit Code | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | `npx prisma validate` | 1 schema | 1 | 1 | 0 | 0 | **0** | Schema & relations valid |
| 2 | `npx tsc --noEmit` | Full repo | 1 | 1 | 0 | 0 | **0** | Zero TypeScript errors |
| 3 | `node test_hrms_security.js` | 37 checks | 37 | 37 | 0 | 0 | **0** | All lifecycle, QR, vault & geofence controls passed |
| 4 | `node test_sec_remediation.js` | 48 checks | 48 | 48 | 0 | 0 | **0** | Every `SEC-01` through `SEC-11` regression verified |
| 5 | `node test_db_integrity.js` | 5 checks | 5 | 5 | 0 | 0 | **0** | Executed post-Playwright; 20 employees, 0 orphaned |
| 6 | `node test_roles.js` | 6 roles | 6 roles | 6 | 0 | 0 | **0** | Verified auth redirects, `/app/hrms`, `/api/v1/payroll` |
| 7 | `node test_workflows.js` | 43 checks | 43 | 43 | 0 | 0 | **0** | All 38 workflows (43 assertions) passed |
| 8 | `node test_advanced_modules.js` | 15 checks | 15 | 15 | 0 | 0 | **0** | Procurement, QMS, Traceability & activation tokens passed |
| 9 | `node test_intelligence.js` | 12 checks | 12 | 12 | 0 | 0 | **0** | Supplier eval, approvals, inventory, alerts & audit passed |
| 10 | `node test_shift_handover.js` | 9 sections | 9 | 9 | 0 | 0 | **0** | RBAC, draft guard, AI summary & acknowledgement passed |
| 11 | `npx playwright test` (Full E2E Suite) | 19 specs | 19 | 19 | 0 | 0 | **0** | `core_experience` (5), `dashboard_audit` (2), `hrms_lifecycle` (3), `responsive_matrix` (6), `shift_handover` (3) — `38.4s`, 0 console errors |
| 12 | Responsive Tests (`responsive_matrix` + mobile specs) | 8 viewports | 8 | 8 | 0 | 0 | **0** | `360px`, `390px`, `768px`, `1024px`, `1280px`, `1920px` + mobile dashboard & ID (`overflow: false`) |
| 13 | `npx next build --webpack` | 72 routes | 1 build | 1 | 0 | 0 | **0** | Compiled `18.6s`, TypeScript `19.3s`, `72/72` pages (ran outside sandbox) |
| 14 | Targeted ESLint on Changed Security Files* | 16 targets | 16 | 16 | 0 | 0 | **0** | **0 errors, 0 warnings** across all remediated libs/APIs/components/tests |
| 15 | Repository-Wide ESLint (`npm run lint`) | Full repo | 1 run | — | 135 errors (95 warn) | 0 | **1** | Down from 146 errors baseline; remaining issues sit strictly in untouched legacy UI/intelligence/test files |
| + | `node scripts/vault-orphan-cleanup.mjs --dry-run` | Vault dirs | 1 run | 1 | 0 | 0 | **0** | Post-Playwright confirmed `0` orphan files remaining |

\* Targeted ESLint command covered: `src/lib/hrms-access.ts`, `src/lib/rate-limit.ts`, `src/lib/permissions.ts`, `src/lib/geofence.ts`, `src/lib/employee-documents.ts`, `src/proxy.ts`, `src/app/api/v1/attendance/route.ts`, `src/app/api/v1/sites/route.ts`, `src/app/api/v1/sites/verify`, `src/app/api/v1/employees`, `src/app/api/v1/intelligence/audit-trail/route.ts`, `src/app/api/v1/leaves/route.ts`, `src/components/hrms/SiteLocationManager.tsx`, `src/features/dashboard/components/AttendanceWidget.tsx`, `scripts/vault-orphan-cleanup.mjs`, `test_hrms_security.js`, `test_sec_remediation.js`.

---

## 2. Highlighted Regression Coverage (`test_sec_remediation.js` — 48/48 Passed)

- **SEC-01 & SEC-04:** Verified same-site Supervisor receives `403` on `editAttendance` and `markAttendance`, missing reason returns `400`, HR Admin self-marking/self-approval returns `403`, and HR/Company Admin authorized edits enforce `Manually Corrected` (never `Verified`) with preserved `originalValues` snapshots.
- **SEC-02 & SEC-05:** Verified Dept Manager cross-dept `?departmentId=` returns `403`, Supervisor cross-site/dept query returns `403`, Employee department query returns `403`, search+pagination stays isolated, cross-site Supervisor profile & leave access returns `403`.
- **SEC-03:** Verified `Employee` receives `403` on `/api/v1/intelligence/audit-trail`, Dept Manager receives `403` on `?module=EmployeeDocument` and redacted metadata (no email/IP), and HR/Company/Super Admin receive `200`.
- **SEC-06 & SEC-07:** Verified `clockOut` invalid coordinates (`400`), far outside-geofence check-out (`Flagged` at `669242m` without erasing `clockIn`), poor accuracy/missing GPS (`Pending Review`), `STRICT_REJECT` `clockOut` rejection (`403` preserving `clockIn`), Site QR token hiding from Employee `/sites`, unauthenticated `401`, wrong-site `403`, `REQUIRED` mode blocking GPS-only check-in (`403`), expired Site QR (`403`), and outside-geofence punch remaining `Flagged` even with valid QR.
- **SEC-08 through SEC-11:** Verified document saved outside OneDrive in `AppData\Local\FactoryOS-Vault`, AES-256-GCM crypto round-trip, scoped photo RBAC (`peer=403`, `crossSiteSup=403`, `unauth=401`), `400` on invalid `requestedClockIn`, `Late` counted in `totalPresent`, Supervisor redirected off `/app/manager` (`307`), ISO `joiningDate` stripped from public QR, expired Digital ID QR (`403`), and `429` + `Retry-After=60` rate limiting.

# RECRUITMENT PIPELINE — TEST RESULTS REPORT

| Check / Suite | Scope & Isolation | Exit Code | Result |
|---|---|---|---|
| `npx prisma validate` | Full schema with 3 new ATS models | `0` | **PASS** |
| `npx tsc --noEmit` | Full codebase TypeScript check | `0` | **PASS** — `0` errors |
| `npx eslint` (ATS files) | `recruitment-constants.ts`, `recruitment-notifications.ts`, `recruitment/route.ts`, `careers/apply/route.ts`, `careers/track/route.ts`, `RecruitmentATSModals.tsx`, `careers/track/page.tsx` | `0` | **PASS** — `0` errors, `0` warnings |
| `npx next build --webpack` | Full production build | `0` | **PASS** — `81/81` static pages |
| `verify_ats.js` (Isolated DB `test_ats.db`) | 6-role RBAC, JobOpening, 14-stage transitions, Interview scheduling/rescheduling/feedback, Rejection mandatory reason, Confidential remark isolation, Tracking token revocation, Onboarding without duplicates, Honest `unconfigured` notification state | `0` | **PASS** — **`16 passed, 0 failed`** |
| `node test_residual_security.js` (Isolated `test_sec.db`) | Full security regression suite | `0` | **PASS** — **`55 passed, 0 failed`** |
| `npx playwright test` (Isolated `test_sec.db`) | Desktop & mobile UI regression (`core_experience`, `dashboard_audit`, `responsive_matrix`) | `0` | **PASS** — **`13 passed`** |

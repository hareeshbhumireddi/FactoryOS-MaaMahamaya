# FACTORYOS — UI / UX AUDIT

## 1. Navigation & Role Routing
- **Landing & Public Pages (`/`, `/careers`, `/login`, `/register`, `/activate`):** Clean industrial red/black/white Mangal TMT branding; transparent sticky header switches smoothly across sections without nav-highlight sticking.
- **Role Sidebar (`src/components/sidebar.tsx`):**
  -Tailored navigation items for `Super Admin / Company Admin / Owner`, `HR Admin`, `Department Manager`, `Supervisor`, and `Employee`.
  - **My Attendance & Leave (`/app/portal`)** is now surfaced directly in the sidebar for all 7 roles (including HR, Manager, Supervisor, Company Admin, Super Admin).
- **Dashboard Layouts:** Dark industrial slate-950/900 theme with KPI summary cards, searchable tables, filter dropdowns, and loading skeletons (`TableSkeleton`).

## 2. Forms, Modals, Pagination & Feedback
- **Leave Approvals (`/app/hrms` + `LeaveDecisionModal`):** Upgraded from 2 blind buttons to 3 explicit actions (`Approve Full`, `Partial`, `Reject`) opening a dedicated modal enforcing reason selection, date/day math (`daysNotApproved`), and inline error feedback.
- **Pagination (`src/components/hrms/Pagination.tsx`):** Paginates Leave Approvals (`hrms`) and Leave History (`portal`) at `10` rows per page, padded (`pr-44`) so the floating **Ask Co-Pilot** button does not cover `Prev`/`Next` controls.

## 3. UI / UX Defects & Friction Found
1. **Settings UI Mismatch (`src/app/app/settings/page.tsx`):** Invite User modal offers legacy roles (`Viewer`, `Admin`, etc.) and hits a `403` wall for `Company Admin` / `Super Admin` due to backend `settings/route.ts:79`.
2. **Client-Side Report Aggregation (`/app/reports`):** Relies on fetching `/api/v1/dashboard`, `/finance`, `/inventory`, and `/production` simultaneously — if any one call returns `403` for a scoped role (e.g., `Department Manager` blocked on `/finance` or future RBAC hardening), `dashRes.ok && finRes.ok && invRes.ok && prodRes.ok` fails the entire report load silently!
3. **Browser & Lint Polish:** `src/components/sidebar.tsx` and `src/app/app/hrms/page.tsx` / `portal/page.tsx` contain pre-existing `@typescript-eslint/no-explicit-any` and unused icon warnings/errors.
4. **Live Browser / Playwright E2E Suite:** Could not be re-executed in this read-only audit because no background Next.js server was left running and multi-step E2E tests mutate/create test fixtures (audit rules prohibit DB mutations).

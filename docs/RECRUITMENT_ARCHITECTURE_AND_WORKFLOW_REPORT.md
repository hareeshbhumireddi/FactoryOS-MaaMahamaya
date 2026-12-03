# RECRUITMENT PIPELINE — ARCHITECTURE & WORKFLOW REPORT

## 1. End-to-End ATS Lifecycle (14 Configurable Stages)
`Application Submitted` → `Under Review` → `Shortlisted` → `Interview Scheduled` → `Interview Rescheduled` → `Interview Completed` → `On Hold` → `Selected` → `Offer Sent` → `Offer Accepted` / `Offer Declined` → `Hired` / `Rejected` / `Withdrawn`.

## 2. Core Components & Architecture
- **Shared Constants (`src/lib/recruitment-constants.ts`):** Pure client/server-safe definitions of all 14 `RECRUITMENT_STAGES` and 8 `REJECTION_CATEGORIES`.
- **Notification & Tracking Service (`src/lib/recruitment-notifications.ts`):** Handles SHA-256 `CandidateTrackingToken` issuance, customizable candidate-safe message templates across 12 recruitment events, idempotency keys, and honest delivery logging via `src/lib/email.ts`.
- **Public Careers & Tracking (`src/app/api/v1/careers/apply/route.ts`, `src/app/api/v1/careers/track/route.ts`, `src/app/careers/track/page.tsx`):** Applicants submit encrypted resumes, receive a reference number + tracking link, and can track status, interviews, timeline, and candidate-facing rejection reasons without an internal employee login.
- **Internal ATS API & HRMS UI (`src/app/api/v1/recruitment/route.ts`, `src/components/hrms/RecruitmentATSModals.tsx`, `src/app/app/hrms/page.tsx`):**
  - Real DB-backed stage KPIs, multi-stage Kanban pipeline, searchable/paginated Candidate Directory (`10` items/page).
  - Comprehensive `CandidateProfileModal` with encrypted resume download, skills/next-action/internal remarks editing, interview scheduling/evaluation, permanent status timeline, communications log, tracking token management, and **Initiate Employee Onboarding** for `Offer Accepted` / `Hired` candidates.
  - Mandatory `RejectCandidateModal` enforcing category + candidate-facing explanation separate from confidential internal HR remarks.

# RECRUITMENT ATS — REAL-WORLD BUSINESS ACCEPTANCE REPORT

**Company:** Maa Mahamaya Industries Limited (MMIL — Mangal TMT)  
**Audit Date:** December 3, 2026  

---

## 1. Scenario-by-Scenario Acceptance Results (`verify_ats.js` on Isolated `test_ats.db`)

| # | Scenario | Status | Verified Evidence |
|---|---|---|---|
| 1 | Candidate applies through public Careers portal (`/api/v1/careers/apply`) | **PASS** | Multipart PDF (`%PDF-1.4`) submitted → HTTP `201`, encrypted resume stored (`FOSV2`), initial `Application Submitted` status + `CandidateStatusHistory`, `trackingUrl` issued. |
| 2 | HR reviews resume & moves candidate to `Shortlisted` | **PASS** | `Under Review` → `Shortlisted` (`200`), `CandidateStatusHistory` appended, `SHORTLISTED` notification dispatched (`sent` via mock webhook). |
| 3 | HR schedules interview & candidate receives communication | **PASS** | `scheduleInterview` (`200`) stores instructions & separate `internalNotes`; `INTERVIEW_SCHEDULED` notification logged & sent. |
| 4 | Interviewer submits structured feedback | **PASS** | `submitFeedback` (`200`) records `technicalRating`, `communicationRating`, `experienceRating`, `strengths`, `recommendation`, transitions to `Interview Completed`. |
| 5 | HR rejects candidate with mandatory explanation | **PASS** | Rejection without `rejectionCategory` + `rejectionReason` blocked (`400`); with explanation succeeds (`200`), sets `rejectedAt`, `rejectedByName`, and sends candidate-facing notification. |
| 6 | Candidate views rejection reason via secure tracking portal | **PASS** | `GET /api/v1/careers/track?token=...` returns `rejectionCategory`, `rejectionReason`, and timeline (`200`). |
| 7 | Internal HR remarks & panel notes remain confidential | **PASS** | `internalHrRemarks` and `internalNotes` are strictly excluded from `/api/v1/careers/track` and `CandidateNotification` templates. |
| 8 | HR reschedules interview & candidate receives updated schedule | **PASS** | `rescheduleInterview` (`200`) transitions candidate to `Interview Rescheduled` and dispatches `INTERVIEW_RESCHEDULED`. |
| 9 | HR selects candidate and sends offer | **PASS** | `Selected` → `Offer Sent` (`200`), `offerSentAt` set, `OFFER_SENT` notification sent. |
| 10 | Candidate accepts offer & HR initiates employee onboarding | **PASS** | `Offer Accepted` → `initiateOnboarding` (`200`) creates linked `Employee`, inactive `User` (`isActive: 'false'`), and single-use `/activate` `Invitation` without activating prematurely. |
| 11 | Duplicate onboarding is prevented | **PASS** | Second `initiateOnboarding` call for same candidate returns `409 Conflict`. |
| 12 | Email delivery failures recorded accurately & retry works | **PASS** | Failed HTTP 500 mock webhook logged `deliveryStatus: 'failed'` (`retryCount: 1`); switching mock to 200 and calling `retryNotification` updated existing row to `deliveryStatus: 'sent'` (`retryCount: 2`, no duplicate rows). |
| 13 | All six role permissions verified | **PASS** | `Super Admin`, `Company Admin`, `HR Admin` → `200`; `Department Manager`, `Supervisor`, `Employee` → `403`. |
| 14 | Candidate tracking tokens cannot access another candidate's records | **PASS** | `tokenA` returns only Candidate A; `tokenB` returns only Candidate B; revoked tokens return `403`. |
| 15 | Status history & audit records remain consistent | **PASS** | `CandidateStatusHistory` preserves every transition chronologically (`>= 8` entries for full hire flow) alongside `AuditLog`. |

## 2. External Email Configuration Reality Check
- **Real SMTP / Resend Delivery with Live Credentials:** **NOT TESTED** in `.env` because `RESEND_API_KEY` and `EMAIL_WEBHOOK_URL` are not configured in `.env`. Live delivery was verified using a local mock HTTP webhook (`webhookHits: 12`), and unconfigured environments honestly record `deliveryStatus: 'unconfigured'` (zero false `'sent'` states).

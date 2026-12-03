# RECRUITMENT PIPELINE — SECURITY VERIFICATION REPORT

## 1. Access Control & Data Isolation
- **HRMS Role Isolation:** `Employee`, `Supervisor`, and `Department Manager` are blocked (`403`) from `GET` and `POST /api/v1/recruitment` (`careers:view_applications` / `careers:manage_applications` enforced server-side).
- **Confidential Remarks & Interview Feedback Isolation:** `internalHrRemarks`, `notes`, `rating`, `interviewerId`, `internalNotes`, `technicalRating`, `communicationRating`, `experienceRating`, `strengths`, `areasForImprovement`, `feedback`, and `recommendation` are stored on internal models and excluded from `/api/v1/careers/track` and `CandidateNotification` templates.
- **Candidate Tracking Token Security:** `CandidateTrackingToken` stores only `sha256` hashes (`tokenHash @unique`), enforces 60-day expiration, supports immediate revocation (`403`), and applies sliding IP rate limiting (`20 req/min`, `429` + `Retry-After`).
- **Encrypted Candidate Resumes:** Resumes uploaded via `/api/v1/careers/apply` and `/api/v1/recruitment/[candidateId]/documents` remain encrypted at rest using `FOSV2` AES-256-GCM off-OneDrive (`test_residual_security.js`: `55/55` passed).
- **Duplicate Onboarding Prevention:** `initiateOnboarding` prevents duplicate `Employee` / `User` creation (`409 Conflict` if `hiredEmployeeId` or email already exists) and never creates an active account until the candidate completes `/activate`.

# RECRUITMENT PIPELINE — API & PERMISSION REPORT

## 1. Endpoints & Server-Side Authorization
- **`GET /api/v1/recruitment`:** Requires authenticated session (`401`) and `careers:view_applications` (`Super Admin`, `Company Admin`, `HR Admin`; `403` for `Department Manager`, `Supervisor`, `Employee`). Returns filtered candidates, openings, interviews, HR users, departments, and real DB stage `metrics`.
- **`POST /api/v1/recruitment`:** Requires `careers:manage_applications` (`Super Admin`, `Company Admin`, `HR Admin`; `403` otherwise):
  - `createOpening`, `addCandidate`, `updateProfile`, `updateStatus` (enforces `rejectionCategory` + `rejectionReason` when `status === 'Rejected'`), `scheduleInterview`, `rescheduleInterview`, `cancelInterview`, `submitFeedback`, `reissueTrackingToken`, `revokeTrackingToken`.
  - `initiateOnboarding`: Additionally requires `employees:manage`, checks `Offer Accepted` / `Hired`, prevents duplicate `hiredEmployeeId` or duplicate email (`409 Conflict`), and atomically creates linked `Employee` + inactive `User` + single-use `/activate` `Invitation`.
- **`POST /api/v1/careers/apply`:** Public rate-limited (`10 req/min`) submission creating `Candidate`, encrypted `CandidateDocument`, `CandidateStatusHistory`, `CandidateTrackingToken`, and `CandidateNotification`.
- **`GET /api/v1/careers/track?token=...`:** Public rate-limited (`20 req/min`) endpoint verifying SHA-256 `tokenHash`, checking `revokedAt` (`403`) & `expiresAt` (`403`), and returning a strict candidate-safe DTO.

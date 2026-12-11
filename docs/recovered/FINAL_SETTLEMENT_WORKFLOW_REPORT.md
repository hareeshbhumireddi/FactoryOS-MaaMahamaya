# Final Settlement Workflow Report
- **API**: `/api/v1/hrms/settlements` (`GET`, `POST`, `PATCH`).
- **Workflow**: `DRAFT` → `UNDER_REVIEW` → `HR_APPROVED` → `FINANCE_APPROVED` → `PAID` / `REJECTED` (mandatory reason).
- **Separation of Duties**: Self-approval is blocked for non-Super-Admin users.

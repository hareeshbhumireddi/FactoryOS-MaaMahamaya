# RECRUITMENT PIPELINE — CANDIDATE COMMUNICATION REPORT

## 1. Notification Service (`src/lib/recruitment-notifications.ts`)
- Built on `sendTransactionalEmail()` (`src/lib/email.ts`) with channel abstraction (`channel: 'email' | 'whatsapp' | 'sms'`) so WhatsApp/SMS providers can be added without duplicating recruitment logic.
- Supports 12 recruitment events: `APPLICATION_RECEIVED`, `SHORTLISTED`, `INTERVIEW_SCHEDULED`, `INTERVIEW_RESCHEDULED`, `INTERVIEW_CANCELLED`, `SELECTED`, `ON_HOLD`, `REJECTED`, `OFFER_SENT`, `OFFER_ACCEPTED`, `OFFER_DECLINED`, `HIRED`.
- Prevents duplicate sends on retries via `idempotencyKey`.

## 2. Honest Delivery State Tracking
- Records `unconfigured`, `pending`, `sent`, or `failed` in `CandidateNotification.deliveryStatus`.
- When `RESEND_API_KEY` / `EMAIL_WEBHOOK_URL` are unset, logs `deliveryStatus: 'unconfigured'` and `failureReason` rather than falsely claiming delivery.
- Rejection messages include **only** `rejectionReason` (candidate-facing explanation) and never include `internalHrRemarks` or internal interview evaluations.

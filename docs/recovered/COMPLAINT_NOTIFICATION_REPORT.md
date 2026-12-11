# Complaint Notification Report

- **Model**: `ComplaintNotification` in `prisma/schema.prisma` tracks `complaintId`, `recipientUserId`, `recipientEmail`, `eventType`, `channel`, `deliveryStatus`, `providerResponse`, `failureReason`, and `sentAt`.
- **Triggers**:
  - `COMPLAINT_REGISTERED` on complaint creation.
  - `STATUS_<NEW_STATUS>` on every status transition (`ACKNOWLEDGED`, `ASSIGNED`, `UNDER_INVESTIGATION`, `ACTION_IN_PROGRESS`, `RESOLUTION_PROPOSED`, `RESOLVED`, `CLOSED`, `ON_HOLD`, `ESCALATED`, `REJECTED`, `REOPENED`).
- **Delivery Honesty**: Notification records store actual delivery status (`SENT` for in-app, `PENDING`/`FAILED` for external email) and never mark external emails as delivered without provider confirmation.

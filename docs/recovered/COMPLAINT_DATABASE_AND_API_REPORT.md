# Complaint Database and API Report

## Prisma Models Added (`prisma/schema.prisma`)
1. `ComplaintCategory`
2. `Complaint`
3. `ComplaintAssignment`
4. `ComplaintStatusHistory`
5. `ComplaintComment`
6. `ComplaintAttachment`
7. `ComplaintInvestigation`
8. `ComplaintEscalation`
9. `ComplaintNotification`

## API Endpoints
- `GET /api/v1/complaints`: Role-filtered list + dashboard statistics (`total`, `staff`, `village`, `open`, `overdue`, `resolved`, `closed`).
- `POST /api/v1/complaints`: Transactional creation of `Complaint`, initial `ComplaintStatusHistory` (`REGISTERED`), and `ComplaintNotification`.
- `GET /api/v1/complaints/[id]`: Full complaint details with internal notes stripped for unauthorized roles.
- `PATCH /api/v1/complaints/[id]`: Transactional status transitions, mandatory reason enforcement (`REJECTED`, `ON_HOLD`, `REOPENED`), assignment history, escalation records, and comments.
- `POST /api/v1/complaints/[id]/attachments`: Multipart upload with extension, MIME, size, and magic-byte validation.
- `GET /api/v1/complaints/[id]/attachments/[attachmentId]`: Permission-checked file download from private `storage/complaints/` directory.

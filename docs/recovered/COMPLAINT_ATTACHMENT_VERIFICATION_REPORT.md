# Complaint Attachment Verification Report

- **Allowed Formats**: `.jpg`, `.jpeg`, `.png`, `.webp`, `.pdf`
- **Validation**:
  1. Extension whitelist check (`ALLOWED_ATTACHMENT_EXTENSIONS`).
  2. MIME type whitelist check (`ALLOWED_ATTACHMENT_MIME_TYPES`).
  3. File size limit (`10 MB` max).
  4. Magic-byte signature verification (`%PDF`, PNG `89 50 4E 47`, JPEG `FF D8 FF`, WEBP `RIFF...WEBP`).
- **Storage**: Stored outside `public/` in `storage/complaints/<complaintId>/<uuid><ext>` using `crypto.randomUUID()`.
- **Download Security**: Served via `GET /api/v1/complaints/[id]/attachments/[attachmentId]` with `canAccessComplaint` check and `X-Content-Type-Options: nosniff`.

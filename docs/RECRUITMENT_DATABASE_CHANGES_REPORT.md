# RECRUITMENT PIPELINE — DATABASE CHANGES REPORT

## 1. Extended Existing Models (`prisma/schema.prisma`)
- **`Candidate`:** Added `assignedHrName`, `nextAction`, `skills`, `educationDetails`, `workExperience`, `rejectionCategory`, `rejectionReason`, `internalHrRemarks`, `rejectedAt`, `rejectedById`, `rejectedByName`, `hiredEmployeeId`, `offerSentAt`, `offerRespondedAt`; updated default `status` to `"Application Submitted"`; added relations to `CandidateStatusHistory`, `CandidateNotification`, and `CandidateTrackingToken`.
- **`Interview`:** Added `interviewerName`, `departmentName`, `interviewType`, `locationOrLink`, `candidateInstructions`, `internalNotes`, `technicalRating`, `communicationRating`, `experienceRating`, `strengths`, `areasForImprovement`, `rescheduleReason`, `cancellationReason`.

## 2. New Models Added
- **`CandidateStatusHistory`:** Permanent immutable transition log (`companyId`, `candidateId`, `previousStatus`, `newStatus`, `changedById`, `changedByName`, `reason`, `remarks`, `referenceType`, `referenceId`, `createdAt`) indexed on `[companyId, candidateId, createdAt]`.
- **`CandidateNotification`:** Communication log (`companyId`, `candidateId`, `eventType`, `channel`, `recipient`, `subject`, `message`, `provider`, `deliveryStatus`, `sentAt`, `failureReason`, `retryCount`, `idempotencyKey @unique`).
- **`CandidateTrackingToken`:** Secure SHA-256 hashed, expiring (60-day), revocable candidate tracking tokens (`tokenHash @unique`, `expiresAt`, `revokedAt`, `lastAccessedAt`).

## 3. Data Integrity & Preservation
- Applied cleanly via `npx prisma db push` (`460ms`) and `npx prisma generate` without resetting or deleting existing records.

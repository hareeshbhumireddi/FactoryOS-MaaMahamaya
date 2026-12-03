# DIGITAL ID & DOCUMENT VAULT SECURITY REPORT

**Project:** FactoryOS AI — Maa Mahamaya Industries  
**Scope:** Digital Employee ID Cards, Public QR Gate Verification, & Employee Document Vault  
**Date:** 2026-12-01  

---

## 1. Digital Employee ID Card & QR Verification Architecture

### 1.1 Opaque Token Design (Zero PII Leakage)
- Each `Employee` holds an opaque `qrVerificationToken` generated server-side via `crypto.randomBytes(24).toString('base64url')` and unique-indexed in SQLite (`prisma/schema.prisma`).
- The QR code payload rendered in [`src/components/hrms/DigitalIdCard.tsx`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/components/hrms/DigitalIdCard.tsx) encodes **only** the verification gateway URL: `/verify/employee/[token]`.
- QR generation uses the locally installed `qrcode` library (no third-party external QR image API calls that would leak employee URLs/identifiers).
- Supports isolated card printing/PDF export via [`src/lib/digital-id-print.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/digital-id-print.ts), QR PNG download, profile photo upload, and HR/Admin QR token rotation (immediately invalidating lost/compromised badges).

### 1.2 Public Gate Verification Endpoint & Page
- API: [`src/app/api/v1/employees/verify/[token]/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/verify/%5Btoken%5D/route.ts)
- UI: [`src/app/verify/employee/[token]/page.tsx`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/verify/employee/%5Btoken%5D/page.tsx)
- Security behavior verified by `test_hrms_security.js` & `e2e/hrms_lifecycle.spec.ts`:
  - Short/malformed tokens return `HTTP 400` (`INVALID_TOKEN`).
  - Unknown/rotated/deleted tokens return `INVALID_TOKEN`.
  - Inactive/Resigned/Terminated employees return `INACTIVE_EMPLOYEE` so gate security cannot verify deactivated badges.
  - Active employees return `ACTIVE_VERIFIED` with only: company name/code, employeeCode, fullName, designation, department, employmentType, formatted joining date, dynamic tenure label, assigned site name/code, and status.
  - **Zero** internal `employee.id` UUIDs, emails, phone numbers, Aadhaar, PAN, bank details, salaries, or HR documents are ever exposed.

---

## 2. Employee Document Vault Security Controls

Implemented in [`src/lib/employee-documents.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/employee-documents.ts), [`src/components/hrms/EmployeeDocumentVault.tsx`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/components/hrms/EmployeeDocumentVault.tsx), and:
- [`src/app/api/v1/employees/[id]/documents/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/documents/route.ts)
- [`src/app/api/v1/employees/documents/[documentId]/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/documents/%5BdocumentId%5D/route.ts)
- [`src/app/api/v1/employees/[id]/photo/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/photo/route.ts)

### 2.1 Private Storage & Path Traversal Prevention
- Binary files are stored **outside `public/`** under `private/employee-documents/` and `private/employee-photos/` (both gitignored via `.gitignore` entry `/private/`).
- Stored files receive randomized UUID storage keys (`[0-9a-f-]{36}\.(pdf|png|jpg)`), written with restrictive permissions (`mode: 0o600`).
- Raw upload filenames containing `..`, `/`, or `\` are rejected with `HTTP 400`. `resolveSafeStoragePath` validates canonical path prefix containment (`target.startsWith(resolvedRoot + path.sep)`).

### 2.2 File Type, Magic-Byte & Size Validation
- Document vault accepts only **PDF, PNG, and JPEG** up to **10 MB** (`EMPLOYEE_DOC_MAX_BYTES`); profile photos accept only **PNG and JPEG** up to **5 MB** (`EMPLOYEE_PHOTO_MAX_BYTES`).
- Every uploaded buffer undergoes header magic-byte inspection (`%PDF-`, `0x89 0x50 0x4E 0x47`, `0xFF 0xD8 0xFF`) so renamed executables or disguised scripts fail with `HTTP 400`.
- Document serving attaches strict HTTP response hardening headers:
  - `X-Content-Type-Options: nosniff`
  - `Content-Security-Policy: default-src 'none'; sandbox`
  - `Cache-Control: private, no-store`

### 2.3 Confidentiality RBAC, Versioning & Verification Workflow
- **12 Categories** (`Resume`, `IdentityProof`, `Aadhaar`, `PAN`, `EducationalCertificate`, `PreviousEmployment`, `ExperienceCertificate`, `BankDocument`, `OfferLetter`, `AppointmentLetter`, `SignedPolicy`, `Other`).
- **Confidential categories** (`IdentityProof`, `Aadhaar`, `PAN`, `BankDocument`, `OfferLetter`, `AppointmentLetter`) are strictly restricted to **HR/Company/Super Admin** and the **owning employee**. Department Managers, Supervisors, and Peer Employees receive `HTTP 403`.
- **Versioning**: Uploading a replacement marks `isLatest: true` on the new version (`v1` -> `v2` ...) while retaining prior version records (`parentDocumentId`) instead of silently overwriting history.
- **Verification**: Employees cannot self-verify documents (`HTTP 403`). Only HR/Company/Super Admin roles can mark documents `Verified` / `Rejected` with reviewer timestamp & notes. Every view, download, upload, replacement, verification, and archive action writes to `AuditLog`.

---

## 3. Honest Storage Limitation & Production Recommendation

> [!IMPORTANT]
> **Local Filesystem Vault vs. Cloud Production Storage:** In this local environment, documents and employee photos are written to disk under `private/employee-documents/` and `private/employee-photos/`. While inaccessible as static web assets, protected by magic-byte checks, RBAC, and restricted file permissions (`0o600`), local disk storage is **not** encrypted at rest with a managed KMS key and does not scale horizontally across stateless containers. Before production deployment, configure an encrypted private object store (e.g., AWS S3 / GCS with SSE-KMS and short-lived pre-signed URLs via `EMPLOYEE_DOCUMENTS_DIR` abstraction replacement).

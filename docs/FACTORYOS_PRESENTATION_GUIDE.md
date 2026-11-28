# FactoryOS Demonstration & Presentation Guide

## Purpose

This guide provides an accurate presentation narrative for the local FactoryOS demonstration configured for Maa Mahamaya. It describes current application behavior, not a production-readiness claim. Use synthetic operational records only.

## Company profile shown on the landing page

- **Name:** Maa Mahamaya Industries Pvt Ltd
- **Business category:** Steel Products Manufacturers & Suppliers
- **Works address:** L Kota (Mandal), R.G Peta (Village), L Kota, Vizianagaram, Andhra Pradesh, India - 535161
- **Images:** Eight plant/product slides appear in the responsive public landing-page carousel; four are local project assets and four are user-supplied Wix-hosted photos. A user-supplied logo is shown in the header.
- **Carousel timing:** Slides advance automatically every four seconds; visitors can use the slide indicators and previous/next controls.

These are the company facts provided for this project. The image subjects include aerial plant views, a hot-steel processing floor and TMT/steel product imagery. Public research did not provide reliable additional company-specific details, so the page does not invent product grades, dimensions, production capacity, certifications, company history, phone numbers, email addresses, or operating hours. Confirm these with the company before publication.

The external image sources are listed in the [README company showcase section](../README.md#maa-mahamaya-company-showcase). The supplied DHAN news image is excluded because its article concerns a similarly named company and its connection to Maa Mahamaya Industries could not be verified. Confirm image ownership and permission before public commercial use.

## Short introduction

> FactoryOS is a role-aware operations and HR platform that brings employee administration, attendance, recruitment, production, machinery, inventory, tasks, safety, and management reporting into one company-scoped workspace. This demonstration shows how the experience changes by role and how access to sensitive records is restricted.

## Suggested 8–10 minute agenda

| Time | Demonstration | Point to make |
|---|---|---|
| 0:00–1:00 | Public landing page | Introduce Maa Mahamaya Industries Pvt Ltd, the steel products business category, the supplied plant/product photo carousel and the provided works address. |
| 1:00–2:00 | Sign in as Company Admin | Show the company dashboard and its operational summaries. Explain that the demo account and records are synthetic. |
| 2:00–3:00 | HR employee area | Navigate to the employee directory and HRMS. Explain employee lifecycle, leave, payroll, and attendance oversight. |
| 3:00–5:00 | Recruitment Pipeline and Candidates & Resumes | Show job openings and aggregate applicant counts, then open the HR-only candidate directory, search/filter applications, inspect one synthetic profile, and demonstrate private document controls if a synthetic PDF has been uploaded. |
| 5:00–6:00 | Manager and Supervisor views | Switch to the relevant demo roles and show department attendance, task/approval responsibilities, production updates, and incident reporting. |
| 6:00–7:00 | Employee self-service | Show only the signed-in employee's own attendance, tasks, leave requests, profile, and payslip archive. |
| 7:00–8:00 | Operations and reports | Demonstrate inventory, machinery, production and reports with synthetic operational data. |
| 8:00–10:00 | Access boundaries and close | Explain that authorization is checked by the API, company data is scoped, and production deployment requires further infrastructure/security work. |

## Recruitment and applicant privacy talk track

1. A job opening card shows the number of applications; it does not display names or personal contact information.
2. The **Candidates & Resumes** navigation item opens the authenticated candidate workspace. Authorized HR/company administrators can search by name, email, phone, application ID or job title and filter by application status.
3. Selecting **View Details** opens the candidate profile, application notes, interview history, and document list.
4. Candidate documents are uploaded as PDF files (maximum 10 MB) and stored outside the public web directory. View/download requests are checked against the signed-in role and company and written to the audit log.
5. Candidate identities and documents are not sent in email notifications. There is no email delivery integration configured in this demonstration; applicant detail access happens inside the authenticated portal.
6. Only synthetic candidate records should be used in a presentation. Resume viewing requires that an authorized user has uploaded a synthetic PDF to the local private storage location.

### Candidate workflow

`Applied → Screening → Shortlisted → Interview Scheduled → Selected / Rejected`

The HR user can inspect the complete recorded profile and interviews without exposing a candidate's details on the opening's aggregate-count card. A candidate without an uploaded document will be clearly shown as having no files; the application does not fabricate a resume.

## Role responsibilities

- **Super Admin:** platform and tenant administration, with company scope enforced for tenant-owned data.
- **Company Admin:** company configuration and oversight across authorized HR and operational modules.
- **HR Admin:** employee records, recruitment, candidate profiles/documents, leave approvals, payroll, attendance oversight, and HR reporting.
- **Department Manager:** assigned-team approvals/tasks, department attendance, production oversight, inventory requests, and maintenance/safety reporting.
- **Supervisor:** shop-floor production updates, department attendance, breakdown/safety reporting, and operational task coordination.
- **Employee:** self-service access to their own profile, attendance, leave, tasks, and payslips, plus permitted safety/breakdown reporting.

Role permissions are enforced server-side. Do not promise that a role can access a feature unless it is available in the role's current navigation and API permissions.

## Presenter checklist

### Before the session

- Start the application using the repository's documented local run instructions.
- Verify the active database is the intended demonstration database.
- Confirm synthetic accounts can sign in; do not show passwords on slides or public screens.
- Confirm that a synthetic candidate exists and has only synthetic contact information.
- If demonstrating resume preview/download, upload a non-sensitive synthetic PDF and confirm it is stored in the configured private directory.
- Keep any `CANDIDATE_DOCUMENTS_DIR` outside `public/`; ensure the directory is persistent and access-controlled.
- Close other signed-in browser sessions and clear unrelated downloaded files from the presentation environment.

### During the session

- Label sample names, resumes, employees, attendance, production and financial figures as synthetic.
- Company address and steel-products business category on the landing page were supplied for this project; do not extend them into unverified claims about capacity, standards, certifications or product specifications.
- Do not upload real resumes, identity documents, or other candidate personal information to this demo.
- Show the aggregate count first, then open candidate details from the HR-only workspace.
- Avoid implying that application emails are sent: email delivery is not configured.
- Demonstrate that employees see only their own pay and attendance records.
- State clearly that the application is a local demonstration, not production-ready.

## Known limitations to disclose

- Email/SMS delivery for applicants and users is not configured; no applicant details or resumes are automatically emailed.
- Candidate file upload currently accepts PDF only, with a 10 MB maximum. It uses private local filesystem storage by default; production deployment needs durable private object storage, malware scanning, backup/restore, retention and deletion procedures.
- The database currently contains only the records actually seeded or entered. Historical records and candidate documents are not generated to fill missing months or profiles.
- PostgreSQL production migration, production hosting controls, monitoring, and a complete security/compliance review remain deployment prerequisites.
- Product grades, sizes, capacity, certifications, contact details and business history are not verified and must not be presented as company facts.

## Closing

> The demonstration illustrates a shared operational workspace with role-specific entry points and company-scoped access. Before a live company rollout, the organization must validate its data, workflows, retention policy, infrastructure, integrations, and security requirements.

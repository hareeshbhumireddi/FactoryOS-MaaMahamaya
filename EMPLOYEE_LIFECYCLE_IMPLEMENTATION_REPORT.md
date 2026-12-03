# EMPLOYEE LIFECYCLE IMPLEMENTATION REPORT

**Project:** FactoryOS AI — Maa Mahamaya Industries  
**Scope:** Joining Date, Automatic Dynamic Experience Calculation, Unified Onboarding, & Employee Lifecycle Profiles  
**Date:** 2026-12-01  

---

## 1. Executive Summary

Every employee record in FactoryOS now enforces a server-backed `joiningDate` and computes tenure dynamically from calendar dates in the factory timezone (`Asia/Kolkata`). Manual editing or persistence of computed experience strings is rejected by the backend (`HTTP 400`). Joining date and dynamic tenure are integrated across the Employee Directory, HRMS Onboarding, Department Manager view, Employee Self-Service Portal, Digital ID Card, Public QR Gate Verification, and the dedicated 8-tab Employee Lifecycle Profile page.

---

## 2. Dynamic Experience Calculation Engine

Implemented in [`src/lib/employee-lifecycle.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/lib/employee-lifecycle.ts):

- `toCalendarDateParts(input)`: Parses ISO timestamps or `YYYY-MM-DD` strings in `Asia/Kolkata` calendar coordinates (`Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' })`) and validates leap-year / month boundaries.
- `calculateServiceDuration(joiningDateInput, referenceDateInput)`:
  - Computes exact calendar `years`, `months`, `days`, `totalDays`, `label` (e.g., `"2 Years, 4 Months, 16 Days"`), and `shortLabel` (e.g., `"2y 4m"`).
  - Handles future joining dates without negative numbers (`isFuture: true`, `years: 0`, `months: 0`, `days: 0`, `label: "Upcoming (starts in N days)"`).
  - Handles missing or invalid dates safely (`isValid: false`, `label: "Joining date unavailable"`).
- `formatJoiningDate(dateInput)`: Renders consistent `en-IN` date labels (`"1 Dec 2026"`, `"15 Jul 2024"`).

---

## 3. Unified Employee API & Profile Routes

1. [`src/app/api/v1/employees/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/route.ts)
   - `GET`: Enriches every returned employee record with computed `joiningDateFormatted`, `serviceDuration`, and assigned `siteLocation`. Strips `qrVerificationToken` for peer/unauthorized roles and strips salary fields for unauthorized roles.
   - `POST`: Unified onboarding handler supporting `joiningDate` (defaults to current date if omitted, rejects invalid calendar dates with `HTTP 400`), `employmentType`, `siteLocationId`, and cryptographic `qrVerificationToken` generation.
2. [`src/app/api/v1/employees/[id]/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/employees/%5Bid%5D/route.ts)
   - `GET`: Returns scoped full profile (`overview`, `employment`, `attendance`, `attendanceAuditLogs`, `leaveBalances`, role-gated `salaryDetails` and `auditHistory`, plus onboarding missing-document checklist).
   - `PATCH`: Allows HR/Company/Super Admin roles to update `joiningDate`, `employmentType`, `status`, `siteLocationId`, `departmentId`, `designation`, and `phone`. Explicitly rejects any request attempting to set `experience` or `serviceDuration` manually (`HTTP 400`). Supports `action: 'rotateQrToken'`.
3. [`src/app/api/v1/auth/route.ts`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/api/v1/auth/route.ts)
   - `GET`: Includes `joiningDate`, `status`, `employmentType`, `photoUrl`, `qrVerificationToken`, `siteLocation`, and `reportingManager` on `session` `user.employee`.

---

## 4. User Interface Integration

- **Dedicated Employee Profile Workspace** ([`src/app/app/employees/[id]/page.tsx`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/app/employees/%5Bid%5D/page.tsx)):
  - 8 tabs (`Overview`, `Employment`, `Attendance`, `Documents`, `Digital ID Card`, `Leave`, role-gated `Payroll`, and role-gated `History / Audit`).
  - Displays live Year / Month / Day breakdown cards and disables direct editing on the dynamic experience field.
- **Employee Directory** ([`src/app/app/employees/page.tsx`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/app/employees/page.tsx)):
  - Displays Joined date and dynamic tenure badge per row and direct `/app/employees/[id]` Profile / ID / Documents navigation.
  - Onboarding drawer submits `joiningDate`, `employmentType`, and department/shift mapping cleanly to `/api/v1/employees`.
- **HRMS Console** ([`src/app/app/hrms/page.tsx`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/app/hrms/page.tsx)):
  - Employee roster shows Joined & Service column plus Profile link; onboarding modal captures `joiningDate`, `employmentType`, and `siteLocationId`.
- **Manager & Employee Portal** ([`src/app/app/manager/page.tsx`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/app/manager/page.tsx), [`src/app/app/portal/page.tsx`](file:///C:/Users/HARI/OneDrive/Desktop/Maa%20Mahamaya%20FactoryOS/src/app/app/portal/page.tsx)):
  - Removed hardcoded demo personal strings on Employee Portal; displays DB-backed joining date, dynamic experience, assigned site, bank/compliance summary, and manager team tenure visibility.

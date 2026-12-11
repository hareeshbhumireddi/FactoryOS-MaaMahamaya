# Employee Master Management Report
**Project:** FactoryOS – Maa Maha Maya Industries Limited (Mangal TMT)

- **Onboarding Workflow**: `POST /api/v1/employees` creates the `Employee` record, `User` account, `Invitation` token, and sends the onboarding activation email via `sendTransactionalEmail` (Gmail SMTP).
- **Service Duration**: Calculated dynamically from `Employee.joiningDate` without hardcoding.
- **Role-Based Access**: Enforced server-side via `getSession` and `normalizeRole`.

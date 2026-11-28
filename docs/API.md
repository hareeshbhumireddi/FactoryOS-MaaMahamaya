# FactoryOS AI — API Endpoints Reference

All endpoints are protected by HTTPOnly JWT cookie authentication and RBAC guards.

## Authentication & Onboarding
- `POST /api/v1/auth`: Sign in with email and password
- `GET /api/v1/auth`: Retrieve active user profile, linked employee info, and company code
- `DELETE /api/v1/auth`: Secure sign-out
- `POST /api/v1/auth/invitations`: HR generates single-use activation invitation
- `GET /api/v1/auth/activate?token=...`: Validate single-use activation token
- `POST /api/v1/auth/activate`: Set password and activate employee account

## HRMS, Attendance & Payroll
- `GET /api/v1/employees`: Fetch employee directory (sanitized for unauthorized viewers)
- `POST /api/v1/employees`: Onboard employee, create linked user, generate invitation
- `GET /api/v1/attendance`: Employee punch log or department shift register
- `POST /api/v1/attendance`: Clock In, Clock Out, Request Correction, Review Correction
- `GET /api/v1/leaves`: Employee leave balances and request history
- `POST /api/v1/leaves`: Apply for leave or approve/reject request
- `GET /api/v1/payroll`: Fetch payslips (strictly isolated: Employees only see their own!)
- `POST /api/v1/payroll`: Process monthly payroll or mark as Paid with NEFT reference

## Operations, Machinery & Quality
- `GET /api/v1/products`: Public catalog or internal management
- `POST /api/v1/products`: Add product with specifications, grade, and pricing
- `GET /api/v1/production`: BOMs and production orders
- `POST /api/v1/production`: Create BOM, allocate order with stock check, update execution
- `GET /api/v1/machines`: Machine health and running hours
- `POST /api/v1/machines`: Log machine breakdown or schedule maintenance
- `GET /api/v1/inventory`: Stock levels across warehouses
- `POST /api/v1/inventory`: Log stock movements (Receive, Issue, Transfer, Consumption)

## Tasks, Approvals, Safety & AI
- `GET /api/v1/tasks`: Department or personal task board
- `POST /api/v1/tasks`: Assign task or advance status (Todo -> InProgress -> Completed)
- `GET /api/v1/approvals`: Pending approvals for manager review
- `POST /api/v1/approvals`: Approve or reject requests with decision notes
- `GET /api/v1/safety`: Safety incident log and safe days streak
- `POST /api/v1/safety`: Log near-miss/hazard or resolve corrective action
- `POST /api/v1/ai`: Query AI Co-Pilot with role-based data shielding
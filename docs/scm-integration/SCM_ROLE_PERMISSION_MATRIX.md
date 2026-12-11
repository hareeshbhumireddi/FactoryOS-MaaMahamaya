# SCM Role & Permission Matrix (FactoryOS)

All SCM and OCR endpoints in FactoryOS enforce server-side RBAC via `src/lib/auth.ts` and `src/lib/permissions.ts`.

| Role | SCM Visibility & Operations | Procurement / PO Approvals | Document OCR & Verification |
| :--- | :--- | :--- | :--- |
| **Super Admin** | Full company-wide SCM visibility & configuration | Full approval authority | Full OCR upload, edit, verify, approve |
| **Company Admin** | Company-wide SCM operations & dashboards | Authorized PO & invoice approvals | Upload, edit, verify, approve |
| **HR Admin** | **Restricted:** HRMS only; explicit SCM permissions only if assigned | **Denied** (no universal procurement access) | **Denied** unless explicitly granted |
| **Department Manager** | Department-specific material requirements & reports | Create/review department purchase requests | Upload & verify department documents |
| **Supervisor** | Permitted material requests, receipts & operational updates | **Denied** (cannot approve POs/payments) | Upload GRNs/challans for verification |
| **Employee** | Permitted material requests & own request status | **Denied** | **Denied** |

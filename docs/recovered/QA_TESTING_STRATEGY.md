# QA Testing Strategy
- **Roles Tested**: `Super Admin`, `Company Admin`, `HR Admin`, `Department Manager`, `Supervisor`, `Employee`.
- **Test Types**: Functional, RBAC/IDOR negative testing, Playwright E2E, API contract checks, and isolated DB workflow tests.
- **Safety**: Never reset `prisma/prisma/dev.db` or delete the 6 demo accounts.

# Leave Policy Versioning Report

- **Model**: `LeavePolicy` in `prisma/schema.prisma`.
- **Capabilities**: Policy Name, Version, Effective From/Until, Applicable Department, Employee Category, Leave Type, Annual Entitlement, Accrual Frequency, Carry Forward Limit, Max Consecutive Days, Notice Period, Half-Day & Proration flags.
- **Historical Preservation**: Versioned policies ensure future policy changes do not retroactively alter past leave records.
- **UI & API**: `/app/hrms/leave-policies` and `/api/v1/hrms/leave-policies`.

# Complaint Role Permission Matrix

| Capability | Super Admin | Company Admin | HR Admin | Dept Manager | Supervisor | Employee |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| View Staff Complaints | All | All | All | Dept/Assigned | Scope/Assigned | Own Only |
| View Village Complaints | All | All | Assigned | Dept/Assigned | Scope/Assigned | Denied |
| View Confidential / Harassment | Yes | Yes | Yes | Denied | Denied | Own Only |
| Register Staff Complaint | Yes | Yes | Yes | Yes | Yes | Yes |
| Register Village Complaint | Yes | Yes | Yes | Yes | Yes | Denied |
| Assign / Reassign | Yes | Yes | Yes | Dept | Denied | Denied |
| View Internal Notes | Yes | Yes | Yes | Yes | Yes | Denied |
| Resolve / Close | Yes | Yes | Yes | Dept | Denied | Denied |
| Delete (Soft) | Yes | Denied | Denied | Denied | Denied | Denied |

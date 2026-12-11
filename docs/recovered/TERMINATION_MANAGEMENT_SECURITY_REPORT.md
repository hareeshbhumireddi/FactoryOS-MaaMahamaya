# Termination Management Security Report
- `TERMINATED` episodes default to `isConfidential: true`.
- Non-authorized roles (`Department Manager`, `Supervisor`, `Employee`) have confidential reasons and exit notes stripped (`[Restricted Confidential]`) by `/api/v1/hrms/lifecycle`.

# RECRUITMENT PIPELINE — REMAINING LIMITATIONS REPORT

1. **External Email / WhatsApp / SMS Providers Unconfigured in `.env`:** `RESEND_API_KEY` and `EMAIL_WEBHOOK_URL` are not set in `.env`, so `CandidateNotification` records `deliveryStatus: 'unconfigured'` until credentials are provisioned; WhatsApp/SMS channels are architected in `dispatchCandidateNotification` (`channel: 'whatsapp' | 'sms'`) for future provider plug-in.
2. **Candidate Document Reuse Upon Onboarding:** `initiateOnboarding` preserves `Candidate.hiredEmployeeId` and original `CandidateDocument` records in the recruitment archive; copying/re-encrypting `CandidateDocument` bytes into `EmployeeDocument` requires HR upload or a dedicated background migration if HR wants resumes mirrored in the Employee Vault tab.
3. **Single-Node SQLite:** Suitable for controlled pilot; migrate to PostgreSQL for multi-worker concurrency.

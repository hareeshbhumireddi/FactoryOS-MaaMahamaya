# KNOWN LIMITATIONS & FUTURE ROADMAP
**Product:** FactoryOS AI — Maa Mahamaya  
**Document Purpose:** Honest disclosure of synthetic vs. live hardware dependencies  

---

## 1. Disclosed Technical Limitations

1. **Biometric Attendance Integration:**
   - *Current Implementation:* The employee portal (`/app/portal`) features a responsive biometric punch clock widget with daily hours and overtime calculation.
   - *Limitation:* Attendance entries are recorded via web interactions or demo scripts. Physical RFID or fingerprint turnstile hardware integration at factory gates is not yet connected.

2. **Industrial Machinery Telemetry:**
   - *Current Implementation:* Machine fleet status, running hours, breakdown logs, and MTTR/MTBF metrics operate against database records with realistic synthetic data.
   - *Limitation:* The software does not currently read real-time IoT vibrations or temperature sensors directly from PLC/SCADA controllers.

3. **Transactional Email Gateway:**
   - *Current Implementation:* Single-use employee activation invitation links are generated and displayed on screen in the HR console for rapid demonstration.
   - *Limitation:* Requires live SMTP gateway (AWS SES, Resend, or SendGrid) to deliver invitation tokens directly to employee inboxes.

4. **ESLint Technical Debt:**
   - *Current Implementation:* Static TypeScript compilation passes with zero errors (`tsc --noEmit` exit code 0).
   - *Limitation:* 164 ESLint warnings/errors persist from inherited explicit `any` typings and React 19 `useEffect` lint rules. All are functionally benign.

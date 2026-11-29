# PRODUCTION DEPLOYMENT CHECKLIST & ENVIRONMENT READINESS
**Product:** FactoryOS AI — Maa Mahamaya  
**Target Environment:** Cloud Production (e.g. AWS / Vercel / Railway / Google Cloud)  
**Status:** 88% Ready (Pending Physical Factory Edge Integrations)  

---

## 1. Readiness Classification

| Architecture Component | Status | Current Delivery State | Production Requirement |
| :--- | :---: | :--- | :--- |
| **Relational Database** | Ready | SQLite (Local Dev) / PostgreSQL Prisma Schema | Connect managed PostgreSQL database URL (Neon/Supabase/RDS) in `.env` |
| **Database Migrations** | Ready | 3 migrations applied cleanly (`prisma/migrations`) | Execute `npx prisma migrate deploy` on production start |
| **JWT Session Security** | Ready | HS256 JWT tokens issued inside HTTPOnly, SameSite cookies | Supply 64-character cryptographically random `JWT_SECRET` in `.env` |
| **Password Hashing** | Ready | bcryptjs with 10 cryptographic salt rounds | Active in production codebase |
| **Role-Based Access Control** | Ready | Server-side API checks & middleware route redirects | Active across all 6 roles |
| **Production Build** | Ready | Clean Webpack production compilation (57 routes) | Standard Dockerfile or `npm run build` |
| **Physical Biometrics** | Pending Hardware | Web-based manual/demo punch clock widget | Integration with plant optical biometric turnstiles via Webhook/API |
| **Machine Telemetry** | Pending Hardware | Software status logging & breakdown ticket dispatch | Connection to OPC-UA / SCADA / PLC edge hardware collectors |
| **Outgoing Email Delivery** | Pending SMTP | On-screen invitation tokens and demo links | Supply SMTP credentials (AWS SES / SendGrid) in production `.env` |
| **File Storage & Backups** | Pending S3 | Local asset storage in `public/` | Configure AWS S3 or Cloudflare R2 bucket for resume & invoice attachments |

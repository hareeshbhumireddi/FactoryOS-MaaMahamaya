# FactoryOS AI — Production Deployment Guide

## 1. Prerequisites
- Node.js 20+ or 24 LTS
- PostgreSQL 15+ database instance
- Reverse proxy (NGINX / Caddy / Cloudflare) with SSL/TLS

## 2. Environment Configuration (`.env.production`)
```env
DATABASE_URL="postgresql://factoryos_user:strongpassword@localhost:5432/factoryos_prod"
JWT_SECRET="production-secure-random-32-character-secret"
NODE_ENV="production"
NEXT_PUBLIC_APP_NAME="FactoryOS AI — Maa Mahamaya Enterprise Management System"
NEXT_PUBLIC_COMPANY_NAME="Maa Mahamaya"
```

## 3. Build & Run Steps
```powershell
npm install --frozen-lockfile
npx prisma generate
npx prisma migrate deploy
npm run build
npm run start -- -p 3000
```
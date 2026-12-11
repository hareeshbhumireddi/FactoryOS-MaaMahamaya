# Complaint System Architecture Report
**Project:** FactoryOS – Maa Maha Maya Industries Limited (Mangal TMT)

## Overview
The Complaints & Grievance Management Module is integrated into the existing FactoryOS Next.js 16 + Prisma + SQLite application. It supports two primary complaint types:
- **Staff Complaints (`STAFF`)**: Raised by employees via the Employee Portal or recorded by HR/Managers, with employee identity derived server-side from the authenticated session.
- **Village & Community Complaints (`VILLAGE`)**: Recorded by authorized administrative, management, and community-relations personnel for surrounding villages (mandal, district, village name, recording channel, and recorded date/time).

## Core Components
- **Domain & RBAC Library**: `src/lib/complaints.ts`
- **API Endpoints**:
  - `GET/POST /api/v1/complaints` (`src/app/api/v1/complaints/route.ts`)
  - `GET/PATCH/DELETE /api/v1/complaints/[id]` (`src/app/api/v1/complaints/[id]/route.ts`)
  - `POST /api/v1/complaints/[id]/attachments` (`src/app/api/v1/complaints/[id]/attachments/route.ts`)
  - `GET /api/v1/complaints/[id]/attachments/[attachmentId]` (`src/app/api/v1/complaints/[id]/attachments/[attachmentId]/route.ts`)
- **UI Pages**:
  - `src/app/app/complaints/page.tsx` (Dashboard, Staff & Village listing, Registration modal, CSV export)
  - `src/app/app/complaints/[id]/page.tsx` (Details, Timeline, Attachments, Comments, Assignment & Resolution)
  - `src/app/complaints/page.tsx` (Public grievance submission portal)
  - `src/components/sidebar.tsx` (Role-based navigation)

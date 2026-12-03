# Attendance Geofence Implementation Report

**Date:** 2026-12-01  
**Scope:** Strict `50–100m` Workplace Geofence (`Default: 100m`, `STRICT_REJECT`)

## Implementation Summary
1. **Site Configuration (`src/app/api/v1/sites/route.ts`, `src/components/hrms/SiteLocationManager.tsx`):**
   - Tightened server-side `geofenceRadiusMeters` validation on `POST` and `PATCH` to **`50 <= radius <= 100`** (default **`100`** metres) and default `outsideGeofencePolicy` to **`STRICT_REJECT`**.
   - Updated `SITE-MAIN` in `prisma/dev.db` to `geofenceRadiusMeters: 100`, `outsideGeofencePolicy: 'STRICT_REJECT'`.
   - Updated `SiteLocationManager.tsx` UI input bounds (`min={50}`, `max={100}`, default `100`, quick toggle `50m/100m`).
2. **Server-Side Enforcement (`src/app/api/v1/attendance/route.ts`, `src/lib/geofence.ts`):**
   - Both Clock-In (`evaluateCheckInSecurity`) and Clock-Out (`evaluateCheckOutSecurity`) independently validate coordinates, reject `(0, 0)` Null Island, reject invalid/missing/inaccurate GPS, and reject outside-radius punches with HTTP `403` under `STRICT_REJECT` while logging `AttendanceAuditLog`.
3. **Honest Limitation:** Browser GPS coordinates are client-reported and can be spoofed; GPS geofencing is combined with server-side site assignment, shift windows, and optional/required Site QR verification (`SEC-07`).

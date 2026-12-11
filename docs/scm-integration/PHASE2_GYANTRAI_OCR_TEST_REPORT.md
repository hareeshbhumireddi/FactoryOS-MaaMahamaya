# Phase 2 — GyantrAI OCR Test Report

**Date:** 2026-12-11  
**Branch:** `feature/gyantrai-scm-integration`

---

## 1. Static Validation

- `npx prisma validate`: Executed (see final summary for exact exit code).
- `npx tsc --noEmit`: Executed (see final summary for exact exit code).

## 2. Live End-to-End GyantrAI Service Note

- Live end-to-end PDF extraction against a running GyantrAI FastAPI instance requires `GYANTRAI_API_URL`, `GYANTRAI_SERVICE_EMAIL`, and `GYANTRAI_SERVICE_PASSWORD` to be configured in `.env` with a running GyantrAI server on `http://127.0.0.1:8000`.
- Until those credentials are populated in `.env`, FactoryOS safely returns `unavailable` from `gyantrai-client.ts` and falls back to its existing extraction path without crashing.

# Development Workflow
1. `qa-engineer` discovers defect → logs structured ticket in `BUG_TRACKER.md`.
2. `project-manager` triages, deduplicates, sets priority & acceptance criteria → assigns to `software-developer`.
3. `software-developer` inspects code, fixes root cause, runs `npx tsc --noEmit` & unit/API tests → marks `READY_FOR_QA`.
4. `qa-engineer` independently reproduces & verifies fix → `VERIFIED` (or `QA_FAILED`).
5. `project-manager` reviews evidence & marks `CLOSED`.

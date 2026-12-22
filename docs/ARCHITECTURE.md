# CivicTrack India — Architecture Overview

CivicTrack India runs as a **unified Vite + Express Node.js service** (`server.ts`):
- **Frontend (`src/`):** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Leaflet GIS + lazy-loaded Three.js (`IndianHeritageScene`).
- **Authentication:** Firebase Authentication (Email/Password + Google) with server-side `verifyIdToken` (`server/authMiddleware.ts`) and Firestore-backed RBAC (`server/middleware/accountGuard.ts`).
- **Database & Rules:** Cloud Firestore (`firestore.rules`, `firestore.indexes.json`) with client reads/scoped updates and Admin SDK backend mutations for complaint creation, private drafts, SLA policies/escalations, notification dispatch, and report exports.
- **Background Jobs:** Periodic SLA escalation evaluator in `server.ts` + external cron endpoint `POST /api/sla/evaluate` protected by `SLA_CRON_SECRET` and Firestore distributed lease (`sla_job_runs/active_lock`).

See [`docs/PROJECT_STRUCTURE.md`](PROJECT_STRUCTURE.md) for the complete directory breakdown.

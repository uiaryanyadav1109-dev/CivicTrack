# CivicTrack India — API Inventory

All routes are mounted under `/api` and `/api/v1` in `server/app.ts`.

| Method | Route | Auth / Role | Purpose |
|---|---|---|---|
| `GET` | `/health`, `/openapi.json`, `/docs` | Public | Health check (diagnostics stripped in prod), OpenAPI 3.1 spec, API docs |
| `GET` | `/auth/me` | `requireAuth` | Verified session & role summary |
| `GET/PUT` | `/settings`, `/settings/preferences` | `requireAuth`, `requireActiveAccount` | User settings & appearance preferences |
| `POST` | `/uploads/image` | `requireAuth`, `requireVerifiedEmail`, `requireActiveAccount` | Magic-byte validated & EXIF-scrubbed image upload |
| `GET` | `/uploads/:filename` | Public (`mapReadRateLimiter`) | Safe image retrieval (disk → Storage → `uploaded_media`) |
| `DELETE` | `/uploads/:filename` | `requireAuth`, `requireVerifiedEmail`, owner/admin | Delete uploaded image |
| `POST` | `/issues`, `/issues/validate` | `requireAuth`, `requireVerifiedEmail`, `requireActiveAccount` | Server-mediated complaint submission & pre-validation |
| `POST/GET/PATCH/DELETE` | `/issues/drafts*` | `requireAuth`, `requireVerifiedEmail`, owner | Private cloud draft lifecycle |
| `GET/POST` | `/issues/:id/timeline*` | `requireAuth`, `requireActiveAccount` (RBAC) | Paginated timeline & transactional status transitions |
| `GET/POST` | `/issues/:id/resolution` | `requireAuth`, `authority`/`admin` | Resolution submission with required evidence |
| `POST` | `/issues/:id/verify-resolution` | `requireAuth`, citizen owner | Citizen confirm (`Closed`) or dispute (`Reopened`) |
| `GET` | `/field-officer/tasks` | `requireAuth`, `authority`/`admin` | Nearest-neighbor field route |
| `GET/POST` | `/sla/*` | `requireAuth`, `authority`/`admin` / cron secret | SLA policies, dashboard metrics & escalation evaluation |
| `GET/POST/DELETE` | `/reports/*` | `requireAuth`, role-scoped | PDF/CSV/XLSX generation & export jobs |
| `GET/POST/PATCH/DELETE` | `/notifications*` | `requireAuth`, owner | Notification centre, SSE stream & preferences |
| `GET/POST` | `/ai/*`, `/help/ask` | `requireAuth` / rate-limited | Advisory Gemini AI + optional fail-open Geniffy |
| `GET` | `/map/*`, `/analytics/*` | Public (`public`) / RBAC (`authority`, `admin`) | Spatial queries, Nominatim proxy, PII-stripped analytics |

# CivicTrack — Smart Public Issue Reporting & Resolution Platform

**Tagline:** Report. Track. Resolve.

CivicTrack connects citizens, municipal authorities, and platform administrators to report, triage, map, manage, and verify resolution of public infrastructure issues.

---

## 1. Architecture Overview & Decision

The project is provisioned around **Firebase Authentication + Cloud Firestore** (`firebase-applet-config.json`), paired with a **Node.js + Express (`server.ts`)** backend gateway:

- **Coherent Single-Database Architecture**: Rather than introducing a secondary PostgreSQL database alongside the provisioned Firestore database, all persistent entities (`users`, `users/{uid}/private`, `admins`, `authorities`, `departments`, `categories`, `issues`, `history`, `comments`, `supporters`, `issue_assignments`, `inspections`, `internal_notes`, `escalations`, `notifications`, `audit_logs`, `platform_settings`) live in Cloud Firestore and are enforced via hardened `firestore.rules`.
- **Protected Express Backend (`server.ts`)**:
  - Verifies Firebase ID tokens via `firebase-admin/auth` (`verifyIdToken`) on all protected routes.
  - Exposes server-side Gemini API endpoints (`/api/ai/categorize`, `/api/ai/analyze`, `/api/ai/similar`, `/api/ai/insights`) using `@google/genai` (`ai.interactions.create`, `gemini-4-hydrogen`) so `GEMINI_API_KEY` never leaves the server.
  - Enforces authority department isolation, officer vs. department-head permissions, priority override justifications, and admin governance validation across `/api/authority/*` and `/api/admin/*`.
  - Validates uploaded photographs via binary magic-byte inspection (`POST /api/uploads/image`) and serves them safely from `/api/uploads/:filename`.
  - Publishes OpenAPI 3.1 documentation at `/api/docs` and `/api/openapi.json`.

---

## 2. Database ER Diagram

```mermaid
erDiagram
    USERS ||--|| USER_PRIVATE_INFO : isolates_pii
    USERS ||--o{ ISSUES : reports
    CATEGORIES ||--o{ ISSUES : classifies
    DEPARTMENTS ||--o{ AUTHORITIES : employs
    DEPARTMENTS ||--o{ ISSUES : assigned_to
    ISSUES ||--o{ ISSUE_HISTORY : tracks
    ISSUES ||--o{ ISSUE_COMMENTS : discusses
    ISSUES ||--o{ ISSUE_SUPPORTERS : endorsed_by
    ISSUES ||--o{ ISSUE_ASSIGNMENTS : delegates
    ISSUES ||--o{ INSPECTIONS : field_verified
    ISSUES ||--o{ INTERNAL_NOTES : private_coordination
    ISSUES ||--o{ ESCALATIONS : sla_alerts
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ AUDIT_LOGS : records
```

---

## 3. Environment Setup

1. Copy `.env.example` to `.env` if running locally outside AI Studio:
   - `GEMINI_API_KEY`: Server-side Gemini API key (configured via Settings > Secrets in AI Studio).
   - `APP_URL`: Public application origin used for CORS allowlisting and OpenAPI server metadata.
2. Firebase client configuration is stored in `firebase-applet-config.json` (with explicit `firestoreDatabaseId`).
3. To enable Email/Password registration alongside Google Sign-In, enable **Email/Password** in Firebase Console (`Authentication > Sign-in method`).

---

## 4. API Endpoints

- `GET /api/health` — Backend health, Firebase project ID, and Gemini availability
- `GET /api/docs` & `GET /api/openapi.json` — Interactive OpenAPI 3.1 documentation
- `GET /api/auth/me` — Verify Firebase Bearer ID token and return caller claims
- `POST /api/uploads/image` — Authenticated multipart image upload with magic-byte verification (JPEG/PNG/WebP, max 5 MB)
- `GET /api/map/issues`, `/api/map/issues/bounds`, `/api/map/issues/nearby` — Spatial filtering, bounding-box, radius, and Public/Authority Mode map queries
- `GET /api/map/areas/summary` & `/api/map/heatmap` — Ward/area aggregation (with reporting-bias notice) and heatmap density cells
- `GET /api/map/geocode` & `/api/map/reverse` — Cached, rate-limited OpenStreetMap Nominatim geocoding proxy
- `POST /api/ai/categorize` — Explainable category recommendation with confidence & manual-review flag
- `POST /api/ai/analyze` — Category, severity rationale, summary, and hybrid geospatial + semantic duplicate scan
- `POST /api/ai/similar` — Hybrid geospatial + Gemini duplicate candidate detection
- `POST /api/ai/priority` & `/api/ai/summarize` — Explainable urgency recommendation & neutral issue digest
- `POST /api/ai/insights` & `/api/ai/assistant` — Authority/Admin recurring cluster alerts and department-scoped operational AI assistant
- `GET /api/authority/workspace` — Department-scoped operational summary, SLA metrics, and deadlines
- `POST /api/authority/issues/:id/assign` — Department-head/admin officer assignment validation
- `POST /api/authority/issues/:id/status` & `resolve` — Status transition, mandatory priority override reason, and resolution evidence checks
- `POST /api/authority/issues/:id/inspect`, `notes`, `escalate` — Field inspection recording (never auto-resolves), private internal notes, and SLA escalations
- `POST /api/admin/departments/validate` & `PUT /api/admin/settings/validate` — Admin department lifecycle and global SLA threshold validation

---

## 5. Phase 6 & 7 AI, Geospatial & Authority Safeguards

- **Advisory AI Governance**: All AI predictions are persisted separately (`ai_analyses`, `duplicate_candidates`, `ai_priority_recommendations`, `recurring_issue_insights`) and never overwrite official human decisions or citizen selections silently. Priority overrides require an explicit written reason.
- **Prompt Injection & PII Hardening**: Untrusted citizen text is scrubbed of email/phone patterns and enclosed in XML boundaries before reaching Gemini; outputs are validated with `zod`.
- **Department Isolation & Role Separation**: Officers (`officer`) and department heads (`department_head`) are scoped strictly to their assigned department in both Firestore security rules and Express guards; `internal_notes` are hidden from citizens and public payloads; field inspections require observations and never resolve an issue directly.
- **Map Privacy & Tile Usage**: Public map payloads omit `citizenId` and reporter private data; tile providers are configurable via `VITE_MAP_TILE_URL` and `VITE_MAP_TILE_ATTRIBUTION`.

---

## 6. Running & Testing

```bash
# Start development server (Express + Vite on port 3000)
npm run dev

# Build production bundle
npm run build

# Typecheck
npm run lint

# Run full unit & security contract test suite
npx --yes tsx --test src/utils/civicLogic.test.ts src/utils/geoLogic.test.ts src/utils/authorityLogic.test.ts server/validation.test.ts server/geoSpatial.test.ts server/geminiService.test.ts server/authorityOps.test.ts firestore.rules.test.ts

# Lint Firestore security rules
npx eslint firestore.rules
```


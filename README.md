# CivicTrack India — Smart Public Issue Reporting & Resolution Platform

**Tagline:** Report. Track. Resolve.

CivicTrack India connects citizens, field officers, department heads, and municipal administrators across India to report, geocode, map, assign, inspect, and verify resolution of public infrastructure issues.

---

## 1. Architecture Overview

CivicTrack India runs on a unified **React 19 + TypeScript + Vite SPA** paired with a **modular Node.js + Express (`server.ts` / `server/app.ts`)** backend gateway and **Firebase Authentication + Cloud Firestore** (`firebase-applet-config.json`):

- **Coherent Single-Database Persistence (Cloud Firestore)**: All persistent entities (`users`, `users/{uid}/private`, `admins`, `authorities`, `departments`, `categories`, `issues`, `history`, `comments`, `supporters`, `issue_assignments`, `inspections`, `internal_notes`, `escalations`, `notifications`, `notification_preferences`, `audit_logs`, `platform_settings`) live in Cloud Firestore and are governed by `firestore.rules`.
- **Modular Express Backend (`server/app.ts`, `server/routes/*`, `server/services/*`, `server/middleware/*`)**:
  - Dual mounted at both `/api` and `/api/v1`.
  - Verifies Firebase ID tokens (`verifyIdToken`) via `authMiddleware.ts` and active-account / role guards via `middleware/accountGuard.ts`.
  - Processes and sanitizes uploaded images via `services/mediaService.ts` (magic-byte inspection + binary EXIF/XMP/comment stripping for JPEG, PNG, and WebP + ownership-gated `DELETE /api/uploads/:filename`).
  - Serves cached, TTL-bounded Gemini AI assistance (`routes/aiRoutes.ts`, `services/aiCache.ts`) using `@google/genai` (`ai.interactions.create`) for issue categorization, priority recommendations, complaint writing assistance/translation (English/Hindi), duplicate scanning, department routing recommendations, civic help Q&A, and authority briefings.
  - Streams live real-time notifications via opaque single-use 60-second SSE tickets (`POST /api/notifications/stream-token` + `GET /api/notifications/stream`) alongside Firestore `onSnapshot` listeners.
  - Publishes OpenAPI 3.1 specifications at `/api/docs` and `/api/openapi.json`.
- **Theme System, Accessibility & Multi-Basemap GIS**:
  - Supports **Light / Dark / System** dual themes plus high-contrast, large-text, and reduced-motion accessibility toggles persisted locally (`ThemePreferencesContext`).
  - Interactive Leaflet GIS (`CivicMap.tsx`, `InteractiveMapPage.tsx`) provides **Street (OSM)**, **Minimal Light**, **Dark Operational**, **Terrain**, and **Satellite** basemaps, viewport bounds synchronization, grid clustering, weighted heatmap overlays, click-to-report pin handoff (`/report?lat=...&lng=...&source=map_pin`), India State/UT filtering, and **Nearest-Neighbor Field Dispatch Routing** for field officers.

---

## 2. Database ER Diagram

```mermaid
erDiagram
    USERS ||--|| USER_PRIVATE_INFO : isolates_pii
    USERS ||--|| NOTIFICATION_PREFERENCES : configures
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

## 3. Environment & Firebase Setup

1. Copy `.env.example` to `.env` or `.env.local` if running locally:
   - `GEMINI_API_KEY`: Server-side Gemini API key (configured via Secrets in production).
   - `APP_URL`: Public application origin used for CORS allowlisting and OpenAPI server metadata.
   - `VITE_MAPTILER_KEY` (optional): MapTiler API key appended programmatically in `src/utils/mapConfig.ts` for Light (`streets-v2`), Dark (`dataviz-dark`), Terrain (`topo-v2`), and Satellite (`satellite-v2`) / Hybrid (`hybrid`) basemaps. When omitted or left as the placeholder, the map automatically falls back to OpenStreetMap, CartoDB, OpenTopoMap, and Esri World Imagery.
   - `VITE_MAP_*_TILE_URL` & `VITE_MAP_TILE_ATTRIBUTION` (optional): Override default tile endpoints and attribution.
   - **Security Note:** All `VITE_*` variables are embedded into the public frontend bundle—never place backend secrets in `VITE_*` variables, and always restrict your `VITE_MAPTILER_KEY` to authorized origins in MapTiler Cloud. Never commit `.env` or `.env.local` (both are ignored by `.gitignore`).
2. Copy `firebase-applet-config.example.json` to `firebase-applet-config.json` and fill in your Firebase Web App config (with explicit `"firestoreDatabaseId": "(default)"`). `firebase-applet-config.json` is ignored by `.gitignore` so project credentials stay local.
3. Ensure **Email/Password** and **Google** Sign-In providers are enabled in Firebase Console (`Authentication > Sign-in method`) and add your local/production domain under **Authorised domains**.
4. Deploy Firestore security rules & indexes (`firebase.json` / `.firebaserc`):
   ```bash
   firebase login
   firebase deploy --only firestore
   ```
5. **Production Hosting Note:** Because CivicTrack includes a Node.js + Express backend (`server.ts` `/api/*`), static-only Firebase Hosting alone cannot serve API routes. Deploy the full-stack app using **Firebase App Hosting / Cloud Run** (Blaze plan) or a Node host like **Render / Railway** paired with Firebase Spark (Auth + Firestore).

---

## 4. API Endpoints (Mounted under `/api` and `/api/v1`)

- `GET /api/health` — Service health, Firebase project ID, and non-secret capability flags
- `GET /api/docs` & `GET /api/openapi.json` — OpenAPI 3.1 interactive documentation & schema
- `GET /api/auth/me` — Verify Firebase Bearer ID token and resolve active role claims
- `POST /api/uploads/image` & `DELETE /api/uploads/:filename` — Authenticated magic-byte image validation, binary EXIF/XMP scrubbing (`JPEG`/`PNG`/`WebP`, max 5 MB), and owner/admin deletion
- `GET /api/uploads/:filename` — Sandboxed `nosniff` image delivery
- `GET /api/map/issues`, `/api/map/issues/bounds`, `/api/map/issues/nearby` — Spatial filtering, bounding-box, radius, GeoJSON export (`format=geojson`), and Public/Authority Mode map queries
- `GET /api/map/boundaries`, `/api/map/areas/summary`, `/api/map/heatmap`, `/api/map/photo-evidence` — India State/UT centroids, ward/area aggregation, density heatmap cells, and authority photo-evidence feed
- `GET /api/map/geocode` & `/api/map/reverse` — Cached, sequential rate-limited OpenStreetMap Nominatim India geocoding proxy
- `POST /api/issues/validate` & `POST /api/issues/:id/recommend-department` — Complaint draft validation and Gemini AI municipal department routing recommendation
- `GET /api/field-officer/tasks` — Department-scoped active tasks and greedy nearest-neighbor inspection route
- `POST /api/ai/categorize`, `/api/ai/analyze`, `/api/ai/similar`, `/api/ai/priority`, `/api/ai/summarize`, `/api/ai/assist-writing` — Authenticated advisory Gemini AI triage & bilingual drafting
- `POST /api/ai/insights`, `/api/ai/assistant`, `POST /api/help/ask` — Authority operational briefings, department-scoped assistant, and public workflow Q&A
- `GET /api/authority/workspace` & `POST /api/authority/issues/:id/{assign,status,inspect,notes,escalate,resolve}` — Authority SLA metrics, inspection logs, internal coordination notes, escalations, and evidence-backed resolutions
- `POST /api/admin/departments/validate` & `PUT /api/admin/settings/validate` — Admin ULB department lifecycle & global SLA threshold validation
- `GET /api/analytics/{public,trends,admin,departments,officers,export}` & `POST /api/analytics/{ai-summary,cache/invalidate}` — Role-scoped KPI analytics, recurring pattern detection, CSV/JSON export, and cache control
- `POST /api/notifications/stream-token`, `GET /api/notifications/stream`, `GET /api/notifications/summary`, `GET|PUT /api/notifications/preferences`, `POST /api/notifications/notify-sync` — Single-use SSE notification stream and preference sync

---

## 5. Running & Verification

```bash
# Start development server (Express + Vite on port 3000)
npm run dev

# Build production bundle
npm run build

# Start production server
npm run start

# TypeScript / ESLint validation
npm run lint

# Run complete unit, media scrubbing, HTTP API integration, security, and Firestore rules tests
npx --yes tsx --test src/utils/*.test.ts server/*.test.ts firestore.rules.test.ts
```

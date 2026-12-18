# CivicTrack — Smart Public Issue Reporting & Resolution Platform

**Tagline:** Report. Track. Resolve.

CivicTrack connects citizens, municipal authorities, and platform administrators to report, triage, map, manage, and verify resolution of public infrastructure issues.

---

## 1. Architecture Overview & Decision

The project is provisioned around **Firebase Authentication + Cloud Firestore** (`firebase-applet-config.json`), paired with a **Node.js + Express (`server.ts`)** backend gateway:

- **Coherent Single-Database Architecture**: Rather than introducing a secondary PostgreSQL database alongside the provisioned Firestore database, all persistent entities (`users`, `users/{uid}/private`, `admins`, `authorities`, `departments`, `categories`, `issues`, `history`, `comments`, `supporters`, `notifications`, `audit_logs`) live in Cloud Firestore and are enforced via hardened Eight-Pillar `firestore.rules`.
- **Protected Express Backend (`server.ts`)**:
  - Verifies Firebase ID tokens via `firebase-admin/auth` (`verifyIdToken`) on all protected routes.
  - Exposes server-side Gemini API endpoints (`/api/ai/categorize`, `/api/ai/analyze`, `/api/ai/similar`, `/api/ai/insights`) using `@google/genai` (`ai.interactions.create`, `gemini-4-hydrogen`) so `GEMINI_API_KEY` never leaves the server.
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
- `POST /api/ai/categorize` — Explainable category recommendation
- `POST /api/ai/analyze` — Category, severity rationale, summary, and duplicate scan
- `POST /api/ai/similar` — Duplicate/similar issue detection
- `POST /api/ai/insights` — Authority/Admin operational summary of recurring patterns

---

## 5. Running & Testing

```bash
# Start development server (Express + Vite on port 3000)
npm run dev

# Build production bundle
npm run build

# Typecheck
npm run lint

# Run unit & security contract tests
npx --yes tsx --test src/utils/civicLogic.test.ts server/validation.test.ts firestore.rules.test.ts

# Lint Firestore security rules
npx eslint firestore.rules
```

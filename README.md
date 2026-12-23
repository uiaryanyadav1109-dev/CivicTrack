<div align="center">
  <img src="public/branding/logo-primary.svg" alt="CivicTrack India Logo" width="240" />
  <h1>CivicTrack India</h1>
  <p><strong>Report. Track. Resolve.</strong></p>
  <p>
    An India-focused civic issue reporting, transparent municipal tracking, and resolution-verification platform built with React 19, TypeScript, Express, Cloud Firestore, Leaflet GIS, Google Gemini AI, and optional Geniffy contextual memory.
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.x%2F7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Express-4.21-000000?style=flat-square&logo=express&logoColor=white" alt="Express" />
    <img src="https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-FFCA28?style=flat-square&logo=firebase&logoColor=black" alt="Firebase" />
    <img src="https://img.shields.io/badge/Leaflet-GIS-199900?style=flat-square&logo=leaflet&logoColor=white" alt="Leaflet" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  </p>
</div>

---

## Table of Contents

- [Overview](#overview)
- [Problem Statement & Solution](#problem-statement--solution)
- [Key Features & Implementation Status](#key-features--implementation-status)
- [Geniffy (Gennify) Integration & Acknowledgement](#geniffy-gennify-integration--acknowledgement)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Application Workflows & Complaint Lifecycle](#application-workflows--complaint-lifecycle)
- [Role & Permission Matrix](#role--permission-matrix)
- [Project Structure](#project-structure)
- [Installation & Local Development](#installation--local-development)
- [Environment Variables](#environment-variables)
- [Database, Demo Data & Seeding](#database-demo-data--seeding)
- [Maps & Geographic Coverage](#maps--geographic-coverage)
- [AI Capabilities (Advisory)](#ai-capabilities-advisory)
- [Design System, Animations & Walkthroughs](#design-system-animations--walkthroughs)
- [Images, Assets & Attribution](#images-assets--attribution)
- [Security & Privacy](#security--privacy)
- [Testing & Quality Assurance](#testing--quality-assurance)
- [Deployment](#deployment)
- [Roadmap](#roadmap)
- [Contributing & Acknowledgements](#contributing--acknowledgements)

---

## Overview

**CivicTrack India** helps citizens report neighborhood civic issues (potholes, broken streetlights, drainage waterlogging, waste accumulation, water leaks, and damaged public infrastructure), track progress through a 15-stage lifecycle, and verify completed municipal work with before-and-after photo evidence.

> **Scope & Accuracy Notice:** CivicTrack India is an India-focused civic-tech platform. Automated routing and authority workflows operate where verified organization, department, and jurisdiction data are configured in the platform. CivicTrack India does **not** claim official government affiliation or nationwide municipal integration.

---

## Problem Statement & Solution

### Challenges Addressed
- Fragmented civic issue reporting without structured ward, PIN code, or photo evidence.
- Lack of transparent progress timelines or accountability once a grievance is filed.
- No citizen verification loop to confirm whether a repair was actually completed.
- Exposure of personal phone numbers or residential addresses on public maps.

### How CivicTrack India Solves This
1. **Authenticated 5-Step Reporting (`/report`):** Signed-in, email-verified citizens submit geo-tagged reports with EXIF-scrubbed photos, Indian State/UT/District/ULB/PIN metadata, and optional voice or AI writing assistance.
2. **Verified Routing & Department Isolation:** Complaints route automatically when verified organization/PIN/category rules match, or enter `Awaiting Authority Routing` for administrative review.
3. **Field Inspection & Evidence:** Assigned field officers log site check-ins, inspection notes, and before-and-after repair photographs.
4. **Citizen Confirmation & Appeals:** Citizens inspect after-repair photos on `/issues/:id` to confirm (`Verified`), reopen, or submit an appeal.
5. **DPDP-Aligned Privacy Isolation:** Personal email, `+91` mobile, and residential addresses are isolated under `users/{uid}/private/{docId}` and stripped from `/map` and `/transparency`.

---

## Key Features & Implementation Status

| Area | Capabilities | Status |
| :--- | :--- | :--- |
| **Citizen Workflows** | Role-selected signup, server-mediated complaint submission (`POST /api/issues`) & private cloud drafts (`/api/issues/drafts`), tracking (`CT-YYYY-XXXXXX`), offline browser drafts, printable PDF receipts, before/after confirmation & appeals | **Implemented** |
| **Authority & Field Ops** | Authority dashboard (`/authority/dashboard`), field-officer route queue (`/field-officer/dashboard`), department-head oversight (`/department/dashboard`), SLA dashboard & automatic Level 1–3 escalations (`/authority/sla`, `/admin/sla`) | **Implemented** |
| **Platform Admin** | Governance console (`/admin/dashboard`), organization verification, department/routing configuration, versioned SLA policy management, immutable audit logs, moderation review | **Implemented** |
| **Profile & Settings** | 11-section settings workspace (`/profile`, `/settings`) with Canvas avatar cropper, session management, data export (JSON/CSV), and `/account/delete` | **Implemented** |
| **Multilingual & A11y** | English, Hindi (`हिन्दी`), and Bengali (`বাংলা`) UI, Simple Language mode, TTS read-aloud, voice dictation (browser-dependent), high contrast, reduced motion | **Implemented** |
| **Onboarding & Help** | 6 role/visitor spotlight tours, Pause/Resume, Knowledge Checkpoints, interactive lifecycle timeline, dashboard checklists, searchable `/help` Learning Hub | **Implemented** |
| **AI & Memory** | Gemini AI triage, writing assist, duplicate hints, insights; Geniffy contextual memory recall (`GENIFFY_API_KEY`) | **Requires External API Keys** |
| **Transactional Email** | Branded HTML/text lifecycle email templates (`server/services/authEmailTemplates.ts`) via Resend or SendGrid | **Requires External API Key** |
| **MapTiler High-DPI** | Enhanced MapTiler raster styles (falls back cleanly to OSM, CARTO, OpenTopoMap, Esri without key) | **Optional External Key** |
| **SMS OTP / WhatsApp** | Phone OTP verification and WhatsApp notifications | **Not Configured (No SMS/WhatsApp provider)** |

---

## Geniffy (Gennify) Integration & Acknowledgement

CivicTrack India directly integrates the **`geniffy`** SDK (`"geniffy": "^0.9.0"` in [package.json](package.json)) on the backend as an **optional, fail-open contextual memory layer** for AI workflows.

- **Integration Module:** [server/services/geniffyService.ts](server/services/geniffyService.ts) (`isGeniffyConfigured`, `fetchGeniffyBriefing`, `recordGeniffyInteraction`) using `process.env.GENIFFY_API_KEY`.
- **Connected Endpoints ([server/routes/aiRoutes.ts](server/routes/aiRoutes.ts)):**
  - `POST /api/ai/assistant` (Authority operational assistant)
  - `POST /api/ai/insights` (Executive & department AI briefings)
  - `POST /api/ai/assist-writing` (Citizen complaint drafting & translation assist)
  - `POST /api/ai/analyze` (Advisory issue triage & category/priority rationale)
  - `POST /api/help/ask` (Civic Help Q&A assistant)
- **Diagnostics:** Non-secret availability is exposed via `GET /api/health` ([server/routes/healthRoutes.ts](server/routes/healthRoutes.ts)) and `GET /api/settings/connected-services` ([server/services/settingsService.ts](server/services/settingsService.ts)).
- **Independent Operation:** All core CivicTrack features (reporting, routing, maps, dashboards, RBAC, and even Gemini AI itself) operate independently if `GENIFFY_API_KEY` is omitted, because `fetchGeniffyBriefing` fails open within 2.5 seconds.
- See [docs/GENIFFY_INTEGRATION.md](docs/GENIFFY_INTEGRATION.md) for technical details.

---

## Technology Stack

| Layer | Technologies Used (Verified from `package.json`) |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, React Router 7, Tailwind CSS v4, Lucide Icons (`lucide-react`) |
| **Backend** | Node.js, Express 4, `tsx`, Multer, Zod, `express-rate-limit`, CORS, `dotenv` |
| **Auth & Database** | Firebase Authentication, Cloud Firestore (`firestore.rules`, `firestore.indexes.json`), `firebase-admin` |
| **Maps & GIS** | Leaflet (`1.9.4`), `react-leaflet` (`5.0.0`), OpenStreetMap / CARTO / OpenTopoMap / Esri / MapTiler, Nominatim proxy |
| **AI & Memory** | `@google/genai` (`^2.4.0`), `geniffy` (`^0.9.0`) |
| **Testing & CI** | Node test runner (`tsx --test`), `tsc --noEmit`, `vite build`, GitHub Actions & Dependabot |

---

## System Architecture

```mermaid
flowchart LR
  User["Citizen / Field Officer / Dept Head / Admin"] --> SPA["React 19 + Vite SPA"]
  SPA -->|"Firebase Auth SDK"| Auth["Firebase Authentication"]
  SPA -->|"Firestore SDK + firestore.rules"| DB["Cloud Firestore"]
  SPA -->|"Bearer ID Token + JSON/Multipart"| API["Express Gateway (/api & /api/v1)"]
  API -->|"verifyIdToken & accountGuard"| Auth
  API -->|"Admin SDK (issues, drafts, SLA)"| DB
  API -->|"EXIF Scrubbing + Disk Storage"| Uploads["uploads/"]
  API -->|"Nominatim Proxy & Spatial Queries"| GIS["OSM / CARTO / Esri / MapTiler"]
  API -->|"Server-Side GEMINI_API_KEY"| AI["Google Gemini API"]
  AI <-->|"Optional Context Recall (GENIFFY_API_KEY)"| Geniffy["Geniffy Memory SDK"]
  API -->|"SSE Tickets + Firestore Listeners"| Notif["In-App Notifications"]
```

---

## Application Workflows & Complaint Lifecycle

```text
Submitted
  ├──▶ Awaiting Authority Routing ──▶ Under Review ──▶ Accepted ──▶ Assigned ──▶ In Progress
  │                                                                                │
  │                                    ┌─── Awaiting Citizen Information ◀─────────┤
  │                                    ├─── Unable to Resolve                      │
  │                                    ├─── Duplicate / Rejected                   ▼
  │                                    └─── Reopened ◀── Awaiting Citizen Confirmation ◀── Resolved
  │                                                            │
  └────────────────────────────────────────────────────────────┴──▶ Verified / Closed
```

- **Citizen:** Visit public landing → Sign up / Sign in (`/register`, `/login`) → Citizen Dashboard (`/citizen/dashboard`) → Report Issue (`/report`) → Track timeline (`/my-complaints`, `/issues/:id`) → Confirm or dispute resolution.
- **Authority / Department Head:** Organization onboarding & admin verification → Authority/Department Dashboard (`/authority/dashboard`, `/department/dashboard`) → Review & route complaints → Assign field staff → Monitor SLAs & analytics.
- **Field Officer:** Accept organization invitation → Field Dashboard (`/field-officer/dashboard`) → View assigned stops → Log inspection notes & before/after evidence → Submit for supervisor & citizen review.
- **Platform Administrator:** Internal provisioning (`admins/{uid}`) → Admin Console (`/admin/dashboard`) → Verify organizations, manage roles/departments/routing rules, inspect audit logs & moderation queues.

---

## Role & Permission Matrix

| Role | Self-Register? | Primary Workspace | Server & Rules Enforcement |
| :--- | :--- | :--- | :--- |
| **Citizen** (`citizen`) | Yes (`/register`) | `/citizen/dashboard` | Can create/verify own complaints; blocked from role/org self-elevation (`403` on `/api/auth/role-change-request` for privileged roles). |
| **Authority Officer** (`authority`) | Onboarding request only | `/authority/dashboard` | Requires active `/authorities/{uid}` + verified organization; scoped to department. |
| **Field Officer** (`field_officer`) | Invite only | `/field-officer/dashboard` | Requires email-bound organization invitation; restricted to assigned tasks & inspections. |
| **Department Head** (`department_head`) | Appointment only | `/department/dashboard` | Scoped department supervision, escalations, and appeals; cannot access platform-wide admin controls. |
| **Platform Admin** (`admin`) | **Never public** | `/admin/dashboard` | Provisioned via `/admins/{uid}` or verified bootstrap admin; governs orgs, SLAs, and audit logs. |

See [docs/USER_ROLES.md](docs/USER_ROLES.md) for the complete permission breakdown.

---

## Project Structure

```text
civictrack/
├── .github/                           # Dependabot & security CI workflow
├── docs/                              # GENIFFY_INTEGRATION.md, USER_ROLES.md, FIRESTORE_SECURITY_SPEC.md
├── public/
│   ├── assets/image-attributions.json # Verified image licensing & attribution manifest
│   ├── branding/                      # Brand SVG/PNG/ICO logos & favicons
│   ├── site.webmanifest               # PWA manifest
│   └── theme-init.js                  # Pre-render theme & density initializer
├── server/
│   ├── middleware/                    # accountGuard, rateLimiters, requestLogger, errorHandler
│   ├── routes/                        # health, auth, settings, media, map, ai, issue, sla, authority, analytics, notifications
│   ├── scripts/seedIndiaDemo.ts       # Production-guarded idempotent demo seed & cleanup CLI
│   ├── services/                      # adminFirestore, issueSubmissionService, slaEngineService, geniffyService, settingsService, mediaService, authEmailTemplates, abuseGuard, notificationService
│   ├── app.ts                         # Express app, CSP, CORS & API router mounting
│   ├── authMiddleware.ts              # Firebase Admin ID token verification
│   └── env.ts                         # Startup environment validation
├── src/
│   ├── assets/images/                 # Bundled India demonstration photography
│   ├── components/
│   │   ├── onboarding/                # WalkthroughOverlay, FirstVisitIntro, GettingStartedChecklist
│   │   ├── settings/                  # 11 modular settings sections + AvatarCropModal
│   │   └── ...                        # BrandLogo, CustomCursor, Navbar, DashboardLayout, PublicFooter, LanguageSwitcher, CivicImage, CivicEvidenceGallery, CategoryVisuals, MotionPrimitives, CivicMap, AnalyticsCharts, IssueSlaPanel
│   ├── context/                       # AuthContext, ThemePreferencesContext, LanguageContext, OnboardingContext, ToastContext
│   ├── data/onboardingTours.ts        # 6 role/visitor tours, EN/HI/BN UI labels, Learning Hub articles
│   ├── pages/                         # Landing, Auth, Dashboards, SlaDashboardPage, ReportsCentrePage, ReportIssue, IssueDetails, Map, Settings, Help, Transparency
│   ├── services/                      # apiClient, civicService
│   ├── utils/                         # civicLogic, slaLogic, motion, categoryVisuals, cursorLogic, indiaGeo, indiaDemoDataset, mapConfig, geoLogic, routingLogic, offlineDrafts
│   ├── App.tsx                        # Routes & ProtectedRoute guards
│   └── index.css                      # 6-theme CSS tokens (incl. Indian Tricolour), cursor & animations
├── firestore.rules                    # Default-deny Firestore security rules
├── firestore.indexes.json             # Composite Firestore indexes
├── server.ts                          # Express + Vite/static entrypoint & SLA scheduler
├── SECURITY.md                        # Security policy & hardening controls
├── SECURITY_AUDIT_REPORT.md           # Codebase & rules security audit report
├── CONTRIBUTING.md                    # Contribution guide
├── docs/
│   ├── CHANGELOG.md                   # Implemented milestones
│   ├── PROJECT_STRUCTURE.md           # Directory & module reference
│   ├── FEATURE_VERIFICATION_MATRIX.md
│   ├── FIRESTORE_SECURITY_SPEC.md
│   ├── GENIFFY_INTEGRATION.md
│   ├── IMAGE_HANDLING_ARCHITECTURE.md
│   ├── IMAGE_UPLOAD_AND_DISPLAY_AUDIT.md
│   ├── ISSUE_CATEGORY_VISUAL_SYSTEM.md
│   ├── LANDING_PAGE_REDESIGN_REPORT.md
│   ├── MOTION_DESIGN_IMPLEMENTATION.md
│   ├── NAVIGATION_AND_LAYOUT_REDESIGN.md
│   └── USER_ROLES.md
└── package.json
```

---

## Installation & Local Development

### Prerequisites
- **Node.js 20+** (tested on Node 22/24) and **npm**
- A Firebase project with **Authentication** (Email/Password + Google) and **Cloud Firestore**

### Setup Steps
```bash
git clone https://github.com/uiaryanyadav1109-dev/CivicTrack.git
cd CivicTrack
npm install --legacy-peer-deps

cp firebase-applet-config.example.json firebase-applet-config.json
cp .env.example .env.local
```

Populate `firebase-applet-config.json` and `.env.local` with your project settings, then run:

```bash
# Development server (Express + Vite on http://localhost:3000)
npm run dev

# TypeScript check & production build
npm run lint
npm run build

# Start production server (serves dist/ + /api/*)
npm start
```

> **Troubleshooting:** On Windows, `npm start` uses a Node `spawnSync` wrapper so `NODE_ENV=production` works without POSIX shell syntax. Never commit `.env`, `.env.local`, or `firebase-applet-config.json`.

---

## Environment Variables

| Variable | Purpose | Required | Public / Private |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Google Gemini AI server-side triage & writing assist | Optional | **Private (Backend)** |
| `GEMINI_MODEL` | Primary Gemini model alias (`gemini-4-hydrogen`) | Optional | **Private (Backend)** |
| `GEMINI_FAST_MODEL` | Fast Gemini model alias (`gemini-3.5-flash-lite`) | Optional | **Private (Backend)** |
| `GENIFFY_API_KEY` | Optional Geniffy contextual memory SDK key | Optional | **Private (Backend)** |
| `APP_URL` | Public origin URL for CORS allowlist & OpenAPI | Prod recommended | Backend |
| `CORS_ALLOWED_ORIGINS` | Comma-separated extra CORS origins | Optional | Backend |
| `NODE_ENV` | Runtime environment (`development` or `production`) | Optional | Backend |
| `PORT` | HTTP server port (default `3000`) | Optional | Backend |
| `FIREBASE_PROJECT_ID` | Firebase project ID fallback | Optional | Backend |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Firebase Admin SDK service account JSON (single-line or base64) | Required for `/api/issues` & `/api/sla` | **Private (Backend)** |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to Firebase Admin SDK JSON Secret File | Alternative to above | **Private (Backend)** |
| `SLA_SCHEDULER_ENABLED` | Enable/disable in-process SLA scheduler (`true`/`false`) | Optional | Backend |
| `SLA_CRON_SECRET` | Bearer secret for external cron calls to `POST /api/sla/evaluate` | Optional | **Private (Backend)** |
| `SLA_SCHEDULER_INTERVAL_MS` | Background SLA evaluation interval in ms (default `300000`) | Optional | Backend |
| `EMAIL_PROVIDER` | `"resend"`, `"sendgrid"`, or empty | Optional | Backend |
| `EMAIL_FROM` | Sender address for lifecycle emails | Optional | Backend |
| `RESEND_API_KEY` | Resend API key | Optional | **Private (Backend)** |
| `SENDGRID_API_KEY` | SendGrid API key | Optional | **Private (Backend)** |
| `VITE_MAPTILER_KEY` | MapTiler browser key (restrict by HTTP referrer) | Optional | Public (`VITE_`) |
| `VITE_MAP_TILE_URL` | Default raster tile URL | Optional | Public (`VITE_`) |
| `VITE_MAP_TILE_ATTRIBUTION` | Default map attribution | Optional | Public (`VITE_`) |
| `VITE_MAP_*_TILE_URL` | Style overrides (`LIGHT`, `DARK`, `TERRAIN`, `SATELLITE`, `HYBRID`, `HYBRID_LABELS`) | Optional | Public (`VITE_`) |

---

## Database, Demo Data & Seeding

CivicTrack India uses **Cloud Firestore** with strict owner/role isolation:
- `users/{uid}` — Public profile metadata (`fullName`, `role`, `profileImage`, `isActive`).
- `users/{uid}/private/info` — Private email, `+91` phone, address, PIN (`isOwner || isAdmin`).
- `users/{uid}/private/settings` — Appearance, language, map, privacy, and role workspace preferences.
- `users/{uid}/private/onboarding` — Walkthrough & Getting Started checklist progress.
- `issues/{id}` + `issue_history`, `issue_comments`, `inspections`, `escalations`, `audit_logs`, `notification_preferences/{uid}`.

### Safe Demo Seed Commands (`server/scripts/seedIndiaDemo.ts`)
- **Preview counts (`--dry-run`):** `npm run seed:demo` (106 synthetic `@example.com` users, 180 India-wide complaints across 13 cities, `isDemoSeed: true`).
- **Seed Firestore (non-production only, requires `GOOGLE_APPLICATION_CREDENTIALS`):** `npm run seed:demo -- --seed`
- **Cleanup synthetic records only:** `npm run seed:demo:cleanup -- --confirm-demo-cleanup`

---

## Maps & Geographic Coverage

- **Engine:** Leaflet + `react-leaflet` supporting 6 basemap styles (`street`, `light`, `dark`, `terrain`, `satellite`, `hybrid`) with automatic licensed fallbacks (OpenStreetMap, CARTO, OpenTopoMap, Esri World Imagery) when `VITE_MAPTILER_KEY` is absent.
- **India Coverage (`src/utils/indiaGeo.ts`):** All 28 States and 8 Union Territories with curated sample districts/ULBs following `data.gov.in` and Census/LGD naming conventions. CivicTrack does **not** fabricate municipal boundaries or claim universal ward integration.
- **Geocoding:** Rate-limited backend proxy (`/api/map/geocode`, `/api/map/reverse`) using OpenStreetMap Nominatim.

---

## AI Capabilities (Advisory)

Powered server-side by `@google/genai` (`GEMINI_API_KEY`) and optional `geniffy` memory (`GENIFFY_API_KEY`):
- Complaint category & priority recommendation, duplicate hints, bilingual writing assistance, authority briefings, and `/help` Q&A.
- AI outputs are strictly advisory and never auto-approve, reject, or close complaints.

---

## Design System, Animations & Walkthroughs

- **6 Themes (`ThemePreferencesContext` & `src/index.css`):** `Indian Tricolour (तिरंगा थीम)`, `Aurora Civic`, `Emerald Republic`, `Sunset Heritage`, `Midnight GovTech`, and `Minimal Paper` with Light/Dark/System modes, centralized theme-aware `CustomCursor`, `interfaceDensity` (`comfortable`/`compact`), `textScale`, `highContrast`, and `prefers-reduced-motion` support.
- **Interactive Walkthroughs:** Spotlight overlay (`WalkthroughOverlay`), Pause/Resume pill, Knowledge Checkpoints, Completion Celebration, `<InteractiveHowItWorks />` lifecycle timeline, and role-aware `<GettingStartedChecklist />` on Citizen, Authority, and Admin dashboards.

---

## Images, Assets & Attribution

- Brand SVG/PNG/ICO files reside in `public/branding/`.
- Bundled India infrastructure photos (`/src/assets/images/*.jpg`) and verified Wikimedia Commons CC-BY-4.0 / CC-BY-SA-3.0 references are documented with full license metadata in [public/assets/image-attributions.json](public/assets/image-attributions.json).

---

## Security & Privacy

See [SECURITY.md](SECURITY.md) for full details. Key protections:
- `.env*` and `firebase-applet-config.json` ignored by `.gitignore`; `server/env.ts` blocks `VITE_`-prefixed secrets at startup.
- Firebase ID token verification (`server/authMiddleware.ts`), strict RBAC + anti-escalation checks (`/api/auth/role-change-request`), and default-deny `firestore.rules`.
- Binary magic-byte validation and EXIF/XMP/GPS metadata scrubbing on `/api/uploads/image`.
- Formula-injection-safe CSV exports and retention-aware `/account/delete` workflow.

---

## Testing & Quality Assurance

```bash
# TypeScript typecheck
npm run lint

# Vite production build
npm run build

# Unit, security, API integration & Firestore rules tests
npx tsx --test src/utils/*.test.ts server/*.test.ts firestore.rules.test.ts
```

---

## Deployment

Deploy as a **Node Web Service** (e.g., Render) serving both `dist/` and `/api/*` via `server.ts`:
1. Add `firebase-applet-config.json` and your Firebase Admin key (`firebase-service-account.json`) as **Secret Files** on Render.
2. Build command: `cp /etc/secrets/firebase-applet-config.json ./firebase-applet-config.json && npm install --legacy-peer-deps && npm run build`
3. Start command: `npm start` | Health check: `/api/health`
4. Set `NODE_ENV=production`, `APP_URL`, `FIREBASE_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS=/etc/secrets/firebase-service-account.json` (or `FIREBASE_SERVICE_ACCOUNT_JSON`), and optional `GEMINI_API_KEY`, `GENIFFY_API_KEY`, `SLA_CRON_SECRET`, and `VITE_MAPTILER_KEY`.

---

## Roadmap

- **Completed:** 6-theme UI (including Indian Tricolour / तिरंगा थीम) & theme-aware `CustomCursor`, backend-mediated complaint & private draft APIs, versioned SLA & automatic escalation engine, role-selected signup & strict route guards, 11-section settings & account deletion, 6 role/visitor interactive tours, India synthetic seed CLI, multilingual EN/HI/BN, Geniffy memory integration, `/transparency` portal, EXIF scrubbing, and automated security/rules tests.
- **Needs External Integration:** Live SMTP email delivery (`RESEND_API_KEY`/`SENDGRID_API_KEY`), MapTiler high-DPI tiles (`VITE_MAPTILER_KEY`), live Gemini/Geniffy keys, and external Render Cron trigger (`SLA_CRON_SECRET`).
- **In Progress / Planned:** Expanded verified municipal organization & jurisdiction coverage across India, automated Playwright live-browser E2E suite, QR-based complaint verification, additional regional Indian UI translations (`ml`, `pa`, `or`), and optional SMS/OTP gateway integration.

---

## Contributing & Acknowledgements

- See [CONTRIBUTING.md](CONTRIBUTING.md), [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md), [docs/CHANGELOG.md](docs/CHANGELOG.md), and [SECURITY_AUDIT_REPORT.md](SECURITY_AUDIT_REPORT.md).
- **Acknowledgements:** [Geniffy](docs/GENIFFY_INTEGRATION.md) (server-side AI contextual memory SDK), Google Gemini API, Firebase Authentication & Cloud Firestore, OpenStreetMap / Leaflet / CARTO / OpenTopoMap / Esri / MapTiler, Lucide Icons, and Wikimedia Commons contributors documented in [public/assets/image-attributions.json](public/assets/image-attributions.json).

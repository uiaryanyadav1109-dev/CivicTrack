<div align="center">
  <img src="public/branding/logo-primary.svg" alt="CivicTrack India" width="240" />
  <h1>CivicTrack India</h1>
  <p><strong>Report. Track. Resolve.</strong></p>
  <p>
    An India-focused civic issue reporting, ward-level GIS tracking, and municipal resolution platform connecting citizens, field officers, department heads, and administrators.
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite 8" />
    <img src="https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white" alt="Express 4" />
    <img src="https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-FFCA28?logo=firebase&logoColor=black" alt="Firebase" />
    <img src="https://img.shields.io/badge/Leaflet-GIS-199900?logo=leaflet&logoColor=white" alt="Leaflet GIS" />
  </p>

  <p>
    <a href="https://github.com/uiaryanyadav1109-dev/CivicTrack">Repository</a> ·
    <a href="https://civictrack-ap4j.onrender.com">Render Deployment</a> ·
    <a href="#local-installation">Local Setup</a> ·
    <a href="#security-practices">Security</a>
  </p>
</div>

---

## Overview

**CivicTrack India** is a full-stack civic-tech web application built for transparent public infrastructure reporting and resolution across Indian States, Union Territories, districts, Urban Local Bodies (Municipal Corporations, Municipal Councils, Nagar Panchayats), and wards.

> **Disclaimer:** CivicTrack India is an independent civic-tech software platform and does not claim official government endorsement or live municipal ERP integration unless explicitly configured by an organization administrator. For life-threatening emergencies, always dial **112**, **100**, **101**, or **108**.

### Problem Statement

1. **Fragmented issue reporting** — Citizens often lack a structured way to attach geotagged photos, ward/PIN details, and trackable IDs.
2. **Opaque resolution progress** — Complaints disappear into black-box inboxes with no audit trail or SLA visibility.
3. **Manual routing & coordination gaps** — Municipal departments and field teams struggle to isolate jurisdiction queues, prioritize overdue tasks, and verify completed repairs with after-photos.

### Solution Workflow

1. **Citizen Intake:** A citizen submits a 5-step photo-first complaint (`/report`) with category, description, Indian location hierarchy (`State/UT → District → City/Town → ULB → Ward → 6-digit PIN`), and GPS/map coordinates.
2. **Validation & Optional AI Assistance:** The backend validates inputs and (when `GEMINI_API_KEY` is configured) offers advisory category, severity, duplicate-candidate, and bilingual writing suggestions. Human users and officers retain all final decisions.
3. **Jurisdiction Routing:** `routeComplaintToAuthority` matches verified organizations, active departments, PINs, and categories—falling back to `Awaiting Authority Routing` when no verified rule matches.
4. **Department Review & Field Dispatch:** Department heads and authority officers triage queues (`/authority`, `/authority/issues`), assign field officers, inspect nearest-neighbor routes, and record on-site check-ins.
5. **Evidence-Backed Resolution & Citizen Verification:** Officers upload after-repair photos and mark issues `Resolved`; reporting citizens can inspect before/after evidence (`/issues/:id`), rate the work, confirm `Verified`/`Closed`, or reopen/appeal.

---

## Key Features

### Citizen Features
- Email/Password and Google Sign-In via Firebase Authentication (`/login`, `/register`)
- 5-step complaint intake wizard (`/report`) with browser-local offline draft saving
- Automatic `CT-YYYY-XXXXXX` complaint reference numbers and 15-state status timeline (`/issues/:id`)
- Community endorsement (`Support`), issue following (`Follow`), comments, and after-repair verification/appeals
- Ward & PIN discovery (`/nearby`), personal report history (`/my-reports`), and in-app notification center (`/notifications`)

### Authority & Field Officer Features
- Role-scoped operational workspace (`/authority`) and queue management (`/authority/issues`)
- Department-isolated assignments, internal coordination notes, inspection checklists, and SLA escalation alerts
- Greedy nearest-neighbor field dispatch routing with turn-by-turn external map handoff
- AI operational briefings and department assistant (`/authority/ai-insights`, when `GEMINI_API_KEY` is configured)

### Platform Administration
- Governance console (`/admin`, `/admin/analytics`) for verified organizations, authority onboarding/invitations, department lifecycle, routing rules, global SLA thresholds, audit logs, and role-scoped KPI analytics

### Mapping & GIS
- Interactive Leaflet GIS (`/map`) with **Auto**, **Street (OSM)**, **Dark**, and **Satellite** basemaps
- Automatic licensed fallbacks (OpenStreetMap, CartoDB, OpenTopoMap, Esri World Imagery) when `VITE_MAPTILER_KEY` is absent, or MapTiler styles when configured
- Grid clustering, weighted density heatmap cells, viewport-bounds synchronization, State/UT fly-to, radius filtering, and GeoJSON export
- Cached, rate-limited OpenStreetMap Nominatim India geocoding & reverse-geocoding proxy (`/api/map/geocode`, `/api/map/reverse`)

### AI Capabilities (Advisory Only)
- Powered server-side by `@google/genai` (`GEMINI_API_KEY`): issue categorization, severity rationale, duplicate detection, bilingual (English/Hindi) complaint writing assist, authority briefings, and help-center Q&A (`/help`).
- AI never auto-approves, auto-rejects, or auto-closes civic complaints.

---

### Authentication, Role Selection & Access Control
- **Strict Sign-In for Reporting & Dashboards:** `/report`, `/dashboard`, `/citizen/dashboard`, `/authority/dashboard`, `/field-officer/dashboard`, `/department/dashboard`, `/admin/dashboard`, `/settings`, and `/notifications` require Firebase authentication via `ProtectedRoute`, redirecting unauthenticated visitors to `/login?redirect=...`.
- **Role-Based Signup & Onboarding (`/register`):** Step 1 displays **Citizen**, **Authority Officer** (requires admin verification), **Field Officer** (requires organization invite), and **Department Head** (requires authorized appointment). Platform Administrator is never exposed on public signup.
- **Role-Specific Dashboard Routing:** `GET /api/auth/me` resolves `dashboardRoute` on the server (`/citizen/dashboard`, `/authority/dashboard`, `/field-officer/dashboard`, `/department/dashboard`, `/admin/dashboard`).
- **Role-Change Governance:** `POST /api/auth/role-change-request` and `firestore.rules` block self-service privilege escalation (`403`) while allowing citizens to submit auditable Authority Onboarding requests under **Settings → Account**.
- **Account Lifecycle:** Dedicated `/forgot-password`, `/account/status`, and `/account/delete` (re-authentication + `"DELETE MY ACCOUNT"` + retention-safe audit trail), plus `POST /api/auth/logout`.

### India Demo Dataset, Geographic Sources & Image Attributions
- **Synthetic Seed Generator (`src/utils/indiaDemoDataset.ts`):** Deterministically generates **72 synthetic citizens**, **12 authority officers**, **16 field officers**, **6 department heads** (all using `@example.com` and `isDemoSeed: true`, never creating production admins), and **180 India-wide civic complaints** across 13 Indian cities.
- **Idempotent Seed & Cleanup CLI (`server/scripts/seedIndiaDemo.ts`):**
  - `npm run seed:demo` runs a safe `--dry-run` preview by default.
  - `npm run seed:demo -- --seed` writes idempotently when `GOOGLE_APPLICATION_CREDENTIALS` is configured (refuses to run in `NODE_ENV=production` and never overwrites non-demo records).
  - `npm run seed:demo:cleanup -- --confirm-demo-cleanup` deletes only `isDemoSeed: true` records.
- **Geographic Reference Sources:** State/UT presets in [src/utils/indiaGeo.ts](src/utils/indiaGeo.ts) follow Government of India Open Data (`data.gov.in`) and Census/Local Government Directory naming conventions without fabricating official municipal boundaries.
- **Image Licensing & Attributions:** Recorded in [public/assets/image-attributions.json](public/assets/image-attributions.json) covering bundled project photography (`/src/assets/images/*.jpg`) and verified Wikimedia Commons CC-BY-4.0 / CC-BY-SA-3.0 references.

### Interactive Walkthrough, Onboarding & Guidance
- **Spotlight Tour Engine (`src/components/onboarding/WalkthroughOverlay.tsx`):** Supports 6 role/visitor tours (`visitor`, `citizen`, `authority`, `field_officer`, `department_head`, `admin`), Pause/Resume pill, optional Knowledge Checkpoints, Completion Celebration, keyboard navigation (`Escape`, `ArrowLeft`, `ArrowRight`), reduced-motion support, and EN/HI/BN localized controls (`WALKTHROUGH_UI_LABELS`).
- **Interactive Lifecycle & Checklists:** Landing page includes `<InteractiveHowItWorks />` (5-stage demonstration timeline) and `<FirstVisitIntro />`; Citizen, Authority, and Admin dashboards include role-aware `<GettingStartedChecklist />` verifying real user actions.
- **Persistence & Controls:** Syncs authenticated progress to `users/{uid}/private/onboarding` (guarded by `firestore.rules`) and anonymous visitor state to `localStorage`, with replay/reset/toggle controls under **Settings → Help & Support** and a searchable Learning Hub on `/help`.

---

## Design System & Multi-Theme UI

CivicTrack India uses a centralized CSS custom-property design system ([src/index.css](src/index.css), [ThemePreferencesContext.tsx](src/context/ThemePreferencesContext.tsx)) combining **Glassmorphism**, **Paper UI**, **Neumorphic controls**, **Bento grids**, and **Aurora ambient gradients**.

### Supported Palettes

| Theme | Visual Identity | Primary & Accent Tokens |
| :--- | :--- | :--- |
| **Aurora Civic** *(default)* | Futuristic indigo, violet, and cyan | `#312E81`, `#4338CA`, `#7C3AED`, `#06B6D4` |
| **Emerald Republic** | Forest green, emerald, and mint | `#064E3B`, `#047857`, `#10B981`, `#84CC16` |
| **Sunset Heritage** | Rose, coral, orange, and amber | `#9D174D`, `#BE185D`, `#F97316`, `#F59E0B` |
| **Midnight GovTech** | Midnight navy, cobalt blue, and teal | `#172554`, `#2563EB`, `#0D9488`, `#67E8F9` |
| **Minimal Paper** | Clean editorial white, slate, and neutral | `#111827`, `#334155`, `#64748B`, `#F8FAFC` |

- **Appearance Modes:** Independent **Light**, **Dark**, and **System** mode switcher alongside the 5 color palettes (`ThemeQuickPicker` in headers and **Profile → Appearance & Accessibility**).
- **Accessibility:** Text scaling (`100%`, `112%`, `125%`), high-contrast mode (`data-high-contrast`), keyboard focus rings (`--color-focus-ring`), and `prefers-reduced-motion` support.
- **Brand Assets (`public/branding/`):** Theme-aware `BrandLogo` & `BrandMark` React components plus static `logo-primary.svg`, `logo-light.svg`, `logo-dark.svg`, `logo-icon.svg`, `logo-monochrome.svg`, `favicon.svg`, `favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, and [site.webmanifest](public/site.webmanifest).

---

## Architecture Overview

```mermaid
flowchart LR
  User["Citizen / Field Officer / Dept Head / Admin"] --> SPA["React 19 + TypeScript + Vite SPA"]
  SPA -->|"Firebase Auth SDK"| Auth["Firebase Authentication"]
  SPA -->|"Firestore SDK + firestore.rules"| DB["Cloud Firestore"]
  SPA -->|"Bearer ID Token + JSON/Multipart"| API["Express Gateway (/api & /api/v1)"]
  API -->|"verifyIdToken & accountGuard"| Auth
  API -->|"Media Scrubbing + Local Disk"| Uploads["uploads/ Storage"]
  API -->|"Nominatim Proxy & Spatial Queries"| GIS["OSM / CartoDB / Esri / MapTiler"]
  API -->|"Server-Side GEMINI_API_KEY"| AI["Google Gemini API"]
  API -->|"SSE Tickets + Firestore Listeners"| Notif["In-App Notifications"]
```

### Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, React Router 7, Tailwind CSS v4, Lucide Icons |
| **Backend** | Node.js, Express 4, `tsx`, Multer, Zod, `express-rate-limit`, CORS |
| **Database & Auth** | Firebase Authentication, Cloud Firestore (`firestore.rules`, `firestore.indexes.json`), `firebase-admin` |
| **Maps & GIS** | Leaflet, `react-leaflet`, OpenStreetMap / CartoDB / Esri / MapTiler tiles, Nominatim geocoding |
| **AI** | `@google/genai` (server-side only) |
| **Testing & CI** | Node test runner (`tsx --test`), `tsc --noEmit`, `vite build`, `npm audit`, GitHub Actions & Dependabot |

---

## Complaint Lifecycle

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

- **Citizens** can create (`Submitted`), respond when `Awaiting Citizen Information` is requested, and verify/close or reopen `Resolved` / `Awaiting Citizen Confirmation` complaints.
- **Verified Authorities / Field Officers** (scoped by organization and department in `firestore.rules`) handle triage, assignment, field check-ins, inspections, escalations, and resolution evidence.
- **Verified** and **Closed** complaints are locked against non-admin modifications.

---

## Local Installation

### Prerequisites
- **Node.js 20+** (tested on Node 22/24) and **npm**
- A Firebase project with **Authentication** (Email/Password + Google) and **Cloud Firestore** enabled

### 1. Clone & Install
```bash
git clone https://github.com/uiaryanyadav1109-dev/CivicTrack.git
cd CivicTrack
npm install --legacy-peer-deps
```

### 2. Configure Firebase Client & Environment Variables
1. Copy the Firebase config template and fill in your Firebase Web App credentials:
   ```bash
   cp firebase-applet-config.example.json firebase-applet-config.json
   ```
2. Copy the environment template to `.env.local` (or `.env`) and fill in your values:
   ```bash
   cp .env.example .env.local
   ```
3. Deploy Firestore security rules and indexes (optional for local UI preview, required for live Firestore):
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase deploy --only firestore
   ```

> **Never commit `.env`, `.env.local`, or `firebase-applet-config.json`.** All three are excluded by [.gitignore](.gitignore).

### 3. Run & Build
```bash
# Start development server (Express + Vite HMR on http://localhost:3000)
npm run dev

# TypeScript check
npm run lint

# Build production frontend bundle into dist/
npm run build

# Start production server (serves dist/ + /api/* on PORT)
npm start
```

---

## Environment Variable Reference

| Variable | Required | Scope | Secret? | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Optional | Backend only | **Yes** | Server-side Gemini AI triage, drafting, and insights |
| `GEMINI_MODEL` | Optional | Backend only | No | Primary Gemini model alias |
| `GEMINI_FAST_MODEL` | Optional | Backend only | No | Fast Gemini model alias |
| `APP_URL` | Prod recommended | Backend only | No | Public origin URL for CORS allowlisting & OpenAPI |
| `CORS_ALLOWED_ORIGINS` | Optional | Backend only | No | Comma-separated extra allowed CORS origins |
| `PORT` | Optional | Backend only | No | HTTP listen port (default `3000`) |
| `FIREBASE_PROJECT_ID` | Prod fallback | Backend only | No | Firebase project ID when `firebase-applet-config.json` is absent |
| `EMAIL_PROVIDER` | Optional | Backend only | No | `"resend"`, `"sendgrid"`, or empty |
| `EMAIL_FROM` | Optional | Backend only | No | Sender address for transactional emails |
| `RESEND_API_KEY` | Optional | Backend only | **Yes** | Resend API key (when `EMAIL_PROVIDER=resend`) |
| `SENDGRID_API_KEY` | Optional | Backend only | **Yes** | SendGrid API key (when `EMAIL_PROVIDER=sendgrid`) |
| `VITE_MAPTILER_KEY` | Optional | Frontend (`VITE_`) | Public key | MapTiler tile key (restrict by HTTP referrer in MapTiler Cloud) |
| `VITE_MAP_TILE_URL` | Optional | Frontend (`VITE_`) | No | Default/fallback raster tile URL |
| `VITE_MAP_TILE_ATTRIBUTION` | Optional | Frontend (`VITE_`) | No | Map attribution string |
| `VITE_MAP_*_TILE_URL` | Optional | Frontend (`VITE_`) | No | Style-specific tile URL overrides (`LIGHT`, `DARK`, `TERRAIN`, `SATELLITE`, `HYBRID`, `HYBRID_LABELS`) |

---

## Security Practices

Implemented controls in this repository:
- **Secret & Git Hygiene:** `.env*` and `firebase-applet-config.json` are excluded via [.gitignore](.gitignore); `validateServerEnv` rejects startup if private key patterns are prefixed with `VITE_` or `NEXT_PUBLIC_`.
- **Auth & RBAC:** Firebase ID tokens verified server-side (`server/authMiddleware.ts`), active-account and role/department isolation enforced via `server/middleware/accountGuard.ts` and `firestore.rules`.
- **HTTP Headers & CORS:** CSP (`script-src 'self'`, `frame-ancestors 'self'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store` on `/api/*`, and strict origin allowlisting with same-origin support (`server/app.ts`).
- **File Uploads:** Authenticated upload/delete, 5 MB limit, magic-byte signature validation (`JPEG`/`PNG`/`WebP`), binary EXIF/XMP metadata stripping (`server/services/mediaService.ts`), and sandboxed `nosniff` delivery.
- **Rate Limiting & CI:** Endpoint rate limiters (`server/middleware/rateLimiters.ts`), weekly Dependabot updates ([.github/dependabot.yml](.github/dependabot.yml)), and CI checks ([.github/workflows/security.yml](.github/workflows/security.yml)).

To report a security vulnerability responsibly, contact the repository maintainer privately rather than opening a public issue with exploit details.

---

## Project Structure

```text
civictrack/
├── .github/
│   ├── dependabot.yml                 # Weekly npm & GitHub Actions dependency updates
│   └── workflows/security.yml         # CI typecheck, tests, and npm audit
├── public/
│   ├── branding/                      # SVG, PNG, and ICO brand logos & favicons
│   ├── site.webmanifest               # PWA manifest
│   └── theme-init.js                  # Pre-render theme & accessibility initializer
├── server/
│   ├── middleware/                    # accountGuard, rateLimiters, logger
│   ├── routes/                        # health, auth, media, map, ai, issue, authority, analytics, notifications
│   ├── services/                      # mediaService (EXIF scrubbing), logger, analytics/AI caches
│   ├── app.ts                         # Express app, CSP, CORS, and API mounting
│   ├── authMiddleware.ts              # Firebase Admin ID token verification
│   └── env.ts                         # Startup environment validation
├── src/
│   ├── components/                    # BrandLogo, Navbar, DashboardLayout, PublicFooter, CivicMap, UI primitives
│   ├── context/                       # AuthContext, ThemePreferencesContext, LanguageContext, ToastContext
│   ├── pages/                         # 17 route pages (public, auth, citizen, map, authority, admin)
│   ├── services/                      # apiClient, civicService
│   ├── utils/                         # civicLogic, geoLogic, mapConfig, routingLogic, indiaGeo, offlineDrafts
│   ├── App.tsx                        # Router & protected role routes
│   └── index.css                      # 5-theme CSS variables, surfaces, and motion tokens
├── firestore.rules                    # Default-deny Firestore security rules & RBAC
├── firestore.indexes.json             # Composite Firestore query indexes
├── firebase.json & .firebaserc        # Firebase Firestore project configuration
├── server.ts                          # Unified Express + Vite/static production entrypoint
└── package.json
```

---

## Deployment on Render

Because CivicTrack India runs an Express Node.js backend (`server.ts`) alongside the built Vite frontend (`dist/`), deploy it as a **Node Web Service** (e.g., on Render):

1. **Secret File:** In Render → **Environment → Secret Files**, add `firebase-applet-config.json` with your Firebase Web App JSON.
2. **Build Command:**
   ```bash
   cp /etc/secrets/firebase-applet-config.json ./firebase-applet-config.json && npm install --legacy-peer-deps && npm run build
   ```
3. **Start Command:** `npm start`
4. **Health Check Path:** `/api/health`
5. **Environment Variables:** Set `NODE_ENV=production`, `FIREBASE_PROJECT_ID`, `APP_URL=https://<your-service>.onrender.com`, and optional `GEMINI_API_KEY` / `VITE_MAPTILER_KEY`.
6. **Authorized Domains:** Add `<your-service>.onrender.com` to **Firebase Console → Authentication → Settings → Authorised domains** and to your MapTiler referrer allowlist.

---

## Testing & Quality Assurance

```bash
# TypeScript validation
npm run lint

# Production bundle build
npm run build

# Unit, media scrubbing, HTTP API, security, and Firestore rules tests
npx tsx --test src/utils/*.test.ts server/*.test.ts firestore.rules.test.ts

# Production dependency vulnerability check
npm audit --omit=dev
```

---

## Contributing

1. Fork the repository and create a feature branch from `main` (e.g., `feat/ward-filter-fix`).
2. Never commit `.env`, `.env.local`, `firebase-applet-config.json`, or any credential files.
3. Run `npm run lint`, `npm run build`, and `npx tsx --test src/utils/*.test.ts server/*.test.ts firestore.rules.test.ts` before opening a pull request.

---

## Roadmap & Limitations

- **Completed:** Multi-role RBAC & Firestore rules, 15-state complaint lifecycle, 5-step photo-first reporting with EXIF GPS extraction & server-side metadata scrubbing, Leaflet multi-basemap GIS, 5-theme design system (`Aurora Civic`, `Emerald Republic`, `Sunset Heritage`, `Midnight GovTech`, `Minimal Paper`), custom logo/favicon family, and CI security workflow.
- **Third-Party Dependencies & Operational Notes:**
  - AI triage/insights endpoints return `503` when `GEMINI_API_KEY` is not configured.
  - Geocoding relies on OpenStreetMap Nominatim (rate-limited at 1 request per 1100 ms with a 15-minute cache).
  - Live multi-viewport browser visual QA across all 5 themes on Render depends on completing the Render environment & Firebase Authorized Domain setup.

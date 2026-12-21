# CivicTrack India — Project Structure

CivicTrack India uses a **unified Vite + Express architecture** (`server.ts` serves both the `/api/*` Express gateway and the React 19 + Vite frontend) so it deploys cleanly as a single Node.js web service.

## Top-Level Layout

- `server.ts` — Express + Vite/static entrypoint and periodic SLA escalation scheduler.
- `firestore.rules` / `firestore.indexes.json` — Default-deny Cloud Firestore security rules and composite indexes.
- `firebase.json` / `.firebaserc` — Firebase CLI configuration (`civictrack-india-975c4`).
- `eslint.config.mjs` — ESLint config with `@firebase/eslint-plugin-security-rules`.
- `tsconfig.json` / `vite.config.ts` — TypeScript and Vite 8 build configuration.
- `.github/` — Security CI workflow and Dependabot configuration.
- `docs/` — Architecture, security specification, Geniffy integration, user roles, structure, and changelog.

## Backend (`server/`)

- `server/app.ts` — Express app setup: CSP, HSTS, CORS allowlist, `1mb` JSON limit, dual `/api` + `/api/v1` mounting, and global error handler.
- `server/authMiddleware.ts` — Firebase ID token verification (`requireAuth`, `requireVerifiedEmail`).
- `server/env.ts` — Startup environment validation and `VITE_` secret-leak prevention.
- `server/middleware/` — `accountGuard.ts` (active account & authority/org resolution), `rateLimiters.ts`, `requestLogger.ts`, `errorHandler.ts`.
- `server/routes/` — Express route modules:
  - `healthRoutes.ts` (`/api/health`, `/api/openapi.json`, `/api/docs`)
  - `authRoutes.ts` (`/api/auth/*`)
  - `issueRoutes.ts` (`POST /api/issues`, `/api/issues/drafts*`, `/api/issues/validate`, `/api/issues/:id/nearby-route`)
  - `slaRoutes.ts` (`/api/sla/policies*`, `/api/sla/dashboard`, `/api/sla/issues/:id*`, `/api/sla/evaluate`)
  - `authorityRoutes.ts` (`/api/authority/*`)
  - `analyticsRoutes.ts` (`/api/analytics/*`)
  - `aiRoutes.ts` (`/api/ai/*`, `/api/help/ask`)
  - `mapRoutes.ts` (`/api/map/*`)
  - `mediaRoutes.ts` (`/api/uploads/*`)
  - `notificationRoutes.ts` (`/api/notifications/*`)
  - `settingsRoutes.ts` (`/api/settings/*`)
- `server/services/` — Business & Firestore Admin SDK services (`adminFirestore.ts`, `issueSubmissionService.ts`, `slaEngineService.ts`, `settingsService.ts`, `mediaService.ts`, `notificationService.ts`, `geniffyService.ts`, `abuseGuard.ts`, `aiCache.ts`, `authEmailTemplates.ts`, `logger.ts`).
- `server/scripts/seedIndiaDemo.ts` — Non-production demo seeding CLI.
- `server/*.test.ts` — Backend unit and integration tests.

## Frontend (`src/` & `public/`)

- `public/branding/` — SVG/PNG/ICO logos and PWA icons; `public/theme-init.js` prevents theme flash on load.
- `src/App.tsx` — Root router, `<ThemePreferencesProvider>`, `<CustomCursor />`, `<AuthProvider>`, and `<ProtectedRoute>` guards.
- `src/index.css` — Tailwind CSS v4 + 6-theme CSS custom properties (`tricolour`, `aurora`, `emerald`, `sunset`, `midnight`, `paper`), button variants, surfaces, and cursor styles.
- `src/context/` — `AuthContext.tsx`, `ThemePreferencesContext.tsx`, `LanguageContext.tsx`, `OnboardingContext.tsx`, `ToastContext.tsx`.
- `src/services/` — `apiClient.ts` (typed authenticated REST client) and `civicService.ts` (Firestore listeners and mutations).
- `src/components/` — Reusable UI primitives (`UiPrimitives.tsx`), layouts (`Navbar.tsx`, `DashboardLayout.tsx`, `PublicFooter.tsx`), `CustomCursor.tsx`, `CivicMap.tsx`, `AnalyticsCharts.tsx`, `IssueSlaPanel.tsx`, `onboarding/`, `settings/`.
- `src/pages/` — Route pages for Landing, Auth, Citizen/Authority/Admin/SLA Dashboards, Report Issue Wizard, Issue Details, Interactive Map, Analytics/Transparency, Help, Notifications, and Settings.
- `src/utils/` — Pure domain logic & unit tests (`slaLogic.ts`, `authorityLogic.ts`, `civicLogic.ts`, `cursorLogic.ts`, `geoLogic.ts`, `indiaGeo.ts`, `indiaFormat.ts`, `mapConfig.ts`, `mediaCapture.ts`, `offlineDrafts.ts`, `routingLogic.ts`, `analyticsLogic.ts`).

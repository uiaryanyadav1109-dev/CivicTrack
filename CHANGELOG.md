# Changelog

All notable implemented milestones in **CivicTrack India**.

## Unreleased / Current State

### Added
- **Profile, Account & Settings System (`/profile`, `/settings`):** 11-section settings workspace (`My Profile` with Canvas avatar cropper, `Account Settings`, `Security & Privacy`, `Appearance & Themes`, `Language & Accessibility`, `Notifications`, `Location & Maps`, `Workspace Preferences`, `Connected Services`, `Data & Privacy`, `Help & Support`) backed by `/api/settings/*` and `users/{uid}/private/settings`.
- **Authentication & Account Lifecycle:** Role-selection signup (`/register`), strict sign-in enforcement on `/report` and all dashboards (`ProtectedRoute`), `/forgot-password`, `/account/status`, `/account/delete` with re-authentication and retention-safe audit trail, `POST /api/auth/logout`, and `POST /api/auth/role-change-request`.
- **Interactive Walkthrough & Guidance:** 6 role/visitor spotlight tours (`WalkthroughOverlay`), Pause/Resume pill, Knowledge Checkpoints, Completion Celebration, `<InteractiveHowItWorks />` lifecycle timeline, `<GettingStartedChecklist />`, and searchable Learning Hub on `/help`.
- **India Demo Dataset & Visual Attribution:** Deterministic generator (`src/utils/indiaDemoDataset.ts`) with 106 synthetic users and 180 India-wide complaints, production-guarded CLI (`server/scripts/seedIndiaDemo.ts`), and `public/assets/image-attributions.json`.
- **Geniffy Memory Integration (`server/services/geniffyService.ts`):** Optional server-side contextual memory recall across AI assistant, insights, writing assist, triage, and help endpoints.
- **5-Theme Design System & Brand Identity:** `Aurora Civic`, `Emerald Republic`, `Sunset Heritage`, `Midnight GovTech`, and `Minimal Paper` with Light/Dark/System modes, selection tokens, and `public/branding/` SVG/PNG/ICO assets.
- **Multilingual & Reporting Extensions:** English, Hindi, and Bengali (`bn`) interface support, text-to-speech read-aloud, printable PDF complaint receipts, `/transparency` public portal, and explainable anti-spam risk scoring (`server/services/abuseGuard.ts`).

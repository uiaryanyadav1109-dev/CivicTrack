# Changelog

All notable implemented milestones in **CivicTrack India**.

## Unreleased / Recent Milestones

### Added
- **SLA Management & Automatic Escalation Engine:**
  - Versioned SLA policy management (`sla_policies`, `sla_policy_versions`) with immutable `slaSnapshot` capture on new complaints (`server/services/issueSubmissionService.ts`).
  - `Asia/Kolkata` working-hours and holiday-aware deadline calculations (`src/utils/slaLogic.ts`).
  - Automated idempotent Level 1 / Level 2 / Level 3 escalation scheduler (`server/services/slaEngineService.ts`, `server.ts`, `POST /api/sla/evaluate`) with distributed lease locking (`sla_job_runs`).
  - Authorized SLA Pause/Resume with documented exception types and audit trail (`POST /api/sla/issues/:id/pause`, `POST /api/sla/issues/:id/resume`).
  - SLA Operations Dashboard (`/sla`, `/authority/sla`, `/admin/sla`) and Complaint Detail SLA Countdown & Escalation panel (`src/components/IssueSlaPanel.tsx`).
- **Backend-Mediated Complaint & Private Draft APIs:**
  - Server-side complaint submission (`POST /api/issues`) and isolated private cloud drafts (`POST/GET /api/issues/drafts`, `PATCH/DELETE /api/issues/drafts/:id`) via Firebase Admin SDK (`server/services/adminFirestore.ts`).
  - Updated `firestore.rules` to block direct browser-side `issue-draft-*` writes in `issues` and lock `issue_drafts` to backend-only writes.
- **Indian Tricolour (तिरंगा थीम) & Centralized Theme-Aware Custom Cursor:**
  - Added `tricolour` light/dark design tokens, button variants (`.ct-btn-primary`, `.ct-btn-secondary`, `.ct-btn-outline`, `.ct-btn-tertiary`, `.ct-btn-danger`), and tricolour accents across all layouts, charts, and settings.
  - Added centralized `CustomCursor` (`src/components/CustomCursor.tsx`, `src/utils/cursorLogic.ts`) adapting dynamically to all 6 themes, light/dark modes, interactive states, reduced-motion, and fine-pointer devices.
- **Profile, Account & Settings System (`/profile`, `/settings`):** 11-section settings workspace backed by `/api/settings/*` and `users/{uid}/private/settings`.
- **Authentication & Account Lifecycle:** Role-selection signup (`/register`), strict sign-in enforcement on `/report` and all dashboards (`ProtectedRoute`), `/forgot-password`, `/account/status`, `/account/delete`, `POST /api/auth/logout`, and `POST /api/auth/role-change-request`.
- **Interactive Walkthrough & Guidance:** 6 role/visitor spotlight tours (`WalkthroughOverlay`), Pause/Resume pill, Knowledge Checkpoints, `<InteractiveHowItWorks />`, `<GettingStartedChecklist />`, and searchable Learning Hub on `/help`.
- **India Demo Dataset & Visual Attribution:** Deterministic generator (`src/utils/indiaDemoDataset.ts`), production-guarded CLI (`server/scripts/seedIndiaDemo.ts`), and `public/assets/image-attributions.json`.
- **Geniffy Memory Integration (`server/services/geniffyService.ts`):** Optional server-side contextual memory recall across AI endpoints.

### Cleaned & Consolidated
- Consolidated changelog into `docs/CHANGELOG.md`, added `docs/PROJECT_STRUCTURE.md` and `SECURITY_AUDIT_REPORT.md`, and removed unreferenced UI prototype files (`ContextualHelpTip.tsx`, `UserAvatar.tsx`).

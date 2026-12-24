# CivicTrack India — Smart Complaint Tracking Timeline

## 1. Architecture & Event Sources
- **Shared Logic (`src/utils/timelineLogic.ts`)**:
  - Defines `SmartTimelineEvent`, `TimelineEventCategory` (`all | status | assignment | inspection | evidence | resolution`), `TimelineEventVisibility` (`public | citizen_and_authority | internal_authority`), `COMPLAINT_MILESTONE_STAGES`, `computeLifecycleProgress`, and `filterTimelineEvents`.
- **Backend Service (`server/services/timelineService.ts`)**:
  - `getAuthorizedComplaintTimeline`: Merges `issue_history`, `inspections`, and `escalations` for a complaint, orders events chronologically, strips `internal_authority` events from non-authority users, and supports category filtering and `limit`/`offset` pagination.
  - `recordTimelineTransitionEvent`: Validates transitions via `canTransitionStatus`, derives actor identity/role strictly from Firebase Auth + `resolveAuthorityActor`, enforces idempotency via SHA-256 `hist-<hash>` IDs inside a Firestore transaction, writes `issue_history` + `audit_logs`, and dispatches notifications via `dispatchCivicNotification`.
- **API Endpoints (`server/routes/issueRoutes.ts`)**:
  - `GET /api/issues/:id/timeline` (`requireAuth`, `requireActiveAccount`)
  - `POST /api/issues/:id/timeline/events` (`requireAuth`, `requireVerifiedEmail`, `requireActiveAccount`)

## 2. Frontend Integration
- **`src/components/ComplaintTimeline.tsx`**:
  - Displays milestone progress (`Submitted`, `Reviewed`, `Assigned`, `In Progress`, `Resolved`, `Verified & Closed`) plus exceptional state badges (`Rejected`, `Awaiting Citizen Information`, `Duplicate`, `Unable to Resolve`, `Reopened`).
  - Provides filter tabs (`All`, `Status`, `Assignments`, `Inspections`, `Evidence`, `Resolution`), expandable event details, IST timestamps (`Asia/Kolkata`), `<CivicImage />` evidence thumbnails, and `Load older events` pagination.
- **`src/pages/IssueDetailsPage.tsx`**:
  - Renders `<ComplaintTimeline issue={issue} fallbackHistory={history} actorRole={profile?.role ?? 'citizen'} />`.

## 3. Verification Results
- **`npm run lint` (`tsc --noEmit`)**: Exit `0` (`task-3044`).
- **`npm run build` (`vite build`)**: `1,823` modules transformed (`task-3044`).
- **Test Suite (`task-3053`, `.\node_modules\.bin\tsx.cmd --test src/utils/*.test.ts server/*.test.ts firestore.rules.test.ts`)**:
  - `162` tests total: `162` passed, `0` failed, `0` skipped (`13805.54 ms`).
  - `server/timelineEngine.test.ts` verified milestone progress, `internal_authority` hiding from citizens, department isolation, invalid transition rejection (`400`), and idempotent retry deduplication.
- **Note**: Changes have not been committed, pushed, or deployed.

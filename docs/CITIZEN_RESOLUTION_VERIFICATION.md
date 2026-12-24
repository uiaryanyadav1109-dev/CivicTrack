# CivicTrack India — Citizen Resolution Verification & Before/After Evidence

## 1. End-to-End Verification Workflow
1. **Field Resolution Submission (`POST /api/issues/:id/resolution`)**:
   - Implemented in `submitFieldResolution` (`server/services/resolutionVerificationService.ts`).
   - Requires `authority` or `admin` role within the complaint's jurisdiction, `workSummary` (`>= 10` chars), `workPerformed` (`>= 10` chars), and at least 1 valid `afterImageUrls` entry (`isSafeMediaUrl`).
   - Preserves original `imageUrls` and `beforeImageUrl`, records an immutable `issue_resolutions/{resolutionId}` attempt, transitions the complaint to `Awaiting Citizen Confirmation` (never auto-closing on field submission), logs `issue_history` + `audit_logs`, and notifies the reporting citizen.
2. **Citizen Confirm or Dispute (`POST /api/issues/:id/verify-resolution`)**:
   - Implemented in `verifyOrDisputeResolution`.
   - Enforces `issue.citizenId === actor.uid` (or `admin`).
   - **`confirm`**: Records `issue_verifications/{verificationId}` with optional `1–5` star rating and feedback, transitions status to `Closed`, sets `citizenVerified: true`, logs `issue_history` + `audit_logs`, and notifies the assigned officer.
   - **`dispute`**: Requires `reason` (`>= 10` chars) and optional `counterEvidenceUrls`, transitions status to `Reopened`, increments `reopenCount`, creates a `citizen_appeals` record for Department Head / Admin review, logs `issue_history` + `audit_logs`, and notifies the assigned authority.
3. **Idempotency**: Both `submitFieldResolution` and `verifyOrDisputeResolution` use transactional `idempotencyKey` hashing to prevent duplicate records on network retries.

## 2. Before & After Evidence UI
- **`src/components/BeforeAfterComparison.tsx`**:
  - Provides both **Side-by-Side** (desktop 2-column, mobile stacked) and **Comparison Slider** (`input type="range"`) modes backed by `<CivicImage />` (loading skeletons, `onError` fallback, and retry).
- **`src/pages/IssueDetailsPage.tsx`**:
  - Renders `<BeforeAfterComparison />` and enables Citizen Verification controls for both `Resolved` and `Awaiting Citizen Confirmation`.

## 3. Verification Results
- **`npm run lint` (`tsc --noEmit`)**: Exit `0` (`task-3044`).
- **`npm run build` (`vite build`)**: `1,823` modules transformed (`task-3044`).
- **Test Suite (`task-3053`)**: `162` tests — `162` passed, `0` failed, `0` skipped (`13805.54 ms`).
- **`server/resolutionVerification.test.ts`**: Verified evidence requirement (`400`), citizen block on resolution submission (`403`), non-owner block on verification (`403`), `confirm -> Closed`, `dispute -> Reopened` + `citizen_appeals`, idempotent retries, and `<BeforeAfterComparison />` wiring.
- **Note**: Changes have not been committed, pushed, or deployed.

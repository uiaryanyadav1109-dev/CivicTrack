# CivicTrack India — Database Security

## 1. Defense-in-Depth Controls
- **Default-Deny Rules**: Both `firestore.rules` and `storage.rules` end with global `allow read, write: if false;` catch-alls.
- **PII Isolation**: User email, `+91` phone, and private residential address live under `users/{userId}/private/{docId}` (`isOwner || isAdmin`), stripped from public `/map` and `/analytics` responses.
- **Server-Only Write Collections**: `issue_drafts`, `issue_resolutions`, `issue_verifications`, `sla_policies`, `sla_policy_versions`, `sla_job_runs`, `report_exports`, and `uploaded_media` deny all direct client SDK writes (`allow write: if false;`).
- **Backend RBAC**: Every protected Express route verifies the Firebase ID token (`requireAuth`), checks `email_verified` (`requireVerifiedEmail`) and active account status (`requireActiveAccount`), and enforces role, department, and ownership checks (`resolveAuthorityActor`, `canActorViewIssueTimeline`).
- **Verified Checks (`task-3091`)**: `npx eslint firestore.rules` (`0` errors) and `167/167` tests passing (including `firestore.rules.test.ts` and `server/databaseArchitecture.test.ts`).

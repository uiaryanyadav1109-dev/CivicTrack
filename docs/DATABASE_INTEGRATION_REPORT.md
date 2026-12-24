# CivicTrack India — Database Integration Report

- **Firestore Rules & Indexes**: `firestore.rules` (`eslint firestore.rules` exit `0`) and `firestore.indexes.json` cover `users`, `users/{uid}/private/*`, `organizations`, `departments`, `issues`, `issue_drafts`, `issue_history`, `issue_resolutions`, `issue_verifications`, `citizen_appeals`, `inspections`, `escalations`, `notifications`, `sla_policies`, `sla_policy_versions`, `sla_job_runs`, `report_exports`, `audit_logs`, and `uploaded_media`.
- **Storage Integration**: `storage.rules` registered in `firebase.json`; `getAdminStorageBucket()` in `server/services/adminFirestore.ts` integrates with `mediaService.ts` when `FIREBASE_STORAGE_BUCKET` is configured.
- **Offline Drafts**: `src/utils/offlineDrafts.ts` isolates drafts by `uid` in `localStorage` and stores compressed image Blobs in IndexedDB (`civictrack-offline-media-v1`).
- **Backup Tooling**: `server/scripts/backupFirestore.ts` provides safe `--dry-run` and `--export` JSON snapshots into `.gitignore`d `backups/`.

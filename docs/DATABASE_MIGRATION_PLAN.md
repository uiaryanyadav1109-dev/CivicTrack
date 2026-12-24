# CivicTrack India — Database Migration Plan

## 1. Non-Destructive Schema Evolution Principles
- All schema additions (`issue_resolutions`, `issue_verifications`, `uploaded_media`, `issue_drafts`, SLA policy snapshots) are **additive** and backward-compatible with existing `issues`, `issue_history`, and `citizen_appeals` documents.
- Existing `issues` documents without `latestResolutionId` or `afterImageUrls` continue rendering `beforeImageUrl` / `afterImageUrl` / `imageUrls` seamlessly.

## 2. Migration & Rollback Checklist
1. **Pre-Migration Backup**: Run `npx tsx server/scripts/backupFirestore.ts --export` (or `gcloud firestore export`) and verify document counts.
2. **Idempotent Backfill**: Any future backfill script must use `set(..., { merge: true })` and deterministic IDs so retries never duplicate records.
3. **Index & Rules Deployment**: Deploy `firestore.indexes.json`, `firestore.rules`, and `storage.rules` via `firebase deploy --only firestore:rules,firestore:indexes,storage` only after explicit approval.
4. **Rollback**: Because existing fields are never removed or overwritten destructively, rolling back application code restores prior behavior without data loss.

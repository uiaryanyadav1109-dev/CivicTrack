# CivicTrack India — Backup & Recovery

## 1. Current Backup Tooling (`server/scripts/backupFirestore.ts`)
- Non-destructive snapshot CLI covering `users`, `organizations`, `departments`, `jurisdiction_routing_rules`, `issues`, `issue_history`, `issue_resolutions`, `issue_verifications`, `citizen_appeals`, `sla_policies`, `sla_policy_versions`, and `audit_logs`.
- **Dry-run (default)**: `npx tsx server/scripts/backupFirestore.ts` — prints document counts without writing files.
- **JSON Export**: `npx tsx server/scripts/backupFirestore.ts --export` — writes timestamped JSON snapshots into `.gitignore`d `backups/firestore-<timestamp>/`.

## 2. Production GCS Export & Recovery Procedure
- For managed production backups on `civictrack-india-975c4`, configure a dedicated Google Cloud Storage bucket with object versioning and retention, and schedule `gcloud firestore export gs://<backup-bucket>/firestore-$(date +%F)` via Cloud Scheduler.
- **Restore Guardrail**: Always restore into a staging/isolated database first, verify record counts and foreign-key references (`issueId`, `departmentId`), and never run destructive restores directly against production.
- **Status Note**: Automated GCS bucket exports are not yet provisioned in the repository environment (`FIREBASE_STORAGE_BUCKET` is optional/unset by default).

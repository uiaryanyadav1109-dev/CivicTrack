# CivicTrack India — Security Review

For full audit history and redacted findings, see [`SECURITY_AUDIT_REPORT.md`](../SECURITY_AUDIT_REPORT.md) and [`SECURITY.md`](../SECURITY.md).

## Key Verified Controls
- **Authentication:** Firebase ID tokens verified server-side (`server/authMiddleware.ts`); `email_verified == true` enforced on mutations.
- **RBAC & Tenant Isolation:** Server-side role, verified organization, and department checks (`server/middleware/accountGuard.ts`, `slaEngineService.ts`, `reportService.ts`).
- **Database Rules:** Default-deny `firestore.rules` with `allow write: if false` on `issue_drafts`, `sla_policies`, `sla_policy_versions`, `sla_job_runs`, and `report_exports`.
- **Upload & Export Safety:** Binary magic-byte validation, EXIF/XMP/GPS scrubbing, formula-injection escaping (`escapeSpreadsheetCell`), and PDF string sanitization (`sanitizePdfText`).
- **Secrets Hygiene:** `detectUnsafeViteSecrets()` refuses startup on `VITE_`-prefixed secrets; `.gitignore` excludes `.env*`, `firebase-applet-config.json`, and `*-firebase-adminsdk-*.json`.

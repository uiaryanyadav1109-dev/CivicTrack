# CivicTrack India — Security Audit Report

**Project:** CivicTrack India (`civictrack-india-975c4`)  
**Scope:** Backend Express API, Firebase Authentication, Cloud Firestore Security Rules, Media Uploads, Environment Hygiene, and Frontend Bundle Exposure.

## 1. Executive Summary

CivicTrack India enforces defense-in-depth across client rules and server-side APIs:
- **Zero private secrets in `VITE_*` variables:** Enforced at startup by `detectUnsafeViteSecrets()` in `server/env.ts`.
- **Server-mediated complaint & draft writes:** `POST /api/issues` and `/api/issues/drafts*` derive `citizenId` strictly from verified Firebase ID tokens via Firebase Admin SDK (`server/services/issueSubmissionService.ts`).
- **Default-deny Firestore rules:** `firestore.rules` denies all unmatched paths, blocks `issue-draft-*` creates in `issues`, and restricts `issue_drafts`, `sla_policies`, `sla_policy_versions`, and `sla_job_runs` to backend-only writes.
- **Role & jurisdiction isolation:** Authority and SLA pause/escalation operations verify active account status, verified organization membership, and department ownership (`server/middleware/accountGuard.ts`, `server/services/slaEngineService.ts`).

## 2. Verified Controls

| Domain | Control | Location |
| :--- | :--- | :--- |
| **AuthN / Tokens** | Firebase ID token verification & `email_verified` enforcement | `server/authMiddleware.ts` |
| **RBAC / Tenant** | Server-side role, verified organization, and department checks; citizens & field officers blocked from SLA policy/pause mutations | `server/middleware/accountGuard.ts`, `server/services/slaEngineService.ts` |
| **Firestore Rules** | Strict schema (`hasAll`/`hasOnly`), `request.time` checks, owner/dept isolation, `allow write: if false` on backend-only collections | `firestore.rules` |
| **HTTP Headers & CORS** | CSP, HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `COOP`, `Cache-Control: no-store`, strict origin allowlist | `server/app.ts`, `server/env.ts` |
| **Rate Limiting** | Route-group `express-rate-limit` (`20–120 req/min`) | `server/middleware/rateLimiters.ts` |
| **Media Uploads** | 5 MB / 1-file limit, UUID filenames, `nosniff` + sandbox CSP on served images, owner/admin delete check | `server/routes/mediaRoutes.ts`, `server/services/mediaService.ts` |
| **Error Handling** | Log redaction and generic `500` responses in production | `server/middleware/errorHandler.ts`, `server/validation.ts` |
| **Git Hygiene** | `.env*`, `firebase-applet-config.json`, `*.pem`, `*.key`, `service-account*.json`, `firebase-adminsdk*.json`, `uploads/` ignored | `.gitignore` |

## 3. Operational Recommendations

1. **Bootstrap Admin 2FA:** `isBootstrapAdmin()` in `firestore.rules` grants admin access to the designated verified Gmail address; keep 2-Step Verification enabled on that Google account.
2. **Persistent Media Storage:** On Render's default ephemeral filesystem, local `uploads/` files are cleared on restart/redeploy. Attach a Render Persistent Disk or external object storage for long-term photo retention.
3. **Cron Secret Rotation:** Set a strong `SLA_CRON_SECRET` when triggering `POST /api/sla/evaluate` from external cron jobs.

# CivicTrack Security Policy & Configuration Guide

**Product:** CivicTrack — Smart Public Issue Reporting & Resolution Platform  
**Tagline:** Report. Track. Resolve.

---

## 1. Reporting a Security Vulnerability

If you discover a security vulnerability in CivicTrack:

1. **Do not** open a public issue containing exploit details or sensitive credentials.
2. Contact the platform engineering / municipal security administrator directly with:
   - Affected endpoint, collection, or UI route
   - Reproduction steps or proof-of-concept request (using synthetic test data only)
   - Potential security impact
3. Allow remediation and credential rotation before public disclosure.

---

## 2. Secret & Environment Variable Boundaries

CivicTrack strictly separates **frontend-safe public configuration** from **backend-private secrets**:

### Backend-Private Secrets (Server `process.env` only)
Never prefix these with `VITE_` and never import them inside `src/`:
- `GEMINI_API_KEY` — Google Gemini API key used exclusively by `server/geminiService.ts`
- `RESEND_API_KEY` / `SENDGRID_API_KEY` — Optional server-side transactional email keys
- `CORS_ALLOWED_ORIGINS` / `APP_URL` — Explicit HTTPS origin allowlists
- `FIREBASE_PROJECT_ID` — Optional project ID override

On startup, `server/env.ts` validates configuration, fails startup if any sensitive secret name is accidentally exposed via `VITE_` or `NEXT_PUBLIC_`, and never prints secret values to logs.

### Frontend-Safe Public Configuration (`VITE_*` & Web Client Config)
- `VITE_MAP_TILE_URL` & `VITE_MAP_TILE_ATTRIBUTION` — Public OpenStreetMap tile provider settings
- `firebase-applet-config.json` — Standard public Firebase Web SDK configuration (`projectId`, `apiKey`, `authDomain`, `firestoreDatabaseId`). In Firebase, Web API keys identify the project to client SDKs; access control is enforced by Firebase Authentication and hardened `firestore.rules` (and API key HTTP referrer restrictions should be configured in Google Cloud Console before public launch).

---

## 3. Credential Rotation Procedure

If any key or credential is suspected of exposure (in logs, local `.env`, or a Git commit):

1. **Revoke & Regenerate immediately** in Google AI Studio / Google Cloud Console / Email Provider Dashboard.
2. **Update secrets** in AI Studio **Settings > Secrets** (or deployment secret manager) — never in tracked files.
3. **Inspect audit logs** (`/audit_logs` and cloud provider logs) for unauthorized usage during the exposure window.
4. **If committed to Git history**: deleting a file in a new commit does **not** remove it from history. Rotate the exposed credential immediately first, then coordinate history rewriting (`git filter-repo`) across all maintainers if a repository history cleanup is required.

---

## 4. Implemented Security Controls

- **Authentication & RBAC**:
  - Firebase Authentication ID tokens verified server-side via `firebase-admin/auth` (`verifyIdToken`).
  - Protected upload, AI, authority, and admin endpoints verify both verified email (`email_verified == true`) and active account status (`isActive !== false`).
  - Role resolution (`server/firestorePublicReader.ts`) only recognizes `admin` via verified bootstrap admin or `/admins/{uid}` and `authority` via active `/authorities/{uid}` — never trusting mutable profile display fields.
- **Database Security (`firestore.rules`)**:
  - Default-deny catch-all (`match /{document=**} { allow read, write: if false; }`).
  - PII (`email`, `phone`, `address`) isolated in `/users/{uid}/private/info` readable only by owner or Admin.
  - Strict department isolation on `/issues`, `/issue_assignments`, `/inspections`, `/internal_notes`, and `/escalations`.
  - Immutable `/audit_logs` and terminal `Verified` state locking on `/issues`.
  - Notification creation guard preventing citizens from spoofing authority/system notifications.
- **File Upload Protection**:
  - Binary magic-byte inspection (`server/validation.ts`) permitting only valid JPEG, PNG, and WebP buffers up to 5 MB.
  - Explicit rejection of SVG, HTML, PHP, shell scripts, PE (`MZ`), and ELF binaries regardless of filename extension.
  - UUID filenames served with `X-Content-Type-Options: nosniff`, `Content-Disposition: inline`, and sandboxed `Content-Security-Policy`.
- **HTTP Headers, CORS & Rate Limiting**:
  - Strict explicit CORS origin allowlist (local dev origins separated from `NODE_ENV=production`; wildcard `*` origins disallowed).
  - Security headers (`Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Strict-Transport-Security` in HTTPS/production, `X-Powered-By` disabled).
  - Per-route rate limits across `/api/ai/*`, `/api/uploads/*`, `/api/authority/*`, `/api/admin/*`, `/api/map/*`, and `/api/auth/me`.
- **Safe Error Handling & Logging**:
  - Redaction helpers strip Bearer tokens, API keys, and emails from server logs and production HTTP error responses.

---

## 5. Production Deployment Checklist

Before deploying CivicTrack to a public production domain:

1. Enable **HTTP Referrer Restrictions** on the Firebase Web API key in Google Cloud Console (`https://<your-domain>/*`).
2. Enable **API Restrictions** on `GEMINI_API_KEY` and store it only in your server secret manager.
3. Enable **Firebase App Check** (reCAPTCHA Enterprise / v3) to protect Firestore and Firebase Auth quotas from automated abuse.
4. Set `NODE_ENV=production`, `APP_URL=https://<your-production-domain>`, and verify `CORS_ALLOWED_ORIGINS` contains only trusted HTTPS origins.
5. Configure a commercial/dedicated map tile URL in `VITE_MAP_TILE_URL` if high public traffic exceeds OpenStreetMap volunteer tile limits.
6. Confirm Email/Password and Google providers in Firebase Console and review `firestore.rules` before broad release.

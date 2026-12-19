# CivicTrack India Security Policy & Configuration Guide

**Product:** CivicTrack India — Smart Public Issue Reporting & Resolution Platform  
**Tagline:** Report. Track. Resolve.

---

## 1. Reporting a Security Vulnerability

If you discover a security vulnerability in CivicTrack India:

1. **Do not** open a public issue containing exploit details or sensitive credentials.
2. Contact the platform engineering / municipal security administrator directly with:
   - Affected endpoint, Firestore collection, or UI route
   - Reproduction steps or proof-of-concept request (using synthetic test data only)
   - Potential security impact
3. Allow remediation and credential rotation before public disclosure.

---

## 2. Secret & Environment Variable Boundaries

CivicTrack India enforces a strict separation between **frontend-safe configuration** and **backend-private secrets**:

### Backend-Private Secrets (`server/env.ts` & Server `process.env` only)
Never prefix these with `VITE_` or `NEXT_PUBLIC_` and never import them inside `src/`:
- `GEMINI_API_KEY` — Google Gemini API key consumed exclusively by `server/geminiService.ts`
- `GENIFFY_API_KEY` — Optional Geniffy Memory API key consumed exclusively by `server/services/geniffyService.ts`
- `RESEND_API_KEY` / `SENDGRID_API_KEY` — Optional server-side transactional email credentials
- `CORS_ALLOWED_ORIGINS` / `APP_URL` — Explicit HTTPS origin allowlists
- `FIREBASE_PROJECT_ID` — Optional project ID override

On startup, `server/env.ts` fails startup if any sensitive secret name is exposed via `VITE_` or `NEXT_PUBLIC_`, and diagnostic endpoints (`/api/health`) expose only boolean configuration indicators.

### Frontend-Safe Public Configuration (`VITE_*` & `firebase-applet-config.json`)
- `VITE_MAP_*_TILE_URL` & `VITE_MAP_TILE_ATTRIBUTION` — Public Leaflet basemap endpoints (street, light, dark, terrain, satellite)
- `firebase-applet-config.json` — Standard public Firebase Web SDK identifiers (`projectId`, `apiKey`, `authDomain`, `firestoreDatabaseId`); access control is enforced by Firebase Auth + `firestore.rules` + server Bearer verification.

---

## 3. Credential Rotation Procedure

If any key or credential is suspected of exposure:

1. **Revoke & Regenerate immediately** in Google AI Studio / Google Cloud Console / Email Provider Dashboard.
2. **Update secrets** via platform Secrets / runtime environment configuration — never in source control.
3. **Audit access logs** (`/audit_logs` and cloud provider logs) across the exposure window.
4. **Purge Git history** (`git filter-repo`) if credentials were committed, after rotating compromised keys first.

---

## 4. Implemented Security Controls

- **Authentication, RBAC & Account Guards**:
  - Firebase ID tokens verified server-side (`server/authMiddleware.ts` using `verifyIdToken`).
  - Protected upload, AI, authority, and admin endpoints verify verified email (`email_verified == true`) and active account status (`server/middleware/accountGuard.ts`).
  - Elevated roles (`admin` via bootstrap or `/admins/{uid}`, `authority` via active `/authorities/{uid}`) are resolved from protected Firestore documents rather than mutable user profile fields.
- **SSE Stream Ticket Isolation**:
  - `POST /api/notifications/stream-token` exchanges a verified Bearer JWT for an opaque, 60-second single-use ticket (`crypto.randomUUID()`), ensuring Firebase tokens are never placed in query strings or server access logs.
- **Media Validation & Binary EXIF/XMP Scrubbing (`server/services/mediaService.ts`)**:
  - Binary magic-byte inspection rejects SVG, HTML, PHP, shell scripts, PE (`MZ`), and ELF binaries regardless of extension or declared MIME.
  - Binary parsers strip JPEG `APP1..APP15` & `COM` segments (EXIF GPS coordinates, camera metadata, XMP, IPTC), PNG non-critical metadata chunks (`eXIf`, `tEXt`, `iTXt`, `zTXt`, `tIME`, `iCCP`), and WebP `EXIF`/`XMP `/`ICCP` chunks before saving under UUID filenames.
  - `DELETE /api/uploads/:filename` validates canonical path bounds and restricts deletion strictly to the original uploader or an administrator.
  - Saved images are served with `X-Content-Type-Options: nosniff`, `Content-Disposition: inline`, and `Content-Security-Policy: default-src 'none'; sandbox`.
- **Database Security (`firestore.rules`)**:
  - Default-deny catch-all (`match /{document=**} { allow read, write: if false; }`).
  - PII (`email`, `phone`, `address`), user settings (`settings`), and onboarding progress (`onboarding`) isolated inside `/users/{uid}/private/{docId}` (`isOwner(userId) || isAdmin()`).
  - Department isolation across `/issues`, `/issue_assignments`, `/inspections`, `/internal_notes`, and `/escalations`.
- **Role Governance, Account Lifecycle & Seed Safety**:
  - `POST /api/auth/registration-check` forces `assignedRole: 'citizen'`; `POST /api/auth/role-change-request` rejects self-assignment of `admin`, `field_officer`, or `department_head` (`403`).
  - `GET /api/settings/export` enforces `req.authUser.uid` ownership and formula-injection-safe CSV escaping; `POST /api/settings/deletion-request` requires `"DELETE MY ACCOUNT"` + re-authentication on `/account/delete` while preserving municipal audit logs.
  - `server/scripts/seedIndiaDemo.ts` refuses to run in `NODE_ENV=production` and never overwrites non-demo (`isDemoSeed !== true`) records.
- **HTTP Security Headers, CSP, CORS & Rate Limiting**:
  - Strict CORS origin allowlist (`server/app.ts`) separating development hosts from `NODE_ENV=production`.
  - CSP covering Leaflet basemap tile origins (`tile.openstreetmap.org`, `*.basemaps.cartocdn.com`, `*.opentopomap.org`, `server.arcgisonline.com`), `object-src 'none'`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security`.
  - Route-specific rate limiters (`server/middleware/rateLimiters.ts`) and formula-injection-safe RFC 4180 CSV exports (`buildAnalyticsCsv`).

---

## 5. Production Deployment Checklist

1. Restrict the Firebase Web API key via **HTTP Referrer Restrictions** in Google Cloud Console (`https://<your-domain>/*`).
2. Restrict `GEMINI_API_KEY` APIs and keep it strictly in server environment secrets.
3. Enable **Firebase App Check** (reCAPTCHA Enterprise / v3) to safeguard Firestore & Auth quotas.
4. Configure `NODE_ENV=production`, `APP_URL`, and `CORS_ALLOWED_ORIGINS` for production domains only.
5. Configure dedicated tile endpoints (`VITE_MAP_*_TILE_URL`) if public traffic exceeds open volunteer tile limits.

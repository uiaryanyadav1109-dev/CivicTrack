# CivicTrack India — Security Audit Report

**Audit Date:** 2026-12-21  
**Project:** CivicTrack India (`civictrack-india-975c4`)  
**Scope:** Full repository (`src/`, `server/`, `public/`, `docs/`, `.github/`, `firestore.rules`, `.gitignore`, `package.json`, `dist/`), tracked files, and Git commit history.

## 1. Tools & Commands Executed

- `git ls-files` & `git log --all -p --no-color` secret-pattern scan (`secret_scan.ts`)
- `npm audit --omit=dev` (production dependency vulnerability check)
- `npx eslint firestore.rules` (`@firebase/eslint-plugin-security-rules`)
- `npm run lint` (`tsc --noEmit`)
- `npm run build` (`vite build`) & `dist/` private-secret scan
- `npx tsx --test src/utils/*.test.ts server/*.test.ts firestore.rules.test.ts`

## 2. Findings by Severity

### Critical / High
- **None found** in current tracked source files, `dist/` production bundle, or `npm audit --omit=dev` (`0` vulnerabilities).

### Medium
- **Historical `firebase-applet-config.json` in Git history (`65e66452`, `dee8fbd0`, `3ffc4220`):**
  - *Details:* `firebase-applet-config.json` containing Firebase's public Web SDK `apiKey` (`AIzaSy...hPUQ`, `AIzaSy...OVhQ`) was committed in earlier history before being untracked and gitignored.
  - *Assessment:* Firebase Web API keys are public client identifiers (not private service-account keys), and access control is enforced by Firebase Auth + `firestore.rules`. However, HTTP Referrer Restrictions should be verified in Google Cloud Console.
- **Admin SDK pattern coverage in `.gitignore` & `server/env.ts` (Fixed):**
  - *Details:* `.gitignore` matched `firebase-adminsdk*.json` but not `<project>-firebase-adminsdk-*.json` (e.g., downloaded Firebase Console filenames), and `PRIVATE_SECRET_PATTERNS` in `server/env.ts` omitted `GENIFFY_API_KEY`, `SLA_CRON_SECRET`, and `GOOGLE_APPLICATION_CREDENTIALS`.
  - *Fix Applied:* Strengthened `.gitignore` (`*-firebase-adminsdk-*.json`, `*service-account*.json`, database dumps, Python venvs, `.emulator-data/`) and expanded `PRIVATE_SECRET_PATTERNS` in `server/env.ts`.

### Low / Informational
- **Ephemeral `uploads/` on Render (`server/routes/mediaRoutes.ts`):** Local disk uploads are wiped on Render restarts unless a Render Persistent Disk or object storage is attached.
- **Hardcoded Bootstrap Admin Email (`firestore.rules`):** `isBootstrapAdmin()` relies on verified email match; 2-Step Verification (2FA) should remain enabled on that Google account.

## 3. Verified Security Controls

| Domain | Control | Location |
| :--- | :--- | :--- |
| **AuthN / Tokens** | Firebase ID token verification & `email_verified` enforcement | `server/authMiddleware.ts` |
| **RBAC / Tenant** | Server-side role, verified org, and department checks; citizens & field officers blocked from SLA policy/pause mutations | `server/middleware/accountGuard.ts`, `server/services/slaEngineService.ts` |
| **Firestore Rules** | Default-deny catch-all, strict schema checks, `issue-draft-*` blocked in `issues`, backend-only writes on `issue_drafts`, `sla_policies`, `sla_policy_versions`, `sla_job_runs` | `firestore.rules` |
| **HTTP Headers & CORS** | CSP, HSTS, `nosniff`, `Referrer-Policy`, `COOP`, `Cache-Control: no-store`, strict origin allowlist | `server/app.ts`, `server/env.ts` |
| **Rate Limiting** | Route-group `express-rate-limit` (`20–120 req/min`) | `server/middleware/rateLimiters.ts` |
| **Media Uploads** | 5 MB / 1-file limit, magic-byte validation, EXIF/XMP/GPS binary stripping, UUID filenames | `server/routes/mediaRoutes.ts`, `server/services/mediaService.ts` |
| **Error Handling** | Log redaction and generic `500` responses in production | `server/middleware/errorHandler.ts`, `server/validation.ts` |

## 4. Manual Actions Required from Repository Owner

1. Verify **HTTP Referrer Restrictions** (`https://civictrack-ap4j.onrender.com/*`) are enabled on the Firebase Web API key in Google Cloud Console.
2. Confirm **2-Step Verification (2FA)** is enabled on the bootstrap admin Google account.
3. Attach a **Render Persistent Disk** (or external object storage) if uploaded evidence photos must persist across Render deploys.

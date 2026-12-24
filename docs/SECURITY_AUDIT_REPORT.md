# CivicTrack India — Security Audit Report

## 1. Secrets & Repository Hygiene
- **Check (`git ls-files`)**: Only `.env.example` matched env/credential patterns; `.env.local`, `firebase-applet-config.json`, service-account JSONs, and key files are excluded by `.gitignore`.
- **Frontend `VITE_` Scan (`src/`)**: `0` private/admin/AI secret keys exposed in `VITE_*` variables; `detectUnsafeViteSecrets()` enforces startup rejection.

## 2. Findings & Remediations
| Severity | Component | Root Cause | Fix Implemented | Status |
|---|---|---|---|---|
| **High** | `server/services/mediaService.ts` | Ephemeral disk `uploads/` wiped on container restarts causing `404` | Added Firebase Storage bucket + Firestore `uploaded_media` persistence & recovery | **Verified (`task-3119`)** |
| **Medium** | `firestore.rules` | `uploaded_media`, `issue_resolutions`, `issue_verifications` relied on implicit catch-all | Added explicit `allow write: if false` / `allow read, write: if false` rules | **Verified (`task-3119`)** |
| **Medium** | `storage.rules` & `firebase.json` | Missing Firebase Storage rules file | Created default-deny `storage.rules` (`5 MB`, `image/(jpeg\|png\|webp)`) | **Verified (`task-3119`)** |
| **Low** | `server/middleware/errorHandler.ts` | Error JSON responses omitted `requestId` correlation | Added `requestId` to all `MulterError`, `CORS`, and `500` responses & logs | **Verified (`task-3119`)** |
| **Info** | `npm audit` / Java Emulator | Offline sandbox & missing local `java` prevented live `npm audit` and Emulator Suite | Documented; run `npm audit --omit=dev` and Emulator Suite in CI/CD | **Blocked locally** |

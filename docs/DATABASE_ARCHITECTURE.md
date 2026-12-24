# CivicTrack India — Database Architecture

## 1. Authoritative Data Sources
- **Identity**: Firebase Authentication (`src/lib/firebase.ts`, verified server-side in `server/authMiddleware.ts`).
- **Structured Database**: Cloud Firestore (`firestore.rules`, `firestore.indexes.json`) using explicit `firestoreDatabaseId` from `firebase-applet-config.json`.
- **Media Storage**:
  1. **Primary Cloud Storage (when `FIREBASE_STORAGE_BUCKET` is set)**: Firebase Cloud Storage (`storage.rules`, `getAdminStorageBucket()` in `server/services/adminFirestore.ts`).
  2. **Fallback Persistence (when Storage bucket is unavailable)**: Firestore `uploaded_media/{filename}` (`<= 700 KB` sanitized binary) + local disk `uploads/` cache (`server/services/mediaService.ts`).
- **Offline Client Cache**: `localStorage` draft metadata + IndexedDB Blob store (`civictrack-offline-media-v1` / `draft_photos` in `src/utils/offlineDrafts.ts`).

## 2. Backend-Mediated Mutation Architecture
Sensitive operations are mediated through Express + Firebase Admin SDK (`server/app.ts`) rather than direct browser writes:
- `POST /api/issues` & `/api/issues/drafts/*` (`issueSubmissionService.ts`)
- `GET/POST /api/issues/:id/timeline*` (`timelineService.ts`)
- `GET/POST /api/issues/:id/resolution` & `POST /api/issues/:id/verify-resolution` (`resolutionVerificationService.ts`)
- `POST/GET/DELETE /api/uploads/*` (`mediaService.ts`)
- `POST /api/sla/*` (`slaEngineService.ts`), `/api/reports/*` (`reportService.ts`), `/api/notifications/*` (`notificationService.ts`).

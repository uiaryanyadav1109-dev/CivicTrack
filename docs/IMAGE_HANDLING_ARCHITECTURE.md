# CivicTrack India — Image Handling Architecture

## 1. End-to-End Lifecycle
1. **Selection & EXIF Extraction (`ReportIssuePage.tsx`, `src/utils/mediaCapture.ts`)**:
   - Accepts `image/jpeg`, `image/png`, `image/webp` (up to 5 photos per complaint).
   - Reads optional EXIF GPS coordinates from the original JPEG before compression, then compresses client-side via `compressImageFile` (`max 5 MB`, typically `80–300 KB`).
   - Prevents duplicate file selection and creates a temporary `blob:` preview URL (revoked on removal).
2. **Offline Persistence (`src/utils/offlineDrafts.ts`)**:
   - Stores the compressed `File` Blob in IndexedDB (`civictrack-offline-media-v1` / `draft_photos`) keyed by `${uid}:${draftId}:${photoId}`, and draft metadata in `localStorage`.
   - Distinguishes `uploading`, `uploaded`, `queued_offline`, and `failed` states; never marks locally cached files as uploaded.
   - On draft restore or final submit, `ReportIssuePage` hydrates previews from IndexedDB or uploads any queued Blobs before committing the complaint.
3. **Upload, Sanitization & Persistent Storage (`server/routes/mediaRoutes.ts`, `server/services/mediaService.ts`)**:
   - Authenticated, email-verified users upload via `POST /api/uploads/image` (Multer memory storage, `5 MB` limit, `uploadRateLimiter`).
   - `processAndSaveUpload` validates magic bytes, strips JPEG/PNG/WebP EXIF/XMP/IPTC metadata, generates a UUID filename, writes to local `uploads/` cache, and persists the sanitized binary (`<= 700 KB`) to Firestore `uploaded_media/{filename}`.
   - Returns `{ url: "/api/uploads/<uuid>.<ext>", filename, mimeType, size, metadataStripped }`.
4. **Retrieval & Cache Warming (`GET /api/uploads/:filename`)**:
   - `resolveUploadMedia` checks local disk first; on cache miss (e.g., after Render container restart), fetches from Firestore `uploaded_media/{filename}`, re-warms local disk asynchronously, and serves with `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'; sandbox`.
5. **Frontend Rendering (`CivicImage.tsx`, `CivicEvidenceGallery.tsx`, `IssueCard.tsx`)**:
   - Displays a loading skeleton until `onLoad`, lazy-loads offscreen images, and renders a clean fallback with a `Retry` button on `onError`.

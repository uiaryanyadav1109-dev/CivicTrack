# CivicTrack India — Data Storage Guide

## 1. Storage Paths & Security Rules (`storage.rules`)
- `users/{userId}/profile/{fileId}` — Email-verified owner-only write (`<= 5 MB`, `image/(jpeg|png|webp)`), authenticated read.
- `issues/{issueId}/{evidenceType}/{fileId}` — Server-mediated writes via Firebase Admin SDK (`allow write: if false;` on client SDK).
- `issues/uploads/{filename}` — Server-mediated upload path used by `mediaService.ts` when `FIREBASE_STORAGE_BUCKET` is configured.

## 2. Upload Validation & Metadata Scrubbing
1. Client compresses JPEG/PNG/WebP images (`src/utils/mediaCapture.ts`) after extracting optional EXIF GPS coordinates.
2. `POST /api/uploads/image` (`server/routes/mediaRoutes.ts`) enforces `5 MB` Multer limit, verified Firebase Auth, and `uploadRateLimiter`.
3. `processAndSaveUpload` (`server/services/mediaService.ts`) verifies magic-byte signatures (`validateImageBuffer`), strips JPEG/PNG/WebP EXIF/XMP/IPTC metadata (`stripImageMetadata`), generates a UUID filename, writes to `getAdminStorageBucket()` (or `uploaded_media` fallback) + local `uploads/` cache, and returns `/api/uploads/<uuid>.<ext>`.
4. `GET /api/uploads/:filename` serves from local disk -> Storage bucket -> `uploaded_media` with `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'; sandbox`.

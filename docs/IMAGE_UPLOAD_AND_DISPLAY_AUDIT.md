# CivicTrack India — Image Upload & Display Audit Report

## 1. Root Cause Analysis

### A. Broken Dashboard / Recent Complaint Images (`404`)
- **Cause**: `server/services/mediaService.ts` previously stored uploaded photographs only on local container disk (`process.cwd()/uploads/<uuid>.<ext>`). On ephemeral hosting (such as Render), container restarts, spin-downs, or redeploys wipe the local `uploads/` directory while Firestore complaint documents retain `imageUrls: ['/api/uploads/<uuid>.<ext>']`. Subsequent `GET /api/uploads/:filename` requests returned `404 Not Found`.
- **Secondary Cause**: `IssueCard.tsx` rendered raw `<img>` elements with no `onError` fallback or loading skeleton, causing broken-image icons and raw `alt` text to appear when an image URL failed to load.

### B. Reporting Preview, Object URLs & Duplicate Uploads
- **Cause**: `ReportIssuePage.tsx` created `blob:` preview URLs via `URL.createObjectURL(compressed.file)` without calling `URL.revokeObjectURL` when removing photos, and did not guard against duplicate file selections or re-uploading photos that already had `uploadedUrl`.

## 2. Repairs Implemented
1. **Persistent Media Backing (`server/services/mediaService.ts` & `server/routes/mediaRoutes.ts`)**:
   - `processAndSaveUpload` now persists sanitized compressed images (up to `700 KB`) to Firestore collection `uploaded_media/{filename}` via `getAdminFirestore()` in addition to the local `uploads/` cache.
   - Added `resolveUploadMedia(filename, uploadsDir)` so `GET /api/uploads/:filename` serves from local disk when present and transparently recovers from Firestore `uploaded_media/{filename}` (re-warming local disk) if the local file was wiped.
   - `deleteUploadedMediaFile` deletes from both local disk and Firestore `uploaded_media/{filename}` while enforcing `ownerUid === actorUid || isAdmin`.
2. **Resilient Rendering & Lightbox (`src/components/CivicImage.tsx` & `src/components/CivicEvidenceGallery.tsx`)**:
   - Added `<CivicImage />` with `ct-skeleton-shimmer` loading state, clean `onError` fallback card, optional `Retry` button, `loading="lazy"`, and `decoding="async"`.
   - Added `<CivicEvidenceGallery />` with responsive thumbnail grid, keyboard-accessible lightbox (`Escape`, `ArrowLeft`, `ArrowRight`), and empty state.
   - Updated `src/components/IssueCard.tsx` to render `<CivicImage />`.
3. **Reporting & Offline Draft Lifecycle (`src/pages/ReportIssuePage.tsx`)**:
   - Added duplicate file detection (`fileName` + `sizeBytes`), early-return guard in `handleRetryPhotoUpload` when `uploadedUrl` already exists, and `URL.revokeObjectURL` cleanup in `handleRemovePhoto`.

## 3. Security Controls Verified
- Magic-byte signature validation (`validateImageBuffer`) rejects SVG/HTML/active payloads.
- Server-side EXIF/XMP/IPTC metadata scrubbing (`stripImageMetadata`) removes private GPS/device tags before storage and serving.
- `GET /api/uploads/:filename` sets `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, and `Content-Disposition: inline`.
- `POST /api/uploads/image` and `DELETE /api/uploads/:filename` require verified Firebase Auth and active account status.

## 4. Verification Results
- **`npm run lint` (`tsc --noEmit`)**: Passed (`exit code 0`, `task-2874`).
- **`npm run build` (`vite build`)**: Passed (`1,819` modules transformed, `task-2874`).
- **Test Suite (`task-2883`, `.\node_modules\.bin\tsx.cmd --test src/utils/*.test.ts server/*.test.ts firestore.rules.test.ts`)**:
  - `156` tests total: `156` passed, `0` failed, `0` skipped (`12618.46 ms`).
  - `server/mediaPersistence.test.ts` verified real PNG validation, SVG/script rejection, path traversal denial, `403` cross-user delete protection, and `CivicImage`/`CivicEvidenceGallery` integration.
- **Limitation**: Live browser DevTools inspection against Render production was not executed in this local run; changes have not been committed, pushed, or deployed.

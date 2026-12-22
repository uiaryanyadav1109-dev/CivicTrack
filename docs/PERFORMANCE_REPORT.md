# CivicTrack India — Performance Report

## Frontend Optimizations
- **Route-Level Code Splitting:** Heavy pages (`InteractiveMapPage`, `AdminDashboardPage`, `SlaDashboardPage`, `ReportsCentrePage`, `IssueDetailsPage`, `ReportIssuePage`) are lazy-loaded in `src/App.tsx`.
- **3D Heritage Scene Isolation:** `IndianHeritageScene` (`three`) is split into a separate lazy chunk loaded **only** when `colorTheme === 'tricolour'` on the hero section, with `IntersectionObserver` and `visibilitychange` pausing, DPR capping (`<= 1.75` desktop, `<= 1.25` mobile), and `InstancedMesh` jaali geometry.
- **Zero-Re-Render Custom Cursor:** `CustomCursor` uses `requestAnimationFrame` and direct `transform: translate3d(...)` DOM updates with zero React state updates on `pointermove`.

## Backend & Database Optimizations
- **Firestore Composite Indexes (`firestore.indexes.json`):** Added indexes for `issues` (`citizenId + idempotencyKey`, `citizenId + createdAt`) and `issue_drafts` (`citizenId + updatedAt`), alongside `notifications` and department/category queries.
- **AI & Geniffy Resilience:** `aiCache.ts` caches repeated AI responses; `geniffyService.ts` enforces a 2.5s fail-open timeout so optional memory recall never blocks primary workflows.
- **Export TTL Cleanup:** `cleanupExpiredReportExports` removes expired export files and records automatically.

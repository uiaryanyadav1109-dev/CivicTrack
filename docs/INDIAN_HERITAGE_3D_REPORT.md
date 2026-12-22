# CivicTrack India — 3D Indian Heritage Background Report

**Date:** 2026-12-22  
**Theme Scope:** Activates **only** when `colorTheme === 'tricolour'` (`Indian Tricolour | तिरंगा थीम`). All other themes (`aurora`, `emerald`, `sunset`, `midnight`, `paper`) remain untouched.

## 1. Components Created & Modified

- **Created (`src/components/visual/indian-heritage/`):**
  - `heritageSceneBuilders.ts` — procedural Three.js builders (`buildHeritageLighting`, `buildAshokaInspiredWheel` with 24 spokes, `buildHeritageArchitecture`, `buildJaaliGeometry` via `InstancedMesh`, `buildHeritageParticles`).
  - `IndianHeritageScene.tsx` — lazy-loaded WebGL Three.js scene with pointer/scroll parallax, `IntersectionObserver` + `visibilitychange` pausing, DPR capping, live Light/Dark material updates, and full `.dispose()` cleanup.
  - `HeritageSceneFallback.tsx` — zero-WebGL static CSS/SVG architectural & 24-spoke fallback for reduced-motion, mobile/non-hero contexts, and WebGL failure.
  - `HeritageBackgroundController.tsx` — theme & accessibility gate (`hero`, `auth`, `subtle` variants).
- **Modified:**
  - `src/pages/LandingPage.tsx` (`variant="hero"`), `src/pages/LoginPage.tsx` (`variant="auth"`), `src/pages/RegisterPage.tsx` (`variant="auth"`), `src/components/DashboardLayout.tsx` (`variant="subtle"`).
  - `src/utils/indianHeritage3d.test.ts` — automated Three.js geometry, particle budget, and theme-gating tests.

## 2. Rendering Technology & Visual Effects

- **Technology:** Procedural **Three.js** (`three` + `@types/three`) loaded asynchronously via `React.lazy(() => import('./IndianHeritageScene'))` so non-Tricolour themes and initial page paint pay zero WebGL bundle cost.
- **Visual Elements:**
  - Warm sandstone & marble procedural archways + floating carved panel.
  - Single-draw-call `InstancedMesh` geometric jaali lattice (`24` apertures).
  - Accurate **24-spoke** Ashoka-inspired wheel in Ashoka Navy (`#000080` light / `#60A5FA` dark) with subtle rotation.
  - Balanced Saffron (`#FF9933`), Ivory, and India Green (`#138808`) point lights + atmospheric fog.
  - Gentle pointer parallax and scroll-linked depth (`pointer-events-none`, `aria-hidden="true"`, `z-10` foreground).

## 3. Performance, Responsive & Fallback Behavior

- **Lazy Loading:** `IndianHeritageScene` is split into its own Vite async chunk.
- **Visibility & Tab Pausing:** `IntersectionObserver` pauses rendering when scrolled off-screen; `document.visibilitychange` pauses when the browser tab is inactive.
- **Mobile & Reduced Motion:** Mobile caps DPR at `1.25`, reduces particles from `105` to `42`, and disables mouse parallax. Users with `reducedMotion` or OS `prefers-reduced-motion: reduce` receive the static `HeritageSceneFallback`.
- **Memory Cleanup:** Unmount cancels `requestAnimationFrame`, disconnects observers/listeners, and disposes every geometry, material, and `WebGLRenderer`.

## 4. Verification

- `npm run lint` (`tsc --noEmit`)
- `npm run build` (`vite build` — verifies separate lazy chunk for `IndianHeritageScene`)
- `npx tsx --test src/utils/*.test.ts server/*.test.ts firestore.rules.test.ts` (includes `indianHeritage3d.test.ts`)

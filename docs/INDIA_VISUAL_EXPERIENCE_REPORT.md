# CivicTrack India — India Visual Experience & Hero Network Report

## 1. What Was Removed
- **Oversized Hero Map Preview (`src/pages/LandingPage.tsx`)**: Removed the `<CivicMap />` preview (including Leaflet tiles, zoom/layer controls, and attribution bar) and its unused `CivicMap` import from the right-hand column of the landing page hero section.
- **Preserved Functionality**:
  - Kept the complaint summary card directly below the hero visual (`selectedMapIssue.complaintNumber`, `areaWard`, `cityTown`, `title`, `StatusBadge`, and `/issues/:id` details link), plus a `Next` button to cycle through loaded issues.
  - Preserved `<CivicMap />` across all operational pages where genuine interactive GIS mapping is required (`/map`, `/report`, `/nearby`, and authority/field workflows).

## 2. What Replaced It
- **`src/components/visual/indiaGeoNetwork.ts`**:
  - Defines verified WGS84 coordinates for 9 Indian cities (`New Delhi`, `Jaipur`, `Lucknow`, `Guwahati`, `Kolkata`, `Mumbai`, `Hyderabad`, `Bengaluru`, `Chennai`), India's mainland geographical boundary coordinates, 12 inter-city network routes, and a cosine-corrected `projectIndiaLatLng(lat, lng)` projection helper.
- **`src/components/visual/IndiaCivicPulse.tsx`**:
  - Renders **India's Connected Civic Network** with India's geographical outline, subtle saffron/white/green edge illumination, a restrained 24-spoke Ashoka Chakra geometric detail, animated inter-city arcs with traveling light particles, glowing city nodes with pulse rings, and interactive hover/tap coordinate inspection (`lat°N, lng°E`).
  - Contains **zero** fabricated complaint counts, resolution rates, or government endorsement claims.

## 3. How the Digital India Background Animation Works
- **3D WebGL Layer (`src/components/visual/indian-heritage/heritageSceneBuilders.ts` & `IndianHeritageScene.tsx`)**:
  - Added `buildIndiaNetworkLayer(mode)` to project India's silhouette, 9 glowing city nodes, elevated quadratic Bezier arcs, and animated light pulses into Three.js.
  - Reduced `FogExp2` density (`0.018` light / `0.022` dark) and repositioned the 24-spoke Ashoka Chakra-inspired centerpiece, sandstone arches, and instanced jaali lattice so they are clearly visible in the hero backdrop rather than occluded behind the right-hand card.
  - Set `z-[1]` and `pointer-events-none` on the WebGL container so it renders above the base hero background and below the `z-10` content container.
- **SVG/CSS Fallback (`src/components/visual/indian-heritage/HeritageSceneFallback.tsx` & `HeritageBackgroundController.tsx`)**:
  - Renders the India silhouette, 9 city nodes, animated connection arcs, 24-spoke geometric motif, and jaali lattice when `reducedMotion` / `prefers-reduced-motion` is active, on `auth`/`subtle` variants, or if WebGL fails.

## 4. Theme, Performance & Accessibility
- **Theme Compatibility**:
  - `IndiaCivicPulse` adapts to all 6 CivicTrack color themes (`tricolour`, `aurora`, `emerald`, `sunset`, `midnight`, `paper`) in both Light and Dark modes.
  - In `tricolour` mode, uses Saffron (`#FF9933`), India Green (`#138808` / `#22C55E` in dark), Chakra Navy (`#000080` / `#60A5FA` in dark), Ivory (`#FFFCF5`), and Warm Sandstone (`#F7F5EF`).
- **Performance & Accessibility**:
  - Lazy-loads `IndianHeritageScene` (`React.lazy` + `Suspense`) so Three.js is only fetched when `colorTheme === 'tricolour'`.
  - Pauses SVG/WebGL animations when offscreen (`IntersectionObserver`), when the tab is hidden (`document.hidden`), or when `reducedMotion` / `(prefers-reduced-motion: reduce)` is enabled.
  - Hides secondary city labels on narrow mobile viewports (`hidden sm:inline`) to prevent label overlap while keeping all 9 nodes interactive and keyboard-focusable.

## 5. Verification Results (`task-2630`)
- **`npm run lint` (`tsc --noEmit`)**: Passed (`exit code 0`, `0` errors).
- **`npm run build` (`vite build`)**: Passed (`1,816` modules transformed).
- **Test Suite (`.\node_modules\.bin\tsx.cmd --test src/utils/*.test.ts server/*.test.ts firestore.rules.test.ts`)**:
  - `146` tests total: `146` passed, `0` failed, `0` skipped (`15575.98 ms`).
  - Covers `INDIA_NETWORK_CITIES`, `projectIndiaLatLng`, `buildIndiaOutlineSvgPath`, `buildIndiaNetworkLayer`, and `LandingPage.tsx` (`CivicMap` removed, `IndiaCivicPulse` & `selectedMapIssue` preserved).
- **Note**: Verification above covers static TypeScript checks, production bundling, and Node unit/structural tests; live browser visual inspection was not executed in this run.

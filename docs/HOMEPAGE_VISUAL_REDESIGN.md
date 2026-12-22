# CivicTrack India — Homepage Visual Redesign Report

## 1. Complete Removal of Homepage Map Visuals
- **Removed Files**:
  - `src/components/visual/IndiaCivicPulse.tsx` (deleted)
  - `src/components/visual/indiaGeoNetwork.ts` (deleted)
- **Removed from `src/pages/LandingPage.tsx`**:
  - Removed all hero map/city-network components, `CivicMap` / `IndiaCivicPulse` imports, `StatusBadge` unused import, `selectedMapIssue` state, and the complaint preview card below the right-hand hero visual.
- **Removed from Background Heritage Layers**:
  - Removed `buildIndiaNetworkLayer` and `indiaGeoNetwork` references from `src/components/visual/indian-heritage/heritageSceneBuilders.ts` and `src/components/visual/indian-heritage/IndianHeritageScene.tsx`.
  - Replaced the India outline and city nodes in `src/components/visual/indian-heritage/HeritageSceneFallback.tsx` with abstract Indian architectural arches, jaali lattice, and the 24-spoke geometric motif.
- **Preserved Maps Elsewhere**:
  - `<CivicMap />` remains completely intact across `/map` (Explore Map), `/report` (location selection), `/nearby`, and authority/field-operation pages.

## 2. New Hero Right-Column Visual: "India — Heritage Meets the Future"
- **`src/components/visual/IndiaHeritageArtCanvas.tsx`** (lazy-loaded WebGL chunk `5.74 kB` gzip `2.65 kB`):
  - **24-Spoke Ashoka Chakra-Inspired Centerpiece**: Rotating 3D torus/spoke geometric structure (`ASHOKA_SPOKE_COUNT = 24`).
  - **Layered Sandstone & Marble Architecture**: Beveled jharokha-inspired rounded arches, instanced diamond jaali lattice screen, and abstract stepped Indian architectural skyline fins.
  - **Flowing Tricolour Light Trails & Particles**: Three 3D orbital `CatmullRomCurve3` ribbons (saffron, ivory, India green) and floating geometric particles with smooth pointer parallax.
- **`src/components/visual/IndiaHeritageFutureArt.tsx`**:
  - Integrates with `ThemePreferencesContext` (`colorTheme`, `resolvedTheme`, `reducedMotion`) and reuses centralized design tokens across all 6 CivicTrack themes in both Light and Dark mode.
  - Provides a crisp SVG/CSS architectural fallback (`HeritageArtFallback`) for compact mobile screens (`< 640px`), `prefers-reduced-motion: reduce`, or WebGL unavailability.
  - Pauses rendering when offscreen (`IntersectionObserver`) or when the browser tab is hidden (`document.hidden`).

## 3. Hero Layout & Readability (`src/pages/LandingPage.tsx`)
- **Left Column (`lg:col-span-6`)**: Preserves the `"Your City. Your Voice. Real Change."` headline, subtitle, primary/secondary/nearby action buttons, supported Indian cities note, and `DataSourceNotice`.
- **Right Column (`lg:col-span-6`)**: Renders `<IndiaHeritageFutureArt />` cleanly at `h-[360px] sm:h-[420px] lg:h-[480px]` without overlapping text, buttons, or navigation.

## 4. Verification Results (`task-2660`)
- **`npm run lint` (`tsc --noEmit`)**: Passed (`exit code 0`, `0` errors).
- **`npm run build` (`vite build`)**: Passed (`1,816` modules transformed).
- **Test Suite (`.\node_modules\.bin\tsx.cmd --test src/utils/*.test.ts server/*.test.ts firestore.rules.test.ts`)**:
  - `145` tests total: `145` passed, `0` failed, `0` skipped (`14729.38 ms`).
  - `indianHeritage3d.test.ts` confirms `LandingPage.tsx` contains no `CivicMap`, `IndiaCivicPulse`, `indiaGeoNetwork`, or `selectedMapIssue`, and mounts `<IndiaHeritageFutureArt />`.
- **Note**: Verification above covers static TypeScript checking, production bundling, and Node unit/structural tests; live browser visual inspection was not executed in this run, and changes have not been committed, pushed, or deployed.

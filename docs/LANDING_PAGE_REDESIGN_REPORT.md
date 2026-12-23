# CivicTrack India — Landing Page Redesign Report

## 1. Removed Maps, Decorative Symbols & Unused Files
- **Deleted Files**:
  - `src/components/visual/IndiaHeritageFutureArt.tsx`
  - `src/components/visual/IndiaHeritageArtCanvas.tsx`
- **Removed from `src/pages/LandingPage.tsx`**:
  - Removed `HeritageBackgroundController`, `IndiaHeritageFutureArt`, `InteractiveHowItWorks`, `CivicMap`, and all Chakra, tricolour/flag, jaali, monument silhouette, and particle visuals.
  - Preserved `<Navbar />`, `<FirstVisitIntro />`, `<EmergencyNotice />`, `<DataSourceNotice />`, `<StatCard />`, and all functional Lucide icons used in buttons and navigation.
  - Preserved `<CivicMap />` on all dedicated map, reporting, nearby, and authority/field-operation pages (`/map`, `/report`, `/nearby`, `/authority`).

## 2. New Visual Direction & Section Architecture (`src/pages/LandingPage.tsx`)
- **Subtle Abstract Ambient Background (`src/index.css`)**:
  - Added `.ct-editorial-ambient`, `.ct-ambient-orb-a`, and `.ct-ambient-orb-b` using `--ct-glow-1`, `--ct-glow-2`, and `--ct-canvas` with slow 22s/26s organic gradient drift, automatically disabled under `@media (prefers-reduced-motion: reduce)`.
- **Asymmetric Typography-First Hero**:
  - Left (`lg:col-span-8`): Eyebrow, `"Your City. Your Voice. Real Change."` (`t.heroHeadline`), subtitle (`t.heroSubtitle`), primary CTA (`Report an Issue` -> `/report`), secondary CTA (`Explore Civic Map` -> `/map`), tertiary link (`Nearby Issues` -> `/nearby`), and a restrained India-wide vision line.
  - Right (`lg:col-span-4`): Clean translucent `Platform Overview` snapshot card displaying live-computed totals, resolved count, average resolution time, and `DataSourceNotice`.
- **Distinct Section Compositions**:
  1. **How It Works (`#how-it-works`)**: Sticky left heading + 4-step hairline-divided progression (`STEP 01`–`04`).
  2. **Platform Capabilities (`#features`)**: Asymmetric 12-column bento grid (`md:col-span-6` featured cards + `md:col-span-4` supporting cards).
  3. **Complaint Lifecycle**: 5-stage horizontal progression (`Submitted` → `Assigned` → `Field Inspection` → `Resolved` → `Citizen Verified`).
  4. **Authority & Stakeholder Workspaces (`#authorities`)**: Interactive `role="tablist"` / `role="tabpanel"` switcher for Citizens, Field Officers, Department Heads, and Administrators.
  5. **Transparency & Verified Outcomes**: 4-column `StatCard` KPI strip, before/after verified repair showcase (`/issues/:id`), and compact category quick-filter pills (`/map?category=...`).
  6. **Trust & Privacy (DPDP)**: Clean split privacy panel linking to `/help`.
  7. **FAQ Accordion & Final Editorial CTA**: Accessible `aria-expanded` accordion, `--ct-gradient-soft` CTA surface, footer, and Privacy/Terms modals.

## 3. Theme, Accessibility & Responsive Support
- Uses centralized semantic CSS variables (`--ct-canvas`, `--ct-surface`, `--ct-ink`, `--ct-muted`, `--ct-border`, `--ct-accent`, `--ct-brand`, `--ct-success`), remaining compatible with all 6 color themes in both Light and Dark mode.
- Preserves keyboard navigation, `role="tablist"`/`role="tab"`/`role="tabpanel"` semantics, `aria-expanded` FAQ controls, and `prefers-reduced-motion: reduce`.

## 4. Verification Results (`task-2708`)
- **`npm run lint` (`tsc --noEmit`)**: Passed (`exit code 0`, `0` errors).
- **`npm run build` (`vite build`)**: Passed (`1,813` modules transformed).
- **Test Suite (`.\node_modules\.bin\tsx.cmd --test src/utils/*.test.ts server/*.test.ts firestore.rules.test.ts`)**:
  - `145` tests total: `145` passed, `0` failed, `0` skipped (`15267.35 ms`).
  - `indianHeritage3d.test.ts` confirms `LandingPage.tsx` contains zero `CivicMap`, `IndiaCivicPulse`, `IndiaHeritageFutureArt`, `HeritageBackgroundController`, `Chakra`, `Ashoka`, `jaali`, or `mandala` references, and retains `t.heroHeadline`, `to="/report"`, and `to="/map"`.
- **Note**: Verification above covers static TypeScript checking, production bundling, and Node unit/structural tests; live browser visual inspection across viewports was not executed in this step, and changes have not been committed, pushed, or deployed.

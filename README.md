# Deckovize React Native Prototype

Tactile light-mode glassmorphic prototype built with **Expo (React Native + Web + Android)** around two connected experiences: **Voice-Mode AI (Vizzy)** and an **Expandable Multimodal Digital Journal**.

## Current Status (Phases 0–6 + hero polish)

- **Phase 0:** Expo TypeScript workspace, brand audit (`docs/BRAND_AUDIT.md`), Jest + RNTL test suite, Playwright E2E spec, and GitHub Actions CI/Release pipeline.
- **Phase 1:** Light-mode porcelain/navy/icy-teal design system (`src/theme/tokens.ts`, `src/theme/typography.ts`) and primitives (`GlassSurface`, `TactileButton`, `AmbientBackdrop`) + in-app **UI Kit** preview.
- **Phase 2:** Shared Zustand store (`src/store/appStore.ts`), floating `ModeSwitcher` with unread badge pulse, and live Voice-to-Journal pinning flow.
- **Phase 3:** Living Skia GLSL `GlobularOrb` (`src/components/voice/GlobularOrb.tsx`, `orbShader.ts`) with 4-state choreography (`idle`, `listening`, `thinking`, `speaking`), touch ripple + haptics, `TranscriptPill`, and `VoiceControlsBar`.
- **Phase 4:** Gesture-driven 3-detent `CaptureDrawer` (`collapsed`, `half` Co-Pilot mode, `expanded` notebook) with linked orb resize/lift, `"Capture last AI thought"` chip, and atomic Voice-to-Journal pinning.
- **Phase 5:** Expandable Multimodal Digital Journal (`src/screens/JournalScreen.tsx`, `CanvasCard.tsx`, `ImagePickerSheet.tsx`, `JournalActionBar.tsx`) with Compact Daily Pad ↔ Expanded Spatial Canvas (`Pan` + `Pinch` zoom, dotted grid), freeform card dragging & `zIndex` lift, inline editing/tint/size controls, curated & `expo-image-picker` moodboard cards, and `Tidy` layout.
- **Phase 6:** Extracted cohesive seed data (`src/data/seedContent.ts`) with 5 non-overlapping curated cards (including 2 moodboard images), warm 3-turn Deckoviz conversation, dynamic daily header, shadow-unclipped `GlassSurface`, zero-shift floating toast overlay, fixed tab-transition spring, single-tick haptic deduplication, memoized `CanvasCard`, and frame-cadence E2E checks (`e2e/phase6.spec.ts`).
- **Moodboard art:** `assets/moodboard/*.jpg` are original, procedurally rendered images (1600×1100). Regenerate with `python3 scripts/render_moodboard.py` (needs numpy + Pillow).

- **Hero polish:** The orb is sized from the stage (≈ 90% of width on iPhone 14) with drifting inner light lobes, subsurface glow and a fresnel rim. The voice screen drops the title/subtitle in favour of a quiet state badge and an unboxed serif caption revealed word-by-word. The orb lands in the free band above the Capture drawer at each detent and stays fully visible when the notebook is expanded. The half-detent drawer measures its header so Save/Pin always sit on screen, and the conversation strip has an edge fade. The journal canvas opens fit-to-view (whole board framed; **Fit** re-frames), newly pinned cards spring in the first time they're seen, and a porcelain scrim sits behind the floating action bar.

### Demo / dev controls

The **UI Kit** button and the manual orb **States** tray are hidden by default so screen recordings stay clean. Long-press the orb (~0.7s) to toggle them, or open the web build with `?dev=1`.

## Local Lightweight Verification

```bash
npm install
npx tsc --noEmit
npm test -- --runInBand
```

To run the Playwright E2E user stories against a local Expo Web export (requires Playwright Chromium installed):

```bash
npx expo export --platform web
npx playwright test
```

## CI Verification

GitHub Actions ([.github/workflows/ci-release.yml](.github/workflows/ci-release.yml)) runs on pushes to `main` (and `workflow_dispatch`):
1. TypeScript check & Jest unit/integration tests
2. Expo Web bundle export + Playwright E2E user story verification (`e2e/phase0_1_2.spec.ts`, `e2e/phase3_4.spec.ts`, `e2e/phase5.spec.ts`, `e2e/phase6.spec.ts`)

*(Android APK build and GitHub Release jobs are currently commented out in [.github/workflows/ci-release.yml](.github/workflows/ci-release.yml); mobile testing uses **Expo Go**.)*

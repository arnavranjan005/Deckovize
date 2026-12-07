# Deckovize React Native Prototype

Tactile light-mode glassmorphic prototype built with **Expo (React Native + Web + Android)** around two connected experiences: **Voice-Mode AI (Vizzy)** and an **Expandable Multimodal Digital Journal**.

## Current Status (Phases 0, 1 & 2)

- **Phase 0:** Expo TypeScript workspace, brand audit (`docs/BRAND_AUDIT.md`), Jest + RNTL test suite, Playwright E2E spec, and Expo Go verification.
- **Phase 1:** Light-mode porcelain/navy/icy-teal design system (`src/theme/tokens.ts`, `src/theme/typography.ts`) and primitives (`GlassSurface`, `TactileButton`, `AmbientBackdrop`) + in-app **UI Kit** preview.
- **Phase 2:** Shared Zustand store (`src/store/appStore.ts`), floating `ModeSwitcher` with unread badge pulse, and live Voice-to-Journal pinning flow.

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

## CI Build & Release (Pending Workflow Activation)

No `.github/workflows/ci-release.yml` is currently checked into this repository, so automated GitHub Actions checks, APK builds, and GitHub Releases are **not yet active**. A reference workflow definition is included at `docs/ci-release.yml.example` and can be added to `.github/workflows/ci-release.yml` once pushed with the `workflow` OAuth scope (or created via the GitHub web UI).

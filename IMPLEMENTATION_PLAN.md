# Deckoviz React Native Trial Task — Phase-by-Phase Implementation Plan

> **Goal:** Build a polished, tactile React Native prototype around two connected experiences—**Voice-Mode AI** (with a living globular orb + pull-up/down capture panel) and an **Expandable Multimodal Digital Journal/Canvas**—designed in Deckoviz's **navy blue & icy teal** light-mode glassmorphic aesthetic, culminating in a crisp **demo video**.

---

## Tech Stack & Architecture

- **Framework:** Expo (SDK 52+) with TypeScript (`expo-router` or clean single-root state navigation)
- **Animations & Gestures (UI Thread / 60–120fps):**
  - `react-native-reanimated` (springs, shared transitions, worklet physics)
  - `react-native-gesture-handler` (`Pan`, `Pinch`, `Tap`, sheet dragging)
- **Globular Dynamic Orb:** `@shopify/react-native-skia` (custom GLSL fragment shader / layered metaball + soft halo glow)
- **Glassmorphism & Tactility:** `expo-blur` (iOS native blur + tuned translucent gradient/shadow fallback for Android), `expo-linear-gradient`, `expo-haptics`
- **Media & Audio (Optional Live Mic Reactivity):** `expo-image-picker`, `expo-av` (metering for real mic pulse + deterministic demo script fallback)
- **State:** Lightweight Zustand store (or React Context + Reducer) holding active voice state, conversation transcript, quick notes, and journal canvas items so **saving a note in Voice Mode immediately populates the Journal Canvas**.

> **Build / Test Workflow Note:** Use **Expo Go** / development client on a physical phone or an external macOS/iOS simulator for fast iteration and screen recording. Avoid running heavy local Android Gradle builds on low-memory machines; offload any native Android/iOS builds to **EAS Build** or **GitHub Actions**.

---

## Phase 0: Brand Audit, Repo Setup & Verification Pipeline (~1–2 hrs)

**Objectives:** Lock down exact brand tokens from `deckoviz.com` and verify smooth device preview before writing feature code.

- [x] Inspect `deckoviz.com` to capture exact brand palette, logo/mark cues, and typography pairing (sleek modern sans-serif UI + warm editorial serif accents).
- [x] Initialize Expo TypeScript app (`npx create-expo-app@latest`).
- [x] Install core dependencies:
  - `react-native-reanimated`
  - `react-native-gesture-handler`
  - `@shopify/react-native-skia`
  - `expo-blur`, `expo-linear-gradient`, `expo-haptics`, `expo-image-picker`, `expo-font`
- [x] Configure `babel.config.js` (Reanimated plugin) and wrap app root in `GestureHandlerRootView` + `SafeAreaProvider`.
- [x] Verify app boots on target preview device (Expo Go + Reanimated springs; Skia canvas shader scheduled for Phase 3).

**Exit Criteria:** Clean TypeScript project running smoothly at 60fps on target recording device.

---

## Phase 1: Design System & Light-Mode Glassmorphic Foundation (~2–3 hrs)

**Objectives:** Create a warm, sleek, premium light-mode design system that feels alive and tactile—never sterile or cold sci-fi.

- [x] **Color Tokens (`src/theme/tokens.ts`):**
  - Warm light-mode canvas backgrounds (e.g., soft porcelain / alabaster gradient `#F6F9FC` → `#EDF4F8` with subtle ambient navy/teal wash)
  - **Core Navy Blue:** deep anchor tones for primary typography, active pills, and high-contrast depth (`#0C1F3F` / `#132B52`)
  - **Icy Teal:** luminous accents, orb highlights, halo glow, focus rings (`#5CE1E6` / `#8CEEF2` / `#2BB8C4`)
  - Glass surface layers: semi-transparent whites (`rgba(255, 255, 255, 0.62)`), crisp specular inner borders (`rgba(255, 255, 255, 0.85)`), subtle teal-tinted shadows
- [x] **Typography (`src/theme/typography.ts`):**
  - Clean geometric sans (e.g., `Plus Jakarta Sans` or `Inter`) for controls, transcripts, and UI labels
  - Editorial serif (e.g., `Instrument Serif` or `Newsreader`) for journal prompts, dates, and quoted AI reflections—tying into Deckoviz's artistic/literary identity
- [x] **Reusable Primitives (`src/components/ui/`):**
  - `GlassSurface.tsx` — curved edges (`borderRadius: 24–32`), `BlurView` + cross-platform fallback layer, specular top-edge highlight, soft ambient shadow
  - `TactileButton.tsx` — spring scale-down on press (`0.96`), subtle haptic tick
  - `AmbientBackdrop.tsx` — slow-breathing soft radial navy/teal mesh behind light surfaces

**Exit Criteria:** A small UI kit preview screen demonstrating glass cards, typography hierarchy, and tactile buttons in light mode.

---

## Phase 2: App Shell, Shared State & Screen Transitions (~1.5–2 hrs)

**Objectives:** Connect the two core experiences into one cohesive product story.

- [x] **Shared App Store (`src/store/appStore.ts`):**
  - `voiceState`: `'idle' | 'listening' | 'thinking' | 'speaking'`
  - `conversationTurns`: scripted/simulated AI dialogue + live user voice state
  - `scratchNotes`: quick notes typed in the Voice Mode pull-up drawer
  - `canvasItems`: array of `{ id, type: 'text' | 'image' | 'quote', x, y, width, rotation, zIndex, content, imageUri, createdAt }`
  - Action: `saveSnippetToJournal(text)` — creates a styled card on the Journal Canvas and triggers visual confirmation
- [x] **Navigation / Mode Switcher:**
  - Floating glassmorphic top or bottom segmented pill switching smoothly between **Voice** and **Journal** (with animated indicator pill + subtle crossfade/scale transition, plus a badge pulse when a new note is saved to the Journal).

**Exit Criteria:** Switching between Voice and Journal feels fluid, and saving data in one immediately updates the other.

---

## Phase 3: Experience 1 — Voice-Mode AI & Globular Morphing Orb (~5–7 hrs)

**Objectives:** Build the signature living visual centerpiece that responds organically to the conversation.

- [x] **Skia Globular Orb (`src/components/voice/GlobularOrb.tsx`):**
  - Build a custom Skia canvas using either:
    - A **GLSL RuntimeEffect shader** (organic simplex/FBM noise displacement on a sphere/metaball with navy-to-icy-teal subsurface gradients and soft outer halo), **or**
    - Multi-layered blurred **Skia Path/Circle metaballs** orbiting and morphing seamlessly with sinusoidal harmonic waves.
  - Drive animation via Reanimated `useSharedValue` clock + state multipliers (no JS-thread `setInterval` jank).
- [x] **Distinct State Choreography:**
  - **Idle:** Gentle, slow breathing expansion + subtle inner drift ("waiting calmly").
  - **Listening:** Tighter, attentive rhythmic wobble + outward halo pulse responding to simulated/live mic amplitude (`amplitude` shared value).
  - **Thinking:** Swirling, denser internal eddies + subtle vertical levitation and icy-teal shimmer.
  - **Speaking:** Fluid, expressive multi-lobe morphing synced to speech cadence + warm radial glow.
- [x] **Interactive Touch & Controls:**
  - Touching/pressing the orb triggers gentle ripple deformation + haptic feedback and cycles/toggles conversation states (essential for cleanly demonstrating all 4 states in the video!).
  - Minimal, floating glassmorphic caption/transcript pill beneath the orb showing current AI response with smooth word/line fade-in.
  - Subtle state-switcher or mic control pill at the bottom (plus an optional hidden/clean demo tap shortcut so recording every state is effortless).

**Exit Criteria:** Orb smoothly morphs between all 4 states at 60fps with rich navy + icy teal depth and soft ambient halo.

---

## Phase 4: Experience 1 — Pull-Up / Pull-Down Note & Capture Panel (~3–4 hrs)

**Objectives:** Let users jot thoughts or save insights from the voice conversation without interrupting the AI flow.

- [x] **Gesture-Driven Drawer (`src/components/voice/CaptureDrawer.tsx`):**
  - Built with `Gesture.Pan()` + Reanimated `withSpring` across 3 crisp detents:
    1. **Collapsed Tab:** Sleek floating glass pill/handle peeking from the bottom (`"Jot a thought..."` + quick-save chip).
    2. **Half-Open (Active Co-Pilot Mode):** Orb smoothly scales down and shifts upward (`useAnimatedStyle` linked to drawer progress `0 → 1`) so the user sees both the living orb and their notepad simultaneously!
    3. **Expanded:** Full writing space with saved conversation snippets.
- [x] **Capture Features:**
  - Keyboard-avoiding glass text input for jotting notes mid-conversation.
  - One-tap **"Capture last AI thought"** chip that pulls the current AI line into the note pad with a satisfying spring pop.
  - **"Pin to Journal"** button that sends the note/snippet to the Phase 5 canvas and shows a subtle confirmation toast/pill.

**Exit Criteria:** Dragging the tab up/down smoothly resizes/repositions the orb, feels springy and tactile, and saves notes into the shared Journal store.

---

## Phase 5: Experience 2 — Expandable Multimodal Digital Journal / Canvas (~5–7 hrs)

**Objectives:** Build a spatial creative workspace—part journal, part moodboard, part daily pad—that can expand and contract.

- [x] **Expand / Contract Workspace Architecture (`src/screens/JournalScreen.tsx`):**
  - **Compact / Daily Pad Mode:** Structured, calm vertical/grid view showing today's date, editorial serif reflection header, and neatly arranged glass cards—easy to read and scroll.
  - **Expanded Spatial Canvas Mode:** Toggle button (or pinch-out gesture) smoothly transitions cards into a **freeform 2D multimodal board** with pan & pinch-to-zoom (`Gesture.Simultaneous(Pan, Pinch)`) and subtle dotted paper/glass grid background.
- [x] **Interactive Multimodal Cards (`src/components/journal/CanvasCard.tsx`):**
  - **Text / Journal Note Cards:** Tap to edit inline, change card tint (warm porcelain, frosted navy tint, icy teal wash), or adjust size.
  - **Image / Moodboard Cards:** Rounded corners, soft elevation shadow, optional caption strip. Add new images via `expo-image-picker` or curated built-in moodboard presets (useful during demo recording).
  - **Voice Snippet Cards:** Distinct subtle icy-teal quote badge showing items saved directly from Voice Mode.
- [x] **Tactile Manipulation:**
  - Drag any card freely on the expanded board (`Gesture.Pan()`), lifting it with animated `scale: 1.04`, deeper drop shadow, `zIndex` bump, and subtle haptic feedback on pickup/drop.
  - Quick floating action bar (`+ Note`, `+ Image`, `Expand / Contract`, `Tidy Layout`).

**Exit Criteria:** Users can expand/contract the board smoothly, add text and images, drag/arrange cards freely, and see items captured from Voice Mode.

---

## Phase 6: Micro-Interactions, Seeded Content & Polish (~2–3 hrs)

**Objectives:** Elevate the prototype from "working features" to "delightful product craft."

- [x] **Cohesive Seed Data (`src/data/seedContent.ts`):**
  - Pre-populate the Journal with 4–5 tasteful cards (e.g., an editorial quote, 2 warm architectural/art moodboard images, a morning reflection) so the board feels inspiring on first launch.
  - Script a realistic, warm 3-turn Deckoviz-inspired voice conversation (e.g., planning the mood/atmosphere of a room or capturing a creative idea).
- [x] **Cross-Component Polish:**
  - Sync `Haptics.impactAsync(Light)` on drawer snaps, card pickup, orb press, and mode toggle.
  - Fine-tune spring configs (`damping`, `stiffness`, `mass`) so nothing feels overly bouncy or sluggish.
  - Eliminate any visual clipping, safe-area overlap, or Android/iOS shadow artifacts.
- [x] **Performance Check:** Verify JS/UI frame rates stay smooth during simultaneous orb animation + drawer drag + canvas pan/zoom.

**Exit Criteria:** Zero rough edges; every tap, drag, and state change feels intentional and cohesive.

---

## Phase 7: Demo Video Script, Recording & Delivery (~1.5–2 hrs)

**Objectives:** Produce a crisp, deliberate video showcasing every requested aspect without rushed or erratic gestures.

- [ ] **60–90 Second Video Storyboard:**
  1. **0:00–0:10 — First Impression & Idle Orb:** Open on light-mode Voice screen; let the globular orb breathe calmly over the navy/icy-teal glass surface.
  2. **0:10–0:28 — Conversation States:** Tap to trigger **Listening → Thinking → Speaking**, showing real-time morphing, halo glow, and live transcript captions.
  3. **0:28–0:45 — Pull-Up Capture Panel:** Smoothly drag up the bottom glass panel (showing the orb gracefully shrinking/rising), type a quick thought, tap **"Capture AI Insight"**, and **"Pin to Journal"**. Pull the panel back down.
  4. **0:45–1:15 — Digital Journal & Expandable Canvas:** Switch to the Journal tab; show the newly pinned note alongside existing moodboard cards in **Compact Pad** view, then tap **Expand** into the spatial canvas—pan/zoom, drag and rearrange text & image cards, add a new photo/note, and **Contract** back neatly.
  5. **1:15–1:25 — Closing Beat:** Return briefly to the calm Voice Mode orb.
- [ ] **Recording & Cleanup:**
  - Record at 60fps (iOS Simulator `xcrun simctl io booted recordVideo` or physical iPhone screen recording), trim dead pauses, and verify video crispness.
  - Commit clean code and document setup instructions in `README.md` (in case the founder also asks to inspect the repo).

---

## Summary Timeline Estimate

| Scope | Estimated Effort | Calendar Time |
| :--- | :--- | :--- |
| **Core Functional Prototype (Phases 0–5)** | ~18–22 hrs | 2–2.5 days |
| **High-Craft Polish + Video (Phases 6–7)** | ~4–5 hrs | 0.5–1 day |
| **Total Recommended Budget** | **~22–27 hrs** | **3–4 days** |

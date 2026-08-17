# 01 — Architecture

## Platform decision — web app (revised 2026-08-18)

The original spec targeted Android native. The user revised this to a **web app**; native Android/iOS
apps are **deferred and will be discussed separately**. Rationale for the revision:

- **MediaPipe Tasks Vision has an official Web API** with the same 478 landmarks, 52 blendshapes, and
  facial transformation matrix as the Android task [T3]. The core measurement capability transfers.
- One codebase reaches both Android and iOS phones through the browser — no store install, which suits
  screening and research-participant recruitment.
- The heavy concerns that argued for native (bridge latency, coordinate bugs) applied to *cross-platform
  app frameworks*, not to the browser: on the web there is no bridge — camera, inference, and canvas all
  live in one JS runtime.

Honest costs, tracked in `docs/08-risks.md`: browser performance variance (especially iOS Safari),
camera control is coarser than CameraX, storage can be evicted by the browser, background-tab throttling.

## Stack decisions and why

| Area | Choice | Why |
|---|---|---|
| Language | TypeScript, `strict` | One language across UI, core algorithms, and the replay CLI; the pure core stays type-checked without DOM |
| UI | React 18 + Vite | Wizard-style flow + canvas overlay; unidirectional data flow matches the state-machine screens; Vite gives fast dev + HTTPS dev server for camera |
| Face tracking | MediaPipe Tasks Vision Web — Face Landmarker | Same 478 landmarks / blendshapes / transformation matrix as native; WASM runtime, GPU or CPU delegate [T3] |
| Camera | `getUserMedia` + `<video>` + `requestVideoFrameCallback` | Standard, permission-gated, per-frame callbacks with real timestamps [T2] |
| Realtime overlay | `<canvas>` positioned over the video | Landmarks, mesh, trajectory drawn directly; no engine |
| State | React `useReducer` + context | The app is a linear test flow; a store library adds nothing yet |
| Local storage | IndexedDB via `idb`; settings in `localStorage` | Sessions and features structured, local-first |
| Tests | Vitest (core in Node env) + fixtures | Pure core runs without a browser — the whole point |
| Server (optional, later) | Java 21 + Spring Boot 4.1.x | Unchanged from spec; reuses existing Java/Spring skill [T5] |
| Research analysis | Python + NumPy/Pandas/SciPy/scikit-learn | Unchanged from spec |

**No game engine.** Canvas covers the MVP mini-games, as before [A8].

## Processing pipeline

```
getUserMedia frame  →  MediaPipe 478 landmarks (WASM)  →  quality gate (head/gaze/light/tracking)
                                                              ↓ GOOD only
                 coordinate normalize (remove head rigid motion, session scale reference)
                                                              ↓
                 feature extraction (opening · deviation · velocity · smoothness · repeatability)
                                                              ↓
                 screening engine  +  symptom gate  →  one of four states (+ INCONCLUSIVE)
                                                              ↓
                 IndexedDB (local)  →  optional server sync with explicit consent
```

## Modules

| Module | Owns | Browser deps? |
|---|---|---|
| `src/features/onboarding` | Purpose, what the user will do, stop conditions, consent | yes |
| `src/features/questionnaire` | Symptom items, pain location picker, safety screening, post-motion familiar-pain question | yes |
| `src/features/capture` | Calibration, neutral hold, 5× open/close, max comfortable opening | yes |
| `src/features/game` | Mini-game overlays that shape the motion; purely presentational | yes |
| `src/features/result` | Four-state result, key measurements, reliability note, retest guidance | yes |
| `src/features/devtools` | Full mesh overlay, head-pose axes, FPS/drop counters, feature JSON/CSV dump | yes |
| `src/platform/camera` | getUserMedia lifecycle, frame loop, real timestamps, luminance scalar | yes |
| `src/platform/landmarker` | Face Landmarker wrapper, model file pin + checksum, config in one place | yes |
| `src/platform/storage` | IndexedDB schema, export writers, version stamping | yes |
| **`src/core/types`** | **FrameSample and shared plain data types, landmark index constants** | **NO** |
| **`src/core/quality`** | **Quality state machine, thresholds, gaze/head-pose checks** | **NO** |
| **`src/core/kinematics`** | **Signal building, cycle segmentation, all feature math** | **NO** |
| **`src/core/screening`** | **Symptom gate, thresholds, four-state decision** | **NO** |
| `src/strings` | Every user-facing Korean string (`result_*` reviewed as a set) | no |
| `tools/replay` | Node CLI: landmark stream or fixture → feature JSON, through the same core | no (Node) |

### Layer rules

1. `src/core/**` must be **pure TypeScript**: no DOM, no browser APIs, no `@mediapipe` imports, no
   `Date.now()`/`Math.random()` in measurement paths. Enforced three ways:
   - `tsconfig.core.json` compiles `src/core` with `lib: ["ES2022"]` (no DOM lib) — `npm run check:core`;
   - ESLint `no-restricted-imports` forbids `@mediapipe/*` and `src/platform/*` inside `src/core`;
   - core tests run in Vitest's Node environment.
   Frame luminance is the one browser-flavoured input the quality gate needs — `src/platform/camera`
   reduces each frame to a scalar and passes it in. Keeping the gate pure means an offline fixture can be
   **re-scored under different gate thresholds** (`docs/03-features-screening.md`).
2. `features → platform → core`; `features → core`. `core` imports nothing above it.
3. `src/core/types` is the **only** place MediaPipe landmark indices appear. Everything downstream works
   with named points (`chinTip`, `upperLipInner`, …). (The wrapper in `platform/landmarker` converts
   MediaPipe output to `FrameSample` using those constants.)
4. UI never computes features. If a component needs a number, it comes from state produced by `core`.

Rule 1 is what makes the golden-fixture regression test in `docs/07-testing.md` possible, and
`tools/replay` is where it is exercised: the same pure modules that run in the browser also run from a
CLI, so "same recording → same numbers" is a thing you can actually execute. Do not relax it.

## Optional server (not in Phase 1–5)

Local-first. The app is fully functional offline after first load. The server exists only for research
aggregation — unchanged from the original spec (`POST /sessions`, consent-gated video upload,
pseudonymous participant tokens). Do not build before Phase 6 planning.

## Build configuration (set at Phase 0, then pinned)

- Node LTS, npm with `save-exact=true` — every dependency pinned to an exact version.
- TypeScript `strict: true`; `tsconfig.core.json` for the DOM-free core compile.
- Vite dev server with HTTPS or localhost (getUserMedia requires a secure context).
- MediaPipe: `@mediapipe/tasks-vision` pinned exact; `face_landmarker.task` model file committed to the
  repo with its SHA-256 recorded in `src/platform/landmarker` and surfaced as `modelVersion`.
- Browser support baseline: recent Chrome/Edge on Android, **Safari iOS 16.4+** (WASM SIMD), desktop
  Chrome for development. Record measured results per browser in `docs/07-testing.md`.

## Open decisions — resolved at Phase 0 (2026-08-18) unless noted

| Decision | Adopted | Note |
|---|---|---|
| Package name | `mtmd-screen` | Working name; final product name can rename before release |
| App display name | MTMD-Screen | Korean display name still wanted — **open**, user's call |
| Default locale | Korean only (`src/strings/ko.ts`); en later | Primary market is Korea |
| Min performance target | mid-range phone browser, ≥15 FPS analysis | Drives the browser matrix in `docs/07-testing.md` |
| Model file in VCS | commit `face_landmarker.task` (~4 MB) directly | Lands in Phase 1 with its SHA-256 pin |
| Hosting | **open** — static hosting suffices (no server in MVP) | Needs HTTPS for camera; decide before any pilot |

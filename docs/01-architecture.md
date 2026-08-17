# 01 — Architecture

## Stack decisions and why

| Area | Choice | Why |
|---|---|---|
| App | Kotlin + Jetpack Compose | Android is Kotlin-first; Compose pairs well with camera + async + custom overlay drawing [T1][T4] |
| Camera | CameraX `Preview` + `ImageAnalysis` | Normalizes per-device rotation/resolution differences and feeds analysis frames to the ML pipeline [T2] |
| Face tracking | MediaPipe Tasks Vision — Face Landmarker | 478 estimated 3D landmarks, 52 blendshapes, facial transformation matrix, `LIVE_STREAM` mode, single camera [T3] |
| Realtime UI | Compose `Canvas` overlay | Landmarks, triangle mesh, and trajectory drawn directly over the preview; no extra engine |
| App structure | MVVM + UDF + Repository | Separates state from events so camera/capture/result screens stay testable [T4] |
| Local storage | Room + DataStore | Sessions and features in Room; settings and algorithm version pins in DataStore |
| Server (optional, later) | Java 21 + Spring Boot 4.1.x | Reuses existing Java/Spring skill; Boot 4.1 requires Java 17+ [T5] |
| Server storage | PostgreSQL + S3-compatible object store | Structured results separate from optional research video |
| Research analysis | Python + OpenCV + NumPy/Pandas/SciPy/scikit-learn | Offline feature validation, statistics, model experiments |

**Why Android native over Flutter / React Native / Unity:** the hard parts are realtime camera coordinate
transforms, per-frame processing, and overlay alignment. A bridge layer adds latency and a whole class of
coordinate bugs. The game elements here are simple enough for Compose animation and `Canvas`.

**Why no game engine:** Compose Canvas covers the MVP mini-games. Revisit Godot (MIT) as a separate module
only if the product later needs genuinely complex 2D/3D play [A8].

## Processing pipeline

```
CameraX frame  →  MediaPipe 478 landmarks  →  quality gate (head / gaze / light)
                                                    ↓ GOOD only
             coordinate normalize (remove head rigid motion, scale by face size)
                                                    ↓
             feature extraction (opening · deviation · velocity · smoothness · repeatability)
                                                    ↓
             screening engine  +  symptom gate  →  one of four states
                                                    ↓
             Room (local)  →  optional server sync with explicit consent
```

## Modules

| Module | Owns | Android deps? |
|---|---|---|
| `feature/onboarding` | Purpose, what the user will do, stop conditions, consent | yes |
| `feature/questionnaire` | Symptom items, pain location picker, post-motion familiar-pain question | yes |
| `feature/capture` | Calibration screen, neutral hold, 5× open/close, max comfortable opening | yes |
| `feature/game` | Mini-game overlays that shape the motion; purely presentational | yes |
| `feature/result` | Four-state result, key measurements, retest guidance | yes |
| `feature/devtools` | Full mesh overlay, head-pose axes, FPS/drop counters, feature JSON/CSV dump | yes |
| `core/camera` | CameraX lifecycle, `ImageAnalysis`, overlay coordinate transform, per-frame luminance | yes |
| `core/landmark` | Face Landmarker wrapper, model file pin, landmark index constants | yes |
| **`core/quality`** | **Quality state machine, thresholds, gaze/head-pose checks** | **NO** |
| **`core/kinematics`** | **Signal building, cycle segmentation, all feature math** | **NO** |
| **`core/screening`** | **Symptom gate, thresholds, four-state decision** | **NO** |
| `core/data` | Room entities/DAOs, DataStore, export writers, version stamping | yes |
| `core/designsystem` | Design tokens, theme, shared Composables, clinical↔game skin switch | yes |
| **`tools/replay`** | **CLI: landmark stream or video → feature JSON, through the same pure modules** | **NO** |

### Layer rules

1. `core/quality`, `core/kinematics`, `core/screening`, and `tools/replay` must compile as **pure JVM
   modules**. No `android.*`, no MediaPipe types. They accept `List<FrameSample>` (plain data classes) and
   return quality states, feature objects, and decisions. Enforce with the Gradle plugin type:
   `java-library` / `kotlin("jvm")`, not `com.android.library`.

   Frame luminance is the one Android-flavoured input the quality gate needs. `core/camera` reduces each
   frame to a single luminance scalar and passes it in; everything else the gate uses (landmarks, head
   pose, confidence, face size) is already numbers. Keeping the gate pure means an offline fixture can be
   **re-scored under different gate thresholds** — without that, `maxBadFrameRatio` and `peakWindowMs`
   could never be tuned against real data (`docs/03-features-screening.md`).
2. `feature/*` depends on `core/*`. `core/*` never depends on `feature/*`.
3. `core/landmark` is the **only** module that knows MediaPipe landmark indices. Everything downstream
   works with named points (`chinTip`, `upperLipInner`, …), not raw indices.
4. UI never computes features. If a Composable needs a number, it comes from a ViewModel that got it
   from `core/kinematics`.

Rule 1 is what makes the golden-video regression test in `docs/07-testing.md` possible, and `tools/replay`
is where it is exercised: the same pure modules that run on-device also run from a CLI on a laptop, so
"same recording → same numbers" is a thing you can actually execute. This is the single most important
structural decision in this project — do not relax it for convenience.

## Optional server (not in Phase 1–5)

Local-first. The app is fully functional offline. The server exists only for research aggregation:

- `POST /sessions` — structured session summary + feature vector (no video)
- `POST /sessions/{id}/video` — only when research consent is recorded, to object storage
- Auth: pseudonymous participant token issued at enrollment; no personal identifiers in the app DB

Do not build this before Phase 6 planning. See `docs/06-roadmap.md`.

## Build configuration (set at Phase 0, then pinned)

- `minSdk` 26 — MediaPipe Tasks Vision needs 24+; 26 avoids older camera stack quirks.
- `compileSdk` / `targetSdk` — latest stable at scaffold time (≥ 36). Record the exact value here.
- JDK toolchain 17, Kotlin 2.x with the Compose Compiler Gradle plugin.
- Gradle version catalog (`gradle/libs.versions.toml`) — all versions in one file, **exact pins, no `+`**.
- Pin the MediaPipe `face_landmarker.task` model file in the repo (or a checksummed download) and record
  its version in `modelVersion`. See the Preview-API risk in `docs/08-risks.md`.

## Open decisions — confirm before Phase 0

| Decision | Proposed default | Note |
|---|---|---|
| Application id | `com.mtmdscreen.app` | Placeholder; needs the real product/organisation name |
| App display name | MTMD-Screen | Korean display name still needed |
| Default string locale | `values/` = Korean, `values-en/` added later | Primary market is Korea; flips to English-default if that changes |
| Min device target | mid-range Android, ≥15 FPS analysis | Drives the device matrix in `docs/07-testing.md` |
| Model file in VCS | commit `face_landmarker.task` directly | It is several MB — decide Git LFS vs a checksummed download at Phase 0 |

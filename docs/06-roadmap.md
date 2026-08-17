# 06 — Roadmap

**Update the Status column as work lands.** This table is how the next session knows where things stand.

**Closing a phase means all three:** the exit condition is met · the Status row here is updated ·
every Korean mirror in `docs/ko/` is diffed against its English source and brought level. Mirrors are
allowed to lag mid-phase; they are not allowed to lag across a phase boundary.

| Phase | Deliverable | Exit condition | Status |
|---|---|---|---|
| 0 | Project scaffold | Empty app builds, modules wired, pure-JVM boundary enforced | ☐ not started |
| 1 | Camera + mesh demo | 478 points + triangle mesh + head axes + FPS, stable on a real face | ☐ not started |
| 2 | Quality gate | Distance, lighting, head pose, center gaze — recording starts only from `GOOD` | ☐ not started |
| 3 | Motion measurement | 5 cycles auto-segmented; trajectory, velocity, smoothness; same video → same features | ☐ not started |
| 4 | Symptom screening | Questionnaire + max-opening pain answer + four-state result | ☐ not started |
| 5 | Game UX | Center line, gauge, rhythm, character feedback | ☐ not started |
| 6 | Clinical pilot | App results compared against clinical DC/TMD | ☐ not started |

## Phase 0 — Scaffold

Not in the original spec, but nothing else can start without it.

- Gradle project, version catalog with **exact pins**, JDK 17 toolchain, Compose compiler plugin.
- Module skeleton exactly as in `docs/01-architecture.md`, including `core/quality`, `core/kinematics`,
  `core/screening`, and `tools/replay` as `kotlin("jvm")` modules — **not** Android libraries.
- One failing-then-passing unit test in `core/kinematics` proving it runs without a device.
- `.gitignore`, `git init`, first commit.
- Resolve the open decisions table at the end of `docs/01-architecture.md`.

**Exit:** `./gradlew assembleDebug` and `./gradlew test` both pass; a build of `core/kinematics` fails if
someone adds an `android.*` import.

## Phase 1 — Camera and mesh

- CameraX front preview + `ImageAnalysis` (`KEEP_ONLY_LATEST`).
- Face Landmarker `LIVE_STREAM`, `numFaces = 1`, model file pinned.
- Dev overlay per `docs/02-vision-pipeline.md` → *Dev overlay requirements*.
- Coordinate transform with CameraX's transform info; mirroring applied in exactly one place.

**Exit:** the mesh stays glued to a real face across device rotations and both camera facings, with no
offset or inversion; FPS and drop counters visible; every named landmark index verified visually.

## Phase 2 — Quality gate

- Quality state machine with hysteresis and minimum dwell, in the pure-JVM `core/quality`.
- 1-point gaze calibration before capture.
- Per-reason drop counters surfaced in the overlay.
- **Blink detection decision:** implement the eyelid-landmark route, measure the FPS cost of enabling
  `outputFaceBlendshapes` on the target device, then choose and record it in `docs/02-vision-pipeline.md`.

**Exit:** recording cannot begin outside `GOOD`; guidance messages are stable, not flickering; the blink
route is decided from a measured FPS number, not an assumption.

## Phase 3 — Motion measurement

- Neutral hold → baseline and scale reference.
- Automatic segmentation of 5 open/close cycles; per-cycle validity with reasons.
- All features from `docs/03-features-screening.md`.
- Offline re-analysis path: video file → same `core/kinematics` code → same numbers.

**Exit:** re-analysing the same recording produces **identical** feature values. This is the phase gate
that everything downstream depends on — do not move past it on "close enough".

## Phase 4 — Symptom screening

- Questionnaire screens; final DC/TMD-derived wording sourced and recorded.
- Max-opening trial with the familiar-pain question.
- Four-state engine plus `INCONCLUSIVE`; result screen with approved copy only.

**Exit:** no path exists from camera features alone to a positive result — proven by test, not by review.

## Phase 5 — Game UX

- Center-line, gauge, rhythm, character feedback built on Compose Canvas.
- A/B the feature distributions with and without the game layer.

**Exit:** completion rate improves and feature distributions are not shifted by the game layer.

## Phase 6 — Clinical pilot

- Clinical DC/TMD myalgia results as ground-truth labels; include asymptomatic controls **and**
  arthrogenous TMD controls.
- Compare three models separately: questionnaire only, camera features only, combined.
- Report sensitivity and specificity **and also** inconclusive rate, retest rate, and per-device
  performance differences.
- Check whether abnormal camera features also appear in arthrogenous TMD — that is the main
  misclassification risk for a myogenous-origin claim.
- Stay rule-based; only after enough labels accumulate, compare interpretable models starting with
  logistic regression [M7].

**Output:** a threshold / error-type / device-difference report that feeds back into
`docs/03-features-screening.md`.

## Cross-cutting technical acceptance criteria

Applies from Phase 3 onward, on a mid-range Android device:

- Realtime analysis holds ≥ 15 FPS and the UI never stalls.
- Preview and landmark overlay stay aligned under rotation and front-camera mirroring.
- Frames where the face is lost or head pose is out of range are excluded from feature computation.
- Start, peak, and end of each of the 5 cycles are auto-detected, with a manual review log.
- Repeat tests by the same user under the same conditions record a coefficient of variation per key
  feature, to establish reproducibility.
- Algorithm version, model version, device model, FPS, and quality score are stored with every result.

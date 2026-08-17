# 06 — Roadmap

**Update the Status column as work lands.** This table is how the next session knows where things stand.

**Closing a phase means all three:** the exit condition is met · the Status row here is updated ·
every Korean mirror in `docs/ko/` is diffed against its English source and brought level. Mirrors are
allowed to lag mid-phase; they are not allowed to lag across a phase boundary.

Automated verification runs on every phase: `npm test` (Vitest) + `npm run check:core` + `npm run build`.
Items that need a physical phone or real users are marked **[device]** / **[users]** and tracked in the
status column as pending even when the code is done.

| Phase | Deliverable | Exit condition | Status |
|---|---|---|---|
| 0 | Web project scaffold | Build + tests + core purity check pass; boundary enforced | ☑ **done 2026-08-18** — fence proven by negative test |
| 1 | Camera + mesh demo | 478 points + mesh + head axes + FPS overlay; transform math unit-tested; **[device]** mesh glued on a real face | ☑ **code done 2026-08-18** — model init + no-camera state verified in browser; **[device] pending**: real-face mesh check, GPU/CPU FPS numbers, index visual verification, head-pose axis signs |
| 2 | Quality gate | 6 states, priority, hysteresis — all unit-tested; recording only from `GOOD`; **[device]** blink/delegate FPS measured | ☑ **code done 2026-08-18** — gate fully unit-tested (priority·hysteresis·dwell·drift·blink·counting·determinism); **[device] pending**: blendshape FPS measurement, guidance stability on a phone |
| 3 | Motion measurement | Cycle segmentation + all features; synthetic-signal tests; determinism test; golden fixtures | ☑ **done 2026-08-18** — 5-cycle segmentation, full feature set, One Euro, replay CLI with threshold sweep, golden fixture (5 cycles / 1 invalid by design) |
| 4 | Symptom screening | Gate with UNKNOWN, 4 states + INCONCLUSIVE; invariants proven exhaustively by test | ☑ **done 2026-08-18** — engine invariants proven over the full combination space; flow (onboarding→questionnaire→safety→capture→familiar-pain→result) built; safety warning + camera-fail paths verified in browser. **Open**: final DC/TMD Korean wording (clinical) |
| 5 | Game UX | Center line, gauge, rhythm, character; target/judging math unit-tested; **[users]** completion-rate A/B | ☑ **code done 2026-08-18** — pacing rhythm + capped gauge on the capture screen; overshoot-neutrality proven by test; **[users] pending**: completion-rate A/B, feature-distribution check |
| 6 | Clinical pilot | **[users]** App results compared against clinical DC/TMD | ☐ not started — separate clinical track |

## Phase 0 — Scaffold

- Vite + React + TypeScript (`strict`), npm `save-exact`, exact-pinned dependencies.
- Module skeleton exactly as in `docs/01-architecture.md`: `src/core/**` pure, `src/platform/**`,
  `src/features/**`, `src/strings/ko.ts`, `tools/replay`.
- Purity enforcement wired: `tsconfig.core.json` (no DOM lib) + ESLint `no-restricted-imports`.
- One failing-then-passing unit test in `src/core/kinematics` proving it runs in Node.
- Resolve the open-decisions table at the end of `docs/01-architecture.md`.

**Exit:** `npm run build`, `npm test`, and `npm run check:core` all pass; adding a `document` reference
or a `@mediapipe` import inside `src/core` breaks `check:core`/lint.

## Phase 1 — Camera and mesh

- `getUserMedia` frame loop, one-in-flight inference, real timestamps, luminance scalar.
- Face Landmarker (Web) `VIDEO` mode, `numFaces = 1`, model file committed + checksum pinned.
- Dev overlay per `docs/02-vision-pipeline.md` → *Dev overlay requirements*.
- Overlay transform (normalized → canvas px under `object-fit: cover`, dPR, CSS mirror-once) with the
  math in a unit-tested pure function.
- Graceful "camera unavailable" state — required for automated checks in camera-less environments.

**Exit:** build+tests pass; transform math unit-tested; page reaches a working state in a browser.
**[device]** mesh stays glued to a real face across resize/orientation; GPU vs CPU delegate FPS recorded
in `docs/02-vision-pipeline.md`; every named landmark index verified visually.

## Phase 2 — Quality gate

- Quality state machine with priority order, hysteresis, and minimum dwell, in pure `src/core/quality` —
  unit-tested including scale-drift and per-reason counting.
- 1-point gaze calibration before capture.
- Per-reason drop counters surfaced in the overlay.
- **Blink decision:** implement the eyelid-landmark route; **[device]** measure the FPS cost of
  `outputFaceBlendshapes: true` on the target phone, then choose and record it in
  `docs/02-vision-pipeline.md`.

**Exit:** state machine fully unit-tested (priority, hysteresis, dwell, drift); recording cannot begin
outside `GOOD`. **[device]** guidance messages stable on a real phone; blink route decided from numbers.

## Phase 3 — Motion measurement

- Neutral hold → baseline and session scale reference.
- Automatic segmentation of 5 open/close cycles; per-cycle validity with reasons (`maxBadFrameRatio`,
  `peakWindowMs`).
- All features from `docs/03-features-screening.md`, both opening measures computed and stored.
- `tools/replay`: fixture in → feature JSON out, through the same core modules.

**Exit:** synthetic-signal tests pass; determinism test passes (same input → identical output);
golden-fixture regression in place. Re-analysing the same stream produces **identical** feature values —
do not move past this on "close enough".

## Phase 4 — Symptom screening

- Questionnaire screens incl. pre-test safety screening (warn, don't block); final DC/TMD-derived wording
  sourced and recorded (**open dependency — clinical**).
- Max-opening trial with the three-valued familiar-pain answer (`YES | NO | UNKNOWN`).
- Four-state engine plus `INCONCLUSIVE`; result screen with approved copy only, measurements as
  observations with the reliability note.

**Exit:** no path exists from camera features alone to a positive result, and no path from an unevaluable
gate to `LOW_RISK` — both proven by exhaustive test, not by review.

## Phase 5 — Game UX

- Center-line, gauge, rhythm, character feedback on canvas; target capped at the comfortable range.
- Target/judging math in pure functions, unit-tested (no measurement distortion: overshoot is neutral).
- **[users]** A/B the feature distributions with and without the game layer.

**Exit:** game math unit-tested; games run on the capture screen without touching feature computation.
**[users]** completion rate improves and feature distributions are not shifted by the game layer.

## Phase 6 — Clinical pilot

Unchanged in substance from the original spec; runs as a **separate clinical track** (cannot be executed
by development): clinical DC/TMD myalgia labels, asymptomatic + arthrogenous controls, three models
compared separately (questionnaire / camera / combined), sensitivity+specificity plus inconclusive rate,
retest rate, per-device differences; camera-abnormality overlap with arthrogenous TMD checked; rule-based
until enough labels, then interpretable models first [M7].

**Output:** a threshold / error-type / device-difference report that feeds back into
`docs/03-features-screening.md`.

## Cross-cutting technical acceptance criteria

Applies from Phase 3 onward, on a mid-range phone browser:

- Realtime analysis holds ≥ 15 FPS and the UI never stalls.
- Video and landmark overlay stay aligned under resize, orientation change, and mirroring.
- Frames where the face is lost or head pose is out of range are excluded from feature computation.
- Start, peak, and end of each of the 5 cycles are auto-detected, with a manual review log.
- Repeat tests by the same user under the same conditions record a coefficient of variation per key
  feature, to establish reproducibility.
- Algorithm version, model version, device info, FPS, and quality score are stored with every result.

# 07 — Testing

The central testing problem: **the same recording must always produce the same numbers.** Everything else
follows from that.

## Layers

| Layer | Runs via | Covers |
|---|---|---|
| Pure core unit tests | `npm test` (Vitest, Node env) | `src/core/**` — quality gate, all feature math, decisions |
| Golden-fixture regression | `npm test` (fixtures in repo) | End-to-end determinism of the analysis path |
| Core purity check | `npm run check:core` (tsc, DOM-free) | `src/core` compiles with no DOM/browser types |
| Browser-level checks | dev server + manual / Playwright later | Overlay alignment, camera lifecycle, storage |
| Browser/device matrix | checklist | Per-device FPS, camera differences, lighting behaviour |

## Pure core tests — the priority

Because `src/core/**` has no browser dependencies, most of the risk is testable on a laptop with no
browser attached.

**Synthetic signal tests.** Generate opening/chin signals analytically and assert the features:

- Perfect symmetric opening → `maxLateralDeviation ≈ 0`, `pathCurvature ≈ 0`, high `repeatability`.
- Known constant lateral drift → `terminalDeflection` equals the injected value.
- Injected jerk → `smoothness` degrades monotonically with injected jerk amplitude.
- Five identical cycles → best repeatability; one perturbed cycle → measurably worse.
- Signal with a gap marked non-`GOOD` → that cycle is rejected, not silently smoothed across.

**Quality gate tests.** State priority (one state per frame, fundamental first), hysteresis (no flicker
at the threshold), minimum dwell, scale-drift trip, per-reason drop counting.

**Decision tests.** Assert the invariants from `docs/03-features-screening.md` directly:

- `symptomPositive == false` can never produce either `SUSPECTED_*` state — exhaustive over the
  motion-feature space, not a few samples.
- An unevaluable criterion 3 always yields `INCONCLUSIVE`, never `LOW_RISK` — over every combination of
  the other two criteria and the motion features.
- Insufficient cycles → `INCONCLUSIVE`, never `LOW_RISK`.
- Every result carries a non-null `algorithmVersion` and `modelVersion`.

**Determinism test.** Run the same input twice in one process and assert identical output (deep-equal on
the full feature JSON). Catches wall-clock reads, iteration-order dependence, and unseeded randomness.

## Golden-fixture regression

The mechanism behind the Phase 3 exit condition.

1. Keep a small set of recorded landmark streams (consented, or of the development team) as fixtures —
   `FrameSample[]` JSON, the exact input shape of the core pipeline.
2. Store the expected feature JSON alongside each (`docs/04-data-model.md` export format).
3. The test feeds the stored stream through `src/core/quality` → `src/core/kinematics` and diffs against
   the expected JSON within a tight tolerance. `tools/replay` runs the same path from a CLI.

Because `src/core/quality` is pure too, a fixture can be **re-scored under different gate thresholds**
without a browser. This is the only way `maxBadFrameRatio` and `peakWindowMs` can be tuned against real
recordings instead of guessed — sweep them over the fixture set and read off the inconclusive rate.

Rules:

- The **landmark stream**, not video, is the primary fixture. It keeps tests fast, keeps faces out of the
  repo, and isolates kinematics regressions from MediaPipe version changes.
- Keep a smaller video-level fixture set too (not committed if it shows a face — stored under `data/`,
  which is git-ignored and read-denied), to catch model-version drift.
- **Re-run the whole suite whenever `modelVersion` changes** — a model update shifts landmark behaviour
  without any code change.
- When a change is intended, update the expected JSON in the same commit and say why in the message.
  An expected-value update with no explanation is indistinguishable from a silent regression.

## Browser-level checks

Not unit-testable today; verified at the dev server (Playwright can automate later):

- **Overlay alignment:** the transform math (normalized coords → canvas pixels under `object-fit: cover`
  and `devicePixelRatio`) IS unit-tested; the visual result is checked on desktop + phone. This is where
  the double-mirroring bug is caught.
- **Camera lifecycle:** permission denial shows the guidance state; tab switch / backgrounding pauses
  and resumes cleanly; revoking permission mid-session does not corrupt the session record.
- **Storage:** IndexedDB schema upgrades migrate forward with data intact; deleting a session removes
  its features, quality summary, and video if any.
- **No-camera environments** (including this project's own automated checks): the app must reach a
  clear "camera unavailable" state, never a blank screen.

## Browser/device matrix

Minimum set to cover before a pilot:

| Class | Why |
|---|---|
| Mid-range Android phone, Chrome | The ≥15 FPS acceptance criterion is defined here |
| iPhone, Safari (iOS 16.4+) | WASM SIMD floor; camera constraints behave differently from Chrome |
| One high-end device | Confirms the app is not tuned to slow hardware only |
| One wide-angle front camera | Lens distortion affects normalized distances |
| One low-light-weak camera | Exercises the `LOW_LIGHT` gate |

Per device record: median/5th-percentile FPS, GPU vs CPU delegate FPS, drop rate by reason, and the key
feature values from the same scripted motion. Feature differences across devices are a finding, not
noise — they belong in the Phase 6 report.

## Reproducibility metric

Repeat measurement is part of the test strategy, not just the pilot. For a fixed user under fixed
conditions, record the **coefficient of variation** of each key feature across repeated sessions. That CV
is the floor for any threshold: a feature cannot discriminate a difference smaller than its own
measurement error (`docs/03-features-screening.md` → *Threshold policy*).

## Performance budget

- Analysis ≥ 15 FPS sustained on the mid-range target phone.
- Inference runs one-in-flight; the UI thread never blocks on it (the landmarker call is async).
- Regressions in FPS are release blockers at Phase 3 and later — measure, don't assume.

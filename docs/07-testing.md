# 07 — Testing

The central testing problem: **the same recording must always produce the same numbers.** Everything else
follows from that.

## Layers

| Layer | Runs on | Covers |
|---|---|---|
| Pure JVM unit tests | `./gradlew test` | `core/kinematics`, `core/screening` — all feature math and decisions |
| Golden-video regression | `./gradlew test` (fixtures in repo) | End-to-end determinism of the analysis path |
| Instrumented tests | `./gradlew connectedAndroidTest` | Overlay alignment, CameraX lifecycle, Room migrations |
| Manual device matrix | checklist | Per-device FPS, lens differences, lighting behaviour |

## Pure JVM tests — the priority

Because `core/kinematics` and `core/screening` have no Android dependencies, most of the risk is testable
on a laptop with no device attached.

**Synthetic signal tests.** Generate opening/chin signals analytically and assert the features:

- Perfect symmetric opening → `maxLateralDeviation ≈ 0`, `pathCurvature ≈ 0`, high `repeatability`.
- Known constant lateral drift → `terminalDeflection` equals the injected value.
- Injected jerk → `smoothness` degrades monotonically with injected jerk amplitude.
- Five identical cycles → best repeatability; one perturbed cycle → measurably worse.
- Signal with a gap marked non-`GOOD` → that cycle is rejected, not silently smoothed across.

**Decision tests.** Assert the invariants from `docs/03-features-screening.md` directly:

- `symptomPositive == false` can never produce either `SUSPECTED_*` state — exhaustive over the
  motion-feature space, not a few samples.
- Insufficient cycles → `INCONCLUSIVE`, never `LOW_RISK`.
- Every result carries a non-null `algorithmVersion` and `modelVersion`.

**Determinism test.** Run the same input twice in one process and assert byte-identical output. Catches
wall-clock reads, unordered map iteration, and unseeded randomness sneaking into the pure modules.

## Golden-video regression

The mechanism behind the Phase 3 exit condition.

1. Keep a small set of recorded test videos (consented, or of the development team) plus their extracted
   landmark streams as fixtures.
2. Store the expected feature JSON alongside each (`docs/04-data-model.md` export format).
3. The test feeds the stored landmark stream through `core/quality` → `core/kinematics` and diffs against
   the expected JSON within a tight tolerance. `tools/replay` runs the same path from a CLI.

Because `core/quality` is pure JVM too, a fixture can be **re-scored under different gate thresholds**
without a device. This is the only way `maxBadFrameRatio` and `peakWindowMs` can be tuned against real
recordings instead of guessed — sweep them over the fixture set and read off the inconclusive rate.

Rules:

- Prefer storing the **landmark stream**, not the video, as the primary fixture. It keeps the test fast,
  keeps faces out of the repo, and isolates kinematics regressions from MediaPipe version changes.
- Keep a smaller video-level fixture set too, to catch model-version drift.
- **Re-run the whole suite whenever `modelVersion` changes.** A model update shifts landmark behaviour
  without any code change — this suite is the only thing that catches it.
- When a change is intended, update the expected JSON in the same commit and say why in the message.
  An expected-value update with no explanation is indistinguishable from a silent regression.

## Instrumented tests

- **Overlay alignment:** a synthetic frame with known landmark positions renders to expected screen
  coordinates in every rotation and both camera facings. This is where the double-mirroring bug is caught.
- **CameraX lifecycle:** rotate, background/foreground, and permission-revoke do not leak the analyzer or
  crash the session.
- **Room migrations:** every schema version migrates forward with data intact.
- **Session deletion:** deleting a session removes its features, quality summary, and video.

## Device matrix

Minimum set to cover before a pilot:

| Class | Why |
|---|---|
| Mid-range Android (the performance target) | The ≥15 FPS acceptance criterion is defined here |
| One high-end device | Confirms the app is not tuned to slow hardware only |
| One wide-angle front camera | Lens distortion affects normalized distances |
| One low-light-weak camera | Exercises the `LOW_LIGHT` gate |

Per device record: median/5th-percentile FPS, drop rate by reason, and the key feature values from the
same scripted motion. Feature differences across devices are a finding, not noise — they belong in the
Phase 6 report.

## Reproducibility metric

Repeat measurement is part of the test strategy, not just the pilot. For a fixed user under fixed
conditions, record the **coefficient of variation** of each key feature across repeated sessions. That CV
is the floor for any threshold: a feature cannot discriminate a difference smaller than its own
measurement error (`docs/03-features-screening.md` → *Threshold policy*).

## Performance budget

- Analysis ≥ 15 FPS sustained on the mid-range target device.
- No frame processing on the main thread; the UI never stalls during capture.
- Regressions in FPS are release blockers at Phase 3 and later — measure, don't assume.

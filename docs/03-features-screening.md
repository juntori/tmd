# 03 — Features and Screening Logic

All of this lives in `src/core/kinematics` (features) and `src/core/screening` (decision), both pure
TypeScript with no browser dependencies (`docs/01-architecture.md` → layer rule 1).

## Signals

From the normalized, head-motion-removed, smoothed stream:

- `opening[t]` — opening ratio (see below), the primary 1-D signal used for segmentation
- `chin[t] = (x, y)` — chin point in the head-fixed anatomical frame; `x` is the lateral axis
- `t[]` — real frame timestamps in ms (from the frame callback, not assumed)

## Cycle segmentation

The 5 open/close repetitions must be split automatically.

1. Take the neutral hold as baseline: `opening_baseline` = median opening during the neutral 2–3 s.
2. Find peaks in `opening[t]` above `baseline + minExcursion`, separated by a minimum interval.
3. For each peak, walk outward to the surrounding minima → one cycle is `(start, peak, end)`.
4. Reject a cycle if it is shorter than `minCycleMs`, its peak excursion is below `minExcursion`, or its
   quality fails — meaning **more than `maxBadFrameRatio` of its frames are non-`GOOD`, or any non-`GOOD`
   frame falls inside the peak window** (`peakWindowMs` either side of the maximum). A blink away from the
   peak is tolerated; a gap where the measurement actually matters is not.
5. Require ≥ 3 valid cycles out of 5 to produce a session feature vector. Fewer → `INCONCLUSIVE`.

Every constant above lives in one `SegmentationConfig`, each marked `// PROVISIONAL`. `maxBadFrameRatio`
and `peakWindowMs` trade data purity directly against the inconclusive rate — tune them as a pair and
watch both numbers, never one alone. Log the detected boundaries and the per-cycle bad-frame ratio so the
dev overlay can show them and a human can review them.

## Feature definitions

Per cycle, then aggregated per session (median across valid cycles, plus the spread).

| Feature | Definition | MVP use |
|---|---|---|
| `openingRatioLip` | ‖`upperLipInner` − `lowerLipInner`‖ ÷ session scale reference | Opening amount. Simple, but rises even when only the lips part |
| `openingRatioChin` | vertical displacement of `chinTip` from its neutral position ÷ session scale reference | Closer to true mandibular motion, but soft-tissue skin movement is mixed in |
| `maxLateralDeviation` | max ｜`chin.x` − midline｜ over the cycle | Dynamic asymmetry |
| `terminalDeflection` | `chin.x` − midline at maximum opening | One-sided functional restriction |
| `pathCurvature` | Deviation of the opening trajectory from the straight line joining its endpoints (mean or max perpendicular distance ÷ path length) | Quantifies deviation vs deflection |
| `pathSeparation` | Mean distance between the opening path and the closing path of the same cycle | Coordination abnormality |
| `velocity` | Opening / closing duration, plus peak and mean d`opening`/dt | Supporting feature in the myogenous TMD literature [M2] |
| `smoothness` | Normalized jerk over the cycle (or residual against a fitted smooth curve) | Jerkiness, irregularity |
| `repeatability` | Mean pairwise distance between time-normalized cycle trajectories across the valid cycles | Effort and motor-control consistency |
| `staticChinOffset` | `chin.x` − midline during the neutral hold | Background context only |

**On the two opening measures:** they measure different things — the lips can part without the mandible
moving much, and the chin is soft tissue over the bone. Which one is more reproducible on phone video is
not knowable in advance, so **both are computed and stored on every session** and the primary is chosen in
Phase 3 from measured repeatability, not guessed now. Until then `opening[t]` — the 1-D signal used for
cycle segmentation — is `openingRatioLip`, which has the larger, cleaner excursion for peak detection.
Record the Phase 3 decision in this file when it is made.

Notes that matter:

- Every distance is **already scale-normalized** (step 5 in `docs/02-vision-pipeline.md`). No feature is
  in pixels and none is in millimetres.
- Velocity uses real timestamps. See `docs/02-vision-pipeline.md` step 1.
- `staticChinOffset` is context, not evidence — resting facial asymmetry is common and is not a finding.
- Sign convention for lateral features must match the anatomical frame declared in
  `docs/02-vision-pipeline.md`. One convention, everywhere.

## Symptom gate

`symptomPositive` is true only when **all three** hold:

1. Recent pain in the jaw or temple region.
2. Pain changes with jaw use — chewing, opening, clenching.
3. During maximum comfortable opening, **familiar** pain is reproduced in the masseter/temporalis region.

Item 3 is asked *after* the motion, referring to what the user just did. Ask both whether the pain is the
same as what they usually experience and where it was.

> The exact wording must be checked against the official DC/TMD instrument's usage terms and the validated
> Korean version before release. Do not paraphrase the clinical items freely — record the source of the
> final wording in this file when it is settled.

Also collect, without feeding the gate: pain location map, joint sounds, locking history. These are needed
to analyse misclassification against joint-origin TMD in the pilot (`docs/08-risks.md`).

### Criterion 3 can be unevaluable — and unevaluable is not "false"

Criterion 3 requires the maximum-opening trial to actually happen. Several paths prevent it: the user hits
stop, pain forces a stop, the pre-test safety warning is heeded, or the trial fails the quality gate.

In those cases criterion 3 is **unknown, not false**. Treating unknown as false collapses `symptomPositive`
to false and then to `LOW_RISK` — handing "low risk" to someone who reported jaw pain and stopped because
it hurt. That is exactly the mistake banned for motion data, leaking back in through the questionnaire.

**Rule:** if criterion 3 is unevaluable, return `INCONCLUSIVE` and show the questionnaire findings that
*were* established next to it — e.g. "최근 통증 있음, 턱 사용에 따른 변화 있음. 다만 검사를 끝내지 못해
판정할 수 없습니다." Never report a state derived from a gate that could not be evaluated.

## Decision

```
symptom_evaluable = familiar_muscle_pain_on_opening is not UNKNOWN
symptom_positive  = recent_pain AND pain_modified_by_jaw_use AND familiar_muscle_pain_on_opening
motion_abnormal   = feature_score >= provisional_threshold

IF NOT quality_pass_session OR NOT symptom_evaluable:   INCONCLUSIVE
IF NOT symptom_positive AND NOT motion_abnormal:        LOW_RISK
IF NOT symptom_positive AND     motion_abnormal:        MOVEMENT_ASYMMETRY_ONLY
IF     symptom_positive AND NOT motion_abnormal:        MYOGENOUS_PAIN_PATTERN_SUSPECTED
IF     symptom_positive AND     motion_abnormal:        SUSPECTED_WITH_FUNCTIONAL_ABNORMALITY
```

`quality_pass_session` = at least 3 valid cycles **and** a valid maximum-opening trial.

`feature_score` for the MVP is a simple, inspectable combination — count how many features fall outside
their provisional normal band, or a weighted sum with weights all equal to 1. **Do not start with a
trained model.** Keep it rule-based until there are enough clinical labels, then compare interpretable
models (logistic regression first) against the rules [M7].

## Threshold policy

Do **not** copy cutoffs from the dedicated-optical-hardware literature into a phone app [M2].

1. **Provisional stage.** Derive bands from the distribution within an asymptomatic sample collected on
   phones, plus this project's own repeat-measurement error. A feature is "abnormal" when it falls outside
   that band by a margin larger than the measurement error.
2. **Calibration stage.** Compare against clinical DC/TMD outcomes in the pilot and re-tune
   (`docs/06-roadmap.md` Phase 6).
3. Every threshold constant carries `// PROVISIONAL`, the sample it came from, and the date.
4. Bump `algorithmVersion` on any threshold change. Old sessions keep their original version stamp so
   results stay comparable and re-scoring is explicit.

## Insufficient data

Return `INCONCLUSIVE` when any of these hold: fewer than 3 valid cycles, the max-opening trial failed, the
drop rate is above the session limit, **or criterion 3 was unevaluable**. Show what went wrong (lighting,
head movement, face out of frame, test not completed), keep whatever the questionnaire did establish
visible, and offer a retest.

**Never** degrade to `LOW_RISK`. "We could not measure" and "we measured, it was normal" are different
results and must never be conflated — through the motion path or the questionnaire path.

## Invariants — assert these in tests

- A `symptomPositive == false` session can never yield `MYOGENOUS_PAIN_PATTERN_SUSPECTED` or
  `SUSPECTED_WITH_FUNCTIONAL_ABNORMALITY`.
- An unevaluable criterion 3 always yields `INCONCLUSIVE`, never `LOW_RISK` — assert this over every
  combination of the other two criteria and the motion features.
- No non-`GOOD` frame appears in any cycle used for features.
- The same input frames produce identical features across runs (no `Date.now()`, no object-key iteration
  order dependence, no unseeded randomness in `src/core/kinematics`).
- Every emitted result carries a non-null `algorithmVersion` and `modelVersion`.

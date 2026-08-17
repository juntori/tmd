# 00 — Product Definition

## What this product is

A screening tool for **pain patterns associated with myogenous TMD** — not a myogenous TMD detector.

The DC/TMD myalgia algorithm reaches sensitivity 0.90 / specificity 0.99 **when a clinician performs the
history and the physical exam** [M1]. Its core criteria are pain that *changes with jaw use* and *familiar
pain reproduced* by maximum opening or muscle palpation. A camera cannot see pain. Therefore the MVP is a
combination of a symptom questionnaire and camera motion analysis, never camera alone.

Two structural limits follow. Both must stay visible in any discussion of this product's accuracy:

- **The questionnaire is a self-administered proxy for a clinician's history, not the DC/TMD algorithm
  itself.** It does not inherit 0.90/0.99. Its real operating characteristics are unknown until the
  Phase 6 pilot measures them.
- **The palpation route is absent entirely.** DC/TMD confirms familiar pain by palpation *or* maximum
  opening; the app has only maximum opening. One of the two confirmation paths is structurally missing,
  which is expected to cost sensitivity.

## What each input can and cannot establish

| Source | Can establish | Cannot establish |
|---|---|---|
| Questionnaire | Recent jaw/temple pain, pain modified by jaw use, familiar pain on opening, locking history | Whether the pain origin is muscle or joint |
| Camera | Opening amount, lateral deviation, speed, smoothness, repeatability, head posture | Pain, palpation response, tissue state, absolute mm |
| Neither (MVP) | — | Disc position, bony change, treatment response |

## Output: four states

The screening engine emits exactly one of these. See `docs/03-features-screening.md` for the rules.

| Symptom gate | Motion features | State | Meaning shown to user |
|---|---|---|---|
| negative | normal | `LOW_RISK` | No clear myogenous-TMD-related pain or motion findings |
| negative | abnormal | `MOVEMENT_ASYMMETRY_ONLY` | Motion asymmetry observed; **not** treated as a positive result |
| positive | normal | `MYOGENOUS_PAIN_PATTERN_SUSPECTED` | Pain pattern suspected; no clear functional abnormality on video |
| positive | abnormal | `SUSPECTED_WITH_FUNCTIONAL_ABNORMALITY` | Suspected, with accompanying functional abnormality — priority for evaluation |

A fifth outcome is always possible and must be handled: `INCONCLUSIVE`, produced when the quality gate
rejected too much of the session **or** when the test was not completed, leaving the symptom gate
unevaluable (`docs/03-features-screening.md` → *Insufficient data*). Never fall back to `LOW_RISK` because
something could not be measured — through either path.

## Result copy rules

**Forbidden — never generate, never accept in review:**

- "카메라 분석 결과 근육성 TMD로 확진되었습니다."
- Any use of 확진 / 진단됨 / diagnosed / confirmed about the user's condition.
- Percentages presented as disease probability ("근육성 TMD일 확률 82%").
- Treatment, exercise, or medication advice.

**Required shape:** *observation* + *association* + *next step*.

- "근육성 TMD와 관련될 수 있는 통증 패턴이 확인되었고, 하악 운동 이상이 함께 관찰되었습니다."
- "이 결과는 진단이 아니며, 정확한 평가는 치과·구강내과 진료가 필요합니다."

All result strings live in `src/strings/ko.ts` under the `result_` prefix so they can be reviewed as a set.
Adding a `result_*` string is a change that requires re-reading this section.

### `MOVEMENT_ASYMMETRY_ONLY` needs context, not just the finding

Reporting an asymmetry to someone with no symptoms is an incidental finding: it can cause worry with
nothing actionable attached. Show the state, but never bare — always pair it with the base rate and the
absence of a symptom match.

- "운동 비대칭이 관찰되었으나, 통증 문진 기준은 충족하지 않았습니다."
- "좌우 차이는 증상이 없는 분에게서도 흔히 관찰됩니다."
- No follow-up urgency language, no "재검사를 권장합니다" — there is nothing to re-check.

### Showing measurements

The result screen shows the key measured values, per the original spec (§2, screen 7). Two constraints
follow from rule 1 in `CLAUDE.md`:

- Present each value as an **observation**. Never attach a 정상/비정상 verdict to an individual number —
  a per-value normal/abnormal label is a diagnostic claim in everything but name.
- Always show the reliability note next to them: valid cycle count and the dropped-frame summary. Numbers
  from a session that barely cleared the quality gate must not look as solid as numbers from a clean one.

## Safety and stop conditions

### Before the test — safety screening

Immediately after the questionnaire, before any motion is requested, check for **acute locking, severe
current pain, or recent jaw trauma**. If any is present, warn that the movement test is not recommended in
that condition and let the user decide whether to continue. Record both the warning and their choice in
the session.

This warns, it does not block. The point is that the risk is stated *before* someone is asked to open
their jaw as wide as they comfortably can — not discovered halfway through.

### During the test

The test asks the user to move a jaw that may hurt. The app must:

- State before starting: move only within a **comfortable, pain-free** range; never force the jaw open.
- Show a persistent, always-reachable **중단(Stop)** control on every capture screen.
- Instruct the user to stop immediately on: increased pain, acute locking, or dizziness.
- On stop, discard the in-progress cycle, keep what was already completed, and show the stop guidance
  screen — never the result screen.
- Never gamify force, speed, endurance, or pain tolerance (`docs/05-ux-assets.md`).

## Out of scope for the MVP

- Confirming disc displacement or bony change (that needs MRI/CT).
- Establishing muscular origin from camera alone.
- Absolute millimetre 3D jaw measurement.
- Personalized treatment or exercise prescription.
- iOS, and any 3D game engine integration.

## Evidence limits to keep in mind

Optical tracking studies found significant differences in lateral deviation and velocity between myopathy
and asymptomatic groups, but with small samples and dedicated optical hardware — those cutoffs do **not**
transfer to a phone camera [M2]. Photogrammetric mandibular assessment shows good intra/inter-rater
reliability and distinguishes trajectory smoothness, path separation, and symmetry in general TMD groups
[M3][M6]. No validated general-purpose smartphone model or threshold for myogenous origin exists yet.
Treat this MVP as a screening and research-data-collection stage.

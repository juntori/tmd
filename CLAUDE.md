# MTMD-Screen — Myogenous TMD Risk Screening (Android MVP)

An Android app that combines a **symptom questionnaire** with **camera-based jaw motion analysis**
to screen for pain patterns associated with myogenous TMD.
It is a **risk-screening and research-data tool, not a diagnostic device**.

Source of truth for requirements: `근육성_TMD_위험선별_MVP_개발명세서.docx` (extract: `docs/source/original-spec.ko.md`).

## Four rules that override everything

1. **Never claim a diagnosis.** No UI copy, log, or export may state that a condition is confirmed.
   Approved and forbidden phrasing: `docs/00-product.md`.
2. **The symptom gate is mandatory.** A "suspected" result requires the questionnaire to pass.
   Camera features alone must never produce a positive result — they only add "functional abnormality".
3. **Quality gate before data.** A frame contributes to features only while quality is `GOOD`.
   Bad frames are **excluded and counted**, never interpolated or silently dropped.
4. **Raw video is never stored by default.** Recording requires explicit research consent, stored with
   the consent record and deletable in-app. Defaults: `docs/04-data-model.md`.

## Stack (decided — change only by editing `docs/01-architecture.md` first)

Kotlin · Jetpack Compose · CameraX · MediaPipe Tasks Vision (Face Landmarker) · Room + DataStore · MVVM + UDF
Optional later: Java 21 + Spring Boot · PostgreSQL. No game engine — Compose Canvas only.

## Module layout

```
app/
  feature/  onboarding · questionnaire · capture · game · result · devtools
  core/     camera · landmark · quality · kinematics · screening · data · designsystem
```

**Layer rule (non-negotiable):** `core/kinematics` and `core/screening` are **pure Kotlin/JVM —
no `android.*` or MediaPipe imports.** They take plain data classes in and out. This is what makes
the algorithm unit-testable and reproducible off-device. Everything Android-specific stays in
`core/camera`, `core/landmark`, `core/quality`.

Dependency direction: `feature/*` → `core/*`. `core/*` never depends on `feature/*`.

## Commands

Project not scaffolded yet — see Phase 0 in `docs/06-roadmap.md`.
After scaffold: `./gradlew assembleDebug` · `./gradlew test` · `./gradlew connectedAndroidTest` · `./gradlew lint`

## Conventions

- Code, identifiers, comments, doc filenames: **English**. Commit messages: **Korean**.
- User-facing strings: **Korean**, in `strings.xml`. Never hardcode display text in a Composable.
- Every stored result carries: `algorithmVersion`, `modelVersion`, `deviceModel`, `medianFps`, `qualityScore`.
- Any provisional threshold constant lives in one place with a `// PROVISIONAL` comment and a calibration note.

## Where to look things up

| Need | Read |
|---|---|
| Scope, 4-state output, result copy rules, stop conditions | `docs/00-product.md` |
| Stack rationale, modules, layer boundaries, open decisions | `docs/01-architecture.md` |
| CameraX↔MediaPipe wiring, coordinate transform, landmark indices, quality states | `docs/02-vision-pipeline.md` |
| Feature formulas, cycle segmentation, symptom gate, 4-state rules | `docs/03-features-screening.md` |
| Room entities, FeatureVector schema, export, privacy defaults | `docs/04-data-model.md` |
| Screen flow, test protocol timing, mini-games, assets and licenses | `docs/05-ux-assets.md` |
| What to build next, phase acceptance criteria, status | `docs/06-roadmap.md` |
| Test strategy, golden-video regression, device matrix | `docs/07-testing.md` |
| Known risks and their mitigations | `docs/08-risks.md` |
| Clinical/technical citations and evidence limits | `docs/09-references.md` |

## Harness maintenance

This file is the harness. It is expected to change as the app is built.

- Keep it under ~120 lines. If a section grows, move the detail into `docs/` and leave one line here.
- Delete rules that stop being true. A stale harness is worse than no harness.
- English is authoritative. The Korean mirrors (`CLAUDE.ko.md`, `docs/ko/*.ko.md`) exist for human review
  and are **resynced in one pass when a phase closes**, not on every edit — they may lag mid-phase.
- Closing a phase in `docs/06-roadmap.md` means: update its Status row, **and** diff English against every
  Korean mirror and bring them level. That table is how the next session knows where work stands.

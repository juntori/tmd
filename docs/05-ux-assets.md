# 05 — UX, Game Layer, Assets

## Screen flow

```
1 Onboarding  →  2 Questionnaire  →  3 Camera calibration  →  4 Neutral hold
   →  5 Open/close ×5  →  6 Max comfortable opening + familiar-pain question  →  7 Result
```

(`src/features/devtools` sits outside this flow, reachable from a debug entry point.)

| Screen | Must do | Done when |
|---|---|---|
| 1 Onboarding | Purpose, what movements are required, stop conditions | User understands the whole flow from one screen |
| 2 Questionnaire | Pain site, recent pain, change with jaw use — then the safety screening warning | The symptom gate is computable; safety warning shown and the user's choice recorded |
| 3 Calibration | Face position, distance, lighting, frontal gaze; 1-point gaze calibration | Capture can only start from `GOOD` |
| 4 Neutral hold | 2–3 s still — establishes baseline and scale reference | Baseline and scale stored |
| 5 Open/close ×5 | Comfortable, pain-free range, guided steady rhythm | 5 cycles auto-segmented, feature vector per cycle |
| 6 Max opening | One maximum **comfortable** opening, then ask about familiar pain and its location | Pain answer + opening features stored |
| 7 Result | Four-state result, key measurements, reliability note, retest guidance | Shown with no diagnostic wording |

The **중단(Stop)** control is present on screens 3–6 at all times (`docs/00-product.md`).

Screen 2 ends with the pre-test safety screening: acute locking, severe current pain, or recent jaw
trauma triggers a warning that the movement test is not recommended, with the user choosing whether to
continue. It warns, it does not block — see `docs/00-product.md` → *Before the test*.

## Test protocol timing

- Neutral: 2–3 s.
- Open/close ×5: paced by a guided rhythm, within a pain-free range.
- Max comfortable opening ×1: only as far as the user comfortably can — never forced.
- Post-motion questions: is this the same pain you usually feel; was it in the masseter/temporalis area.
- Stop immediately on increased pain, acute locking, or dizziness.

## Mini-games

The game layer exists to raise **compliance and consistency**, not to treat anything.

| Mini-game | Input | Purpose |
|---|---|---|
| Follow the center line | Chin lateral movement | Keep the user frontal; measure dynamic deviation |
| Match the gauge | Opening amount | Guide a target motion within a comfortable range |
| 5-beat rhythm | Open/close cycles | Standardize speed and repeatability |
| Watch the character | Iris + head pose | Maintain gaze quality |

### Game design constraints

Never include: speed competition, maximum force, endurance holds, leaderboards, streak pressure, or any
mechanic that rewards pushing through pain. The test range is bounded; a user cannot "score higher" by
opening wider than instructed.

The game must not distort measurement. If a target gauge makes users overshoot, the gauge is wrong —
cap the visible target at the comfortable range and treat overshoot as a neutral event, not a failure.
Validate this in Phase 5 by comparing feature distributions with and without the game layer.

## Assets

- 2D first. Buttons, gauges, characters, trail effects as SVG/PNG, animated with CSS and canvas.
- The face mesh is **not** an image asset — it is drawn live from landmarks on `<canvas>`.
- Authoring tools: Figma or Inkscape for vector UI. Blender only if 3D is ever needed (not in the MVP).
- Colors, stroke weights, and character styling go through **design tokens** (CSS custom properties in
  one theme file) so the clinical skin and the game skin can be switched without touching feature code.

### Free assets suitable for the MVP

| Asset | Use | License |
|---|---|---|
| Kenney UI Pack | Buttons, panels, sliders | CC0, commercial use allowed, attribution not required [A1][A2] |
| Kenney Shape Characters | Center-gaze character / mascot | CC0 [A3] |
| Kenney Emotes Pack | Result and feedback icons | CC0 [A4] |
| Kenney UI Audio / Interface Sounds | Success, retry, count sounds | CC0 [A5] |
| Kenney Input Prompts | Touch and motion guidance icons | CC0 [A6] |
| Material Symbols | Settings, camera, warning, result icons | Apache 2.0 [A7] |

**Rule:** record license information **per file** in `assets/NOTICE.md` as assets are added. Do it at add
time — reconstructing provenance later is unreliable, and Apache-2.0 (Material Symbols) does require
attribution even though CC0 does not.

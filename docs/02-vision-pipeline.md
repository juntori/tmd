# 02 — Vision Pipeline

Seven ordered steps. Each one has a failure mode that corrupts everything downstream, so keep them
separated and individually inspectable in the dev overlay.

| # | Step | Owner module |
|---|---|---|
| 1 | Receive frame — keep only the latest; record its real timestamp and luminance | `core/camera` |
| 2 | Infer landmarks — Face Landmarker `LIVE_STREAM`, `numFaces = 1` | `core/landmark` |
| 3 | Quality gate — head pose / gaze / light / tracking / face presence → one state per frame | `core/quality` |
| 4 | Remove head rigid motion — facial transformation matrix or stable reference points | `core/kinematics` |
| 5 | Normalize scale — divide by the session scale reference | `core/kinematics` |
| 6 | Smooth — One Euro filter (or EMA) per tracked point | `core/kinematics` |
| 7 | Compute features — `GOOD` frames only (defined in `docs/03-features-screening.md`) | `core/kinematics` |

Steps 3–7 run on plain data, off the Android types — that is why they live in pure-JVM modules.

**Drawing the overlay is a separate branch, not a pipeline step.** Transforming analysis coordinates into
`PreviewView` coordinates exists so the overlay lines up on screen, and nothing else. Feature math never
touches display coordinates — from step 4 onward it works in the anatomical frame. Keeping the two apart
is what stops a change to display mirroring from silently altering measurements. See *Overlay coordinate
transform* at the end of this document.

## Step 1 — CameraX

- `ImageAnalysis` with `STRATEGY_KEEP_ONLY_LATEST`. Never queue frames; a backlog makes velocity wrong.
- Front camera, `Preview` bound to `PreviewView` in the same use-case group.
- Target analysis resolution: start at 640×480. Higher costs FPS with little landmark benefit — measure
  before raising it.
- Record the actual delivered frame timestamps. **Compute velocity from real timestamps, never from an
  assumed frame interval** — dropped frames are normal and assuming 33 ms silently distorts speed.

## Step 2 — Landmark inference

Face Landmarker configuration lives in one place in `core/landmark`, next to the model file pin:

- `runningMode = LIVE_STREAM`, `numFaces = 1`, `outputFacialTransformationMatrixes = true`.
- `outputFaceBlendshapes = false` initially — flipping it on is the Phase 2 blink decision (below).
- Detection/tracking confidence thresholds: start at the MediaPipe defaults, record any change here.
- **Delegate: CPU to start.** GPU is usually faster but per-device driver quirks surface exactly on the
  mid-range devices we target. Establish the FPS baseline on CPU in Phase 1, measure the GPU delta on the
  target device, and record the decision and both numbers here.

### Landmark indices

`core/landmark` is the only place these appear. Everything downstream uses the named accessor.

| Name | Index | Use |
|---|---|---|
| `noseTip` | 1 | Head reference |
| `noseBridge` | 168 | Stable reference (between the eyes) |
| `foreheadTop` | 10 | Face height / midline |
| `chinTip` | 152 | **Primary mandible point** — opening, deviation, trajectory |
| `upperLipInner` | 13 | Mouth opening (with 14) |
| `lowerLipInner` | 14 | Mouth opening (with 13) |
| `upperLipOuter` | 0 | Backup opening measure |
| `lowerLipOuter` | 17 | Backup opening measure |
| `jawAngleR` / `jawAngleL` | 58 / 288 | Jawline points — dev-overlay emphasis, visual check of head turn vs jaw deviation |
| `eyeOuterR` / `eyeInnerR` | 33 / 133 | Subject's right eye box, inter-ocular distance |
| `eyeInnerL` / `eyeOuterL` | 362 / 263 | Subject's left eye box |
| `irisCenterR` | 468 | Gaze QC |
| `irisCenterL` | 473 | Gaze QC |
| `faceEdgeR` / `faceEdgeL` | 234 / 454 | Face width (scale normalization) |

Two cautions:

1. **"R"/"L" here are the subject's anatomical sides**, matching MediaPipe's convention. In a mirrored
   front-camera preview the subject's right appears on the viewer's left. Never infer a side from screen x.
2. **Verify every index visually in the Phase 1 dev overlay before trusting it.** Indices are stable in
   practice but the Face Landmarker task is a Preview-era API; a version bump is a regression risk
   (`docs/08-risks.md`). The overlay must be able to label an individual point on demand.

MediaPipe's 3D landmarks are **model-estimated surface coordinates from a single camera, not depth-sensor
millimetres** [T3]. The MVP uses normalized relative values only. If absolute length is ever needed, that
requires a reference marker or camera calibration — a separate project, not a tweak.

## Step 3 — Quality gate

The gate produces one state per frame. Only `GOOD` frames feed features.

`core/quality` is a **pure JVM module** (`docs/01-architecture.md` → layer rule 1). It takes landmarks,
head pose, landmark confidence, face size, and a luminance scalar from `core/camera` — all plain numbers.
That is what lets a stored fixture be re-scored offline under different thresholds.

| State | Trigger | User guidance |
|---|---|---|
| `GOOD` | All checks pass | — (recording indicator) |
| `FACE_LOST` | No face; or face size out of range **or drifted > `maxScaleDrift` from the session scale reference** | "얼굴이 화면 안에 들어오게 해주세요" |
| `LOW_LIGHT` | Frame luminance below threshold | "조금 더 밝은 곳에서 진행해주세요" |
| `TRACKING_UNSTABLE` | Landmark confidence below threshold while luminance is fine (occlusion, motion blur, extreme pose) | "얼굴을 가리지 않게 하고 천천히 움직여주세요" |
| `HEAD_TILT` | yaw/pitch/roll beyond the allowed range | "머리를 정면으로 맞춰주세요" |
| `LOOK_CENTER` | Iris outside its allowed eye-box band | "화면 중앙을 봐주세요" |

`LOW_LIGHT` and `TRACKING_UNSTABLE` are deliberately separate. Low confidence in a bright room is not a
lighting problem — merging them sends users to brighter rooms that won't help, and collapses the drop
statistics Phase 6 needs for failure analysis.

**Priority:** when several trigger in the same frame, report the highest in the table order above —
fix the fundamental problem first (no face → light → tracking → head → gaze). One state per frame, always.

- All thresholds are `// PROVISIONAL` and belong in one `QualityThresholds` object.
- Add **hysteresis** (enter/exit thresholds differ, plus a minimum dwell of a few frames). Without it the
  banner flickers and the user chases it, which itself moves the head.
- Recording starts only from `GOOD`. Mid-cycle degradation invalidates **that cycle**, not the session —
  ask the user to repeat that repetition.
- Count every rejected frame by reason. That count goes into the session record and the result screen's
  reliability note.

### Gaze as quality control only

Gaze tracking is **not** a TMD feature. It exists to confirm the user is facing and looking at the camera
so jaw coordinates are trustworthy. Never feed a gaze value into the screening score — there is no
medical basis for it.

Procedure:

1. Compute each iris center from the iris landmarks (468 / 473).
2. Build a normalized eye box per eye from the inner/outer corners and the upper/lower lids.
3. Compare the iris center's relative position in that box against the calibrated center.
4. Use yaw/pitch/roll from the transformation matrix alongside it to distinguish *eyes moved* from
   *head rotated*.
5. Run a **1-point calibration**: user looks at screen center for ~1 s before the test starts.
6. Outside the allowed band → pause analysis and show the centering guidance.

| Level | Capability | Verdict |
|---|---|---|
| MVP | center-gaze / off-screen / occluded / blink / head tilt | Achievable with MediaPipe alone |
| — | blink specifically | Two options, decided in Phase 2 — see below |
| Later | continuous on-screen gaze point | Needs 5–9 point per-user calibration and a dedicated gaze model |
| Never | gaze value contributing to the TMD score | No medical basis |

**Blink detection — open decision, resolve in Phase 2.** Two routes: eyelid-landmark distance (free, uses
what we already compute) or MediaPipe's `eyeBlink*` blendshapes (simpler and more robust, but requires
`outputFaceBlendshapes = true`, which costs inference time we may not have at 15 FPS). Implement the
landmark route first, then measure the FPS delta with blendshapes on the target device and decide from the
number. Record the decision and the measured cost here. Blink matters because iris position is
meaningless during a blink — those frames should be excluded, not read as `LOOK_CENTER`.

## Step 4 — Head motion removal

Head movement is the largest confounder: rotating the head sideways looks exactly like jaw deviation.

- Preferred: use the facial transformation matrix from Face Landmarker to recover yaw/pitch/roll and
  express jaw points in a head-fixed frame.
- Fallback / cross-check: build the frame from stable reference points (both eye corners + nose bridge),
  which barely move with jaw opening.
- Log both. If they disagree beyond a small tolerance, that frame is suspect — it belongs in the drop
  count, not in the features.

## Step 5 — Scale normalization

Every distance is divided by the **session scale reference** so camera distance cancels out:

- Primary: inter-ocular distance = ‖`eyeOuterR` − `eyeOuterL`‖
- Secondary: face width = ‖`faceEdgeR` − `faceEdgeL`‖

**The reference is computed once, from the neutral hold, and fixed for the session.** Recomputing per
frame would let tracking noise leak straight into the opening signal.

The cost of fixing it: if the user leans toward or away from the phone mid-test, every normalized
distance inflates or shrinks together — a lean-in reads as a bigger opening. That is handled in the
quality gate, not in the normalization: each frame's face size is compared against the session reference,
and a deviation beyond `maxScaleDrift` (`// PROVISIONAL`, in `QualityThresholds`) trips `FACE_LOST`. The
reference never silently adapts; the user is told to return to position, or the frames are dropped.

## Step 6 — Smoothing

One Euro filter per tracked point (EMA is acceptable as a first cut). Two hard rules:

- **Identical filter parameters in the app and in offline re-analysis.** Put them in one shared constant
  in `core/kinematics`. A different filter offline means golden-video regression tests prove nothing.
- Never smooth across a quality-gate gap. Reset the filter when tracking resumes and mark the boundary.

## Overlay coordinate transform — display branch, and the classic bug source

Analysis coordinates and `PreviewView` display coordinates differ by rotation, crop, and mirroring, so
landmarks must be transformed with CameraX's own transform information before being drawn [T2].

- Use CameraX's view-referenced coordinate support (`ImageAnalysis.Analyzer` target coordinate system +
  the transform matrix CameraX supplies) rather than hand-rolling a rotation matrix. **Verify the exact
  API against the CameraX version pinned in the version catalog** — this API has changed across releases.
- The front camera preview is mirrored. Decide the mirroring convention **once**, write it down here when
  decided, and apply it in exactly one place. Applying it twice is the most common overlay bug.
- Feature math must run in a **consistent anatomical frame**, not display space. Pick "subject's left is
  +x" (or the opposite), state it here, and make deviation signs mean the same thing in every feature,
  every log, and every export.

**Acceptance check (Phase 1):** hold a printed grid or use a slow head turn — landmarks stay glued to the
face at every device rotation and in both camera facings, with no offset or inversion.

## Dev overlay requirements (`feature/devtools`)

The Phase 1 deliverable. It must show, toggleable:

- All 478 landmark points **and** the triangle mesh — confirms the model is wrapping the real face.
- Stable reference points (eye corners, nose center, nose bridge) highlighted separately.
- Mandible points of interest (upper lip, lower lip, chin tip, `jawAngleR`/`jawAngleL`) emphasized.
- Face coordinate axes with live yaw/pitch/roll and the allowed frontal range.
- Jaw trajectory trail — the chin point's per-frame path accumulated as a line.
- Quality state, FPS, dropped-frame count and drop reasons.
- A one-tap dump of the current session's feature JSON/CSV.

User mode shows only the jaw trajectory; the full mesh is a developer toggle.

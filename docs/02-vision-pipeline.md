# 02 — Vision Pipeline

Seven ordered steps. Each one has a failure mode that corrupts everything downstream, so keep them
separated and individually inspectable in the dev overlay.

| # | Step | Owner module |
|---|---|---|
| 1 | Receive frame — single in-flight inference; record real timestamp and luminance | `src/platform/camera` |
| 2 | Infer landmarks — Face Landmarker (Web), `VIDEO` mode, `numFaces = 1` | `src/platform/landmarker` |
| 3 | Quality gate — head pose / gaze / light / tracking / face presence → one state per frame | `src/core/quality` |
| 4 | Remove head rigid motion — facial transformation matrix or stable reference points | `src/core/kinematics` |
| 5 | Normalize scale — divide by the session scale reference | `src/core/kinematics` |
| 6 | Smooth — One Euro filter (or EMA) per tracked point | `src/core/kinematics` |
| 7 | Compute features — `GOOD` frames only (defined in `docs/03-features-screening.md`) | `src/core/kinematics` |

Steps 3–7 run on plain data (`FrameSample`), off the browser APIs — that is why they live in pure core.

**Drawing the overlay is a separate branch, not a pipeline step.** Mapping landmark coordinates onto the
on-screen canvas exists so the overlay lines up over the video, and nothing else. Feature math never
touches display coordinates — from step 4 onward it works in the anatomical frame. Keeping the two apart
is what stops a change to display mirroring from silently altering measurements. See *Overlay coordinate
transform* at the end of this document.

## Step 1 — Camera and frame loop

- `getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } } })`.
  Start at 640×480 — higher costs FPS with little landmark benefit; measure before raising it.
- Drive the loop with `requestVideoFrameCallback` (falls back to `requestAnimationFrame` where absent).
  **Keep exactly one inference in flight** — if the landmarker is still busy when a frame arrives, drop
  the frame and count it. A backlog makes velocity wrong; dropping is normal and honest.
- Use the callback's media time / `performance.now()` as the frame timestamp. **Compute velocity from
  real timestamps, never from an assumed frame interval.**
- Compute the luminance scalar per frame: draw the video downscaled (e.g. 32×32) into an offscreen
  canvas and average the luma. Cheap, and it keeps `core/quality` free of pixels.
- getUserMedia requires a **secure context** (HTTPS, or localhost in dev). Camera permission denial is a
  first-class UI state, not an error dialog.

## Step 2 — Landmark inference

Face Landmarker configuration lives in one place in `src/platform/landmarker`, next to the model pin:

- `runningMode: "VIDEO"`, `numFaces: 1`, `outputFacialTransformationMatrixes: true`.
- `outputFaceBlendshapes: false` initially — flipping it on is the Phase 2 blink decision (below).
- Detection/tracking confidence thresholds: start at the MediaPipe defaults, record any change here.
- **Delegate: `"GPU"` to start, with automatic fallback to `"CPU"` on initialization failure.** On the
  web the GPU delegate is WebGL-based and is the commonly exercised path; CPU-WASM is the fallback, not
  the default (the reverse of the native guidance). Measure both on the target phone in Phase 1 and
  record the numbers here.
- The model file `face_landmarker.task` is committed to the repo and served locally — no CDN fetch at
  runtime. Its SHA-256 is `modelVersion`'s backing value.

### Landmark indices

`src/core/types` is the only place these appear. Everything downstream uses the named accessor.
(The MediaPipe face mesh topology is identical across platforms, so the indices carried over unchanged.)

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
| `eyeUpperR` / `eyeLowerR` | 159 / 145 | Right lids — eye box vertical extent, blink |
| `eyeUpperL` / `eyeLowerL` | 386 / 374 | Left lids — eye box vertical extent, blink |
| `irisCenterR` | 468 | Gaze QC |
| `irisCenterL` | 473 | Gaze QC |
| `faceEdgeR` / `faceEdgeL` | 234 / 454 | Face width (scale normalization) |

Two cautions:

1. **"R"/"L" here are the subject's anatomical sides**, matching MediaPipe's convention. In a mirrored
   selfie view the subject's right appears on the viewer's left. Never infer a side from screen x.
2. **Verify every index visually in the Phase 1 dev overlay before trusting it.** A library or model
   version bump is a regression risk (`docs/08-risks.md`). The overlay must be able to label an
   individual point on demand.

MediaPipe's 3D landmarks are **model-estimated surface coordinates from a single camera, not depth-sensor
millimetres** [T3]. The MVP uses normalized relative values only.

## Step 3 — Quality gate

The gate produces one state per frame. Only `GOOD` frames feed features.

`src/core/quality` is a **pure module** (`docs/01-architecture.md` → layer rule 1). It takes landmarks,
head pose, landmark confidence, face size, and a luminance scalar — all plain numbers. That is what lets
a stored fixture be re-scored offline under different thresholds.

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
`outputFaceBlendshapes: true`, which costs inference time we may not have at 15 FPS). Implement the
landmark route first, then measure the FPS delta with blendshapes on the target phone and decide from the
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
  in `src/core/kinematics`. A different filter offline means golden-fixture regression tests prove nothing.
- Never smooth across a quality-gate gap. Reset the filter when tracking resumes and mark the boundary.

## Overlay coordinate transform — display branch, and the classic bug source

MediaPipe returns landmarks normalized to the video frame ([0,1]×[0,1]). The overlay canvas must map
them to on-screen pixels, accounting for how the video element is fitted and mirrored.

- Match the canvas's backing size to the video's displayed size, and account for `object-fit: cover`
  cropping when mapping normalized coordinates to canvas pixels. Handle `devicePixelRatio` once.
- Selfie view is mirrored with CSS (`transform: scaleX(-1)`) on **both** the video and the overlay
  canvas — mirror in exactly one place, as a display concern. Applying it twice (CSS *and* flipping x in
  the drawing code) is the most common overlay bug.
- Feature math must run in a **consistent anatomical frame**, not display space. Convention (decided):
  **subject's left is +x** — matching the un-mirrored video frame as MediaPipe delivers it. Deviation
  signs mean the same thing in every feature, every log, and every export; the mirrored *display* never
  feeds measurement.

**Acceptance check (Phase 1):** the mesh stays glued to the face across window resizes, orientation
changes, and object-fit cropping, with no offset or inversion — verified on desktop and on a phone.

## Dev overlay requirements (`src/features/devtools`)

The Phase 1 deliverable. It must show, toggleable:

- All 478 landmark points **and** the triangle mesh — confirms the model is wrapping the real face.
- Stable reference points (eye corners, nose center, nose bridge) highlighted separately.
- Mandible points of interest (upper lip, lower lip, chin tip, `jawAngleR`/`jawAngleL`) emphasized.
- Face coordinate axes with live yaw/pitch/roll and the allowed frontal range.
- Jaw trajectory trail — the chin point's per-frame path accumulated as a line.
- Quality state, FPS, dropped-frame count and drop reasons.
- A one-tap dump of the current session's feature JSON/CSV.

User mode shows only the jaw trajectory; the full mesh is a developer toggle.

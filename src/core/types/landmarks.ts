/**
 * MediaPipe Face Landmarker indices — the ONLY place raw indices appear (layer rule 3).
 * Everything downstream works with these names. "R"/"L" are the SUBJECT's anatomical sides
 * (MediaPipe convention); never infer a side from screen x. See docs/02-vision-pipeline.md.
 *
 * Every index must be verified visually in the Phase 1 dev overlay before being trusted.
 */
export const LANDMARK_INDEX = {
  noseTip: 1,
  noseBridge: 168,
  foreheadTop: 10,
  /** Primary mandible point — opening, deviation, trajectory. */
  chinTip: 152,
  upperLipInner: 13,
  lowerLipInner: 14,
  upperLipOuter: 0,
  lowerLipOuter: 17,
  jawAngleR: 58,
  jawAngleL: 288,
  eyeOuterR: 33,
  eyeInnerR: 133,
  eyeInnerL: 362,
  eyeOuterL: 263,
  /** Upper/lower lids — eye box vertical extent and blink detection (Phase 2). */
  eyeUpperR: 159,
  eyeLowerR: 145,
  eyeUpperL: 386,
  eyeLowerL: 374,
  irisCenterR: 468,
  irisCenterL: 473,
  faceEdgeR: 234,
  faceEdgeL: 454,
} as const;

export type LandmarkName = keyof typeof LANDMARK_INDEX;

export const LANDMARK_NAMES = Object.keys(LANDMARK_INDEX) as readonly LandmarkName[];

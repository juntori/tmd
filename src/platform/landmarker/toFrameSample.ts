/**
 * Converts a raw MediaPipe result into the plain FrameSample the core consumes.
 * This is where indices become names (layer rule 3) — nothing downstream sees an index.
 */
import type { FrameSample, NamedPoints, Point3 } from "../../core/types";
import { LANDMARK_INDEX, LANDMARK_NAMES } from "../../core/types";
import { matrixToHeadPose } from "./pose";

export interface RawLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number | undefined;
}

export function toFrameSample(args: {
  t: number;
  landmarks: readonly RawLandmark[] | undefined;
  matrixData: ArrayLike<number> | undefined;
  luminance: number;
}): FrameSample {
  const { t, landmarks, matrixData, luminance } = args;
  if (!landmarks || landmarks.length === 0) {
    return { t, points: EMPTY_POINTS, headPose: null, confidence: null, luminance, faceDetected: false };
  }
  const named: Partial<Record<keyof NamedPoints, Point3>> = {};
  for (const name of LANDMARK_NAMES) {
    const raw = landmarks[LANDMARK_INDEX[name]];
    // Iris points (468/473) are absent if the model ever changes — treat that as face-not-usable.
    if (!raw) {
      return { t, points: EMPTY_POINTS, headPose: null, confidence: null, luminance, faceDetected: false };
    }
    named[name] = { x: raw.x, y: raw.y, z: raw.z };
  }
  return {
    t,
    points: named as NamedPoints,
    headPose: matrixData ? matrixToHeadPose(matrixData) : null,
    // tasks-vision reports no per-frame confidence without blendshapes; Phase 2 works from
    // landmark stability instead. Kept nullable on purpose.
    confidence: null,
    luminance,
    faceDetected: true,
  };
}

const ZERO: Point3 = { x: 0, y: 0, z: 0 };
const EMPTY_POINTS: NamedPoints = Object.fromEntries(
  LANDMARK_NAMES.map((n) => [n, ZERO]),
) as Record<keyof NamedPoints, Point3>;

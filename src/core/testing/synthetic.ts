/**
 * Synthetic face/frame builders shared by core tests. Pure — no test-framework imports.
 * Base face is symmetric and upright; overrides let a test perturb exactly what it asserts on.
 */
import type { FrameSample, HeadPose, NamedPoints, Point3 } from "../types";
import { LANDMARK_NAMES } from "../types";

export const p = (x: number, y: number, z = 0): Point3 => ({ x, y, z });

export function syntheticFace(overrides: Partial<Record<keyof NamedPoints, Point3>> = {}): NamedPoints {
  const base: Record<string, Point3> = {};
  for (const name of LANDMARK_NAMES) base[name] = p(0.5, 0.5);
  Object.assign(base, {
    foreheadTop: p(0.5, 0.2),
    noseBridge: p(0.5, 0.35),
    noseTip: p(0.5, 0.45),
    eyeOuterR: p(0.38, 0.35),
    eyeInnerR: p(0.45, 0.35),
    eyeInnerL: p(0.55, 0.35),
    eyeOuterL: p(0.62, 0.35),
    eyeUpperR: p(0.415, 0.34),
    eyeLowerR: p(0.415, 0.36),
    eyeUpperL: p(0.585, 0.34),
    eyeLowerL: p(0.585, 0.36),
    irisCenterR: p(0.415, 0.35),
    irisCenterL: p(0.585, 0.35),
    faceEdgeR: p(0.3, 0.5),
    faceEdgeL: p(0.7, 0.5),
    upperLipInner: p(0.5, 0.62),
    lowerLipInner: p(0.5, 0.66),
    upperLipOuter: p(0.5, 0.6),
    lowerLipOuter: p(0.5, 0.68),
    chinTip: p(0.5, 0.78),
    jawAngleR: p(0.34, 0.62),
    jawAngleL: p(0.66, 0.62),
  } satisfies Partial<Record<keyof NamedPoints, Point3>>);
  return { ...base, ...overrides } as NamedPoints;
}

export interface FrameOverrides {
  points?: Partial<Record<keyof NamedPoints, Point3>>;
  headPose?: HeadPose | null;
  luminance?: number;
  faceDetected?: boolean;
  confidence?: number | null;
}

export function syntheticFrame(t: number, o: FrameOverrides = {}): FrameSample {
  return {
    t,
    points: syntheticFace(o.points ?? {}),
    headPose: o.headPose === undefined ? { yawDeg: 0, pitchDeg: 0, rollDeg: 0 } : o.headPose,
    confidence: o.confidence === undefined ? null : o.confidence,
    luminance: o.luminance ?? 128,
    faceDetected: o.faceDetected ?? true,
  };
}

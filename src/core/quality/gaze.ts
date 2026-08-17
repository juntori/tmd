/**
 * Gaze QC helpers (docs/02 → Gaze as quality control only).
 * Gaze NEVER contributes to the screening score — quality control exclusively.
 */
import type { NamedPoints } from "../types";
import { distance2 } from "../kinematics/geometry";

export interface EyeRelative {
  /** Iris center position relative to the eye box, in eye-box-width units, 0 = centered. */
  rx: number;
  ry: number;
}

export interface GazeSample {
  right: EyeRelative;
  left: EyeRelative;
}

/** Iris position relative to each eye box (corners + lids). */
export function relativeIris(points: NamedPoints): GazeSample {
  return {
    right: eyeRelative(
      points.irisCenterR,
      points.eyeOuterR,
      points.eyeInnerR,
      points.eyeUpperR,
      points.eyeLowerR,
    ),
    left: eyeRelative(
      points.irisCenterL,
      points.eyeInnerL,
      points.eyeOuterL,
      points.eyeUpperL,
      points.eyeLowerL,
    ),
  };
}

function eyeRelative(
  iris: { x: number; y: number },
  cornerA: { x: number; y: number },
  cornerB: { x: number; y: number },
  upper: { x: number; y: number },
  lower: { x: number; y: number },
): EyeRelative {
  const cx = (cornerA.x + cornerB.x) / 2;
  const cy = (upper.y + lower.y) / 2;
  const width = Math.abs(cornerB.x - cornerA.x);
  if (width < 1e-9) return { rx: 0, ry: 0 };
  return { rx: (iris.x - cx) / width, ry: (iris.y - cy) / width };
}

/** Mean gaze over calibration frames — the 1-point calibration output (docs/02). */
export function calibrateGazeCenter(samples: readonly GazeSample[]): GazeSample | null {
  if (samples.length === 0) return null;
  const acc = { r: { rx: 0, ry: 0 }, l: { rx: 0, ry: 0 } };
  for (const s of samples) {
    acc.r.rx += s.right.rx;
    acc.r.ry += s.right.ry;
    acc.l.rx += s.left.rx;
    acc.l.ry += s.left.ry;
  }
  const n = samples.length;
  return {
    right: { rx: acc.r.rx / n, ry: acc.r.ry / n },
    left: { rx: acc.l.rx / n, ry: acc.l.ry / n },
  };
}

/** Worst-eye offset from the calibrated center, in eye-box-width units. */
export function gazeOffset(current: GazeSample, center: GazeSample): number {
  const dr = Math.hypot(current.right.rx - center.right.rx, current.right.ry - center.right.ry);
  const dl = Math.hypot(current.left.rx - center.left.rx, current.left.ry - center.left.ry);
  return Math.max(dr, dl);
}

/**
 * Blink via eye aspect ratio (lid gap / eye width), landmark route (Phase 2 decision:
 * implement this first; blendshape route pending a [device] FPS measurement — docs/02).
 * During a blink the iris position is meaningless: the gaze check is SKIPPED, not failed.
 */
export function isBlinking(points: NamedPoints, earBelow: number): boolean {
  return eyeAspect(points, "R") < earBelow || eyeAspect(points, "L") < earBelow;
}

function eyeAspect(points: NamedPoints, side: "R" | "L"): number {
  const outer = side === "R" ? points.eyeOuterR : points.eyeOuterL;
  const inner = side === "R" ? points.eyeInnerR : points.eyeInnerL;
  const upper = side === "R" ? points.eyeUpperR : points.eyeUpperL;
  const lower = side === "R" ? points.eyeLowerR : points.eyeLowerL;
  const width = distance2(outer, inner);
  if (width < 1e-9) return 0;
  return distance2(upper, lower) / width;
}

/**
 * Small geometric primitives shared by normalization and feature math.
 * Pure functions on plain data — deterministic by construction (docs/03 invariants).
 */
import type { NamedPoints, Point3 } from "../types";

/** Euclidean distance in the x/y plane (normalized units). Depth (z) is model-estimated; 2-D by default. */
export function distance2(a: Point3, b: Point3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Session scale reference, primary definition: inter-ocular (outer corner to outer corner) distance.
 * Computed during the neutral hold and FIXED for the session (docs/02 step 5).
 */
export function interOcularDistance(points: NamedPoints): number {
  return distance2(points.eyeOuterR, points.eyeOuterL);
}

/** Secondary scale reference: face width. */
export function faceWidth(points: NamedPoints): number {
  return distance2(points.faceEdgeR, points.faceEdgeL);
}

/**
 * Facial midline x at chin height, defined by the stable vertical axis noseBridge → foreheadTop
 * extended toward the chin. Falls back to noseBridge.x when the axis is degenerate (points coincide).
 */
export function midlineX(points: NamedPoints, atY: number): number {
  const top = points.foreheadTop;
  const bridge = points.noseBridge;
  const dy = bridge.y - top.y;
  if (Math.abs(dy) < 1e-9) return bridge.x;
  const slope = (bridge.x - top.x) / dy;
  return bridge.x + slope * (atY - bridge.y);
}

/** Mouth opening distance (inner lips), the openingRatioLip numerator (docs/03). */
export function lipOpening(points: NamedPoints): number {
  return distance2(points.upperLipInner, points.lowerLipInner);
}

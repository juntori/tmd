/**
 * Anatomical frame (docs/02 step 4, stable-reference route): rotate the face so the
 * foreheadTop→noseBridge axis is vertical, origin at noseBridge, distances ÷ scale reference.
 * Convention: SUBJECT's left is +x (docs/02 → Overlay coordinate transform).
 * The transformation-matrix route is cross-checked via FrameSample.headPose.rollDeg logging.
 */
import type { NamedPoints } from "../types";
import { lipOpening } from "./geometry";

export interface AnatomicalSample {
  /** Chin lateral offset from the facial axis, in scale-reference units. + = subject's left. */
  chinX: number;
  /** Chin vertical position (down positive), in scale-reference units. */
  chinY: number;
  /** Lip-gap opening ratio (openingRatioLip numerator ÷ scale reference). */
  openingLip: number;
  /** Chin vertical displacement will be derived against the neutral baseline (openingRatioChin). */
}

export function toAnatomical(points: NamedPoints, scaleReference: number): AnatomicalSample {
  const bridge = points.noseBridge;
  const top = points.foreheadTop;
  // Angle of the face axis from vertical; rotating by -θ makes the axis vertical.
  const theta = Math.atan2(bridge.x - top.x, bridge.y - top.y);
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const dx = points.chinTip.x - bridge.x;
  const dy = points.chinTip.y - bridge.y;
  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  return {
    chinX: rx / scaleReference,
    chinY: ry / scaleReference,
    openingLip: lipOpening(points) / scaleReference,
  };
}

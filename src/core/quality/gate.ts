/**
 * Quality gate state machine (docs/02 step 3). Pure and deterministic: state depends only on
 * the FrameSample sequence and configuration — replayable offline under different thresholds.
 *
 * One state per frame. Priority (fundamental first):
 *   FACE_LOST > LOW_LIGHT > TRACKING_UNSTABLE > HEAD_TILT > LOOK_CENTER > GOOD
 * Hysteresis: per-check enter/exit latches + a reported-state dwell to stop banner flicker.
 */
import type { FrameSample } from "../types";
import { interOcularDistance } from "../kinematics/geometry";
import { gazeOffset, isBlinking, relativeIris, type GazeSample } from "./gaze";
import type { QualityThresholds } from "./thresholds";

export const QUALITY_STATES = [
  "FACE_LOST",
  "LOW_LIGHT",
  "TRACKING_UNSTABLE",
  "HEAD_TILT",
  "LOOK_CENTER",
  "GOOD",
] as const;
export type QualityState = (typeof QUALITY_STATES)[number];

export type DropCounts = Record<Exclude<QualityState, "GOOD">, number>;

export interface QualityGateConfig {
  thresholds: QualityThresholds;
  /** Session scale reference from the neutral hold; null before it is established. */
  scaleReference: number | null;
  /** 1-point gaze calibration output; null disables the gaze check (docs/02). */
  gazeCenter: GazeSample | null;
}

export interface QualityGate {
  /** Evaluates the next frame in sequence and returns the reported state. */
  next(sample: FrameSample): QualityState;
  readonly dropCounts: Readonly<DropCounts>;
  readonly framesTotal: number;
  readonly framesGood: number;
}

export function createQualityGate(config: QualityGateConfig): QualityGate {
  const t = config.thresholds;
  // Per-check hysteresis latches.
  let lowLight = false;
  let jittery = false;
  let tilted = false;
  let offCenter = false;
  let prevStable: { x: number; y: number }[] | null = null;

  // Reported-state dwell.
  let reported: QualityState = "GOOD";
  let candidate: QualityState = "GOOD";
  let candidateRun = 0;

  const dropCounts: DropCounts = {
    FACE_LOST: 0,
    LOW_LIGHT: 0,
    TRACKING_UNSTABLE: 0,
    HEAD_TILT: 0,
    LOOK_CENTER: 0,
  };
  let framesTotal = 0;
  let framesGood = 0;

  function rawState(s: FrameSample): QualityState {
    // 1. FACE_LOST — no face, size out of range, or drift from the session scale reference.
    if (!s.faceDetected) {
      prevStable = null; // jitter baseline resets across a face loss
      return "FACE_LOST";
    }
    const size = interOcularDistance(s.points);
    if (size < t.minInterOcular || size > t.maxInterOcular) return "FACE_LOST";
    if (config.scaleReference !== null && config.scaleReference > 0) {
      const drift = Math.abs(size / config.scaleReference - 1);
      if (drift > t.maxScaleDrift) return "FACE_LOST";
    }

    // 2. LOW_LIGHT — luminance only (tracking trouble is its own state, docs/02).
    lowLight = lowLight ? s.luminance < t.lowLightExit : s.luminance < t.lowLightEnter;
    if (lowLight) return "LOW_LIGHT";

    // 3. TRACKING_UNSTABLE — reported confidence floor, or stable-point inter-frame jitter.
    if (s.confidence !== null && s.confidence < t.minConfidence) return "TRACKING_UNSTABLE";
    const stable = [s.points.eyeOuterR, s.points.eyeOuterL, s.points.noseBridge];
    if (prevStable && size > 0) {
      let sum = 0;
      for (let i = 0; i < stable.length; i++) {
        sum += Math.hypot(stable[i]!.x - prevStable[i]!.x, stable[i]!.y - prevStable[i]!.y);
      }
      const jitter = sum / stable.length / size;
      jittery = jittery ? jitter > t.jitterExit : jitter > t.jitterEnter;
    } else {
      jittery = false;
    }
    prevStable = stable.map((pt) => ({ x: pt.x, y: pt.y }));
    if (jittery) return "TRACKING_UNSTABLE";

    // 4. HEAD_TILT — hysteresis on the worst axis; skipped when no pose is available.
    if (s.headPose) {
      const worst = Math.max(
        Math.abs(s.headPose.yawDeg),
        Math.abs(s.headPose.pitchDeg),
        Math.abs(s.headPose.rollDeg),
      );
      tilted = tilted ? worst > t.headTiltExitDeg : worst > t.headTiltEnterDeg;
      if (tilted) return "HEAD_TILT";
    }

    // 5. LOOK_CENTER — skipped before calibration and DURING BLINKS (iris meaningless; docs/02).
    if (config.gazeCenter && !isBlinking(s.points, t.blinkEarBelow)) {
      const offset = gazeOffset(relativeIris(s.points), config.gazeCenter);
      offCenter = offCenter ? offset > t.gazeOffsetExit : offset > t.gazeOffsetEnter;
      if (offCenter) return "LOOK_CENTER";
    }

    return "GOOD";
  }

  return {
    get dropCounts() {
      return dropCounts;
    },
    get framesTotal() {
      return framesTotal;
    },
    get framesGood() {
      return framesGood;
    },
    next(sample) {
      const raw = rawState(sample);
      // Dwell: a new state must persist before it replaces the reported one (anti-flicker).
      if (raw === reported) {
        candidateRun = 0;
        candidate = raw;
      } else if (raw === candidate) {
        candidateRun += 1;
        if (candidateRun >= t.dwellFrames) {
          reported = raw;
          candidateRun = 0;
        }
      } else {
        candidate = raw;
        candidateRun = 1;
        if (t.dwellFrames <= 1) reported = raw;
      }
      framesTotal += 1;
      if (reported === "GOOD") framesGood += 1;
      else dropCounts[reported] += 1;
      return reported;
    },
  };
}

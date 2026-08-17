/**
 * Per-cycle and per-session feature computation (docs/03 → Feature definitions).
 * Every distance is already scale-normalized; velocity uses real timestamps.
 */
import { mean, median, resample, stddev } from "./stats";
import type { Cycle, MotionFrame } from "./segmentation";

export interface CycleFeatures {
  cycleIndex: number;
  valid: boolean;
  invalidReason: string | null;
  badFrameRatio: number;
  startT: number;
  peakT: number;
  endT: number;
  openingRatioLip: number;
  openingRatioChin: number;
  maxLateralDeviation: number;
  terminalDeflection: number;
  pathCurvature: number;
  pathSeparation: number;
  openDurationMs: number;
  closeDurationMs: number;
  peakVelocity: number;
  meanVelocity: number;
  smoothness: number;
}

export interface SessionFeatureVector {
  validCycleCount: number;
  repeatability: number;
  staticChinOffset: number;
  medians: Omit<CycleFeatureNumbers, never>;
  spreads: CycleFeatureNumbers;
}

export type CycleFeatureNumbers = {
  openingRatioLip: number;
  openingRatioChin: number;
  maxLateralDeviation: number;
  terminalDeflection: number;
  pathCurvature: number;
  pathSeparation: number;
  openDurationMs: number;
  closeDurationMs: number;
  peakVelocity: number;
  meanVelocity: number;
  smoothness: number;
};

const NUMERIC_KEYS: (keyof CycleFeatureNumbers)[] = [
  "openingRatioLip",
  "openingRatioChin",
  "maxLateralDeviation",
  "terminalDeflection",
  "pathCurvature",
  "pathSeparation",
  "openDurationMs",
  "closeDurationMs",
  "peakVelocity",
  "meanVelocity",
  "smoothness",
];

export function cycleFeatures(frames: readonly MotionFrame[], cycle: Cycle, index: number): CycleFeatures {
  const slice = frames.slice(cycle.startIdx, cycle.endIdx + 1);
  const peak = frames[cycle.peakIdx]!;
  const start = frames[cycle.startIdx]!;
  const end = frames[cycle.endIdx]!;
  const opening = slice.map((f) => f.opening);
  const t = slice.map((f) => f.t);

  // Velocity from real timestamps (finite differences).
  const vel: number[] = [];
  for (let i = 1; i < slice.length; i++) {
    const dt = (t[i]! - t[i - 1]!) / 1000;
    if (dt > 0) vel.push((opening[i]! - opening[i - 1]!) / dt);
  }
  const absVel = vel.map(Math.abs);

  // Path curvature: mean perpendicular distance of the OPENING-phase chin path from its chord,
  // ÷ chord length (deviation/deflection quantifier, docs/03).
  const peakLocal = cycle.peakIdx - cycle.startIdx;
  const openPath = slice.slice(0, peakLocal + 1);
  const closePath = slice.slice(peakLocal);
  const pathCurvature = chordDeviation(openPath);

  // Path separation: opening vs closing chin paths resampled by progress, mean pairwise distance.
  const N = 32;
  const ox = resample(openPath.map((f) => f.chinX), N);
  const oy = resample(openPath.map((f) => f.chinY), N);
  const cx = resample(closePath.map((f) => f.chinX).reverse(), N);
  const cy = resample(closePath.map((f) => f.chinY).reverse(), N);
  let sep = 0;
  for (let i = 0; i < N; i++) sep += Math.hypot(ox[i]! - cx[i]!, oy[i]! - cy[i]!);
  const pathSeparation = sep / N;

  return {
    cycleIndex: index,
    valid: cycle.valid,
    invalidReason: cycle.invalidReason,
    badFrameRatio: cycle.badFrameRatio,
    startT: start.t,
    peakT: peak.t,
    endT: end.t,
    openingRatioLip: peak.opening,
    openingRatioChin: peak.openingChin,
    maxLateralDeviation: Math.max(...slice.map((f) => Math.abs(f.chinX))),
    terminalDeflection: peak.chinX,
    pathCurvature,
    pathSeparation,
    openDurationMs: peak.t - start.t,
    closeDurationMs: end.t - peak.t,
    peakVelocity: absVel.length ? Math.max(...absVel) : 0,
    meanVelocity: absVel.length ? mean(absVel) : 0,
    smoothness: normalizedJerk(opening, t),
  };
}

/** Mean perpendicular distance from the chin path to its start→end chord, ÷ chord length. */
function chordDeviation(path: readonly MotionFrame[]): number {
  if (path.length < 3) return 0;
  const a = path[0]!;
  const b = path[path.length - 1]!;
  const chord = Math.hypot(b.chinX - a.chinX, b.chinY - a.chinY);
  if (chord < 1e-9) return 0;
  let sum = 0;
  for (const f of path) {
    // Perpendicular distance from point to the a→b line.
    sum += Math.abs(
      (b.chinX - a.chinX) * (a.chinY - f.chinY) - (a.chinX - f.chinX) * (b.chinY - a.chinY),
    ) / chord;
  }
  return sum / path.length / chord;
}

/**
 * Dimensionless normalized jerk of the opening signal:
 * sqrt( T^5 / (2·L²) · Σ jerk²·dt ) with T duration (s) and L amplitude. Higher = less smooth.
 */
function normalizedJerk(opening: readonly number[], t: readonly number[]): number {
  if (opening.length < 4) return 0;
  const T = (t[t.length - 1]! - t[0]!) / 1000;
  const L = Math.max(...opening) - Math.min(...opening);
  if (T <= 0 || L < 1e-9) return 0;
  // First derivative
  const d = (arr: readonly number[]): number[] => {
    const out: number[] = [];
    for (let i = 1; i < arr.length; i++) {
      const dt = (t[i]! - t[i - 1]!) / 1000;
      out.push(dt > 0 ? (arr[i]! - arr[i - 1]!) / dt : 0);
    }
    return out;
  };
  const jerk = d(d(d([...opening])));
  let integral = 0;
  for (let i = 0; i < jerk.length; i++) {
    const dt = (t[i + 3]! - t[i + 2]!) / 1000;
    integral += jerk[i]! * jerk[i]! * dt;
  }
  return Math.sqrt((integral * Math.pow(T, 5)) / (2 * L * L));
}

/** Aggregates valid cycles into the session vector (median + spread per feature, docs/03). */
export function sessionVector(
  all: readonly CycleFeatures[],
  frames: readonly MotionFrame[],
  cycles: readonly Cycle[],
  staticChinOffset: number,
): SessionFeatureVector | null {
  const valid = all.filter((c) => c.valid);
  if (valid.length === 0) return null;

  const medians = {} as CycleFeatureNumbers;
  const spreads = {} as CycleFeatureNumbers;
  for (const key of NUMERIC_KEYS) {
    const vals = valid.map((c) => c[key]);
    medians[key] = median(vals);
    spreads[key] = stddev(vals);
  }

  // Repeatability: mean pairwise RMS distance between time-normalized opening curves of valid
  // cycles (lower = more repeatable). Needs ≥2 cycles; 0 for a single cycle.
  const N = 50;
  const curves = cycles
    .map((cy, i) => ({ cy, i }))
    .filter(({ i }) => all[i]!.valid)
    .map(({ cy }) => resample(frames.slice(cy.startIdx, cy.endIdx + 1).map((f) => f.opening), N));
  let repeatability = 0;
  if (curves.length >= 2) {
    let pairs = 0;
    for (let i = 0; i < curves.length; i++) {
      for (let j = i + 1; j < curves.length; j++) {
        let sq = 0;
        for (let k = 0; k < N; k++) sq += (curves[i]![k]! - curves[j]![k]!) ** 2;
        repeatability += Math.sqrt(sq / N);
        pairs++;
      }
    }
    repeatability /= pairs;
  }

  return { validCycleCount: valid.length, repeatability, staticChinOffset, medians, spreads };
}

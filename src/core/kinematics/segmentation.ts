/**
 * Automatic open/close cycle segmentation (docs/03 → Cycle segmentation).
 * Works on the 1-D opening signal (openingRatioLip — Phase 3 revisits the primary choice).
 */
import type { QualityState } from "../quality/gate";

export interface MotionFrame {
  /** Real timestamp, ms. */
  t: number;
  /** openingRatioLip signal value. */
  opening: number;
  /** Chin lateral / vertical in the anatomical frame (scale-reference units). */
  chinX: number;
  chinY: number;
  /** openingRatioChin: chin vertical displacement from neutral baseline. */
  openingChin: number;
  quality: QualityState;
}

/** All PROVISIONAL (docs/03): tune maxBadFrameRatio + peakWindowMs as a PAIR against fixtures. */
export interface SegmentationConfig {
  minExcursion: number; // PROVISIONAL — peak must exceed baseline by this (scale units)
  minPeakGapMs: number; // PROVISIONAL — minimum separation between peaks
  minCycleMs: number; // PROVISIONAL — shorter cycles are rejected
  maxBadFrameRatio: number; // PROVISIONAL — tolerated non-GOOD fraction per cycle
  peakWindowMs: number; // PROVISIONAL — zero non-GOOD frames allowed within ±this of the peak
  minValidCycles: number; // PROVISIONAL — fewer ⇒ INCONCLUSIVE at session level
}

export const DEFAULT_SEGMENTATION: SegmentationConfig = {
  minExcursion: 0.15, // PROVISIONAL
  minPeakGapMs: 800, // PROVISIONAL
  minCycleMs: 500, // PROVISIONAL
  maxBadFrameRatio: 0.1, // PROVISIONAL
  peakWindowMs: 150, // PROVISIONAL
  minValidCycles: 3, // PROVISIONAL
};

export type CycleInvalidReason = "TOO_SHORT" | "TOO_SMALL" | "BAD_FRAMES" | "BAD_PEAK_WINDOW";

export interface Cycle {
  startIdx: number;
  peakIdx: number;
  endIdx: number;
  valid: boolean;
  invalidReason: CycleInvalidReason | null;
  badFrameRatio: number;
}

/** Finds cycles as peaks above baseline+minExcursion expanded outward to local minima. */
export function segmentCycles(
  frames: readonly MotionFrame[],
  baseline: number,
  config: SegmentationConfig,
): Cycle[] {
  if (frames.length < 3) return [];
  const threshold = baseline + config.minExcursion;

  // 1. Candidate peaks: local maxima above threshold, separated by minPeakGapMs (keep the higher).
  const peaks: number[] = [];
  for (let i = 1; i < frames.length - 1; i++) {
    const f = frames[i]!;
    if (f.opening < threshold) continue;
    if (f.opening < frames[i - 1]!.opening || f.opening < frames[i + 1]!.opening) continue;
    const last = peaks[peaks.length - 1];
    if (last !== undefined && f.t - frames[last]!.t < config.minPeakGapMs) {
      if (f.opening > frames[last]!.opening) peaks[peaks.length - 1] = i;
      continue;
    }
    peaks.push(i);
  }

  // 2. Expand each peak outward to the surrounding minima, stopping at the baseline crossing —
  //    flat rest plateaus must not be swallowed into the cycle (they distort repeatability).
  const cycles: Cycle[] = [];
  for (const peakIdx of peaks) {
    let start = peakIdx;
    while (
      start > 0 &&
      frames[start - 1]!.opening <= frames[start]!.opening &&
      frames[start]!.opening > baseline
    )
      start--;
    let end = peakIdx;
    while (
      end < frames.length - 1 &&
      frames[end + 1]!.opening <= frames[end]!.opening &&
      frames[end]!.opening > baseline
    )
      end++;
    if (start === peakIdx || end === peakIdx) continue; // no rise or no fall — not a cycle

    // 3. Validity (docs/03 step 4).
    const slice = frames.slice(start, end + 1);
    const bad = slice.filter((f) => f.quality !== "GOOD").length;
    const badFrameRatio = bad / slice.length;
    const peakT = frames[peakIdx]!.t;
    const badNearPeak = slice.some(
      (f) => f.quality !== "GOOD" && Math.abs(f.t - peakT) <= config.peakWindowMs,
    );
    const durationMs = frames[end]!.t - frames[start]!.t;
    const excursion = frames[peakIdx]!.opening - baseline;

    let invalidReason: CycleInvalidReason | null = null;
    if (durationMs < config.minCycleMs) invalidReason = "TOO_SHORT";
    else if (excursion < config.minExcursion) invalidReason = "TOO_SMALL";
    else if (badNearPeak) invalidReason = "BAD_PEAK_WINDOW";
    else if (badFrameRatio > config.maxBadFrameRatio) invalidReason = "BAD_FRAMES";

    cycles.push({
      startIdx: start,
      peakIdx,
      endIdx: end,
      valid: invalidReason === null,
      invalidReason,
      badFrameRatio,
    });
  }
  return cycles;
}

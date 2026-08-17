/**
 * Game target/judging math — pure functions, unit-tested (docs/05 → Game design constraints).
 * HARD CONSTRAINTS, asserted in math.test.ts:
 *  - the visible target is capped at the comfortable range: overshoot is NEUTRAL, never rewarded
 *    (no value ever exceeds the cap) and never punished (no failure signal exists at all);
 *  - there is no score, no streak, no time pressure — these functions return display values only;
 *  - nothing here feeds feature computation (the game layer is presentational, docs/01 rule 4).
 */

/** PROVISIONAL — comfortable-range gauge cap above baseline, anatomical units (docs/05). */
export const GAUGE_RANGE = 0.3; // PROVISIONAL

/**
 * Opening gauge fill 0..1. Clamped: opening past the cap still reads 1 — a user cannot
 * "score higher" by opening wider than instructed.
 */
export function gaugeProgress(opening: number, baseline: number, range: number = GAUGE_RANGE): number {
  if (!(range > 0)) return 0;
  const v = (opening - baseline) / range;
  return Math.min(1, Math.max(0, v));
}

/**
 * Center-line offset for the follow-the-line game, clamped to [-1, 1].
 * `maxOffset` is a DISPLAY scale only — it is unrelated to any screening threshold.
 */
export function centerOffset(chinX: number, maxOffset: number): number {
  if (!(maxOffset > 0)) return 0;
  return Math.min(1, Math.max(-1, chinX / maxOffset));
}

export type RhythmAction = "OPEN" | "CLOSE";

export interface RhythmCue {
  /** 0..1 position inside the current beat. */
  phase: number;
  action: RhythmAction;
  /** 1-based repetition number, capped at repetitions. */
  rep: number;
  done: boolean;
}

/**
 * Steady open/close pacing cue (docs/05: standardizes speed and repeatability).
 * First half of each period = OPEN, second half = CLOSE. Purely time-driven — it never reads
 * the user's actual motion, so it cannot pressure them to chase an aggressive target.
 */
export function rhythmCue(elapsedMs: number, periodMs: number, repetitions: number): RhythmCue {
  if (!(periodMs > 0) || elapsedMs < 0) return { phase: 0, action: "OPEN", rep: 1, done: false };
  const raw = Math.floor(elapsedMs / periodMs);
  const done = raw >= repetitions;
  const rep = Math.min(raw + 1, repetitions);
  const phase = done ? 1 : (elapsedMs % periodMs) / periodMs;
  return { phase, action: phase < 0.5 && !done ? "OPEN" : "CLOSE", rep, done };
}

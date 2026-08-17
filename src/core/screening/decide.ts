/**
 * Four-state screening decision + INCONCLUSIVE (docs/03 → Decision).
 * HARD INVARIANTS, proven exhaustively in decide.test.ts:
 *  - camera features alone can NEVER produce a SUSPECTED_* state (rule 2, CLAUDE.md);
 *  - an unevaluable criterion 3 (UNKNOWN) ALWAYS yields INCONCLUSIVE, never LOW_RISK;
 *  - a failed quality session ALWAYS yields INCONCLUSIVE.
 */
import type { SessionFeatureVector } from "../kinematics/features";
import { DEFAULT_SCREENING, type ScreeningThresholds } from "./thresholds";

export type TriState = "YES" | "NO" | "UNKNOWN";

export const RESULT_STATES = [
  "LOW_RISK",
  "MOVEMENT_ASYMMETRY_ONLY",
  "MYOGENOUS_PAIN_PATTERN_SUSPECTED",
  "SUSPECTED_WITH_FUNCTIONAL_ABNORMALITY",
  "INCONCLUSIVE",
] as const;
export type ResultState = (typeof RESULT_STATES)[number];

export interface SymptomAnswers {
  /** Criterion 1: recent pain in the jaw/temple region. */
  recentPain: boolean;
  /** Criterion 2: pain changes with jaw use (chewing, opening, clenching). */
  painModifiedByJawUse: boolean;
  /**
   * Criterion 3: familiar pain reproduced in masseter/temporalis during max comfortable opening.
   * UNKNOWN = the trial did not happen or was stopped — NOT the same as NO (docs/03).
   */
  familiarPainOnOpening: TriState;
}

export interface ScreeningInput {
  symptoms: SymptomAnswers;
  /** null when no session vector could be built. */
  session: SessionFeatureVector | null;
  validCycleCount: number;
  maxOpeningValid: boolean;
  minValidCycles: number;
}

export interface ScreeningDecision {
  state: ResultState;
  symptomEvaluable: boolean;
  symptomPositive: boolean;
  motionAbnormal: boolean;
  /** Names of the features outside their provisional bands (inspectable, docs/03). */
  abnormalFeatures: string[];
  featureScore: number;
}

/** Rule-based feature score: count of session medians outside their provisional bands. */
export function featureScore(
  session: SessionFeatureVector,
  thresholds: ScreeningThresholds = DEFAULT_SCREENING,
): { score: number; abnormal: string[] } {
  const b = thresholds.bands;
  const checks: [string, number, number][] = [
    ["maxLateralDeviation", session.medians.maxLateralDeviation, b.maxLateralDeviation],
    ["terminalDeflection", Math.abs(session.medians.terminalDeflection), b.terminalDeflectionAbs],
    ["pathCurvature", session.medians.pathCurvature, b.pathCurvature],
    ["pathSeparation", session.medians.pathSeparation, b.pathSeparation],
    ["smoothness", session.medians.smoothness, b.smoothness],
    ["repeatability", session.repeatability, b.repeatability],
  ];
  const abnormal = checks.filter(([, v, limit]) => v > limit).map(([name]) => name);
  return { score: abnormal.length, abnormal };
}

export function decide(
  input: ScreeningInput,
  thresholds: ScreeningThresholds = DEFAULT_SCREENING,
): ScreeningDecision {
  const symptomEvaluable = input.symptoms.familiarPainOnOpening !== "UNKNOWN";
  const qualityPass =
    input.session !== null &&
    input.validCycleCount >= input.minValidCycles &&
    input.maxOpeningValid;

  const { score, abnormal } =
    input.session !== null
      ? featureScore(input.session, thresholds)
      : { score: 0, abnormal: [] as string[] };
  const motionAbnormal = qualityPass && score >= thresholds.minAbnormalFeatures;

  const symptomPositive =
    symptomEvaluable &&
    input.symptoms.recentPain &&
    input.symptoms.painModifiedByJawUse &&
    input.symptoms.familiarPainOnOpening === "YES";

  let state: ResultState;
  if (!qualityPass || !symptomEvaluable) {
    // "We could not measure" is never "we measured, it was normal" (docs/03).
    state = "INCONCLUSIVE";
  } else if (symptomPositive && motionAbnormal) {
    state = "SUSPECTED_WITH_FUNCTIONAL_ABNORMALITY";
  } else if (symptomPositive) {
    state = "MYOGENOUS_PAIN_PATTERN_SUSPECTED";
  } else if (motionAbnormal) {
    state = "MOVEMENT_ASYMMETRY_ONLY";
  } else {
    state = "LOW_RISK";
  }

  return { state, symptomEvaluable, symptomPositive, motionAbnormal, abnormalFeatures: abnormal, featureScore: score };
}

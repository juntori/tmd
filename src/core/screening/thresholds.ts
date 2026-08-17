/**
 * Screening thresholds — ALL PROVISIONAL (docs/03 → Threshold policy).
 * Bands must come from the asymptomatic phone-collected distribution + this project's own
 * repeat-measurement error (CV), then be recalibrated against clinical DC/TMD in Phase 6.
 * Literature cutoffs from dedicated optical hardware must NOT be copied here [M2].
 */
export interface FeatureBands {
  /** A feature counts as abnormal when its session median exceeds this upper bound. */
  maxLateralDeviation: number; // PROVISIONAL
  terminalDeflectionAbs: number; // PROVISIONAL
  pathCurvature: number; // PROVISIONAL
  pathSeparation: number; // PROVISIONAL
  smoothness: number; // PROVISIONAL
  repeatability: number; // PROVISIONAL
}

export interface ScreeningThresholds {
  bands: FeatureBands;
  /** How many features must sit outside their band for motion_abnormal (docs/03: inspectable rule). */
  minAbnormalFeatures: number; // PROVISIONAL
}

export const DEFAULT_SCREENING: ScreeningThresholds = {
  bands: {
    maxLateralDeviation: 0.08, // PROVISIONAL — anatomical units (÷ inter-ocular)
    terminalDeflectionAbs: 0.06, // PROVISIONAL
    pathCurvature: 0.12, // PROVISIONAL
    pathSeparation: 0.05, // PROVISIONAL
    smoothness: 400, // PROVISIONAL — normalized jerk scale depends on FPS; calibrate on fixtures
    repeatability: 0.06, // PROVISIONAL
  },
  minAbnormalFeatures: 2, // PROVISIONAL
};

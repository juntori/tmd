/**
 * Quality gate thresholds — ONE place, all PROVISIONAL (docs/02 step 3, docs/03 threshold policy).
 * Every value below is a starting guess pending calibration against real recordings via the
 * golden-fixture sweep (docs/07). Record sample + date when a value is calibrated.
 */
export interface QualityThresholds {
  /** Face size (inter-ocular, normalized units) acceptable range. */
  minInterOcular: number; // PROVISIONAL — face too far
  maxInterOcular: number; // PROVISIONAL — face too close
  /** Relative deviation of face size from the session scale reference that trips FACE_LOST. */
  maxScaleDrift: number; // PROVISIONAL — pairs with cycle tuning, docs/03

  /** Luminance (mean luma 0..255) hysteresis pair. */
  lowLightEnter: number; // PROVISIONAL — below this → LOW_LIGHT
  lowLightExit: number; // PROVISIONAL — must rise above this to clear

  /** Stable-point inter-frame jitter (normalized by inter-ocular), hysteresis pair. */
  jitterEnter: number; // PROVISIONAL — above this → TRACKING_UNSTABLE
  jitterExit: number; // PROVISIONAL
  /** Tracker confidence floor, used only when the tracker reports one. */
  minConfidence: number; // PROVISIONAL

  /** Head pose limits (degrees), hysteresis pairs. */
  headTiltEnterDeg: number; // PROVISIONAL — any of |yaw|,|pitch|,|roll| above → HEAD_TILT
  headTiltExitDeg: number; // PROVISIONAL

  /** Iris offset from the calibrated center, in eye-box-width units, hysteresis pair. */
  gazeOffsetEnter: number; // PROVISIONAL — above → LOOK_CENTER
  gazeOffsetExit: number; // PROVISIONAL

  /** Eye aspect ratio (lid gap / eye width) below which the eye counts as blinking. */
  blinkEarBelow: number; // PROVISIONAL

  /** Reported state must persist this many frames before it replaces the current one. */
  dwellFrames: number; // PROVISIONAL — anti-flicker, docs/02 hysteresis note
}

export const DEFAULT_THRESHOLDS: QualityThresholds = {
  minInterOcular: 0.08, // PROVISIONAL
  maxInterOcular: 0.5, // PROVISIONAL
  maxScaleDrift: 0.15, // PROVISIONAL
  lowLightEnter: 40, // PROVISIONAL
  lowLightExit: 55, // PROVISIONAL
  jitterEnter: 0.03, // PROVISIONAL
  jitterExit: 0.015, // PROVISIONAL
  minConfidence: 0.5, // PROVISIONAL
  headTiltEnterDeg: 15, // PROVISIONAL
  headTiltExitDeg: 10, // PROVISIONAL
  gazeOffsetEnter: 0.25, // PROVISIONAL
  gazeOffsetExit: 0.15, // PROVISIONAL
  blinkEarBelow: 0.25, // PROVISIONAL
  dwellFrames: 3, // PROVISIONAL
};

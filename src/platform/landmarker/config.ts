/**
 * Face Landmarker configuration — the ONE place it lives (docs/02 step 2).
 * Model file is committed to the repo and served locally; no CDN fetch at runtime.
 */

/** Served from public/models/, pinned upstream path float16/1. */
export const MODEL_URL = "/models/face_landmarker.task";

/**
 * SHA-256 of public/models/face_landmarker.task — the backing value of `modelVersion`.
 * Recompute and update ONLY on a deliberate model upgrade, then re-run the golden-fixture suite
 * (docs/04-data-model.md → Version stamping).
 */
export const MODEL_SHA256 = "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff";

/** modelVersion string stored on every session: package version + model hash prefix. */
export const MODEL_VERSION = `tasks-vision@1.0.1/face_landmarker@${MODEL_SHA256.slice(0, 12)}`;

/** WASM runtime location (copied from the pinned npm package by scripts/copy-mediapipe-wasm.mjs). */
export const WASM_BASE_URL = "/mediapipe/wasm";

export const LANDMARKER_OPTIONS = {
  runningMode: "VIDEO",
  numFaces: 1,
  outputFacialTransformationMatrixes: true,
  /** Flipping this on is the Phase 2 blink decision — measure the FPS delta first (docs/02). */
  outputFaceBlendshapes: false,
  /** Detection/tracking confidences: MediaPipe defaults; record any change in docs/02. */
} as const;

/**
 * Delegate: GPU first (WebGL path), CPU-WASM fallback on init failure (docs/02 step 2).
 * Measured FPS for both goes into docs/02 when a target phone is available. [device]
 */
export const DELEGATE_ORDER = ["GPU", "CPU"] as const;

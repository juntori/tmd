/**
 * Plain data types crossing the platform → core boundary.
 * Nothing in here may reference DOM, MediaPipe, or browser APIs (layer rule 1).
 */
import type { LandmarkName } from "./landmarks";

export { LANDMARK_INDEX, LANDMARK_NAMES } from "./landmarks";
export type { LandmarkName } from "./landmarks";

/** A point in normalized video-frame coordinates ([0,1]×[0,1]; z is MediaPipe's relative depth). */
export interface Point3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Head pose recovered from the facial transformation matrix, in degrees. */
export interface HeadPose {
  readonly yawDeg: number;
  readonly pitchDeg: number;
  readonly rollDeg: number;
}

export type NamedPoints = Readonly<Record<LandmarkName, Point3>>;

/**
 * One analyzed camera frame, as handed from src/platform to src/core.
 * Coordinates are in the un-mirrored video frame: SUBJECT's left is +x (docs/02, display never feeds this).
 */
export interface FrameSample {
  /** Real frame timestamp in milliseconds from the frame callback — never an assumed interval. */
  readonly t: number;
  readonly points: NamedPoints;
  /** null when the transformation matrix was unavailable for this frame. */
  readonly headPose: HeadPose | null;
  /** Tracker confidence 0..1; null when the tracker does not report one. */
  readonly confidence: number | null;
  /** Mean luma 0..255 computed by src/platform/camera on a downscaled frame. */
  readonly luminance: number;
  /** True when a face was detected at all; when false, `points` values are meaningless. */
  readonly faceDetected: boolean;
}

/** Versions stamped on every stored result (docs/04-data-model.md). */
export interface VersionStamp {
  readonly algorithmVersion: string;
  readonly modelVersion: string;
}

/** Bump when any feature formula, threshold, or decision rule changes. */
export const ALGORITHM_VERSION = "0.1.0";

/**
 * End-to-end recording analysis — the SAME path in the browser and in tools/replay (docs/01).
 * Raw FrameSamples in, quality gate + smoothing + segmentation + features out.
 * Deterministic: no wall-clock, no randomness; thresholds are inputs so fixtures can be re-scored.
 */
import type { FrameSample } from "../types";
import { ALGORITHM_VERSION } from "../types";
import { calibrateGazeCenter, relativeIris } from "../quality/gaze";
import { createQualityGate, type DropCounts, type QualityState } from "../quality/gate";
import { DEFAULT_THRESHOLDS, type QualityThresholds } from "../quality/thresholds";
import { interOcularDistance } from "./geometry";
import { toAnatomical } from "./frame";
import { OneEuro, FILTER_PARAMS, type OneEuroParams } from "./oneEuro";
import { median } from "./stats";
import {
  DEFAULT_SEGMENTATION,
  segmentCycles,
  type MotionFrame,
  type SegmentationConfig,
} from "./segmentation";
import { cycleFeatures, sessionVector, type CycleFeatures, type SessionFeatureVector } from "./features";

export interface Recording {
  /** Frames of the user looking at screen center (~1 s) — 1-point gaze calibration. */
  calibrationFrames: readonly FrameSample[];
  /** Neutral hold (2–3 s): baseline + session scale reference. */
  neutralFrames: readonly FrameSample[];
  /** The 5 open/close repetitions. */
  motionFrames: readonly FrameSample[];
  /** The single maximum comfortable opening. */
  maxOpeningFrames: readonly FrameSample[];
}

export interface AnalysisOptions {
  thresholds?: QualityThresholds;
  segmentation?: SegmentationConfig;
  filterParams?: OneEuroParams;
}

export interface MaxOpeningFeatures {
  valid: boolean;
  openingRatioLip: number;
  openingRatioChin: number;
  terminalDeflection: number;
}

export interface QualitySummary {
  framesTotal: number;
  framesGood: number;
  droppedByReason: DropCounts;
}

export interface RecordingAnalysis {
  algorithmVersion: string;
  scaleReference: number | null;
  openingBaseline: number | null;
  chinBaselineY: number | null;
  staticChinOffset: number | null;
  quality: QualitySummary;
  motionFrameStates: QualityState[];
  cycles: CycleFeatures[];
  session: SessionFeatureVector | null;
  maxOpening: MaxOpeningFeatures | null;
  /** Non-null when analysis could not proceed (e.g. neutral hold unusable). */
  failure: "NO_SCALE_REFERENCE" | null;
}

export function analyzeRecording(rec: Recording, opts: AnalysisOptions = {}): RecordingAnalysis {
  const thresholds = opts.thresholds ?? DEFAULT_THRESHOLDS;
  const segConfig = opts.segmentation ?? DEFAULT_SEGMENTATION;
  const filterParams = opts.filterParams ?? FILTER_PARAMS;

  // --- Calibration + scale reference from the neutral hold (fixed for the session, docs/02 §5).
  const gazeCenter = calibrateGazeCenter(
    rec.calibrationFrames.filter((f) => f.faceDetected).map((f) => relativeIris(f.points)),
  );
  const neutralFaces = rec.neutralFrames.filter((f) => f.faceDetected);
  if (neutralFaces.length === 0) {
    return emptyAnalysis("NO_SCALE_REFERENCE");
  }
  const scaleReference = median(neutralFaces.map((f) => interOcularDistance(f.points)));
  if (!(scaleReference > 0)) return emptyAnalysis("NO_SCALE_REFERENCE");

  const neutralAnat = neutralFaces.map((f) => toAnatomical(f.points, scaleReference));
  const openingBaseline = median(neutralAnat.map((a) => a.openingLip));
  const chinBaselineY = median(neutralAnat.map((a) => a.chinY));
  const staticChinOffset = median(neutralAnat.map((a) => a.chinX));

  // --- Quality gate over the motion recording (same gate as live capture).
  const gate = createQualityGate({ thresholds, scaleReference, gazeCenter });
  const states: QualityState[] = rec.motionFrames.map((f) => gate.next(f));

  // --- Smoothing (never across a gap: reset when a non-GOOD run ends, docs/02 §6).
  const fx = new OneEuro(filterParams);
  const fy = new OneEuro(filterParams);
  const fo = new OneEuro(filterParams);
  const motion: MotionFrame[] = [];
  let prevGood = false;
  rec.motionFrames.forEach((f, i) => {
    const quality = states[i]!;
    const good = quality === "GOOD";
    if (good && !prevGood) {
      fx.reset();
      fy.reset();
      fo.reset();
    }
    const a = toAnatomical(f.points, scaleReference);
    motion.push({
      t: f.t,
      opening: good ? fo.next(a.openingLip, f.t) : a.openingLip,
      chinX: good ? fx.next(a.chinX, f.t) : a.chinX,
      chinY: good ? fy.next(a.chinY, f.t) : a.chinY,
      openingChin: a.chinY - chinBaselineY,
      quality,
    });
    prevGood = good;
  });

  // --- Segmentation + features.
  const cycles = segmentCycles(motion, openingBaseline, segConfig);
  const features = cycles.map((c, i) => cycleFeatures(motion, c, i));
  const session = sessionVector(features, motion, cycles, staticChinOffset);

  // --- Max comfortable opening: peak over GOOD frames of that recording.
  const maxGate = createQualityGate({ thresholds, scaleReference, gazeCenter });
  const maxStates = rec.maxOpeningFrames.map((f) => maxGate.next(f));
  const goodMax = rec.maxOpeningFrames
    .filter((f, i) => maxStates[i] === "GOOD" && f.faceDetected)
    .map((f) => toAnatomical(f.points, scaleReference));
  let maxOpening: MaxOpeningFeatures | null = null;
  if (goodMax.length > 0) {
    let best = goodMax[0]!;
    for (const a of goodMax) if (a.openingLip > best.openingLip) best = a;
    maxOpening = {
      valid: true,
      openingRatioLip: best.openingLip,
      openingRatioChin: best.chinY - chinBaselineY,
      terminalDeflection: best.chinX,
    };
  } else if (rec.maxOpeningFrames.length > 0) {
    maxOpening = { valid: false, openingRatioLip: 0, openingRatioChin: 0, terminalDeflection: 0 };
  }

  return {
    algorithmVersion: ALGORITHM_VERSION,
    scaleReference,
    openingBaseline,
    chinBaselineY,
    staticChinOffset,
    quality: {
      framesTotal: gate.framesTotal,
      framesGood: gate.framesGood,
      droppedByReason: { ...gate.dropCounts },
    },
    motionFrameStates: states,
    cycles: features,
    session,
    maxOpening,
    failure: null,
  };
}

function emptyAnalysis(failure: RecordingAnalysis["failure"]): RecordingAnalysis {
  return {
    algorithmVersion: ALGORITHM_VERSION,
    scaleReference: null,
    openingBaseline: null,
    chinBaselineY: null,
    staticChinOffset: null,
    quality: {
      framesTotal: 0,
      framesGood: 0,
      droppedByReason: { FACE_LOST: 0, LOW_LIGHT: 0, TRACKING_UNSTABLE: 0, HEAD_TILT: 0, LOOK_CENTER: 0 },
    },
    motionFrameStates: [],
    cycles: [],
    session: null,
    maxOpening: null,
    failure,
  };
}

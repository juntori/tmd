/**
 * Synthetic recording builder for kinematics tests and the golden fixture.
 * Deterministic by construction — waveforms, no randomness.
 */
import type { FrameSample, Point3 } from "../types";
import { syntheticFrame } from "./synthetic";
import type { Recording } from "../kinematics/analyze";

export interface RecordingSpec {
  /** Frame interval pattern in ms, cycled (real-timestamp discipline: dt comes from here). */
  dtPatternMs?: number[];
  cycles?: number;
  cycleMs?: number;
  restMs?: number;
  /** Opening amplitude: how far lowerLipInner/chinTip descend (normalized units). */
  amplitude?: number;
  /** Lateral chin drift at full opening (normalized units). + = subject's left. */
  lateralDrift?: number;
  /** High-frequency wobble added to the opening waveform (normalized units). */
  jerkAmplitude?: number;
  jerkHz?: number;
  /** Scales the amplitude of one cycle (index, factor) to perturb repeatability. */
  perturbCycle?: { index: number; factor: number };
  /** Marks frames within ±ms of a cycle's peak as face-lost. */
  faceLossAtCycle?: { index: number; windowMs: number };
}

const D = {
  dtPatternMs: [66],
  cycles: 5,
  cycleMs: 1200,
  restMs: 400,
  amplitude: 0.08,
  lateralDrift: 0,
  jerkAmplitude: 0,
  jerkHz: 3,
  perturbCycle: null as RecordingSpec["perturbCycle"] | null,
  faceLossAtCycle: null as RecordingSpec["faceLossAtCycle"] | null,
};

export function makeRecording(spec: RecordingSpec = {}): Recording {
  const s = { ...D, ...spec };
  const dts = s.dtPatternMs.length ? s.dtPatternMs : [66];

  let t = 0;
  let dtIdx = 0;
  const nextT = () => {
    t += dts[dtIdx % dts.length]!;
    dtIdx++;
    return t;
  };

  const still = (n: number): FrameSample[] =>
    Array.from({ length: n }, () => syntheticFrame(nextT()));

  const calibrationFrames = still(15);
  const neutralFrames = still(30);

  const motionFrames: FrameSample[] = [];
  const totalMs = s.cycles * (s.cycleMs + s.restMs) + s.restMs;
  const motionStart = t;
  const peakTimes: number[] = [];
  for (let ci = 0; ci < s.cycles; ci++) {
    peakTimes.push(motionStart + s.restMs + ci * (s.cycleMs + s.restMs) + s.cycleMs / 2);
  }
  while (t - motionStart < totalMs) {
    const tm = nextT();
    const local = tm - motionStart;
    // Which cycle window are we in?
    let w = 0;
    let cycleIdx = -1;
    for (let ci = 0; ci < s.cycles; ci++) {
      const start = s.restMs + ci * (s.cycleMs + s.restMs);
      if (local >= start && local < start + s.cycleMs) {
        const phase = (local - start) / s.cycleMs;
        w = Math.sin(Math.PI * phase);
        cycleIdx = ci;
        break;
      }
    }
    let amp = s.amplitude;
    if (s.perturbCycle && cycleIdx === s.perturbCycle.index) amp *= s.perturbCycle.factor;
    const wob = s.jerkAmplitude * Math.sin(2 * Math.PI * s.jerkHz * (tm / 1000)) * (w > 0 ? 1 : 0);
    const open = amp * w + wob;
    const lat = s.lateralDrift * w;

    const faceLoss = s.faceLossAtCycle ?? null;
    const faceLost =
      faceLoss !== null &&
      cycleIdx === faceLoss.index &&
      Math.abs(tm - peakTimes[faceLoss.index]!) <= faceLoss.windowMs;

    motionFrames.push(
      syntheticFrame(tm, {
        faceDetected: !faceLost,
        points: {
          lowerLipInner: pt(0.5 + lat, 0.66 + open),
          lowerLipOuter: pt(0.5 + lat, 0.68 + open),
          chinTip: pt(0.5 + lat, 0.78 + open * 1.2),
        },
      }),
    );
  }

  // Max comfortable opening: one slow, larger opening.
  const maxOpeningFrames: FrameSample[] = [];
  const maxMs = 1600;
  const maxStart = t;
  while (t - maxStart < maxMs) {
    const tm = nextT();
    const phase = (tm - maxStart) / maxMs;
    const w = Math.sin(Math.PI * Math.min(1, phase));
    const open = s.amplitude * 1.3 * w;
    const lat = s.lateralDrift * 1.2 * w;
    maxOpeningFrames.push(
      syntheticFrame(tm, {
        points: {
          lowerLipInner: pt(0.5 + lat, 0.66 + open),
          lowerLipOuter: pt(0.5 + lat, 0.68 + open),
          chinTip: pt(0.5 + lat, 0.78 + open * 1.2),
        },
      }),
    );
  }

  return { calibrationFrames, neutralFrames, motionFrames, maxOpeningFrames };
}

const pt = (x: number, y: number): Point3 => ({ x, y, z: 0 });

import { describe, expect, it } from "vitest";
import { createQualityGate, type QualityGateConfig, type QualityState } from "./gate";
import { calibrateGazeCenter, relativeIris } from "./gaze";
import { DEFAULT_THRESHOLDS } from "./thresholds";
import { p, syntheticFrame } from "../testing/synthetic";
import type { FrameSample } from "../types";

/** dwellFrames:1 isolates per-check latch behaviour; the dwell test overrides it back. */
function gate(overrides: Partial<QualityGateConfig> = {}, dwellFrames = 1) {
  return createQualityGate({
    thresholds: { ...DEFAULT_THRESHOLDS, dwellFrames },
    scaleReference: null,
    gazeCenter: null,
    ...overrides,
  });
}

const centeredGaze = () => calibrateGazeCenter([relativeIris(syntheticFrame(0).points)])!;

describe("priority — one state per frame, fundamental first", () => {
  it("FACE_LOST beats LOW_LIGHT and HEAD_TILT", () => {
    const g = gate();
    const s = syntheticFrame(0, {
      faceDetected: false,
      luminance: 10,
      headPose: { yawDeg: 40, pitchDeg: 0, rollDeg: 0 },
    });
    expect(g.next(s)).toBe("FACE_LOST");
  });

  it("LOW_LIGHT beats HEAD_TILT", () => {
    const g = gate();
    const s = syntheticFrame(0, { luminance: 10, headPose: { yawDeg: 40, pitchDeg: 0, rollDeg: 0 } });
    expect(g.next(s)).toBe("LOW_LIGHT");
  });

  it("HEAD_TILT beats LOOK_CENTER", () => {
    const g = gate({ gazeCenter: centeredGaze() });
    const s = syntheticFrame(0, {
      headPose: { yawDeg: 40, pitchDeg: 0, rollDeg: 0 },
      points: { irisCenterR: p(0.44, 0.35) },
    });
    expect(g.next(s)).toBe("HEAD_TILT");
  });
});

describe("individual checks", () => {
  it("face too small → FACE_LOST", () => {
    const g = gate();
    const s = syntheticFrame(0, { points: { eyeOuterR: p(0.48, 0.35), eyeOuterL: p(0.52, 0.35) } });
    expect(g.next(s)).toBe("FACE_LOST");
  });

  it("scale drift beyond maxScaleDrift → FACE_LOST (lean-in guard, docs/02 step 5)", () => {
    const g = gate({ scaleReference: 0.24 });
    expect(g.next(syntheticFrame(0))).toBe("GOOD"); // drift 0
    const leanedIn = syntheticFrame(1, { points: { eyeOuterR: p(0.35, 0.35), eyeOuterL: p(0.65, 0.35) } });
    expect(g.next(leanedIn)).toBe("FACE_LOST"); // size 0.30 vs ref 0.24 → 25% > 15%
  });

  it("head tilt trips on any axis", () => {
    for (const pose of [
      { yawDeg: 20, pitchDeg: 0, rollDeg: 0 },
      { yawDeg: 0, pitchDeg: -20, rollDeg: 0 },
      { yawDeg: 0, pitchDeg: 0, rollDeg: 20 },
    ]) {
      const g = gate();
      expect(g.next(syntheticFrame(0, { headPose: pose }))).toBe("HEAD_TILT");
    }
  });

  it("missing head pose skips the tilt check rather than failing it", () => {
    const g = gate();
    expect(g.next(syntheticFrame(0, { headPose: null }))).toBe("GOOD");
  });

  it("off-center gaze → LOOK_CENTER once calibrated; uncalibrated gate skips the check", () => {
    const looking = syntheticFrame(0, { points: { irisCenterR: p(0.44, 0.35) } });
    expect(gate().next(looking)).toBe("GOOD");
    expect(gate({ gazeCenter: centeredGaze() }).next(looking)).toBe("LOOK_CENTER");
  });

  it("reported low confidence → TRACKING_UNSTABLE", () => {
    const g = gate();
    expect(g.next(syntheticFrame(0, { confidence: 0.2 }))).toBe("TRACKING_UNSTABLE");
  });

  it("stable-point jitter → TRACKING_UNSTABLE, in good light", () => {
    const g = gate();
    g.next(syntheticFrame(0));
    const jumped = syntheticFrame(1, {
      points: { eyeOuterR: p(0.4, 0.37), eyeOuterL: p(0.64, 0.33), noseBridge: p(0.52, 0.37) },
    });
    expect(g.next(jumped)).toBe("TRACKING_UNSTABLE");
  });
});

describe("blink handling (docs/02: excluded from gaze, not read as LOOK_CENTER)", () => {
  const offIris = { irisCenterR: p(0.44, 0.35) };
  it("a blink suppresses the gaze check entirely", () => {
    const g = gate({ gazeCenter: centeredGaze() });
    const blinking = syntheticFrame(0, {
      points: { ...offIris, eyeUpperR: p(0.415, 0.3495), eyeLowerR: p(0.415, 0.3505) },
    });
    expect(g.next(blinking)).toBe("GOOD");
  });
  it("the same iris offset with open eyes is LOOK_CENTER", () => {
    const g = gate({ gazeCenter: centeredGaze() });
    expect(g.next(syntheticFrame(0, { points: offIris }))).toBe("LOOK_CENTER");
  });
});

describe("hysteresis — enter/exit latch, no flicker", () => {
  it("LOW_LIGHT persists between exit and enter thresholds and clears above exit", () => {
    const g = gate();
    expect(g.next(syntheticFrame(0, { luminance: 35 }))).toBe("LOW_LIGHT"); // below enter 40
    expect(g.next(syntheticFrame(1, { luminance: 50 }))).toBe("LOW_LIGHT"); // between 40..55: latched
    expect(g.next(syntheticFrame(2, { luminance: 50 }))).toBe("LOW_LIGHT");
    expect(g.next(syntheticFrame(3, { luminance: 60 }))).toBe("GOOD"); // above exit 55
    expect(g.next(syntheticFrame(4, { luminance: 50 }))).toBe("GOOD"); // 50 is fine when not latched
  });
});

describe("dwell — a state change must persist before being reported", () => {
  it("a single-frame anomaly does not flip the reported state", () => {
    const g = gate({}, 3);
    for (let i = 0; i < 5; i++) expect(g.next(syntheticFrame(i))).toBe("GOOD");
    expect(g.next(syntheticFrame(5, { faceDetected: false }))).toBe("GOOD"); // 1 frame — ignored
    expect(g.next(syntheticFrame(6))).toBe("GOOD");
  });

  it("a persistent change is reported after dwellFrames", () => {
    const g = gate({}, 3);
    g.next(syntheticFrame(0));
    const bad = (t: number) => syntheticFrame(t, { faceDetected: false });
    expect(g.next(bad(1))).toBe("GOOD");
    expect(g.next(bad(2))).toBe("GOOD");
    expect(g.next(bad(3))).toBe("FACE_LOST");
  });
});

describe("accounting and determinism", () => {
  const sequence = (): FrameSample[] => [
    syntheticFrame(0),
    syntheticFrame(1, { luminance: 20 }),
    syntheticFrame(2, { luminance: 20 }),
    syntheticFrame(3),
    syntheticFrame(4, { faceDetected: false }),
    syntheticFrame(5),
  ];

  it("counts every rejected frame by reason", () => {
    const g = gate();
    for (const s of sequence()) g.next(s);
    expect(g.framesTotal).toBe(6);
    expect(g.framesGood + Object.values(g.dropCounts).reduce((a, b) => a + b, 0)).toBe(6);
    expect(g.dropCounts.LOW_LIGHT).toBeGreaterThan(0);
    expect(g.dropCounts.FACE_LOST).toBeGreaterThan(0);
  });

  it("the same sequence produces identical outputs on a fresh gate", () => {
    const run = (): QualityState[] => {
      const g = gate();
      return sequence().map((s) => g.next(s));
    };
    expect(run()).toEqual(run());
  });
});

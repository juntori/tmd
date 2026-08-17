import { describe, expect, it } from "vitest";
import { analyzeRecording } from "./analyze";
import { makeRecording } from "../testing/recording";

// Synthetic face scale: inter-ocular = 0.24 → anatomical units are (normalized ÷ 0.24).
const SCALE = 0.24;

describe("segmentation on a clean recording", () => {
  const analysis = analyzeRecording(makeRecording());

  it("finds 5 cycles, all valid", () => {
    expect(analysis.failure).toBeNull();
    expect(analysis.cycles).toHaveLength(5);
    expect(analysis.cycles.every((c) => c.valid)).toBe(true);
    expect(analysis.session?.validCycleCount).toBe(5);
  });

  it("all frames pass the gate on a clean recording", () => {
    expect(analysis.quality.framesGood).toBe(analysis.quality.framesTotal);
  });

  it("stamps the algorithm version", () => {
    expect(analysis.algorithmVersion).toBeTruthy();
  });
});

describe("feature correctness on synthetic signals (docs/07)", () => {
  it("symmetric opening → no lateral deviation, no curvature, near-zero terminal deflection", () => {
    const a = analyzeRecording(makeRecording());
    const s = a.session!;
    expect(s.medians.maxLateralDeviation).toBeLessThan(0.01);
    expect(Math.abs(s.medians.terminalDeflection)).toBeLessThan(0.01);
    expect(s.medians.pathCurvature).toBeLessThan(0.05);
    expect(Math.abs(s.staticChinOffset)).toBeLessThan(0.001);
  });

  it("injected lateral drift shows up as terminal deflection of the expected size", () => {
    const drift = 0.02; // normalized units at full opening
    const a = analyzeRecording(makeRecording({ lateralDrift: drift }));
    const expected = drift / SCALE; // anatomical units
    const got = a.session!.medians.terminalDeflection;
    expect(got).toBeGreaterThan(expected * 0.7); // One Euro attenuation tolerance
    expect(got).toBeLessThan(expected * 1.15);
    expect(a.session!.medians.maxLateralDeviation).toBeGreaterThan(expected * 0.7);
  });

  it("smoothness degrades monotonically with injected wobble", () => {
    const values = [0, 0.004, 0.01].map(
      (jerkAmplitude) =>
        analyzeRecording(makeRecording({ jerkAmplitude })).session!.medians.smoothness,
    );
    expect(values[1]!).toBeGreaterThan(values[0]!);
    expect(values[2]!).toBeGreaterThan(values[1]!);
  });

  it("a perturbed cycle worsens repeatability", () => {
    const clean = analyzeRecording(makeRecording()).session!.repeatability;
    const perturbed = analyzeRecording(
      makeRecording({ perturbCycle: { index: 2, factor: 0.6 } }),
    ).session!.repeatability;
    expect(perturbed).toBeGreaterThan(clean * 2);
  });

  it("velocity respects real timestamps: stretched dt → lower peak velocity", () => {
    const fast = analyzeRecording(makeRecording({ dtPatternMs: [40] }));
    const slow = analyzeRecording(
      makeRecording({ dtPatternMs: [80], cycleMs: 2400, restMs: 800 }),
    );
    expect(slow.session!.medians.peakVelocity).toBeLessThan(
      fast.session!.medians.peakVelocity * 0.75,
    );
  });
});

describe("quality integration (docs/03 step 4)", () => {
  it("face loss around one cycle's peak invalidates THAT cycle only", () => {
    const a = analyzeRecording(makeRecording({ faceLossAtCycle: { index: 2, windowMs: 180 } }));
    const invalid = a.cycles.filter((c) => !c.valid);
    expect(invalid.length).toBeGreaterThanOrEqual(1);
    expect(invalid.some((c) => c.invalidReason === "BAD_PEAK_WINDOW" || c.invalidReason === "BAD_FRAMES")).toBe(true);
    expect(a.session!.validCycleCount).toBeGreaterThanOrEqual(3);
    expect(a.quality.droppedByReason.FACE_LOST).toBeGreaterThan(0);
  });

  it("an unusable neutral hold fails loudly, not silently", () => {
    const rec = makeRecording();
    const a = analyzeRecording({
      ...rec,
      neutralFrames: rec.neutralFrames.map((f) => ({ ...f, faceDetected: false })),
    });
    expect(a.failure).toBe("NO_SCALE_REFERENCE");
    expect(a.session).toBeNull();
  });

  it("max opening is captured with a larger opening than the cycles", () => {
    const a = analyzeRecording(makeRecording());
    expect(a.maxOpening?.valid).toBe(true);
    expect(a.maxOpening!.openingRatioLip).toBeGreaterThan(a.session!.medians.openingRatioLip);
  });
});

describe("determinism (docs/03 invariant)", () => {
  it("the same recording analyzed twice is deeply identical", () => {
    const rec = makeRecording({ lateralDrift: 0.01, jerkAmplitude: 0.003 });
    const a = analyzeRecording(rec);
    const b = analyzeRecording(rec);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

import { describe, expect, it } from "vitest";
import { centerOffset, gaugeProgress, rhythmCue } from "./math";

describe("gaugeProgress — overshoot is neutral (docs/05 constraint)", () => {
  it("fills linearly within the comfortable range", () => {
    expect(gaugeProgress(0.0, 0, 0.3)).toBe(0);
    expect(gaugeProgress(0.15, 0, 0.3)).toBeCloseTo(0.5, 12);
    expect(gaugeProgress(0.3, 0, 0.3)).toBe(1);
  });
  it("NEVER exceeds 1 no matter how wide the opening — wider is not a higher score", () => {
    for (const opening of [0.31, 0.5, 1, 100]) {
      expect(gaugeProgress(opening, 0, 0.3)).toBe(1);
    }
  });
  it("never goes negative and survives degenerate range", () => {
    expect(gaugeProgress(-0.5, 0, 0.3)).toBe(0);
    expect(gaugeProgress(0.2, 0, 0)).toBe(0);
  });
});

describe("centerOffset", () => {
  it("clamps to [-1, 1] on both sides", () => {
    expect(centerOffset(0.05, 0.1)).toBeCloseTo(0.5, 12);
    expect(centerOffset(10, 0.1)).toBe(1);
    expect(centerOffset(-10, 0.1)).toBe(-1);
  });
});

describe("rhythmCue — time-driven pacing, never reads user motion", () => {
  it("alternates OPEN then CLOSE within each period", () => {
    expect(rhythmCue(0, 2000, 5).action).toBe("OPEN");
    expect(rhythmCue(999, 2000, 5).action).toBe("OPEN");
    expect(rhythmCue(1001, 2000, 5).action).toBe("CLOSE");
  });
  it("counts repetitions and terminates cleanly", () => {
    expect(rhythmCue(0, 2000, 5).rep).toBe(1);
    expect(rhythmCue(8100, 2000, 5).rep).toBe(5);
    expect(rhythmCue(8100, 2000, 5).done).toBe(false);
    const end = rhythmCue(10001, 2000, 5);
    expect(end.done).toBe(true);
    expect(end.rep).toBe(5); // capped — no bonus reps to chase
  });
  it("is pure: same inputs, same cue", () => {
    expect(rhythmCue(3456, 2000, 5)).toEqual(rhythmCue(3456, 2000, 5));
  });
});

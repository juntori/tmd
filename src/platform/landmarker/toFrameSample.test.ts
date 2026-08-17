import { describe, expect, it } from "vitest";
import { toFrameSample } from "./toFrameSample";
import { LANDMARK_INDEX } from "../../core/types";

function fullLandmarks(): { x: number; y: number; z: number }[] {
  // 478-point array where each point encodes its own index — proves the name→index mapping.
  return Array.from({ length: 478 }, (_, i) => ({ x: i / 1000, y: i / 2000, z: 0 }));
}

describe("toFrameSample", () => {
  it("maps named points from the documented indices", () => {
    const s = toFrameSample({ t: 123, landmarks: fullLandmarks(), matrixData: undefined, luminance: 99 });
    expect(s.faceDetected).toBe(true);
    expect(s.t).toBe(123);
    expect(s.luminance).toBe(99);
    expect(s.points.chinTip.x).toBeCloseTo(LANDMARK_INDEX.chinTip / 1000, 12);
    expect(s.points.irisCenterL.x).toBeCloseTo(LANDMARK_INDEX.irisCenterL / 1000, 12);
    expect(s.points.eyeOuterR.y).toBeCloseTo(LANDMARK_INDEX.eyeOuterR / 2000, 12);
  });

  it("reports faceDetected=false for an empty result", () => {
    const s = toFrameSample({ t: 1, landmarks: [], matrixData: undefined, luminance: 10 });
    expect(s.faceDetected).toBe(false);
    expect(s.headPose).toBeNull();
  });

  it("reports faceDetected=false when iris points are missing (model without iris)", () => {
    const short = fullLandmarks().slice(0, 468); // no 468/473
    const s = toFrameSample({ t: 1, landmarks: short, matrixData: undefined, luminance: 10 });
    expect(s.faceDetected).toBe(false);
  });

  it("extracts head pose when a matrix is present", () => {
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const s = toFrameSample({ t: 1, landmarks: fullLandmarks(), matrixData: identity, luminance: 10 });
    expect(s.headPose).not.toBeNull();
    expect(s.headPose!.yawDeg).toBeCloseTo(0, 9);
  });
});

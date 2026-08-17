import { describe, expect, it } from "vitest";
import { headPoseToMatrix, matrixToHeadPose } from "./pose";

describe("matrixToHeadPose", () => {
  it("returns zeros for the identity matrix", () => {
    const m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const pose = matrixToHeadPose(m);
    expect(pose.yawDeg).toBeCloseTo(0, 9);
    expect(pose.pitchDeg).toBeCloseTo(0, 9);
    expect(pose.rollDeg).toBeCloseTo(0, 9);
  });

  it("roundtrips compose → decompose over a grid of angles", () => {
    for (const yaw of [-60, -25, 0, 10, 45]) {
      for (const pitch of [-40, -5, 0, 20]) {
        for (const roll of [-30, 0, 15]) {
          const m = headPoseToMatrix({ yawDeg: yaw, pitchDeg: pitch, rollDeg: roll });
          const pose = matrixToHeadPose(m);
          expect(pose.yawDeg).toBeCloseTo(yaw, 6);
          expect(pose.pitchDeg).toBeCloseTo(pitch, 6);
          expect(pose.rollDeg).toBeCloseTo(roll, 6);
        }
      }
    }
  });

  it("survives gimbal lock without NaN", () => {
    const m = headPoseToMatrix({ yawDeg: 30, pitchDeg: 90, rollDeg: 10 });
    const pose = matrixToHeadPose(m);
    expect(Number.isFinite(pose.yawDeg)).toBe(true);
    expect(pose.pitchDeg).toBeCloseTo(90, 4);
  });
});

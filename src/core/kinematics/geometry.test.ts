import { describe, expect, it } from "vitest";
import { distance2, faceWidth, interOcularDistance, lipOpening, midlineX } from "./geometry";
import type { NamedPoints, Point3 } from "../types";
import { LANDMARK_NAMES } from "../types";

const p = (x: number, y: number, z = 0): Point3 => ({ x, y, z });

/** Symmetric synthetic face; overrides let each test perturb exactly what it asserts on. */
function syntheticFace(overrides: Partial<Record<keyof NamedPoints, Point3>> = {}): NamedPoints {
  const base: Record<string, Point3> = {};
  for (const name of LANDMARK_NAMES) base[name] = p(0.5, 0.5);
  Object.assign(base, {
    foreheadTop: p(0.5, 0.2),
    noseBridge: p(0.5, 0.35),
    noseTip: p(0.5, 0.45),
    eyeOuterR: p(0.38, 0.35),
    eyeInnerR: p(0.45, 0.35),
    eyeInnerL: p(0.55, 0.35),
    eyeOuterL: p(0.62, 0.35),
    faceEdgeR: p(0.3, 0.5),
    faceEdgeL: p(0.7, 0.5),
    upperLipInner: p(0.5, 0.62),
    lowerLipInner: p(0.5, 0.66),
    chinTip: p(0.5, 0.78),
  } satisfies Partial<Record<keyof NamedPoints, Point3>>);
  return { ...base, ...overrides } as NamedPoints;
}

describe("distance2", () => {
  it("is the planar euclidean distance and ignores z", () => {
    expect(distance2(p(0, 0, 5), p(3, 4, -5))).toBeCloseTo(5, 12);
  });
  it("is symmetric", () => {
    const a = p(0.1, 0.9);
    const b = p(0.7, 0.2);
    expect(distance2(a, b)).toBeCloseTo(distance2(b, a), 12);
  });
});

describe("scale references", () => {
  it("interOcularDistance measures outer eye corner to outer eye corner", () => {
    expect(interOcularDistance(syntheticFace())).toBeCloseTo(0.24, 12);
  });
  it("faceWidth measures face edge to face edge", () => {
    expect(faceWidth(syntheticFace())).toBeCloseTo(0.4, 12);
  });
});

describe("midlineX", () => {
  it("is vertical for a symmetric upright face", () => {
    const face = syntheticFace();
    expect(midlineX(face, 0.78)).toBeCloseTo(0.5, 12);
  });
  it("follows a rolled head axis instead of assuming vertical", () => {
    // Axis tilted: forehead at x=0.5, bridge shifted right by 0.03 over dy=0.15 → slope 0.2.
    const face = syntheticFace({ noseBridge: p(0.53, 0.35) });
    // At chin height: 0.53 + 0.2 * (0.78 - 0.35) = 0.616
    expect(midlineX(face, 0.78)).toBeCloseTo(0.616, 12);
  });
  it("degrades to noseBridge.x when the axis is degenerate", () => {
    const face = syntheticFace({ foreheadTop: p(0.5, 0.35), noseBridge: p(0.52, 0.35) });
    expect(midlineX(face, 0.78)).toBeCloseTo(0.52, 12);
  });
});

describe("lipOpening", () => {
  it("grows when the lower lip moves down", () => {
    const closed = lipOpening(syntheticFace());
    const open = lipOpening(syntheticFace({ lowerLipInner: p(0.5, 0.72) }));
    expect(closed).toBeCloseTo(0.04, 12);
    expect(open).toBeGreaterThan(closed);
  });
});

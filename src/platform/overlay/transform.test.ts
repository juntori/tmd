import { describe, expect, it } from "vitest";
import { coverTransform, mapNormalized } from "./transform";

describe("coverTransform (object-fit: cover)", () => {
  it("is identity-like when aspect ratios match", () => {
    const t = coverTransform(640, 480, 320, 240, 1);
    expect(t.scale).toBeCloseTo(0.5, 12);
    expect(t.offsetX).toBeCloseTo(0, 12);
    expect(t.offsetY).toBeCloseTo(0, 12);
  });

  it("crops horizontally when the element is taller than the video", () => {
    // 640×480 video in a 300×600 element: scale = max(300/640, 600/480) = 1.25
    const t = coverTransform(640, 480, 300, 600, 1);
    expect(t.scale).toBeCloseTo(1.25, 12);
    // scaled video width = 800 → 500px cropped, centered → offsetX = -250
    expect(t.offsetX).toBeCloseTo(-250, 12);
    expect(t.offsetY).toBeCloseTo(0, 12);
  });

  it("crops vertically when the element is wider than the video", () => {
    const t = coverTransform(640, 480, 640, 240, 1);
    expect(t.scale).toBeCloseTo(1, 12);
    expect(t.offsetX).toBeCloseTo(0, 12);
    expect(t.offsetY).toBeCloseTo(-120, 12);
  });

  it("scales the backing store by devicePixelRatio", () => {
    const t1 = coverTransform(640, 480, 320, 240, 1);
    const t2 = coverTransform(640, 480, 320, 240, 2);
    expect(t2.scale).toBeCloseTo(t1.scale * 2, 12);
  });

  it("degrades to zero on degenerate inputs instead of NaN", () => {
    const t = coverTransform(0, 0, 320, 240, 1);
    expect(t.scale).toBe(0);
    expect(Number.isNaN(t.offsetX)).toBe(false);
  });
});

describe("mapNormalized", () => {
  it("maps the video center to the element center under any crop", () => {
    for (const [dw, dh] of [
      [320, 240],
      [300, 600],
      [640, 240],
    ] as const) {
      const t = coverTransform(640, 480, dw, dh, 2);
      const p = mapNormalized(0.5, 0.5, 640, 480, t);
      expect(p.x).toBeCloseTo((dw * 2) / 2, 9);
      expect(p.y).toBeCloseTo((dh * 2) / 2, 9);
    }
  });

  it("maps corners consistently with the crop offsets", () => {
    const t = coverTransform(640, 480, 300, 600, 1);
    const topLeft = mapNormalized(0, 0, 640, 480, t);
    expect(topLeft.x).toBeCloseTo(-250, 12); // cropped off-screen left
    expect(topLeft.y).toBeCloseTo(0, 12);
  });
});

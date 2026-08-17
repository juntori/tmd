/**
 * Golden-fixture regression (docs/07): the stored recording must always produce the stored
 * numbers. If this fails after an INTENDED change, regenerate via `npx tsx scripts/make-fixture.ts`
 * and explain the change in the same commit. An unexplained diff is a regression.
 * Re-run MANDATORY on every modelVersion bump.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { analyzeRecording, type Recording, type RecordingAnalysis } from "./index";

const dir = fileURLToPath(new URL("./__fixtures__", import.meta.url));
const fixture = JSON.parse(readFileSync(join(dir, "recording.json"), "utf8")) as Recording;
const expected = JSON.parse(readFileSync(join(dir, "expected.json"), "utf8")) as RecordingAnalysis;

const EPS = 1e-9;

function deepClose(a: unknown, b: unknown, path = ""): void {
  if (typeof a === "number" && typeof b === "number") {
    expect(Math.abs(a - b), `mismatch at ${path}: ${a} vs ${b}`).toBeLessThanOrEqual(
      EPS * Math.max(1, Math.abs(b)),
    );
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    expect(a.length, `length at ${path}`).toBe(b.length);
    a.forEach((v, i) => deepClose(v, b[i], `${path}[${i}]`));
    return;
  }
  if (a && b && typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a).sort();
    const kb = Object.keys(b).sort();
    expect(ka, `keys at ${path}`).toEqual(kb);
    for (const k of ka)
      deepClose((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`);
    return;
  }
  expect(a, `value at ${path}`).toEqual(b);
}

describe("golden-fixture regression", () => {
  it("reproduces the stored analysis exactly", () => {
    deepClose(analyzeRecording(fixture), expected);
  });

  it("the fixture itself exercises the interesting paths", () => {
    expect(expected.cycles.length).toBe(5);
    expect(expected.cycles.some((c) => !c.valid)).toBe(true); // face-loss cycle
    expect(expected.session).not.toBeNull();
    expect(expected.maxOpening?.valid).toBe(true);
  });
});

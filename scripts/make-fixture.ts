/**
 * Regenerates the golden fixture pair (docs/07 → Golden-fixture regression).
 * Run ONLY on a deliberate, explained change: `npx tsx scripts/make-fixture.ts`,
 * then commit fixture + expected together with the reason in the commit message.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeRecording, type Recording } from "../src/core/kinematics";
import { makeRecording } from "../src/core/testing/recording";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dir = join(root, "src", "core", "kinematics", "__fixtures__");
mkdirSync(dir, { recursive: true });

// A representative non-trivial recording: mild lateral drift + mild wobble + one face loss.
const raw = makeRecording({
  lateralDrift: 0.012,
  jerkAmplitude: 0.002,
  faceLossAtCycle: { index: 3, windowMs: 120 },
});

// Round coordinates to 6 decimals to keep the fixture small; expected is computed from the
// ROUNDED fixture so the pair stays exactly consistent.
const round6 = (v: unknown): unknown => {
  if (typeof v === "number") return Math.round(v * 1e6) / 1e6;
  if (Array.isArray(v)) return v.map(round6);
  if (v && typeof v === "object")
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, round6(x)]));
  return v;
};
const fixture = round6(raw) as Recording;
const expected = analyzeRecording(fixture);

writeFileSync(join(dir, "recording.json"), JSON.stringify(fixture));
writeFileSync(join(dir, "expected.json"), JSON.stringify(expected, null, 1));
console.log(
  `fixture written: ${fixture.motionFrames.length} motion frames, ` +
    `${expected.cycles.length} cycles (${expected.session?.validCycleCount ?? 0} valid)`,
);

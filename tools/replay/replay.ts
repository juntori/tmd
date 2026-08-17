/**
 * tools/replay — offline re-analysis CLI (docs/01, docs/07).
 * Feeds a stored Recording fixture through the SAME core modules the browser uses.
 *
 *   npm run replay -- <fixture.json>
 *   npm run replay -- <fixture.json> --thresholds '{"maxScaleDrift":0.2}'
 *   npm run replay -- <fixture.json> --segmentation '{"maxBadFrameRatio":0.2}'
 *
 * Threshold/segmentation overrides merge into the defaults — this is the sweep mechanism for
 * tuning maxBadFrameRatio + peakWindowMs against real recordings (docs/03 → threshold policy).
 */
import { readFileSync } from "node:fs";
import { analyzeRecording, DEFAULT_SEGMENTATION, type Recording } from "../../src/core/kinematics";
import { DEFAULT_THRESHOLDS } from "../../src/core/quality";

function arg(flag: string): string | null {
  const i = process.argv.indexOf(flag);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : null;
}

const fixturePath = process.argv[2];
if (!fixturePath || fixturePath.startsWith("--")) {
  console.error("usage: npm run replay -- <fixture.json> [--thresholds JSON] [--segmentation JSON]");
  process.exit(2);
}

const recording = JSON.parse(readFileSync(fixturePath, "utf8")) as Recording;
const thresholds = { ...DEFAULT_THRESHOLDS, ...(JSON.parse(arg("--thresholds") ?? "{}") as object) };
const segmentation = {
  ...DEFAULT_SEGMENTATION,
  ...(JSON.parse(arg("--segmentation") ?? "{}") as object),
};

const analysis = analyzeRecording(recording, { thresholds, segmentation });
console.log(JSON.stringify(analysis, null, 1));

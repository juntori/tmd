/**
 * Dev overlay drawing helpers (docs/02 → Dev overlay requirements).
 * Developer-facing only; labels are intentionally English (not user-facing copy).
 */
import type { FrameSample, HeadPose } from "../../core/types";
import { LANDMARK_INDEX, LANDMARK_NAMES } from "../../core/types";
import type { RawLandmark } from "../../platform/landmarker/toFrameSample";
import { coverTransform, mapNormalized, type CoverTransform } from "../../platform/overlay/transform";

export interface DrawContext {
  ctx: CanvasRenderingContext2D;
  videoW: number;
  videoH: number;
  t: CoverTransform;
}

export function makeDrawContext(
  canvas: HTMLCanvasElement,
  videoW: number,
  videoH: number,
): DrawContext | null {
  const dpr = window.devicePixelRatio || 1;
  const displayW = canvas.clientWidth;
  const displayH = canvas.clientHeight;
  if (displayW === 0 || videoW === 0) return null;
  const backingW = Math.round(displayW * dpr);
  const backingH = Math.round(displayH * dpr);
  if (canvas.width !== backingW) canvas.width = backingW;
  if (canvas.height !== backingH) canvas.height = backingH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  return { ctx, videoW, videoH, t: coverTransform(videoW, videoH, displayW, displayH, dpr) };
}

const map = (d: DrawContext, nx: number, ny: number) => mapNormalized(nx, ny, d.videoW, d.videoH, d.t);

export function drawMesh(
  d: DrawContext,
  landmarks: readonly RawLandmark[],
  connections: ReadonlyArray<{ start: number; end: number }>,
): void {
  const { ctx } = d;
  ctx.strokeStyle = "rgba(64, 224, 208, 0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const c of connections) {
    const a = landmarks[c.start];
    const b = landmarks[c.end];
    if (!a || !b) continue;
    const pa = map(d, a.x, a.y);
    const pb = map(d, b.x, b.y);
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(64, 224, 208, 0.6)";
  for (const lm of landmarks) {
    const p = map(d, lm.x, lm.y);
    ctx.fillRect(p.x - 0.5, p.y - 0.5, 1, 1);
  }
}

const STABLE: (keyof typeof LANDMARK_INDEX)[] = ["eyeOuterR", "eyeOuterL", "noseBridge", "noseTip"];
const MANDIBLE: (keyof typeof LANDMARK_INDEX)[] = [
  "upperLipInner",
  "lowerLipInner",
  "chinTip",
  "jawAngleR",
  "jawAngleL",
];

export function drawNamedPoints(d: DrawContext, sample: FrameSample): void {
  const { ctx } = d;
  for (const name of LANDMARK_NAMES) {
    const pt = sample.points[name];
    const p = map(d, pt.x, pt.y);
    const isStable = STABLE.includes(name);
    const isMandible = MANDIBLE.includes(name);
    if (!isStable && !isMandible) continue;
    ctx.fillStyle = isMandible ? "#ff5252" : "#4f9dff";
    ctx.beginPath();
    ctx.arc(p.x, p.y, isMandible ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Labels one landmark by its raw index — the visual index-verification tool (docs/02 caution 2). */
export function drawIndexLabel(d: DrawContext, landmarks: readonly RawLandmark[], index: number): void {
  const lm = landmarks[index];
  if (!lm) return;
  const { ctx } = d;
  const p = map(d, lm.x, lm.y);
  ctx.fillStyle = "#ffeb3b";
  ctx.beginPath();
  ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = "14px monospace";
  ctx.fillText(String(index), p.x + 8, p.y - 8);
}

export function drawHeadAxes(d: DrawContext, sample: FrameSample, pose: HeadPose): void {
  const { ctx } = d;
  const origin = map(d, sample.points.noseBridge.x, sample.points.noseBridge.y);
  const len = 60 * (d.t.scale > 0 ? 1 : 0);
  const yaw = (pose.yawDeg * Math.PI) / 180;
  const pitch = (pose.pitchDeg * Math.PI) / 180;
  const roll = (pose.rollDeg * Math.PI) / 180;
  // Projected axis endpoints (schematic, for orientation feedback — not a measurement).
  const axes: Array<[number, number, string]> = [
    [Math.cos(roll) * Math.cos(yaw), Math.sin(roll), "#ff5252"], // x-axis
    [-Math.sin(roll), Math.cos(roll) * Math.cos(pitch), "#69f0ae"], // y-axis
  ];
  for (const [dx, dy, color] of axes) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(origin.x + dx * len, origin.y + dy * len);
    ctx.stroke();
  }
}

export function drawChinTrail(d: DrawContext, trail: ReadonlyArray<{ x: number; y: number }>): void {
  if (trail.length < 2) return;
  const { ctx } = d;
  ctx.strokeStyle = "#ff5252";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  const first = map(d, trail[0]!.x, trail[0]!.y);
  ctx.moveTo(first.x, first.y);
  for (const pt of trail.slice(1)) {
    const p = map(d, pt.x, pt.y);
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

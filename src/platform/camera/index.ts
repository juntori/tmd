/**
 * Camera lifecycle + frame loop (docs/02 step 1):
 * - getUserMedia, front camera, 640×480 ideal
 * - requestVideoFrameCallback loop (rAF fallback), ONE inference in flight — busy frames are
 *   dropped and counted, never queued
 * - real timestamps; per-frame luminance from a 32×32 downscale
 */

export type CameraState =
  | { kind: "idle" }
  | { kind: "starting" }
  | { kind: "running"; stream: MediaStream }
  | { kind: "denied" }
  | { kind: "insecure" }
  | { kind: "unavailable"; reason: string };

export interface FrameInfo {
  /** Milliseconds, monotonic within the session, from the frame callback. */
  tMs: number;
  /** Mean luma 0..255. */
  luminance: number;
}

export interface CameraController {
  start(video: HTMLVideoElement, onFrame: (f: FrameInfo) => void | Promise<void>): Promise<CameraState>;
  stop(): void;
  readonly stats: FrameStats;
}

export interface FrameStats {
  processed: number;
  droppedBusy: number;
  /** Median FPS over the recent window of processed frames. */
  fps(): number;
}

const LUMA_SIZE = 32;

export function createCameraController(): CameraController {
  let stream: MediaStream | null = null;
  let stopped = false;
  let video: HTMLVideoElement | null = null;
  let busy = false;
  const recentTs: number[] = [];

  const lumaCanvas = document.createElement("canvas");
  lumaCanvas.width = LUMA_SIZE;
  lumaCanvas.height = LUMA_SIZE;
  const lumaCtx = lumaCanvas.getContext("2d", { willReadFrequently: true });

  const stats: FrameStats = {
    processed: 0,
    droppedBusy: 0,
    fps() {
      if (recentTs.length < 2) return 0;
      const dts: number[] = [];
      for (let i = 1; i < recentTs.length; i++) dts.push(recentTs[i]! - recentTs[i - 1]!);
      dts.sort((a, b) => a - b);
      const median = dts[Math.floor(dts.length / 2)]!;
      return median > 0 ? 1000 / median : 0;
    },
  };

  function luminanceOf(v: HTMLVideoElement): number {
    if (!lumaCtx || v.videoWidth === 0) return 0;
    lumaCtx.drawImage(v, 0, 0, LUMA_SIZE, LUMA_SIZE);
    const { data } = lumaCtx.getImageData(0, 0, LUMA_SIZE, LUMA_SIZE);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += 0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
    }
    return sum / (data.length / 4);
  }

  return {
    stats,
    async start(v, onFrame) {
      video = v;
      stopped = false;
      if (!window.isSecureContext) return { kind: "insecure" };
      if (!navigator.mediaDevices?.getUserMedia) return { kind: "unavailable", reason: "no mediaDevices API" };
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
      } catch (e) {
        const name = e instanceof DOMException ? e.name : "";
        if (name === "NotAllowedError" || name === "SecurityError") return { kind: "denied" };
        return { kind: "unavailable", reason: name || String(e) };
      }
      v.srcObject = stream;
      v.playsInline = true;
      v.muted = true;
      await v.play();

      const useRvfc = "requestVideoFrameCallback" in HTMLVideoElement.prototype;
      const loop = async (nowMs: number, mediaTimeMs: number) => {
        if (stopped || !video) return;
        if (busy) {
          stats.droppedBusy += 1;
        } else {
          busy = true;
          try {
            const tMs = mediaTimeMs > 0 ? mediaTimeMs : nowMs;
            recentTs.push(tMs);
            if (recentTs.length > 30) recentTs.shift();
            stats.processed += 1;
            await onFrame({ tMs, luminance: luminanceOf(video) });
          } finally {
            busy = false;
          }
        }
        schedule();
      };
      const schedule = () => {
        if (stopped || !video) return;
        if (useRvfc) {
          video.requestVideoFrameCallback((now, meta) => void loop(now, meta.mediaTime * 1000));
        } else {
          requestAnimationFrame((now) => void loop(now, 0));
        }
      };
      schedule();
      return { kind: "running", stream };
    },
    stop() {
      stopped = true;
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
      if (video) video.srcObject = null;
    },
  };
}

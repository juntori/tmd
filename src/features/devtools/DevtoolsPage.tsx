/**
 * Phase 1 dev screen (docs/02 → Dev overlay requirements): live mesh, named points,
 * head axes, chin trail, FPS/drop counters, index labeling, frame dump.
 * Developer-facing; labels intentionally English. User-facing strings stay in src/strings.
 */
import { useEffect, useRef, useState } from "react";
import type { FrameSample } from "../../core/types";
import {
  calibrateGazeCenter,
  createQualityGate,
  DEFAULT_THRESHOLDS,
  relativeIris,
  type DropCounts,
  type GazeSample,
  type QualityGateConfig,
  type QualityState,
} from "../../core/quality";
import { ko } from "../../strings/ko";
import { createCameraController, type CameraState } from "../../platform/camera";
import { createLandmarker, TESSELATION, MODEL_VERSION, type Landmarker } from "../../platform/landmarker";
import type { RawLandmark } from "../../platform/landmarker/toFrameSample";
import {
  drawChinTrail,
  drawHeadAxes,
  drawIndexLabel,
  drawMesh,
  drawNamedPoints,
  makeDrawContext,
} from "./draw";

type Status =
  | { kind: "boot" }
  | { kind: "loading-model" }
  | { kind: "camera"; state: CameraState }
  | { kind: "running"; delegate: string }
  | { kind: "error"; message: string };

const TRAIL_MAX = 150;

export default function DevtoolsPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Status>({ kind: "boot" });
  const [showMesh, setShowMesh] = useState(true);
  const [labelIndex, setLabelIndex] = useState<string>("");
  const [hud, setHud] = useState({ fps: 0, processed: 0, droppedBusy: 0, yaw: 0, pitch: 0, roll: 0, face: false });
  const [quality, setQuality] = useState<{ state: QualityState; drops: DropCounts; calibrated: boolean }>({
    state: "GOOD",
    drops: { FACE_LOST: 0, LOW_LIGHT: 0, TRACKING_UNSTABLE: 0, HEAD_TILT: 0, LOOK_CENTER: 0 },
    calibrated: false,
  });
  const samplesRef = useRef<FrameSample[]>([]);
  const trailRef = useRef<{ x: number; y: number }[]>([]);
  const showMeshRef = useRef(showMesh);
  const labelIndexRef = useRef(labelIndex);
  showMeshRef.current = showMesh;
  labelIndexRef.current = labelIndex;
  // Gate config is mutated in place (calibration); the gate reads it per call.
  const gateConfigRef = useRef<QualityGateConfig>({
    thresholds: DEFAULT_THRESHOLDS,
    scaleReference: null,
    gazeCenter: null,
  });
  const gateRef = useRef(createQualityGate(gateConfigRef.current));
  const calibFramesRef = useRef<GazeSample[] | null>(null);

  useEffect(() => {
    let landmarker: Landmarker | null = null;
    const camera = createCameraController();
    let cancelled = false;

    (async () => {
      setStatus({ kind: "loading-model" });
      try {
        landmarker = await createLandmarker();
      } catch (e) {
        if (!cancelled) setStatus({ kind: "error", message: `model init failed: ${String(e)}` });
        return;
      }
      if (cancelled || !videoRef.current) return;

      const camState = await camera.start(videoRef.current, ({ tMs, luminance }) => {
        if (!landmarker || !videoRef.current || !canvasRef.current) return;
        const video = videoRef.current;
        const { sample, allLandmarks } = landmarker.detect(video, tMs, luminance);

        const qState = gateRef.current.next(sample);
        if (sample.faceDetected && calibFramesRef.current) {
          calibFramesRef.current.push(relativeIris(sample.points));
          if (calibFramesRef.current.length >= 30) {
            gateConfigRef.current.gazeCenter = calibrateGazeCenter(calibFramesRef.current);
            calibFramesRef.current = null;
          }
        }
        samplesRef.current.push(sample);
        if (samplesRef.current.length > 600) samplesRef.current.shift();
        if (sample.faceDetected) {
          trailRef.current.push({ x: sample.points.chinTip.x, y: sample.points.chinTip.y });
          if (trailRef.current.length > TRAIL_MAX) trailRef.current.shift();
        }

        const d = makeDrawContext(canvasRef.current, video.videoWidth, video.videoHeight);
        if (d) {
          d.ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
          if (allLandmarks && sample.faceDetected) {
            if (showMeshRef.current) drawMesh(d, allLandmarks, TESSELATION);
            drawNamedPoints(d, sample);
            if (sample.headPose) drawHeadAxes(d, sample, sample.headPose);
            drawChinTrail(d, trailRef.current);
            const idx = Number.parseInt(labelIndexRef.current, 10);
            if (Number.isFinite(idx) && idx >= 0) drawIndexLabel(d, allLandmarks as RawLandmark[], idx);
          }
        }
        setHud({
          fps: Math.round(camera.stats.fps() * 10) / 10,
          processed: camera.stats.processed,
          droppedBusy: camera.stats.droppedBusy,
          yaw: Math.round(sample.headPose?.yawDeg ?? 0),
          pitch: Math.round(sample.headPose?.pitchDeg ?? 0),
          roll: Math.round(sample.headPose?.rollDeg ?? 0),
          face: sample.faceDetected,
        });
        setQuality({
          state: qState,
          drops: { ...gateRef.current.dropCounts },
          calibrated: gateConfigRef.current.gazeCenter !== null,
        });
      });

      if (cancelled) return;
      if (camState.kind === "running") {
        setStatus({ kind: "running", delegate: landmarker.delegate });
      } else {
        setStatus({ kind: "camera", state: camState });
      }
    })();

    return () => {
      cancelled = true;
      camera.stop();
      landmarker?.close();
    };
  }, []);

  function dumpSamples() {
    const blob = new Blob(
      [JSON.stringify({ modelVersion: MODEL_VERSION, samples: samplesRef.current }, null, 1)],
      { type: "application/json" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `frames-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", padding: "1rem", maxWidth: 720, margin: "0 auto" }}>
      <h2 style={{ margin: "0 0 0.5rem" }}>devtools — face mesh</h2>
      <StatusLine status={status} />
      <div style={{ position: "relative", aspectRatio: "4 / 3", background: "#111" }}>
        {/* Mirror ONCE, in CSS, on both layers (docs/02 → Overlay coordinate transform). */}
        <video
          ref={videoRef}
          playsInline
          muted
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }}
        />
        <canvas
          ref={canvasRef}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", transform: "scaleX(-1)" }}
        />
      </div>
      <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginTop: "0.5rem", fontSize: 14 }}>
        <span>FPS {hud.fps}</span>
        <span>frames {hud.processed}</span>
        <span>dropped(busy) {hud.droppedBusy}</span>
        <span>face {hud.face ? "○" : "×"}</span>
        <span>
          yaw {hud.yaw}° pitch {hud.pitch}° roll {hud.roll}°
        </span>
      </div>
      <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginTop: "0.25rem", fontSize: 14 }}>
        <span>
          quality <strong>{quality.state}</strong>
          {quality.state !== "GOOD" && <> — {qualityGuidance(quality.state)}</>}
        </span>
        <span style={{ color: "#888" }}>
          drops FL:{quality.drops.FACE_LOST} LL:{quality.drops.LOW_LIGHT} TU:{quality.drops.TRACKING_UNSTABLE}{" "}
          HT:{quality.drops.HEAD_TILT} LC:{quality.drops.LOOK_CENTER}
        </span>
      </div>
      <div style={{ display: "flex", gap: "1rem", alignItems: "center", marginTop: "0.5rem", fontSize: 14 }}>
        <label>
          <input type="checkbox" checked={showMesh} onChange={(e) => setShowMesh(e.target.checked)} /> full mesh
        </label>
        <button onClick={() => (calibFramesRef.current = [])}>
          {quality.calibrated ? "recalibrate gaze" : "calibrate gaze (look center)"}
        </button>
        <label>
          label index{" "}
          <input
            value={labelIndex}
            onChange={(e) => setLabelIndex(e.target.value)}
            placeholder="e.g. 152"
            style={{ width: 64 }}
          />
        </label>
        <button onClick={dumpSamples}>dump frames JSON</button>
      </div>
      <p style={{ fontSize: 12, color: "#666" }}>model: {MODEL_VERSION}</p>
    </div>
  );
}

function qualityGuidance(state: QualityState): string {
  switch (state) {
    case "FACE_LOST":
      return ko.quality_face_lost;
    case "LOW_LIGHT":
      return ko.quality_low_light;
    case "TRACKING_UNSTABLE":
      return ko.quality_tracking_unstable;
    case "HEAD_TILT":
      return ko.quality_head_tilt;
    case "LOOK_CENTER":
      return ko.quality_look_center;
    case "GOOD":
      return "";
  }
}

function StatusLine({ status }: { status: Status }) {
  let text: string;
  switch (status.kind) {
    case "boot":
    case "loading-model":
      text = "loading model…";
      break;
    case "running":
      text = `running (${status.delegate} delegate)`;
      break;
    case "error":
      text = status.message;
      break;
    case "camera":
      switch (status.state.kind) {
        case "denied":
        case "unavailable":
          text = ko.camera_unavailable;
          break;
        case "insecure":
          text = ko.camera_insecure_context;
          break;
        default:
          text = status.state.kind;
      }
      break;
  }
  return <p style={{ fontSize: 14, minHeight: "1.2em" }}>{text}</p>;
}

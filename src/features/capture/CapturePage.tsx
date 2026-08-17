/**
 * Screens 3–6: calibration → neutral hold → 5 open/close cycles → max comfortable opening.
 * Records FrameSample arrays per stage; the REAL analysis runs afterwards through
 * core/kinematics.analyzeRecording — this screen never computes features (layer rule 4).
 * The 중단 (stop) control is always visible (docs/00); stopping leads to the stop screen,
 * never the result screen.
 */
import { useEffect, useRef, useState } from "react";
import type { FrameSample } from "../../core/types";
import {
  calibrateGazeCenter,
  createQualityGate,
  DEFAULT_THRESHOLDS,
  relativeIris,
  type QualityGateConfig,
  type QualityState,
} from "../../core/quality";
import { interOcularDistance, median, toAnatomical } from "../../core/kinematics";
import type { Recording } from "../../core/kinematics";
import { ko } from "../../strings/ko";
import { createCameraController, type CameraState } from "../../platform/camera";
import { createLandmarker, type Landmarker } from "../../platform/landmarker";
import { gaugeProgress, rhythmCue } from "../game/math";

type Stage = "preparing" | "calibration" | "neutral" | "cycles" | "maxOpening";

const STAGE_MS: Record<Exclude<Stage, "preparing">, number> = {
  calibration: 2000,
  neutral: 3000,
  cycles: 14000, // 5 paced repetitions
  maxOpening: 4000,
};

const STAGE_LABEL: Record<Exclude<Stage, "preparing">, string> = {
  calibration: ko.capture_stage_calibration,
  neutral: ko.capture_stage_neutral,
  cycles: ko.capture_stage_cycles,
  maxOpening: ko.capture_stage_max,
};

export default function CapturePage(props: {
  onDone: (recording: Recording, medianFps: number) => void;
  onStop: () => void;
  onCameraUnavailable: (reason: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stage, setStage] = useState<Stage>("preparing");
  const [guidance, setGuidance] = useState<string>(ko.capture_preparing);
  const [progress, setProgress] = useState(0);
  // Game layer (docs/05): display-only pacing + gauge; never feeds feature computation.
  const [game, setGame] = useState<{ gauge: number; cue: string }>({ gauge: 0, cue: "" });
  const baselineRef = useRef<number | null>(null);

  const stageRef = useRef<Stage>("preparing");
  const stageStartRef = useRef(0);
  const framesRef = useRef<Record<Exclude<Stage, "preparing">, FrameSample[]>>({
    calibration: [],
    neutral: [],
    cycles: [],
    maxOpening: [],
  });
  const doneRef = useRef(false);

  useEffect(() => {
    let landmarker: Landmarker | null = null;
    const camera = createCameraController();
    let cancelled = false;

    const gateConfig: QualityGateConfig = {
      thresholds: DEFAULT_THRESHOLDS,
      scaleReference: null,
      gazeCenter: null,
    };
    const gate = createQualityGate(gateConfig);

    (async () => {
      try {
        landmarker = await createLandmarker();
      } catch (e) {
        if (!cancelled) props.onCameraUnavailable(String(e));
        return;
      }
      if (cancelled || !videoRef.current) return;

      const camState: CameraState = await camera.start(videoRef.current, ({ tMs, luminance }) => {
        if (!landmarker || !videoRef.current || doneRef.current) return;
        const { sample } = landmarker.detect(videoRef.current, tMs, luminance);
        const qState: QualityState = gate.next(sample);

        const st = stageRef.current;
        if (st === "preparing") {
          // Start the protocol once the gate is happy (recording starts only from GOOD, docs/02).
          if (qState === "GOOD") advance("calibration", tMs);
        } else {
          framesRef.current[st].push(sample);
          const elapsed = tMs - stageStartRef.current;
          setProgress(Math.min(1, elapsed / STAGE_MS[st]));
          if (elapsed >= STAGE_MS[st]) {
            if (st === "calibration") {
              gateConfig.gazeCenter = calibrateGazeCenter(
                framesRef.current.calibration.filter((f) => f.faceDetected).map((f) => relativeIris(f.points)),
              );
              advance("neutral", tMs);
            } else if (st === "neutral") {
              const faces = framesRef.current.neutral.filter((f) => f.faceDetected);
              if (faces.length > 0) {
                const scaleRef = median(faces.map((f) => interOcularDistance(f.points)));
                gateConfig.scaleReference = scaleRef;
                baselineRef.current = median(
                  faces.map((f) => toAnatomical(f.points, scaleRef).openingLip),
                );
              }
              advance("cycles", tMs);
            } else if (st === "cycles") {
              advance("maxOpening", tMs);
            } else {
              doneRef.current = true;
              const fps = camera.stats.fps();
              props.onDone(
                {
                  calibrationFrames: framesRef.current.calibration,
                  neutralFrames: framesRef.current.neutral,
                  motionFrames: framesRef.current.cycles,
                  maxOpeningFrames: framesRef.current.maxOpening,
                },
                fps,
              );
              return;
            }
          }
        }
        // Game overlay values (display only). Gauge caps at the comfortable range — overshoot
        // shows a full bar and nothing else (docs/05: overshoot is neutral).
        const st2 = stageRef.current;
        if ((st2 === "cycles" || st2 === "maxOpening") && sample.faceDetected && gateConfig.scaleReference && baselineRef.current !== null) {
          const a = toAnatomical(sample.points, gateConfig.scaleReference);
          const gauge = gaugeProgress(a.openingLip, baselineRef.current);
          let cue = "";
          if (st2 === "cycles") {
            const c = rhythmCue(tMs - stageStartRef.current, STAGE_MS.cycles / 5, 5);
            cue = c.done ? "" : `${c.rep}/5 ${c.action === "OPEN" ? ko.game_open : ko.game_close}`;
          }
          setGame({ gauge, cue });
        }
        setGuidance(qState === "GOOD" ? stageLabel(stageRef.current) : qualityGuidance(qState));
      });

      if (cancelled) return;
      if (camState.kind !== "running") {
        props.onCameraUnavailable(
          camState.kind === "insecure" ? ko.camera_insecure_context : ko.camera_unavailable,
        );
      }
    })();

    function advance(next: Exclude<Stage, "preparing">, tMs: number) {
      stageRef.current = next;
      stageStartRef.current = tMs;
      setStage(next);
      setProgress(0);
    }

    return () => {
      cancelled = true;
      camera.stop();
      landmarker?.close();
    };
    // Intentionally mount-once: the capture protocol owns its own lifecycle.
  }, []);

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "1rem", maxWidth: 640, margin: "0 auto" }}>
      <p style={{ minHeight: "1.4em", fontWeight: 600 }}>{guidance}</p>
      <div style={{ position: "relative", aspectRatio: "4 / 3", background: "#111", borderRadius: 12, overflow: "hidden" }}>
        <video
          ref={videoRef}
          playsInline
          muted
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }}
        />
        {stage === "calibration" && (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: 14,
              height: 14,
              marginLeft: -7,
              marginTop: -7,
              borderRadius: "50%",
              background: "#ffeb3b",
            }}
          />
        )}
        {(stage === "cycles" || stage === "maxOpening") && (
          <>
            {game.cue && (
              <div style={{ position: "absolute", top: 12, left: 0, right: 0, textAlign: "center", color: "#fff", fontSize: 28, fontWeight: 700, textShadow: "0 1px 4px #000" }}>
                {game.cue}
              </div>
            )}
            <div style={{ position: "absolute", right: 10, top: "15%", bottom: "15%", width: 14, background: "rgba(255,255,255,0.25)", borderRadius: 7 }}>
              <div style={{ position: "absolute", bottom: 0, width: "100%", height: `${game.gauge * 100}%`, background: "#4fc3f7", borderRadius: 7 }} />
            </div>
          </>
        )}
        <div style={{ position: "absolute", left: 0, bottom: 0, height: 6, width: `${progress * 100}%`, background: "#4caf50" }} />
      </div>
      {/* 중단 is always reachable during capture (docs/00 → During the test). */}
      <button onClick={props.onStop} style={{ marginTop: "1rem", padding: "0.6rem 2rem", background: "#ffebee", border: "1px solid #e57373", borderRadius: 8 }}>
        {ko.stop_button}
      </button>
    </main>
  );
}

function stageLabel(s: Stage): string {
  return s === "preparing" ? ko.capture_preparing : STAGE_LABEL[s];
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

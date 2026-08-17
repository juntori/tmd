/**
 * Face Landmarker wrapper: init with GPU→CPU delegate fallback, per-frame detection,
 * conversion to FrameSample. All configuration comes from ./config (docs/02 step 2).
 */
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import type { FrameSample } from "../../core/types";
import { DELEGATE_ORDER, LANDMARKER_OPTIONS, MODEL_URL, WASM_BASE_URL } from "./config";
import { toFrameSample, type RawLandmark } from "./toFrameSample";

export { MODEL_VERSION } from "./config";

export interface DetectionOutput {
  sample: FrameSample;
  /** Full 478-point array for the dev overlay mesh; not used by core. */
  allLandmarks: readonly RawLandmark[] | undefined;
}

export interface Landmarker {
  readonly delegate: (typeof DELEGATE_ORDER)[number];
  detect(video: HTMLVideoElement, tMs: number, luminance: number): DetectionOutput;
  close(): void;
}

export async function createLandmarker(): Promise<Landmarker> {
  const fileset = await FilesetResolver.forVisionTasks(WASM_BASE_URL);
  let lastError: unknown;
  for (const delegate of DELEGATE_ORDER) {
    try {
      const lm = await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: LANDMARKER_OPTIONS.runningMode,
        numFaces: LANDMARKER_OPTIONS.numFaces,
        outputFacialTransformationMatrixes: LANDMARKER_OPTIONS.outputFacialTransformationMatrixes,
        outputFaceBlendshapes: LANDMARKER_OPTIONS.outputFaceBlendshapes,
      });
      return wrap(lm, delegate);
    } catch (e) {
      lastError = e;
      console.warn(`FaceLandmarker init failed with ${delegate} delegate`, e);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("FaceLandmarker init failed");
}

function wrap(lm: FaceLandmarker, delegate: (typeof DELEGATE_ORDER)[number]): Landmarker {
  return {
    delegate,
    detect(video, tMs, luminance) {
      const res = lm.detectForVideo(video, tMs);
      const landmarks = res.faceLandmarks[0];
      const matrixData = res.facialTransformationMatrixes?.[0]?.data;
      return {
        sample: toFrameSample({ t: tMs, landmarks, matrixData, luminance }),
        allLandmarks: landmarks,
      };
    },
    close() {
      lm.close();
    },
  };
}

/** Mesh connection pairs for the dev overlay (index pairs into the 478 array). */
export const TESSELATION = FaceLandmarker.FACE_LANDMARKS_TESSELATION;

/**
 * Local-first session storage (docs/04). Features only — raw video is never stored (rule 4).
 */
import { openDB, type IDBPDatabase } from "idb";
import type { RecordingAnalysis } from "../../core/kinematics";
import type { ResultState, ScreeningDecision, SymptomAnswers } from "../../core/screening";
import { ALGORITHM_VERSION } from "../../core/types";
import { MODEL_VERSION } from "../landmarker/config";

export interface QuestionnaireRecord extends SymptomAnswers {
  painSites: string[];
  jointSounds: boolean;
  lockingHistory: boolean;
  safetyFlags: string[];
  safetyWarningShown: boolean;
  continuedAfterWarning: boolean;
  familiarPainSite: string | null;
}

export interface SessionRecord {
  id: string;
  startedAt: string; // ISO-8601 UTC
  completedAt: string;
  algorithmVersion: string;
  modelVersion: string;
  appVersion: string;
  deviceInfo: string;
  resultState: ResultState;
  consentResearch: boolean;
  questionnaire: QuestionnaireRecord;
  quality: RecordingAnalysis["quality"];
  cycles: RecordingAnalysis["cycles"];
  session: RecordingAnalysis["session"];
  maxOpening: RecordingAnalysis["maxOpening"];
  decision: ScreeningDecision;
  medianFps: number;
  schemaVersion: 1;
}

const DB_NAME = "mtmd-screen";

async function db(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, 1, {
    upgrade(d) {
      if (!d.objectStoreNames.contains("sessions")) {
        d.createObjectStore("sessions", { keyPath: "id" });
      }
    },
  });
}

export function newSessionRecord(args: {
  startedAt: string;
  questionnaire: QuestionnaireRecord;
  analysis: RecordingAnalysis;
  decision: ScreeningDecision;
  medianFps: number;
}): SessionRecord {
  return {
    id: crypto.randomUUID(),
    startedAt: args.startedAt,
    completedAt: new Date().toISOString(),
    algorithmVersion: ALGORITHM_VERSION,
    modelVersion: MODEL_VERSION,
    appVersion: "0.1.0",
    deviceInfo: `${navigator.userAgent} | ${screen.width}x${screen.height}`,
    resultState: args.decision.state,
    consentResearch: false,
    questionnaire: args.questionnaire,
    quality: args.analysis.quality,
    cycles: args.analysis.cycles,
    session: args.analysis.session,
    maxOpening: args.analysis.maxOpening,
    decision: args.decision,
    medianFps: args.medianFps,
    schemaVersion: 1,
  };
}

export async function saveSession(record: SessionRecord): Promise<void> {
  const d = await db();
  await d.put("sessions", record);
  // Ask the browser not to evict our data (docs/08 → Storage eviction). Best-effort.
  void navigator.storage?.persist?.();
}

export async function deleteSession(id: string): Promise<void> {
  const d = await db();
  await d.delete("sessions", id);
}

export async function listSessions(): Promise<SessionRecord[]> {
  const d = await db();
  return (await d.getAll("sessions")) as SessionRecord[];
}

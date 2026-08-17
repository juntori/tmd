/**
 * App flow (docs/05): onboarding → questionnaire(+safety) → capture → familiar-pain question
 * → result. Stopping during capture leads to the stop screen, never the result (docs/00).
 * #devtools stays available as the developer entry point.
 */
import { useEffect, useReducer, useState } from "react";
import { analyzeRecording, DEFAULT_SEGMENTATION, type Recording, type RecordingAnalysis } from "./core/kinematics";
import { decide, type ScreeningDecision, type TriState } from "./core/screening";
import { ko } from "./strings/ko";
import DevtoolsPage from "./features/devtools/DevtoolsPage";
import QuestionnairePage from "./features/questionnaire/QuestionnairePage";
import CapturePage from "./features/capture/CapturePage";
import ResultPage from "./features/result/ResultPage";
import { newSessionRecord, saveSession, type QuestionnaireRecord } from "./platform/storage";

type QBase = Omit<QuestionnaireRecord, "familiarPainOnOpening" | "familiarPainSite">;

type FlowState =
  | { step: "home" }
  | { step: "onboarding" }
  | { step: "questionnaire" }
  | { step: "capture"; q: QBase; startedAt: string }
  | { step: "familiar"; q: QBase; startedAt: string; recording: Recording; fps: number }
  | { step: "stopped" }
  | { step: "cameraFail"; reason: string }
  | {
      step: "result";
      decision: ScreeningDecision;
      analysis: RecordingAnalysis;
      q: QuestionnaireRecord;
    };

type Action =
  | { type: "START" }
  | { type: "BEGIN_QUESTIONNAIRE" }
  | { type: "QUESTIONNAIRE_DONE"; q: QBase }
  | { type: "CAPTURE_DONE"; recording: Recording; fps: number }
  | { type: "STOPPED" }
  | { type: "CAMERA_FAIL"; reason: string }
  | { type: "FAMILIAR_ANSWERED"; familiar: TriState; site: string | null }
  | { type: "HOME" };

function reduce(state: FlowState, action: Action): FlowState {
  switch (action.type) {
    case "START":
      return { step: "onboarding" };
    case "BEGIN_QUESTIONNAIRE":
      return { step: "questionnaire" };
    case "QUESTIONNAIRE_DONE":
      return { step: "capture", q: action.q, startedAt: new Date().toISOString() };
    case "CAPTURE_DONE":
      return state.step === "capture"
        ? { step: "familiar", q: state.q, startedAt: state.startedAt, recording: action.recording, fps: action.fps }
        : state;
    case "STOPPED":
      return { step: "stopped" };
    case "CAMERA_FAIL":
      return { step: "cameraFail", reason: action.reason };
    case "FAMILIAR_ANSWERED": {
      if (state.step !== "familiar") return state;
      const analysis = analyzeRecording(state.recording);
      const q: QuestionnaireRecord = {
        ...state.q,
        familiarPainOnOpening: action.familiar,
        familiarPainSite: action.site,
      };
      const decision = decide({
        symptoms: {
          recentPain: q.recentPain,
          painModifiedByJawUse: q.painModifiedByJawUse,
          familiarPainOnOpening: q.familiarPainOnOpening,
        },
        session: analysis.session,
        validCycleCount: analysis.session?.validCycleCount ?? 0,
        maxOpeningValid: analysis.maxOpening?.valid ?? false,
        minValidCycles: DEFAULT_SEGMENTATION.minValidCycles,
      });
      void saveSession(
        newSessionRecord({ startedAt: state.startedAt, questionnaire: q, analysis, decision, medianFps: state.fps }),
      );
      return { step: "result", decision, analysis, q };
    }
    case "HOME":
      return { step: "home" };
  }
}

export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  const [flow, dispatch] = useReducer(reduce, { step: "home" });
  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (hash === "#devtools") return <DevtoolsPage />;

  switch (flow.step) {
    case "home":
      return (
        <Shell>
          <h1>{ko.app_name}</h1>
          <p>{ko.app_disclaimer}</p>
          <button onClick={() => dispatch({ type: "START" })} style={{ padding: "0.6rem 2rem" }}>
            {ko.onboarding_start}
          </button>
          <p style={{ fontSize: 13, color: "#666", marginTop: "2rem" }}>
            <a href="#devtools">devtools</a>
          </p>
        </Shell>
      );
    case "onboarding":
      return (
        <Shell>
          <h2>{ko.onboarding_title}</h2>
          <p>{ko.onboarding_purpose}</p>
          <p style={{ background: "#fff3e0", padding: "1rem", borderRadius: 8 }}>{ko.onboarding_safety}</p>
          <button onClick={() => dispatch({ type: "BEGIN_QUESTIONNAIRE" })}>{ko.next}</button>
        </Shell>
      );
    case "questionnaire":
      return (
        <QuestionnairePage
          onDone={(q) => dispatch({ type: "QUESTIONNAIRE_DONE", q })}
          onDeclined={() => dispatch({ type: "HOME" })}
        />
      );
    case "capture":
      return (
        <CapturePage
          onDone={(recording, fps) => dispatch({ type: "CAPTURE_DONE", recording, fps })}
          onStop={() => dispatch({ type: "STOPPED" })}
          onCameraUnavailable={(reason) => dispatch({ type: "CAMERA_FAIL", reason })}
        />
      );
    case "familiar":
      return (
        <FamiliarPain onAnswer={(familiar, site) => dispatch({ type: "FAMILIAR_ANSWERED", familiar, site })} />
      );
    case "stopped":
      return (
        <Shell>
          <h2>{ko.stopped_title}</h2>
          <p>{ko.stopped_body}</p>
          <button onClick={() => dispatch({ type: "HOME" })}>{ko.stopped_home}</button>
        </Shell>
      );
    case "cameraFail":
      return (
        <Shell>
          <p>{flow.reason}</p>
          <button onClick={() => dispatch({ type: "HOME" })}>{ko.home_button}</button>
        </Shell>
      );
    case "result":
      return (
        <ResultPage
          decision={flow.decision}
          analysis={flow.analysis}
          symptoms={flow.q}
          onHome={() => dispatch({ type: "HOME" })}
          onRetry={() => dispatch({ type: "BEGIN_QUESTIONNAIRE" })}
        />
      );
  }
}

function FamiliarPain(props: { onAnswer: (familiar: TriState, site: string | null) => void }) {
  const [yes, setYes] = useState<boolean | null>(null);
  const [site, setSite] = useState<string | null>(null);
  return (
    <Shell>
      <h3>{ko.familiar_title}</h3>
      <p>{ko.familiar_q}</p>
      <div style={{ display: "flex", gap: "0.5rem" }}>
        <button onClick={() => setYes(true)} style={{ border: yes === true ? "2px solid #1565c0" : "1px solid #bbb" }}>
          {ko.answer_yes}
        </button>
        <button onClick={() => props.onAnswer("NO", null)} style={{ border: "1px solid #bbb" }}>
          {ko.answer_no}
        </button>
      </div>
      {yes === true && (
        <>
          <p>{ko.familiar_site_q}</p>
          {(
            [
              ["masseter", ko.familiar_site_masseter],
              ["temporalis", ko.familiar_site_temporalis],
              ["other", ko.familiar_site_other],
            ] as const
          ).map(([key, label]) => (
            <label key={key} style={{ display: "block" }}>
              <input type="radio" name="site" checked={site === key} onChange={() => setSite(key)} /> {label}
            </label>
          ))}
          <button
            disabled={site === null}
            onClick={() => props.onAnswer(site === "other" ? "NO" : "YES", site)}
            style={{ marginTop: "0.5rem" }}
          >
            {ko.next}
          </button>
        </>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "1.5rem", maxWidth: 560, margin: "0 auto", display: "grid", gap: "1rem", justifyItems: "start" }}>
      {children}
    </main>
  );
}

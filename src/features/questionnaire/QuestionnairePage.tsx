/**
 * Screen 2: symptom questionnaire + pre-test safety screening (docs/00, docs/05).
 * The safety step WARNS and lets the user choose — it does not block. Both the warning and the
 * choice are recorded (docs/00 → Before the test).
 */
import { useState } from "react";
import { ko } from "../../strings/ko";
import type { QuestionnaireRecord } from "../../platform/storage";

type Step = "symptoms" | "safety" | "warned";

export default function QuestionnairePage(props: {
  onDone: (q: Omit<QuestionnaireRecord, "familiarPainOnOpening" | "familiarPainSite">) => void;
  onDeclined: () => void;
}) {
  const [step, setStep] = useState<Step>("symptoms");
  const [recentPain, setRecentPain] = useState<boolean | null>(null);
  const [painModified, setPainModified] = useState<boolean | null>(null);
  const [jointSounds, setJointSounds] = useState<boolean | null>(null);
  const [locking, setLocking] = useState<boolean | null>(null);
  const [sites, setSites] = useState<string[]>([]);
  const [acuteLock, setAcuteLock] = useState<boolean | null>(null);
  const [severePain, setSeverePain] = useState<boolean | null>(null);
  const [trauma, setTrauma] = useState<boolean | null>(null);

  const symptomsComplete =
    recentPain !== null && painModified !== null && jointSounds !== null && locking !== null;
  const safetyComplete = acuteLock !== null && severePain !== null && trauma !== null;
  const safetyFlags = [
    ...(acuteLock ? ["ACUTE_LOCK"] : []),
    ...(severePain ? ["SEVERE_PAIN"] : []),
    ...(trauma ? ["RECENT_TRAUMA"] : []),
  ];

  function finish(continuedAfterWarning: boolean) {
    props.onDone({
      recentPain: recentPain!,
      painModifiedByJawUse: painModified!,
      jointSounds: jointSounds!,
      lockingHistory: locking!,
      painSites: sites,
      safetyFlags,
      safetyWarningShown: safetyFlags.length > 0,
      continuedAfterWarning,
    });
  }

  if (step === "symptoms") {
    return (
      <Page>
        <YesNo label={ko.q_recent_pain} value={recentPain} onChange={setRecentPain} />
        {recentPain === true && (
          <fieldset style={{ border: "none", padding: 0 }}>
            <p>{ko.q_pain_sites}</p>
            {(
              [
                ["site_jaw_r", ko.site_jaw_r],
                ["site_jaw_l", ko.site_jaw_l],
                ["site_temple_r", ko.site_temple_r],
                ["site_temple_l", ko.site_temple_l],
                ["site_other", ko.site_other],
              ] as const
            ).map(([key, label]) => (
              <label key={key} style={{ display: "block" }}>
                <input
                  type="checkbox"
                  checked={sites.includes(key)}
                  onChange={(e) =>
                    setSites(e.target.checked ? [...sites, key] : sites.filter((s) => s !== key))
                  }
                />{" "}
                {label}
              </label>
            ))}
          </fieldset>
        )}
        <YesNo label={ko.q_pain_modified} value={painModified} onChange={setPainModified} />
        <YesNo label={ko.q_joint_sounds} value={jointSounds} onChange={setJointSounds} />
        <YesNo label={ko.q_locking} value={locking} onChange={setLocking} />
        <button disabled={!symptomsComplete} onClick={() => setStep("safety")}>
          {ko.next}
        </button>
      </Page>
    );
  }

  if (step === "safety") {
    return (
      <Page>
        <h3>{ko.safety_title}</h3>
        <YesNo label={ko.safety_q_acute_lock} value={acuteLock} onChange={setAcuteLock} />
        <YesNo label={ko.safety_q_severe_pain} value={severePain} onChange={setSeverePain} />
        <YesNo label={ko.safety_q_trauma} value={trauma} onChange={setTrauma} />
        <button
          disabled={!safetyComplete}
          onClick={() => (safetyFlags.length > 0 ? setStep("warned") : finish(false))}
        >
          {ko.next}
        </button>
      </Page>
    );
  }

  return (
    <Page>
      <h3>{ko.safety_title}</h3>
      <p style={{ background: "#fff3e0", padding: "1rem", borderRadius: 8 }}>{ko.safety_warning}</p>
      <div style={{ display: "flex", gap: "1rem" }}>
        <button onClick={() => finish(true)}>{ko.safety_continue}</button>
        <button onClick={props.onDeclined}>{ko.safety_skip}</button>
      </div>
    </Page>
  );
}

function Page({ children }: { children: React.ReactNode }) {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "1.5rem", maxWidth: 560, margin: "0 auto", display: "grid", gap: "1rem" }}>
      {children}
    </main>
  );
}

function YesNo(props: { label: string; value: boolean | null; onChange: (v: boolean) => void }) {
  return (
    <div>
      <p style={{ margin: "0 0 0.4rem" }}>{props.label}</p>
      <div style={{ display: "flex", gap: "0.5rem" }}>
        <Choice active={props.value === true} onClick={() => props.onChange(true)} label={ko.answer_yes} />
        <Choice active={props.value === false} onClick={() => props.onChange(false)} label={ko.answer_no} />
      </div>
    </div>
  );
}

function Choice(props: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={props.onClick}
      style={{
        padding: "0.4rem 1.2rem",
        borderRadius: 8,
        border: props.active ? "2px solid #1565c0" : "1px solid #bbb",
        background: props.active ? "#e3f2fd" : "#fff",
      }}
    >
      {props.label}
    </button>
  );
}

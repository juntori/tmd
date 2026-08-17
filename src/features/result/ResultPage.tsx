/**
 * Screen 7: the four-state result + INCONCLUSIVE (docs/00 → Result copy rules).
 * Approved copy only. Measurements are OBSERVATIONS — no per-value 정상/비정상 labels.
 * The reliability note always sits next to the numbers.
 */
import type { RecordingAnalysis } from "../../core/kinematics";
import type { ScreeningDecision, SymptomAnswers } from "../../core/screening";
import { ko } from "../../strings/ko";

export default function ResultPage(props: {
  decision: ScreeningDecision;
  analysis: RecordingAnalysis;
  symptoms: SymptomAnswers;
  onHome: () => void;
  onRetry: () => void;
}) {
  const { decision, analysis } = props;
  const s = analysis.session;
  const q = analysis.quality;

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "1.5rem", maxWidth: 560, margin: "0 auto", display: "grid", gap: "1rem" }}>
      <h2 style={{ margin: 0 }}>{ko.result_title}</h2>

      <section style={{ background: "#f5f5f5", padding: "1rem", borderRadius: 12 }}>
        <MainCopy decision={decision} symptoms={props.symptoms} />
      </section>

      <p style={{ fontWeight: 600 }}>{ko.result_disclaimer}</p>

      {decision.state !== "INCONCLUSIVE" && s && (
        <section>
          <h3 style={{ fontSize: 15 }}>{ko.result_measurements}</h3>
          <table style={{ fontSize: 14, borderSpacing: "0 4px" }}>
            <tbody>
              <Row label={ko.measure_opening_lip} value={s.medians.openingRatioLip.toFixed(3)} />
              <Row label={ko.measure_opening_chin} value={s.medians.openingRatioChin.toFixed(3)} />
              <Row label={ko.measure_deflection} value={s.medians.terminalDeflection.toFixed(3)} />
              <Row label={ko.measure_cycles} value={`${s.validCycleCount} / ${analysis.cycles.length}`} />
            </tbody>
          </table>
          <p style={{ fontSize: 13, color: "#555" }}>
            {ko.result_reliability}: {ko.reliability_cycles} {s.validCycleCount}/{analysis.cycles.length} ·{" "}
            {ko.reliability_frames} {q.framesGood}/{q.framesTotal}
          </p>
        </section>
      )}

      <div style={{ display: "flex", gap: "1rem" }}>
        {decision.state === "INCONCLUSIVE" && <button onClick={props.onRetry}>{ko.retry_button}</button>}
        <button onClick={props.onHome}>{ko.home_button}</button>
      </div>
    </main>
  );
}

function MainCopy({ decision, symptoms }: { decision: ScreeningDecision; symptoms: SymptomAnswers }) {
  switch (decision.state) {
    case "LOW_RISK":
      return <p>{ko.result_low_risk}</p>;
    case "MOVEMENT_ASYMMETRY_ONLY":
      // Incidental finding: always paired with the base-rate context, no follow-up urgency
      // language and no retest prompt (docs/00 → MOVEMENT_ASYMMETRY_ONLY needs context).
      return (
        <>
          <p>{ko.result_asymmetry_only}</p>
          <p style={{ color: "#555" }}>{ko.result_asymmetry_context}</p>
        </>
      );
    case "MYOGENOUS_PAIN_PATTERN_SUSPECTED":
      return <p>{ko.result_suspected}</p>;
    case "SUSPECTED_WITH_FUNCTIONAL_ABNORMALITY":
      return (
        <>
          <p>{ko.result_suspected_functional}</p>
          <p style={{ color: "#555" }}>{ko.result_priority_note}</p>
        </>
      );
    case "INCONCLUSIVE": {
      // Show what the questionnaire DID establish — never report a state derived from an
      // unevaluated gate (docs/03 → Criterion 3 can be unevaluable).
      const findings = [
        ...(symptoms.recentPain ? [ko.finding_recent_pain] : []),
        ...(symptoms.painModifiedByJawUse ? [ko.finding_pain_modified] : []),
      ];
      return (
        <>
          <p>{ko.result_inconclusive}</p>
          {findings.length > 0 && (
            <>
              <p style={{ fontSize: 14, marginBottom: 0 }}>{ko.established_findings}:</p>
              <ul style={{ marginTop: 4 }}>
                {findings.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </>
          )}
          <p style={{ color: "#555" }}>{ko.result_inconclusive_retry}</p>
        </>
      );
    }
  }
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <tr>
      <td style={{ color: "#555", paddingRight: 12 }}>{label}</td>
      <td>{value}</td>
    </tr>
  );
}

/**
 * Exhaustive invariant proofs (docs/03 → Invariants, docs/06 Phase 4 exit):
 * enumerated over the FULL combination space, not sampled.
 */
import { describe, expect, it } from "vitest";
import { decide, featureScore, type ScreeningInput, type TriState } from "./index";
import { DEFAULT_SCREENING } from "./thresholds";
import type { SessionFeatureVector } from "../kinematics/features";

/** Session vector with every feature inside its band (normal) or far outside (abnormal). */
function vector(abnormalCount: number): SessionFeatureVector {
  const b = DEFAULT_SCREENING.bands;
  const n = {
    openingRatioLip: 0.3,
    openingRatioChin: 0.35,
    maxLateralDeviation: abnormalCount > 0 ? b.maxLateralDeviation * 2 : 0.01,
    terminalDeflection: abnormalCount > 1 ? b.terminalDeflectionAbs * 2 : 0.005,
    pathCurvature: abnormalCount > 2 ? b.pathCurvature * 2 : 0.02,
    pathSeparation: abnormalCount > 3 ? b.pathSeparation * 2 : 0.01,
    openDurationMs: 600,
    closeDurationMs: 600,
    peakVelocity: 1,
    meanVelocity: 0.5,
    smoothness: abnormalCount > 4 ? b.smoothness * 2 : 100,
  };
  return {
    validCycleCount: 5,
    repeatability: abnormalCount > 5 ? b.repeatability * 2 : 0.01,
    staticChinOffset: 0,
    medians: n,
    spreads: { ...n, ...Object.fromEntries(Object.keys(n).map((k) => [k, 0])) },
  };
}

const BOOL = [true, false] as const;
const TRI: TriState[] = ["YES", "NO", "UNKNOWN"];

function makeInput(over: {
  recentPain: boolean;
  painModifiedByJawUse: boolean;
  familiarPainOnOpening: TriState;
  abnormal: boolean;
  qualityPass: boolean;
}): ScreeningInput {
  return {
    symptoms: {
      recentPain: over.recentPain,
      painModifiedByJawUse: over.painModifiedByJawUse,
      familiarPainOnOpening: over.familiarPainOnOpening,
    },
    session: over.qualityPass ? vector(over.abnormal ? 6 : 0) : null,
    validCycleCount: over.qualityPass ? 5 : 2,
    maxOpeningValid: over.qualityPass,
    minValidCycles: 3,
  };
}

function* allCombos() {
  for (const recentPain of BOOL)
    for (const painModifiedByJawUse of BOOL)
      for (const familiarPainOnOpening of TRI)
        for (const abnormal of BOOL)
          for (const qualityPass of BOOL)
            yield { recentPain, painModifiedByJawUse, familiarPainOnOpening, abnormal, qualityPass };
}

describe("invariants over the full combination space", () => {
  it("camera features alone can never produce a SUSPECTED_* state", () => {
    for (const combo of allCombos()) {
      const d = decide(makeInput(combo));
      if (!d.symptomPositive) {
        expect(d.state).not.toBe("MYOGENOUS_PAIN_PATTERN_SUSPECTED");
        expect(d.state).not.toBe("SUSPECTED_WITH_FUNCTIONAL_ABNORMALITY");
      }
    }
  });

  it("an unevaluable criterion 3 is always INCONCLUSIVE, never LOW_RISK", () => {
    for (const combo of allCombos()) {
      if (combo.familiarPainOnOpening !== "UNKNOWN") continue;
      const d = decide(makeInput(combo));
      expect(d.state).toBe("INCONCLUSIVE");
    }
  });

  it("a failed quality session is always INCONCLUSIVE, never LOW_RISK", () => {
    for (const combo of allCombos()) {
      if (combo.qualityPass) continue;
      expect(decide(makeInput(combo)).state).toBe("INCONCLUSIVE");
    }
  });

  it("LOW_RISK requires: evaluable, quality pass, symptom negative AND motion normal", () => {
    for (const combo of allCombos()) {
      const d = decide(makeInput(combo));
      if (d.state === "LOW_RISK") {
        expect(combo.qualityPass).toBe(true);
        expect(combo.familiarPainOnOpening).not.toBe("UNKNOWN");
        expect(d.symptomPositive).toBe(false);
        expect(d.motionAbnormal).toBe(false);
      }
    }
  });

  it("every combination maps to exactly one defined state", () => {
    for (const combo of allCombos()) {
      const d = decide(makeInput(combo));
      expect([
        "LOW_RISK",
        "MOVEMENT_ASYMMETRY_ONLY",
        "MYOGENOUS_PAIN_PATTERN_SUSPECTED",
        "SUSPECTED_WITH_FUNCTIONAL_ABNORMALITY",
        "INCONCLUSIVE",
      ]).toContain(d.state);
    }
  });
});

describe("the four-state mapping itself (docs/00 table)", () => {
  const base = { qualityPass: true } as const;
  it("negative symptoms + normal motion → LOW_RISK", () => {
    expect(
      decide(makeInput({ ...base, recentPain: false, painModifiedByJawUse: false, familiarPainOnOpening: "NO", abnormal: false })).state,
    ).toBe("LOW_RISK");
  });
  it("negative symptoms + abnormal motion → MOVEMENT_ASYMMETRY_ONLY (never positive)", () => {
    expect(
      decide(makeInput({ ...base, recentPain: false, painModifiedByJawUse: false, familiarPainOnOpening: "NO", abnormal: true })).state,
    ).toBe("MOVEMENT_ASYMMETRY_ONLY");
  });
  it("positive symptoms + normal motion → MYOGENOUS_PAIN_PATTERN_SUSPECTED", () => {
    expect(
      decide(makeInput({ ...base, recentPain: true, painModifiedByJawUse: true, familiarPainOnOpening: "YES", abnormal: false })).state,
    ).toBe("MYOGENOUS_PAIN_PATTERN_SUSPECTED");
  });
  it("positive symptoms + abnormal motion → SUSPECTED_WITH_FUNCTIONAL_ABNORMALITY", () => {
    expect(
      decide(makeInput({ ...base, recentPain: true, painModifiedByJawUse: true, familiarPainOnOpening: "YES", abnormal: true })).state,
    ).toBe("SUSPECTED_WITH_FUNCTIONAL_ABNORMALITY");
  });
  it("all three symptom criteria are required — any single miss is not symptom-positive", () => {
    for (const [recentPain, painModifiedByJawUse, familiar] of [
      [false, true, "YES"],
      [true, false, "YES"],
      [true, true, "NO"],
    ] as const) {
      const d = decide(
        makeInput({ ...base, recentPain, painModifiedByJawUse, familiarPainOnOpening: familiar as TriState, abnormal: false }),
      );
      expect(d.symptomPositive).toBe(false);
    }
  });
});

describe("featureScore is inspectable", () => {
  it("counts abnormal features and names them", () => {
    const { score, abnormal } = featureScore(vector(3));
    expect(score).toBe(3);
    expect(abnormal).toEqual(["maxLateralDeviation", "terminalDeflection", "pathCurvature"]);
  });
  it("a fully normal vector scores zero", () => {
    expect(featureScore(vector(0)).score).toBe(0);
  });
});

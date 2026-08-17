import { ko } from "./strings/ko";

/**
 * Phase 0 shell. The screen flow (onboarding → questionnaire → capture → result)
 * arrives with Phases 1–4; devtools is the Phase 1 entry point.
 */
export default function App() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", maxWidth: 640, margin: "0 auto" }}>
      <h1>{ko.app_name}</h1>
      <p>{ko.app_disclaimer}</p>
    </main>
  );
}

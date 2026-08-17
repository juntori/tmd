import { useEffect, useState } from "react";
import { ko } from "./strings/ko";
import DevtoolsPage from "./features/devtools/DevtoolsPage";

/**
 * Minimal hash routing — the user flow (onboarding → questionnaire → capture → result)
 * arrives with Phase 4; #devtools is the Phase 1 developer entry point.
 */
export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (hash === "#devtools") return <DevtoolsPage />;

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", maxWidth: 640, margin: "0 auto" }}>
      <h1>{ko.app_name}</h1>
      <p>{ko.app_disclaimer}</p>
      <p style={{ fontSize: 13, color: "#666" }}>
        <a href="#devtools">devtools</a>
      </p>
    </main>
  );
}

// ESLint flat config. The one rule that matters most here is the core purity fence:
// src/core/** may not import browser-facing layers or MediaPipe. See docs/01-architecture.md.
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/", "node_modules/", "coverage/"] },
  ...tseslint.configs.recommended,
  {
    files: ["src/core/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@mediapipe/*"], message: "src/core is pure: no MediaPipe imports (layer rule 1)." },
            { group: ["react", "react-dom", "react/*"], message: "src/core is pure: no UI imports (layer rule 1)." },
            { group: ["idb"], message: "src/core is pure: no storage imports (layer rule 1)." },
            { group: ["**/platform/**", "**/features/**", "**/strings/**"], message: "core imports nothing above it (layer rule 2)." }
          ]
        }
      ],
      "no-restricted-globals": [
        "error",
        { name: "document", message: "src/core is pure: no DOM (layer rule 1)." },
        { name: "window", message: "src/core is pure: no DOM (layer rule 1)." },
        { name: "navigator", message: "src/core is pure: no browser APIs (layer rule 1)." }
      ],
      "no-restricted-properties": [
        "error",
        { object: "Date", property: "now", message: "No wall-clock in core measurement paths — timestamps come in via FrameSample.t (determinism invariant)." },
        { object: "Math", property: "random", message: "No unseeded randomness in core (determinism invariant)." }
      ]
    }
  }
);

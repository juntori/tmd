/**
 * Copies the MediaPipe WASM runtime from the pinned npm package into public/ so the app
 * serves it locally — no CDN fetch at runtime (docs/02 step 2). Runs on postinstall.
 * public/mediapipe/ is git-ignored: it is fully reproducible from the pinned package.
 */
import { cpSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const src = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const dest = join(root, "public", "mediapipe", "wasm");

if (!existsSync(src)) {
  console.error("copy-mediapipe-wasm: @mediapipe/tasks-vision not installed?");
  process.exit(1);
}
mkdirSync(dirname(dest), { recursive: true });
cpSync(src, dest, { recursive: true });
console.log("copy-mediapipe-wasm: wasm runtime copied to public/mediapipe/wasm");

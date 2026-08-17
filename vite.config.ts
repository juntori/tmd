/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    // Core tests are the priority and must run without a browser (docs/07-testing.md).
    environment: "node",
    include: ["src/**/*.test.ts", "tools/**/*.test.ts"]
  }
});

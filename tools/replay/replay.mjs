#!/usr/bin/env node
/**
 * tools/replay — offline re-analysis CLI (docs/01-architecture.md).
 * Feeds a stored FrameSample[] fixture through the same core modules the browser uses
 * and prints the feature JSON. Implemented in Phase 3; this stub documents the contract.
 */
const fixture = process.argv[2];
if (!fixture) {
  console.error("usage: npm run replay -- <fixture.json>");
  process.exit(2);
}
console.error("replay: not implemented until Phase 3 (cycle segmentation + features)");
process.exit(1);

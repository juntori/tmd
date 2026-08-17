/**
 * One Euro filter (docs/02 step 6). Parameters are THE shared constant — the app and offline
 * re-analysis must use identical values or golden-fixture tests prove nothing.
 * Never smooth across a quality-gate gap: call reset() when tracking resumes.
 */
export interface OneEuroParams {
  minCutoffHz: number;
  beta: number;
  dCutoffHz: number;
}

/** PROVISIONAL — tuned by eye in Phase 1; calibrate against fixtures before Phase 6. */
export const FILTER_PARAMS: OneEuroParams = {
  minCutoffHz: 1.0, // PROVISIONAL
  beta: 0.007, // PROVISIONAL
  dCutoffHz: 1.0, // PROVISIONAL
};

function alpha(cutoffHz: number, dtSec: number): number {
  const tau = 1 / (2 * Math.PI * cutoffHz);
  return 1 / (1 + tau / dtSec);
}

export class OneEuro {
  private prevX: number | null = null;
  private prevDx = 0;
  private prevT: number | null = null;
  constructor(private readonly p: OneEuroParams = FILTER_PARAMS) {}

  reset(): void {
    this.prevX = null;
    this.prevDx = 0;
    this.prevT = null;
  }

  /** tMs must be the real frame timestamp — dt comes from data, never assumed. */
  next(x: number, tMs: number): number {
    if (this.prevX === null || this.prevT === null || tMs <= this.prevT) {
      this.prevX = x;
      this.prevT = tMs;
      this.prevDx = 0;
      return x;
    }
    const dt = (tMs - this.prevT) / 1000;
    const dx = (x - this.prevX) / dt;
    const aD = alpha(this.p.dCutoffHz, dt);
    const dxHat = aD * dx + (1 - aD) * this.prevDx;
    const cutoff = this.p.minCutoffHz + this.p.beta * Math.abs(dxHat);
    const a = alpha(cutoff, dt);
    const xHat = a * x + (1 - a) * this.prevX;
    this.prevX = xHat;
    this.prevDx = dxHat;
    this.prevT = tMs;
    return xHat;
  }
}

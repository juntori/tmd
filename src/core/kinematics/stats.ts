/** Small deterministic statistics helpers. */

export function median(values: readonly number[]): number {
  if (values.length === 0) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export function mean(values: readonly number[]): number {
  if (values.length === 0) return NaN;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Population standard deviation — the "spread" companion to per-session medians (docs/03). */
export function stddev(values: readonly number[]): number {
  if (values.length === 0) return NaN;
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) * (v - m))));
}

/** Linear resampling of a series to n points over its own index range (time-normalized shape). */
export function resample(values: readonly number[], n: number): number[] {
  if (values.length === 0 || n <= 0) return [];
  if (values.length === 1) return new Array<number>(n).fill(values[0]!);
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const pos = (i / (n - 1)) * (values.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(lo + 1, values.length - 1);
    const frac = pos - lo;
    out[i] = values[lo]! * (1 - frac) + values[hi]! * frac;
  }
  return out;
}

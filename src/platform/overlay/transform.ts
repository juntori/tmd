/**
 * Display-branch coordinate transform (docs/02 → Overlay coordinate transform).
 * Maps MediaPipe's normalized video coordinates ([0,1]²) onto the overlay canvas, accounting for
 * `object-fit: cover` cropping and devicePixelRatio. PURE math, unit-tested.
 *
 * Mirroring is applied ONCE, in CSS, on both the video and the canvas — never here.
 * Feature math never uses these coordinates.
 */

export interface CoverTransform {
  /** Uniform scale from video pixels to canvas backing pixels. */
  scale: number;
  /** Offsets in canvas backing pixels (negative when the video is cropped). */
  offsetX: number;
  offsetY: number;
}

/**
 * Computes the mapping for a video of (videoW×videoH) displayed in an element of
 * (displayW×displayH) CSS pixels with object-fit: cover, on a canvas whose backing store is
 * displayW*dpr × displayH*dpr.
 */
export function coverTransform(
  videoW: number,
  videoH: number,
  displayW: number,
  displayH: number,
  dpr: number,
): CoverTransform {
  if (videoW <= 0 || videoH <= 0 || displayW <= 0 || displayH <= 0 || dpr <= 0) {
    return { scale: 0, offsetX: 0, offsetY: 0 };
  }
  // cover: scale so the video fills the element; the larger ratio wins, overflow is cropped.
  const scaleCss = Math.max(displayW / videoW, displayH / videoH);
  const scale = scaleCss * dpr;
  const offsetX = (displayW * dpr - videoW * scale) / 2;
  const offsetY = (displayH * dpr - videoH * scale) / 2;
  return { scale, offsetX, offsetY };
}

/** Maps a normalized landmark (nx, ny ∈ [0,1]) to canvas backing pixels. */
export function mapNormalized(
  nx: number,
  ny: number,
  videoW: number,
  videoH: number,
  t: CoverTransform,
): { x: number; y: number } {
  return { x: nx * videoW * t.scale + t.offsetX, y: ny * videoH * t.scale + t.offsetY };
}

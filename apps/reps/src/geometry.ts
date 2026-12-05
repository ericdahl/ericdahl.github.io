/**
 * Landmark indices and 2D geometry for MediaPipe's 33-point pose model.
 *
 * Landmarks are normalized: x and y in 0..1 of the image width and height. Angles are worked
 * out in pixel proportions (x scaled by the image aspect ratio), so a right angle on screen is
 * 90° whatever the camera's resolution.
 */

export interface Pt {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}
export type Landmarks = readonly Pt[];

export type Side = 'left' | 'right';
export const SIDES: readonly Side[] = ['left', 'right'];
export type Joint = 'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle';

/** [left, right] landmark index of each joint. */
export const JOINTS: Record<Joint, [number, number]> = {
  shoulder: [11, 12],
  elbow: [13, 14],
  wrist: [15, 16],
  hip: [23, 24],
  knee: [25, 26],
  ankle: [27, 28],
};

export const NOSE = 0;

export function idx(joint: Joint, side: Side): number {
  return JOINTS[joint][side === 'left' ? 0 : 1];
}

/** Lines of the stick figure drawn over the video. */
export const CONNECTIONS: readonly [number, number][] = [
  [11, 12], [11, 23], [12, 24], [23, 24],
  [11, 13], [13, 15], [12, 14], [14, 16],
  [15, 17], [15, 19], [17, 19], [16, 18], [16, 20], [18, 20],
  [23, 25], [25, 27], [24, 26], [26, 28],
  [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32],
  [0, 2], [0, 5], [2, 7], [5, 8], [9, 10],
];

/** How sure the model must be that a landmark is in view before a frame counts. */
export const MIN_VISIBILITY = 0.5;

export function visible(p: Pt | undefined, min = MIN_VISIBILITY): boolean {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;
  if ((p.visibility ?? 1) < min) return false;
  // a landmark guessed outside the picture isn't one we can measure
  return p.x > -0.02 && p.x < 1.02 && p.y > -0.02 && p.y < 1.02;
}

interface V {
  x: number;
  y: number;
}

/** Normalized landmark to proportional pixel space (height = 1, width = aspect). */
export function px(p: Pt, aspect: number): V {
  return { x: p.x * aspect, y: p.y };
}

export function dist(a: V, b: V): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Angle ABC at B, in degrees, 0..180. */
export function angleAt(a: V, b: V, c: V): number {
  const ux = a.x - b.x;
  const uy = a.y - b.y;
  const vx = c.x - b.x;
  const vy = c.y - b.y;
  const n = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  if (n === 0) return NaN;
  const cos = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / n));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** Angle of the segment from → to away from straight up, in degrees: 0 = to is directly above. */
export function fromVertical(from: V, to: V): number {
  return angleAt({ x: from.x, y: from.y - 1 }, from, to);
}

/** Angle of the segment away from horizontal, 0..90. */
export function fromHorizontal(a: V, b: V): number {
  const d = Math.abs((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
  return d > 90 ? 180 - d : d;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

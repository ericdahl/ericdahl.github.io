// Hand geometry from MediaPipe's 21 landmarks: where the palm is, how pinched, whether a fist.
// Landmarks are normalized to the video frame (x right, y down, 0..1).

export interface Point {
  x: number;
  y: number;
}

export const WRIST = 0;
export const THUMB_TIP = 4;
export const INDEX_MCP = 5;
export const INDEX_TIP = 8;
export const MIDDLE_MCP = 9;
export const MIDDLE_TIP = 12;
export const RING_TIP = 16;
export const PINKY_MCP = 17;
export const PINKY_TIP = 20;
export const FINGERTIPS = [THUMB_TIP, INDEX_TIP, MIDDLE_TIP, RING_TIP, PINKY_TIP];

/** Bones to draw, as pairs of landmark indices. */
export const BONES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

/** Distance in a frame whose width is `aspect` times its height (so x and y are in the same units). */
export function dist(a: Point, b: Point, aspect = 1): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}

/** Middle of the palm: steady while the fingers pinch or curl. */
export function palmCenter(lm: Point[]): Point {
  const ids = [WRIST, INDEX_MCP, MIDDLE_MCP, PINKY_MCP];
  return { x: ids.reduce((s, i) => s + lm[i].x, 0) / ids.length, y: ids.reduce((s, i) => s + lm[i].y, 0) / ids.length };
}

/** Wrist to middle knuckle: a measure of the hand's size that doesn't change with its pose. */
export function handSize(lm: Point[], aspect = 1): number {
  return dist(lm[WRIST], lm[MIDDLE_MCP], aspect) || 1e-6;
}

/** 0 = thumb and index far apart, 1 = touching. */
export function pinchAmount(lm: Point[], aspect = 1, closed = 0.25, open = 0.9): number {
  const r = dist(lm[THUMB_TIP], lm[INDEX_TIP], aspect) / handSize(lm, aspect);
  return Math.min(1, Math.max(0, (open - r) / (open - closed)));
}

/**
 * How far the four fingertips reach from the wrist, relative to hand size. About 1.9 for an
 * open hand, around 1 for a fist.
 */
export function reach(lm: Point[], aspect = 1): number {
  const tips = [INDEX_TIP, MIDDLE_TIP, RING_TIP, PINKY_TIP];
  const size = handSize(lm, aspect);
  return tips.reduce((s, t) => s + dist(lm[t], lm[WRIST], aspect), 0) / tips.length / size;
}

/** Fist detection with hysteresis, so a half-closed hand doesn't stutter. */
export class FistDetector {
  closed = false;
  constructor(
    public enter = 1.3,
    public exit = 1.5,
  ) {}

  update(lm: Point[], aspect = 1): boolean {
    const r = reach(lm, aspect);
    this.closed = this.closed ? r < this.exit : r < this.enter;
    return this.closed;
  }

  reset(): void {
    this.closed = false;
  }
}

export interface Roles {
  pitch: number | null;
  volume: number | null;
}

/**
 * Which hand does what, from where each appears on the (mirrored) screen, x 0..1 left to
 * right. Like a real theremin, the hand on the right plays pitch and the left one volume;
 * `leftHanded` swaps them. With one hand, its side of the screen decides.
 */
export function assignRoles(screenX: number[], leftHanded = false): Roles {
  const roles: Roles = { pitch: null, volume: null };
  if (screenX.length === 0) return roles;
  const pitchOnRight = !leftHanded;
  if (screenX.length === 1) {
    const onRight = screenX[0] >= 0.5;
    if (onRight === pitchOnRight) roles.pitch = 0;
    else roles.volume = 0;
    return roles;
  }
  // Two (or more): the outermost pair, rightmost and leftmost.
  let left = 0;
  let right = 0;
  screenX.forEach((x, i) => {
    if (x < screenX[left]) left = i;
    if (x >= screenX[right]) right = i;
  });
  if (left === right) right = left === 0 ? 1 : 0;
  roles.pitch = pitchOnRight ? right : left;
  roles.volume = pitchOnRight ? left : right;
  return roles;
}

/**
 * Maps normalized video coordinates to canvas pixels when the video is drawn like CSS
 * `object-fit: cover` (scaled to fill, centred, cropped), optionally mirrored.
 */
export function coverTransform(videoW: number, videoH: number, canvasW: number, canvasH: number, mirror = true) {
  const scale = Math.max(canvasW / videoW, canvasH / videoH);
  const w = videoW * scale;
  const h = videoH * scale;
  const ox = (canvasW - w) / 2;
  const oy = (canvasH - h) / 2;
  return {
    scale,
    w,
    h,
    ox,
    oy,
    map(p: Point): Point {
      const x = ox + p.x * w;
      return { x: mirror ? canvasW - x : x, y: oy + p.y * h };
    },
  };
}

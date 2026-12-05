import { type Vec3, add, addScaled, dot, len, scale, sub, v3 } from './vec';

// Four kinds of target:
// - board: a ringed boss on a stand
// - swing: a boss hanging from a frame, swinging side to side
// - slide: a boss running back and forth along a rail
// - bell: a small brass bell hanging from a frame; hit it anywhere

export type TargetKind = 'board' | 'swing' | 'slide' | 'bell';

export interface Target {
  id: number;
  station: number;
  kind: TargetKind;
  /** Board centre, swing or bell pivot, or the middle of a slide rail. */
  anchor: Vec3;
  /** Face direction: horizontal, toward the station. */
  normal: Vec3;
  /** Horizontal, at right angles to the face: the direction things swing and slide. */
  side: Vec3;
  radius: number;
  /** Swing angle (radians), or slide half-length (metres). */
  amp: number;
  freq: number;
  phase: number;
  /** Length of the rope for hanging targets. */
  rope: number;
  hit: boolean;
}

export const RINGS = [
  { name: 'gold', points: 10, time: 4 },
  { name: 'red', points: 8, time: 3 },
  { name: 'blue', points: 6, time: 2 },
  { name: 'black', points: 4, time: 1 },
  { name: 'white', points: 2, time: 0.5 },
] as const;
export const BELL = { points: 15, time: 3 };

export const moving = (t: Target): boolean => t.kind === 'swing' || t.kind === 'slide';

/** Angle of a hanging target's rope from vertical. */
export function swingAngle(t: Target, time: number): number {
  if (t.kind === 'swing') return t.amp * Math.sin(t.freq * time + t.phase);
  if (t.kind === 'bell') return 0.1 * Math.sin(1.4 * time + t.phase);
  return 0;
}

/** Where a target's centre is at a moment in time. */
export function targetCenter(t: Target, time: number): Vec3 {
  switch (t.kind) {
    case 'board':
      return t.anchor;
    case 'slide':
      return addScaled(t.anchor, t.side, t.amp * Math.sin(t.freq * time + t.phase));
    default: {
      const a = swingAngle(t, time);
      return add(addScaled(t.anchor, t.side, Math.sin(a) * t.rope), v3(0, -Math.cos(a) * t.rope, 0));
    }
  }
}

/** Velocity of a target's centre (for leading moving targets). */
export function targetVelocity(t: Target, time: number): Vec3 {
  const e = 1e-3;
  return scale(sub(targetCenter(t, time + e), targetCenter(t, time - e)), 1 / (2 * e));
}

export interface TargetHit {
  /** Fraction along the segment. */
  s: number;
  point: Vec3;
  /** 0..4 ring index (0 = gold), or -1 for a bell or the back of a boss. */
  ring: number;
  front: boolean;
  /** Offset from the target centre, for keeping stuck arrows on moving targets. */
  offset: Vec3;
}

/** Tests a segment of an arrow's flight against a target at a moment in time. */
export function hitTarget(t: Target, p0: Vec3, p1: Vec3, time: number): TargetHit | null {
  const c = targetCenter(t, time);
  const d = sub(p1, p0);
  if (t.kind === 'bell') {
    // Segment against sphere.
    const f = sub(p0, c);
    const a = dot(d, d);
    const b = dot(f, d);
    const cc = dot(f, f) - t.radius * t.radius;
    const disc = b * b - a * cc;
    if (disc < 0) return null;
    const s = (-b - Math.sqrt(disc)) / a;
    if (s < 0 || s > 1) return null;
    const point = addScaled(p0, d, s);
    return { s, point, ring: -1, front: true, offset: sub(point, c) };
  }
  const denom = dot(d, t.normal);
  if (Math.abs(denom) < 1e-9) return null;
  const s = dot(sub(c, p0), t.normal) / denom;
  if (s < 0 || s > 1) return null;
  const point = addScaled(p0, d, s);
  const r = len(sub(point, c)) / t.radius;
  if (r > 1) return null;
  const front = denom < 0;
  return { s, point, ring: front ? Math.min(4, Math.floor(r * 5)) : -1, front, offset: sub(point, c) };
}

/** Points for a hit: ring value, more for distance, more for moving targets, times the streak. */
export function scoreHit(t: Target, ring: number, distance: number, streak: number): { points: number; time: number } {
  const base = t.kind === 'bell' ? BELL.points : ring >= 0 ? RINGS[ring].points : 0;
  const time = t.kind === 'bell' ? BELL.time : ring >= 0 ? RINGS[ring].time : 0;
  const far = 1 + Math.max(0, distance - 12) / 20;
  const move = moving(t) ? 1.5 : 1;
  const mult = 1 + 0.1 * Math.min(streak, 10);
  return { points: Math.round(base * far * move * mult), time };
}

/** Ground positions of the posts holding a target up (frames, rails, stand), for collision and drawing. */
export function supportPosts(t: Target): { x: number; z: number }[] {
  const at = (k: number) => ({ x: t.anchor.x + t.side.x * k, z: t.anchor.z + t.side.z * k });
  switch (t.kind) {
    case 'board':
      return [at(0)];
    case 'slide':
      return [at(-(t.amp + 0.8)), at(t.amp + 0.8)];
    case 'swing':
      return [at(-(Math.sin(t.amp) * t.rope + 1)), at(Math.sin(t.amp) * t.rope + 1)];
    case 'bell':
      return [at(-0.8), at(0.8)];
  }
}

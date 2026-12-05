import type { ExerciseId } from './exercises';
import type { Pt } from './geometry';

/**
 * A synthetic person: joint angles in, 33 MediaPipe-style landmarks out. It drives the demo and
 * the tests, so both run the real counter on poses with known angles.
 *
 * Body space is metres: x to the person's left, y up, z forward. Each limb segment points along
 * a direction given as [pitch, abduction] in degrees: pitch swings it forward from hanging
 * straight down (90 = straight ahead, 180 = overhead), abduction swings it out sideways.
 */

export type Dir = [pitch: number, abd: number];

export interface BodyPose {
  /** Forward lean of the torso from upright, degrees. */
  torso: number;
  /** [left, right] limb segment directions. */
  upperArm: [Dir, Dir];
  foreArm: [Dir, Dir];
  thigh: [Dir, Dir];
  shin: [Dir, Dir];
}

export interface View {
  /** 0 = facing the camera, 90 = side-on facing image right. */
  yaw: number;
  width: number;
  height: number;
  /** Pixels per metre. */
  scale: number;
  /** Where the body's centre and the floor are, in pixels. */
  cx: number;
  floorY: number;
  /** The side nearer the camera, and the visibility of the far side's landmarks. */
  near: 'left' | 'right';
  farVisibility: number;
}

export const SIDE_VIEW: View = { yaw: 80, width: 640, height: 480, scale: 210, cx: 300, floorY: 455, near: 'left', farVisibility: 0.8 };
export const FRONT_VIEW: View = { yaw: 0, width: 480, height: 640, scale: 270, cx: 240, floorY: 610, near: 'left', farVisibility: 0.99 };

const DOWN: Dir = [0, 0];
export const STANDING: BodyPose = { torso: 0, upperArm: [DOWN, DOWN], foreArm: [DOWN, DOWN], thigh: [DOWN, DOWN], shin: [DOWN, DOWN] };

const LEN = { hipHalf: 0.1, shoulderHalf: 0.19, torso: 0.52, neck: 0.12, upperArm: 0.3, foreArm: 0.27, thigh: 0.45, shin: 0.43, foot: 0.2 };

type V3 = [number, number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Unit vector for a limb direction on side s (+1 left, -1 right). */
function dir([pitch, abd]: Dir, s: number): V3 {
  const p = rad(pitch);
  const a = rad(abd);
  return [s * Math.cos(p) * Math.sin(a), -Math.cos(p) * Math.cos(a), Math.sin(p)];
}

/** 33 landmarks for a pose seen from a view. */
export function synthLandmarks(pose: BodyPose, view: View = SIDE_VIEW): Pt[] {
  const pts: V3[] = Array.from({ length: 33 }, () => [0, 0, 0] as V3);
  const t = rad(pose.torso);
  const up: V3 = [0, Math.cos(t), Math.sin(t)];
  const fwd: V3 = [0, -Math.sin(t), Math.cos(t)];
  const pelvis: V3 = [0, 1, 0];
  const neck = add(pelvis, up, LEN.torso);
  const sides: [number, number][] = [[1, 0], [-1, 1]]; // [sign, array index]: left, right
  for (const [s, i] of sides) {
    const hip = add(pelvis, [s * LEN.hipHalf, 0, 0]);
    const knee = add(hip, dir(pose.thigh[i], s), LEN.thigh);
    const ankle = add(knee, dir(pose.shin[i], s), LEN.shin);
    const shoulder = add(neck, [s * LEN.shoulderHalf, 0, 0]);
    const elbow = add(shoulder, dir(pose.upperArm[i], s), LEN.upperArm);
    const fa = dir(pose.foreArm[i], s);
    const wrist = add(elbow, fa, LEN.foreArm);
    const L = i === 0;
    pts[L ? 23 : 24] = hip;
    pts[L ? 25 : 26] = knee;
    pts[L ? 27 : 28] = ankle;
    pts[L ? 29 : 30] = add(ankle, [0, -0.05, -0.05]);
    pts[L ? 31 : 32] = add(ankle, [0, -0.06, LEN.foot * 0.75]);
    pts[L ? 11 : 12] = shoulder;
    pts[L ? 13 : 14] = elbow;
    pts[L ? 15 : 16] = wrist;
    pts[L ? 17 : 18] = add(wrist, fa, 0.07);
    pts[L ? 19 : 20] = add(add(wrist, fa, 0.08), [s * 0.02, 0, 0]);
    pts[L ? 21 : 22] = add(add(wrist, fa, 0.04), [-s * 0.02, 0, 0.02]);
  }
  const head = add(neck, up, LEN.neck);
  const nose = add(head, fwd, 0.1);
  pts[0] = nose;
  for (const [s, eye, inner, outer, ear, mouth] of [[1, 2, 1, 3, 7, 9], [-1, 5, 4, 6, 8, 10]]) {
    pts[eye] = add(add(nose, up, 0.035), [s * 0.033, 0, -0.01]);
    pts[inner] = add(pts[eye], [-s * 0.012, 0, 0]);
    pts[outer] = add(pts[eye], [s * 0.012, 0, -0.005]);
    pts[ear] = add(add(head, up, 0.02), [s * 0.075, 0, -0.03]);
    pts[mouth] = add(add(nose, up, -0.04), [s * 0.025, 0, -0.01]);
  }

  // stand the figure on the floor: its lowest point at y = 0
  const floor = Math.min(...pts.map((p) => p[1]));
  const yaw = rad(view.yaw);
  return pts.map(([x, y, z], i) => {
    const ix = x * Math.cos(yaw) + z * Math.sin(yaw);
    const depth = -x * Math.sin(yaw) + z * Math.cos(yaw);
    const left = isLeft(i);
    const far = left == null ? false : left !== (view.near === 'left');
    return {
      x: (view.cx + ix * view.scale) / view.width,
      y: (view.floorY - (y - floor) * view.scale) / view.height,
      z: -depth,
      visibility: far && view.yaw > 30 ? view.farVisibility : 0.99,
    };
  });
}

/** Left-side landmarks have odd indices from 1 (eyes onward), right even; the nose neither. */
function isLeft(i: number): boolean | null {
  if (i === 0) return null;
  if (i <= 10) return [1, 2, 3, 7, 9].includes(i);
  return i % 2 === 1;
}

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const both = (d: Dir): [Dir, Dir] => [d, [d[0], d[1]]];

/**
 * The pose `p` of the way through a rep (0 = rest, 1 = bottom/top) of an exercise, with the
 * view to watch it from. `opts` bends the form the way form checks look for.
 */
export function exercisePose(id: ExerciseId, p: number, opts: { bad?: boolean } = {}): { pose: BodyPose; view: View } {
  switch (id) {
    case 'squat': {
      const thigh = lerp(0, 85, p);
      const shin = lerp(-5, -25, p);
      const lean = lerp(10, opts.bad ? 75 : 45, p);
      const arm = lerp(15, 80, p);
      return {
        pose: { torso: lean, upperArm: both([arm, 5]), foreArm: both([arm, 5]), thigh: both([thigh, 4]), shin: both([shin, 4]) },
        view: SIDE_VIEW,
      };
    }
    case 'pushup': {
      const lean = lerp(69, 80, p); // hands and toes on the floor at the top
      const sag = opts.bad ? lerp(10, 45, Math.min(1, p * 2)) : 0;
      const upper = lerp(0, -75, p);
      const fore = lerp(0, 15, p);
      return {
        pose: { torso: lean, upperArm: both([upper, 3]), foreArm: both([fore, 3]), thigh: both([-lean + sag, 3]), shin: both([-lean + sag, 3]) },
        view: { ...SIDE_VIEW, scale: 190, cx: 330 },
      };
    }
    case 'jack': {
      const arm = lerp(15, 165, p);
      const leg = opts.bad ? 3 : lerp(3, 18, p);
      return {
        pose: { torso: 0, upperArm: both([0, arm]), foreArm: both([0, arm + 5 * p]), thigh: both([0, leg]), shin: both([0, leg]) },
        view: FRONT_VIEW,
      };
    }
    case 'lunge': {
      const lean = opts.bad ? lerp(5, 45, p) : 5;
      return {
        pose: {
          torso: lean,
          upperArm: both([5, 3]),
          foreArm: both([10, 3]),
          thigh: [[lerp(10, 85, p), 3], [lerp(-15, -20, p), 3]],
          shin: [[lerp(0, -5, p), 3], [lerp(-20, -105, p), 3]],
        },
        view: SIDE_VIEW,
      };
    }
    case 'curl': {
      const upper = opts.bad ? lerp(0, 55, p) : 0;
      const fore = upper + lerp(10, 140, p);
      return {
        pose: { torso: 0, upperArm: both([upper, 4]), foreArm: both([fore, 4]), thigh: both([0, 4]), shin: both([0, 4]) },
        view: SIDE_VIEW,
      };
    }
    case 'press': {
      const upperL = lerp(40, 170, p);
      const upperR = opts.bad ? lerp(40, 170, p ** 3) : upperL;
      return {
        pose: {
          torso: 0,
          upperArm: [[10, upperL], [10, upperR]],
          foreArm: [[5, lerp(170, 178, p)], [5, lerp(170, 178, p)]],
          thigh: both([0, 5]),
          shin: both([0, 5]),
        },
        view: FRONT_VIEW,
      };
    }
  }
}

/** Small deterministic pseudo-random numbers, for repeatable noise. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** Jitter every landmark by up to ±amount (normalized units). */
export function jitter(lm: Pt[], amount: number, rand: () => number): Pt[] {
  return lm.map((p) => ({ ...p, x: p.x + (rand() * 2 - 1) * amount, y: p.y + (rand() * 2 - 1) * amount }));
}

export interface SeqFrame {
  t: number;
  landmarks: Pt[];
  aspect: number;
}

/**
 * Frames of reps at 30 fps. Each entry of `depths` is one rep going that far (1 = full depth,
 * ~0.5 = a half rep). Starts and ends with a short pause at rest.
 */
export function repSequence(id: ExerciseId, depths: number[], opts: { repMs?: number; pauseMs?: number; noise?: number; seed?: number; bad?: boolean[]; fps?: number; view?: View } = {}): SeqFrame[] {
  const fps = opts.fps ?? 30;
  const repMs = opts.repMs ?? 2000;
  const pauseMs = opts.pauseMs ?? 600;
  const rand = rng(opts.seed ?? 7);
  const frames: SeqFrame[] = [];
  const dt = 1000 / fps;
  let t = 0;
  const push = (p: number, bad = false) => {
    const { pose, view: v } = exercisePose(id, p, { bad });
    const view = opts.view ?? v;
    let lm = synthLandmarks(pose, view);
    if (opts.noise) lm = jitter(lm, opts.noise, rand);
    frames.push({ t, landmarks: lm, aspect: view.width / view.height });
    t += dt;
  };
  for (let x = 0; x < pauseMs; x += dt) push(0);
  depths.forEach((d, i) => {
    for (let x = 0; x < repMs; x += dt) {
      // smooth down-and-up: 0 → d → 0
      const phase = x / repMs;
      push(d * (0.5 - 0.5 * Math.cos(phase * 2 * Math.PI)), opts.bad?.[i]);
    }
    for (let x = 0; x < pauseMs / 2; x += dt) push(0);
  });
  for (let x = 0; x < pauseMs; x += dt) push(0);
  return frames;
}

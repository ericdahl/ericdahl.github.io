import { angleAt, dist, fromHorizontal, fromVertical, idx, px, type Joint, type Landmarks, type Side } from './geometry';

/**
 * Each exercise is data: one measurement to follow through the rep, the values that mean
 * "at rest" and "at the bottom/top" (far enough apart to give hysteresis), and some form checks.
 * One shared state machine (counter.ts) runs them all.
 */

export type ExerciseId = 'squat' | 'pushup' | 'jack' | 'lunge' | 'curl' | 'press';

/** Something measured on one side of the body (or across both, for `spread`). */
export type Metric =
  /** Joint angle at b, degrees. */
  | { kind: 'angle'; a: Joint; b: Joint; c: Joint }
  /** How far the segment from → to tilts away from straight up, degrees. */
  | { kind: 'lean'; from: Joint; to: Joint }
  /** How far the segment tilts away from horizontal, 0..90 degrees. */
  | { kind: 'tilt'; from: Joint; to: Joint }
  /** Height of `top` above `base`, in units of the shoulder–hip (torso) length. */
  | { kind: 'rise'; top: Joint; base: Joint }
  /** Left–right distance between a joint pair, relative to the same for `ref`. Uses both sides. */
  | { kind: 'spread'; joint: Joint; ref: Joint };

/**
 * Which side to measure:
 *  - `visible`: the side the camera sees better (side-on exercises)
 *  - `mean` / `min` / `max`: both sides, combined
 *  - `diff`: the difference between the sides (for evenness checks)
 */
export type Combine = 'visible' | 'mean' | 'min' | 'max' | 'diff';

/** A value range: ok when min ≤ v ≤ max. */
export interface Range {
  min?: number;
  max?: number;
}

export interface FormCheck {
  id: string;
  /** Shown on screen and spoken. */
  cue: string;
  /** Short label for history and export. */
  label: string;
  metric: Metric;
  combine: Combine;
  ok: Range;
  /**
   * `hold`: the rep is flagged if the value is outside `ok` for `frames` frames in a row during it.
   * `reach`: the rep is flagged if the value is never inside `ok` during it.
   */
  mode: 'hold' | 'reach';
  frames?: number;
}

export interface Exercise {
  id: ExerciseId;
  name: string;
  /** Singular, for "1 squat". */
  one: string;
  metric: Metric;
  combine: Combine;
  /** Values at rest and at the far end of the rep; the peak may be above or below rest. */
  rest: number;
  peak: number;
  /** Past this (on the way to `peak`) but back to rest without reaching it: a half rep. */
  partial: number;
  /** Shown and spoken after a half rep. */
  partialCue: string;
  /** Shown until the starting position is seen. */
  startCue: string;
  /** Reps quicker than this are glitches, not reps. */
  minRepMs: number;
  form: FormCheck[];
  /** Frames outside this aren't counted at all (e.g. standing up during push-ups). */
  position?: { metric: Metric; combine: Combine; ok: Range; cue: string };
  camera: 'side' | 'front';
  /** Where to put the phone, for the setup screen and the README. */
  cameraTip: string;
  /** Unit of the measurement, for the on-screen readout. */
  unit: '°' | '×';
}

export const EXERCISES: readonly Exercise[] = [
  {
    id: 'squat',
    name: 'Squats',
    one: 'squat',
    metric: { kind: 'angle', a: 'hip', b: 'knee', c: 'ankle' },
    combine: 'visible',
    rest: 160,
    peak: 100,
    partial: 140,
    partialCue: 'Go lower',
    startCue: 'Stand tall to start',
    minRepMs: 600,
    form: [
      {
        id: 'chest',
        cue: 'Keep your chest up',
        label: 'leaning forward',
        metric: { kind: 'lean', from: 'hip', to: 'shoulder' },
        combine: 'visible',
        ok: { max: 55 },
        mode: 'hold',
        frames: 4,
      },
    ],
    camera: 'side',
    cameraTip: 'Side-on to the camera, about 2.5 m away, phone at hip height. Head to feet in view.',
    unit: '°',
  },
  {
    id: 'pushup',
    name: 'Push-ups',
    one: 'push-up',
    metric: { kind: 'angle', a: 'shoulder', b: 'elbow', c: 'wrist' },
    combine: 'visible',
    rest: 155,
    peak: 95,
    partial: 135,
    partialCue: 'Go lower, chest to the floor',
    startCue: 'Arms straight to start',
    minRepMs: 500,
    form: [
      {
        id: 'back',
        cue: 'Keep your back straight',
        label: 'back not straight',
        metric: { kind: 'angle', a: 'shoulder', b: 'hip', c: 'ankle' },
        combine: 'visible',
        ok: { min: 150 },
        mode: 'hold',
        frames: 4,
      },
    ],
    position: { metric: { kind: 'tilt', from: 'shoulder', to: 'hip' }, combine: 'visible', ok: { max: 45 }, cue: 'Get into a plank, side-on' },
    camera: 'side',
    cameraTip: 'Side-on, phone on the floor about 2 m away. Shoulders, hips and feet in view.',
    unit: '°',
  },
  {
    id: 'jack',
    name: 'Jumping jacks',
    one: 'jumping jack',
    metric: { kind: 'angle', a: 'hip', b: 'shoulder', c: 'wrist' },
    combine: 'mean',
    rest: 50,
    peak: 135,
    partial: 90,
    partialCue: 'Arms all the way up',
    startCue: 'Arms down to start',
    minRepMs: 350,
    form: [
      {
        id: 'feet',
        cue: 'Jump your feet wider',
        label: 'feet not wide',
        metric: { kind: 'spread', joint: 'ankle', ref: 'shoulder' },
        combine: 'visible',
        ok: { min: 1.4 },
        mode: 'reach',
      },
    ],
    camera: 'front',
    cameraTip: 'Facing the camera, about 3 m away, with room above your head for your hands.',
    unit: '°',
  },
  {
    id: 'lunge',
    name: 'Lunges',
    one: 'lunge',
    metric: { kind: 'angle', a: 'hip', b: 'knee', c: 'ankle' },
    combine: 'min',
    rest: 155,
    peak: 110,
    partial: 140,
    partialCue: 'Drop your back knee lower',
    startCue: 'Stand tall to start',
    minRepMs: 600,
    form: [
      {
        id: 'torso',
        cue: 'Keep your torso upright',
        label: 'leaning forward',
        metric: { kind: 'lean', from: 'hip', to: 'shoulder' },
        combine: 'visible',
        ok: { max: 30 },
        mode: 'hold',
        frames: 4,
      },
    ],
    camera: 'side',
    cameraTip: 'Side-on, about 2.5 m away, phone at hip height. Both legs in view.',
    unit: '°',
  },
  {
    id: 'curl',
    name: 'Bicep curls',
    one: 'curl',
    metric: { kind: 'angle', a: 'shoulder', b: 'elbow', c: 'wrist' },
    combine: 'visible',
    rest: 140,
    peak: 60,
    partial: 110,
    partialCue: 'Curl all the way up',
    startCue: 'Arms straight down to start',
    minRepMs: 500,
    form: [
      {
        id: 'elbow',
        cue: 'Keep your elbow by your side',
        label: 'elbow swinging',
        metric: { kind: 'angle', a: 'hip', b: 'shoulder', c: 'elbow' },
        combine: 'visible',
        ok: { max: 35 },
        mode: 'hold',
        frames: 4,
      },
    ],
    camera: 'side',
    cameraTip: 'Side-on or at a slight angle, about 2 m away. The arm nearer the camera is counted.',
    unit: '°',
  },
  {
    id: 'press',
    name: 'Overhead press',
    one: 'press',
    metric: { kind: 'rise', top: 'wrist', base: 'shoulder' },
    combine: 'mean',
    rest: 0.35,
    peak: 0.9,
    partial: 0.6,
    partialCue: 'Press all the way up',
    startCue: 'Hands at your shoulders to start',
    minRepMs: 600,
    form: [
      {
        id: 'even',
        cue: 'Press both arms evenly',
        label: 'uneven arms',
        metric: { kind: 'rise', top: 'wrist', base: 'shoulder' },
        combine: 'diff',
        ok: { max: 0.35 },
        mode: 'hold',
        frames: 4,
      },
    ],
    camera: 'front',
    cameraTip: 'Facing the camera, about 2.5 m away, with room above your head. Hips to hands in view.',
    unit: '×',
  },
];

export function exercise(id: string): Exercise {
  return EXERCISES.find((e) => e.id === id) ?? EXERCISES[0];
}

export function inRange(v: number, r: Range): boolean {
  return (r.min == null || v >= r.min) && (r.max == null || v <= r.max);
}

/** Joints a metric reads on one side. */
export function metricJoints(m: Metric): Joint[] {
  switch (m.kind) {
    case 'angle':
      return [m.a, m.b, m.c];
    case 'lean':
    case 'tilt':
      return [m.from, m.to];
    case 'rise':
      // the torso length is the scale
      return [m.top, m.base, 'shoulder', 'hip'];
    case 'spread':
      return [m.joint, m.ref];
  }
}

/** Whether the metric reads both sides whatever `combine` says. */
export function bilateral(m: Metric): boolean {
  return m.kind === 'spread';
}

/** The metric measured on one side, or null if it can't be. */
export function measureSide(m: Metric, lm: Landmarks, side: Side, aspect: number): number | null {
  const p = (j: Joint) => px(lm[idx(j, side)], aspect);
  let v: number;
  switch (m.kind) {
    case 'angle':
      v = angleAt(p(m.a), p(m.b), p(m.c));
      break;
    case 'lean':
      v = fromVertical(p(m.from), p(m.to));
      break;
    case 'tilt':
      v = fromHorizontal(p(m.from), p(m.to));
      break;
    case 'rise': {
      const torso = dist(p('shoulder'), p('hip'));
      v = torso > 0 ? (p(m.base).y - p(m.top).y) / torso : NaN;
      break;
    }
    case 'spread': {
      const ref = dist(px(lm[idx(m.ref, 'left')], aspect), px(lm[idx(m.ref, 'right')], aspect));
      const d = dist(px(lm[idx(m.joint, 'left')], aspect), px(lm[idx(m.joint, 'right')], aspect));
      v = ref > 0 ? d / ref : NaN;
      break;
    }
  }
  return Number.isFinite(v) ? v : null;
}

/** Combine per-side values. `side` is the chosen side for `visible`. */
export function combineSides(combine: Combine, left: number | null, right: number | null, side: Side): number | null {
  if (combine === 'visible') return side === 'left' ? left : right;
  if (left == null || right == null) return null;
  switch (combine) {
    case 'mean':
      return (left + right) / 2;
    case 'min':
      return Math.min(left, right);
    case 'max':
      return Math.max(left, right);
    case 'diff':
      return Math.abs(left - right);
  }
}

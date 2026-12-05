// Comparing a spoken contour with the tone shapes. Contours are in Chao levels:
// 0 is the bottom of the speaker's range (Chao 1) and 1 the top (Chao 5).
import type { Shape, Target, Tone } from './pinyin';

export const N = 20;

/** A smooth curve through Chao digits, e.g. "214", as n levels in 0..1. */
export function chaoCurve(chao: string, n = N): number[] {
  const pts = [...chao].map((d) => (Number(d) - 1) / 4);
  if (pts.length === 1) pts.push(pts[0]);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * (pts.length - 1);
    const k = Math.min(pts.length - 2, Math.floor(x));
    const f = x - k;
    // Cosine easing between digits, so a 214 dips smoothly rather than in a V.
    const e = (1 - Math.cos(Math.PI * f)) / 2;
    out.push(pts[k] + (pts[k + 1] - pts[k]) * e);
  }
  return out;
}

/** Chao strings that count as a good attempt at each shape. Third tones are forgiving. */
const ACCEPT: Record<Exclude<Shape, 'neutral'>, string[]> = {
  high: ['55', '44'],
  rise: ['35', '3235', '24'],
  dip: ['214', '213', '212', '211', '21'],
  half3: ['21', '211', '212', '214'],
  fall: ['51', '52', '41'],
};

/** What each tone looks like when guessing which one was said. */
const GENERIC: Record<1 | 2 | 3 | 4, string[]> = {
  1: ['55'],
  2: ['35', '3235'],
  3: ['214', '211', '21'],
  4: ['51'],
};

export function accepted(target: Target): string[] {
  if (target.shape === 'neutral') return [target.chao, target.chao[0] + target.chao[0]];
  return ACCEPT[target.shape];
}

/** Relative duration of each shape, for drawing, humming and splitting syllables. */
export function weight(shape: Shape): number {
  return { high: 1, rise: 1, dip: 1.3, half3: 0.85, fall: 0.9, neutral: 0.55 }[shape];
}

function mean(v: number[]): number {
  return v.reduce((a, b) => a + b, 0) / v.length;
}

/** Dynamic time warping, mean absolute difference along the path, within a ±band window. */
export function dtw(a: number[], b: number[], band = 3): number {
  const n = a.length;
  const m = b.length;
  const INF = 1e9;
  const D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(INF));
  const L = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  D[0][0] = 0;
  for (let i = 1; i <= n; i++) {
    const c = Math.round((i * m) / n);
    for (let j = Math.max(1, c - band); j <= Math.min(m, c + band); j++) {
      const cost = Math.abs(a[i - 1] - b[j - 1]);
      let best = D[i - 1][j - 1];
      let len = L[i - 1][j - 1];
      if (D[i - 1][j] < best) {
        best = D[i - 1][j];
        len = L[i - 1][j];
      }
      if (D[i][j - 1] < best) {
        best = D[i][j - 1];
        len = L[i][j - 1];
      }
      D[i][j] = best + cost;
      L[i][j] = len + 1;
    }
  }
  return D[n][m] / L[n][m];
}

/**
 * How far a contour is from a template. Mostly shape (after removing the mean and allowing
 * the movement to be a bit smaller or bigger than the template's), plus how far apart their
 * average heights are, weighted by how much the speaker's range can be trusted.
 */
export function distance(x: number[], v: number[], levelWeight: number): number {
  const xm = mean(x);
  const vm = mean(v);
  const xc = x.map((p) => p - xm);
  const vc = v.map((p) => p - vm);
  let xx = 0;
  let xv = 0;
  for (let i = 0; i < xc.length; i++) {
    xx += xc[i] * xc[i];
    xv += xc[i] * vc[i];
  }
  const a = xx > 1e-6 ? Math.min(1.4, Math.max(0.75, xv / xx)) : 1;
  const shape = dtw(
    xc.map((p) => p * a),
    vc,
  );
  // Overall direction matters more than the details: compare the net movement too.
  const slope = Math.abs(x[x.length - 1] - x[0] - (v[v.length - 1] - v[0])) * 0.25;
  return shape + slope + levelWeight * Math.abs(xm - vm);
}

export interface SyllableScore {
  /** 0-100 */
  score: number;
  /** the tone the contour was closest to */
  heard: Tone;
  /** the target shape variant that matched best */
  best: string;
}

const SIGMA = 0.2;

export function toScore(d: number): number {
  return Math.round(100 * Math.exp(-((d / SIGMA) ** 2)));
}

/** Scores one syllable's contour (n levels) against its target and names the tone it sounded like. */
export function scoreSyllable(x: number[], target: Target, levelWeight: number): SyllableScore {
  const n = x.length;
  let bestTarget = Infinity;
  let bestChao = '';
  for (const chao of accepted(target)) {
    const d = distance(x, chaoCurve(chao, n), levelWeight);
    if (d < bestTarget) {
      bestTarget = d;
      bestChao = chao;
    }
  }
  let heard: Tone = target.said;
  let bestOther = Infinity;
  for (const t of [1, 2, 3, 4] as const) {
    if (t === target.said) continue;
    for (const chao of GENERIC[t]) {
      const d = distance(x, chaoCurve(chao, n), levelWeight);
      if (d < bestOther) {
        bestOther = d;
        // A neutral tone is short and loosely shaped, so another tone has to be clearly closer.
        if (d < bestTarget - (target.shape === 'neutral' ? 0.06 : 0)) heard = t;
      }
    }
  }
  let score = toScore(bestTarget);
  if (heard !== target.said) score = Math.min(score, 55);
  return { score, heard, best: bestChao };
}

/** A short tip for the weakest syllable, from how its contour differs from the target. */
export function hint(x: number[], target: Target, calibrated: boolean): string {
  const first = mean(x.slice(0, 4));
  const last = mean(x.slice(-4));
  const low = Math.min(...x);
  const avg = mean(x);
  switch (target.shape) {
    case 'high':
      if (Math.abs(last - first) > 0.25) return 'Hold it level, like singing one note.';
      if (calibrated && avg < 0.6) return 'Pitch it higher: near the top of your voice.';
      return 'Steady and high: hold one note.';
    case 'rise':
      if (last - first < 0.25) return 'Let it climb more, as if asking “what?”';
      if (calibrated && last < 0.65) return 'Finish higher.';
      return 'Start mid, rise to the top.';
    case 'dip':
      if (calibrated && low > 0.3) return 'Go lower in the middle, into a low murmur.';
      if (last - low < 0.15) return 'A low dip is fine in speech; on its own it can rise again at the end.';
      return 'Dip low, then let it come back up.';
    case 'half3':
      if (calibrated && avg > 0.45) return 'Keep it low: before another tone, a third tone stays down.';
      return 'Low and slightly falling, without the rise.';
    case 'fall':
      if (first - last < 0.4) return 'Start high and fall all the way, like a firm “No!”';
      if (calibrated && first < 0.6) return 'Start higher before falling.';
      return 'From the top, straight down.';
    default:
      return 'Neutral tones are short and light, following the tone before.';
  }
}

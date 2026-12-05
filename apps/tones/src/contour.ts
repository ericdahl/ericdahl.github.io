// From raw pitch frames to per-syllable contours: gate out noise, fix octave jumps, smooth,
// find the utterance, split it into syllables, trim and resample.
import { midi } from './range';
import type { PitchFrame } from './yin';

export interface Point {
  t: number;
  /** MIDI pitch, or NaN when unvoiced */
  m: number;
  db: number;
}

export const MIN_CONF = 0.72;
/** frames quieter than the loudest by more than this are treated as background */
const DYNAMIC_DB = 30;
const FLOOR_DB = -60;
const MIN_RUN = 4;

/** Is one frame worth drawing live? `peak` is the loudest frame so far. */
export function voicedLive(f: PitchFrame, peak: number): boolean {
  return f.f0 > 0 && f.conf >= MIN_CONF && f.db >= Math.max(FLOOR_DB, peak - DYNAMIC_DB);
}

function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  const n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}

/** Voiced runs as [start, end) index pairs. */
export function runs(points: Point[]): [number, number][] {
  const out: [number, number][] = [];
  let s = -1;
  points.forEach((p, i) => {
    const v = !Number.isNaN(p.m);
    if (v && s < 0) s = i;
    if (!v && s >= 0) {
      out.push([s, i]);
      s = -1;
    }
  });
  if (s >= 0) out.push([s, points.length]);
  return out;
}

/** Gating, octave correction, median smoothing and gap filling over a whole recording. */
export function clean(frames: PitchFrame[]): Point[] {
  if (!frames.length) return [];
  const peak = Math.max(...frames.map((f) => f.db));
  const pts: Point[] = frames.map((f) => ({ t: f.t, db: f.db, m: voicedLive(f, peak) ? midi(f.f0) : NaN }));
  const voiced = pts.filter((p) => !Number.isNaN(p.m)).map((p) => p.m);
  if (!voiced.length) return pts;

  // Octave errors: YIN occasionally locks onto twice or half the period for a few frames.
  // Within a run of voicing, pitch glides, so compare each frame with its neighbours.
  for (const [s, e] of runs(pts)) {
    const src = pts.slice(s, e).map((p) => p.m);
    src.forEach((m, i) => {
      const local = median(src.slice(Math.max(0, i - 12), Math.min(src.length, i + 13)));
      if (m - local > 8) pts[s + i].m = m - 12;
      else if (local - m > 8) pts[s + i].m = m + 12;
    });
  }
  // Drop isolated blips; they are usually noise or a consonant burst.
  for (const [s, e] of runs(pts)) if (e - s < MIN_RUN) for (let i = s; i < e; i++) pts[i].m = NaN;
  // Fill dropouts of up to 3 frames inside a run (creaky voice at the bottom of a third tone).
  const r = runs(pts);
  for (let k = 1; k < r.length; k++) {
    const a = r[k - 1][1] - 1;
    const b = r[k][0];
    if (b - a - 1 <= 3) {
      for (let i = a + 1; i < b; i++) pts[i].m = pts[a].m + ((pts[b].m - pts[a].m) * (i - a)) / (b - a);
    }
  }
  // 5-point median filter within runs, then a light 3-point average.
  for (const [s, e] of runs(pts)) {
    const src = pts.slice(s, e).map((p) => p.m);
    const med5 = src.map((_, i) => median(src.slice(Math.max(0, i - 2), Math.min(src.length, i + 3))));
    med5.forEach((_, i) => {
      const w = med5.slice(Math.max(0, i - 1), Math.min(med5.length, i + 2));
      pts[s + i].m = w.reduce((a, b) => a + b, 0) / w.length;
    });
  }
  return pts;
}

/**
 * The span of the spoken utterance: voiced runs merged across gaps shorter than `maxGap`
 * seconds (unvoiced consonants, short pauses), keeping the cluster with the most voicing.
 */
export function utterance(points: Point[], maxGap = 0.3): [number, number] | null {
  const r = runs(points);
  if (!r.length) return null;
  const clusters: { s: number; e: number; n: number }[] = [];
  for (const [s, e] of r) {
    const last = clusters[clusters.length - 1];
    if (last && points[s].t - points[last.e - 1].t <= maxGap) {
      last.e = e;
      last.n += e - s;
    } else clusters.push({ s, e, n: e - s });
  }
  const best = clusters.reduce((a, b) => (b.n > a.n ? b : a));
  return [best.s, best.e];
}

/**
 * Splits [start, end) into syllables with the given relative durations. Each boundary
 * starts at its expected place and moves to a nearby unvoiced gap or dip in loudness.
 */
export function segment(points: Point[], start: number, end: number, weights: number[]): [number, number][] {
  const n = weights.length;
  if (n === 1) return [[start, end]];
  const total = weights.reduce((a, b) => a + b, 0);
  const len = end - start;
  // Smoothed loudness for finding dips.
  const db = points.map((_, i) => {
    let s = 0;
    let c = 0;
    for (let k = Math.max(0, i - 2); k <= Math.min(points.length - 1, i + 2); k++, c++) s += points[k].db;
    return s / c;
  });
  const bounds: number[] = [start];
  let acc = 0;
  for (let k = 0; k < n - 1; k++) {
    acc += weights[k];
    const expected = start + (len * acc) / total;
    const slot = (len * Math.min(weights[k], weights[k + 1])) / total;
    const lo = Math.max(bounds[k] + 3, Math.round(expected - slot * 0.6));
    const hi = Math.min(end - 3 * (n - 1 - k), Math.round(expected + slot * 0.6));
    let best = Math.round(expected);
    let bestCost = Infinity;
    const top = Math.max(...db.slice(Math.max(start, lo - 10), Math.min(end, hi + 10)));
    for (let j = lo; j <= hi; j++) {
      const unvoiced = Number.isNaN(points[j]?.m);
      const dip = Math.min(1.5, Math.max(0, (top - db[j]) / 8));
      const cost = Math.abs(j - expected) / Math.max(1, slot) - (unvoiced ? 1.5 : 0) - dip;
      if (cost < bestCost) {
        bestCost = cost;
        best = j;
      }
    }
    // Inside a gap, put the boundary in its middle.
    if (Number.isNaN(points[best]?.m)) {
      let a = best;
      let b = best;
      while (a > start && Number.isNaN(points[a - 1].m)) a--;
      while (b < end - 1 && Number.isNaN(points[b + 1].m)) b++;
      best = Math.round((a + b) / 2);
    }
    bounds.push(Math.min(Math.max(best, bounds[k] + 2), end - 2));
  }
  bounds.push(end);
  return weights.map((_, k) => [bounds[k], bounds[k + 1]]);
}

/** Voiced points of one syllable. */
export function voicedIn(points: Point[], [s, e]: [number, number]): Point[] {
  return points.slice(s, e).filter((p) => !Number.isNaN(p.m));
}

/**
 * Resamples a syllable's pitch to n evenly spaced points, after trimming the first 12% and
 * last 6% where the consonant and the release bend the pitch. Null if there's too little voicing.
 */
export function resample(voiced: Point[], n = 20): number[] | null {
  if (voiced.length < 4) return null;
  const k = voiced.length;
  const a = Math.min(Math.floor(k * 0.12), k - 4);
  const b = Math.max(Math.ceil(k * 0.94), a + 4);
  const v = voiced.slice(a, b);
  const t0 = v[0].t;
  const t1 = v[v.length - 1].t;
  const out: number[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = t0 + ((t1 - t0) * i) / (n - 1);
    while (j < v.length - 2 && v[j + 1].t < t) j++;
    const p = v[j];
    const q = v[j + 1];
    const f = q.t > p.t ? Math.min(1, Math.max(0, (t - p.t) / (q.t - p.t))) : 0;
    out.push(p.m + (q.m - p.m) * f);
  }
  return out;
}

// Summaries of the attempt history for the progress page.
import { pairKey } from './content';
import type { Tone } from './pinyin';
import type { Attempt } from './store';

export interface ToneStat {
  tone: Tone;
  /** syllables attempted */
  n: number;
  /** average of the last 30 syllables with this tone, or null */
  recent: number | null;
  /** daily averages, oldest first */
  days: { day: string; avg: number; n: number }[];
}

export function dayOf(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

/** Per-tone stats, counting each syllable under the tone it is said with. */
export function toneStats(attempts: Attempt[]): ToneStat[] {
  return ([1, 2, 3, 4, 5] as Tone[]).map((tone) => {
    const hits: { t: number; s: number }[] = [];
    for (const a of attempts) a.said.forEach((s, i) => s === tone && hits.push({ t: a.t, s: a.scores[i] }));
    const byDay = new Map<string, number[]>();
    for (const h of hits) {
      const k = dayOf(h.t);
      byDay.set(k, [...(byDay.get(k) ?? []), h.s]);
    }
    const days = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, v]) => ({ day, avg: Math.round(avg(v)), n: v.length }));
    return { tone, n: hits.length, recent: hits.length ? Math.round(avg(hits.slice(-30).map((h) => h.s))) : null, days };
  });
}

export interface PairStat {
  key: string;
  a: Tone;
  b: Tone;
  n: number;
  /** average over the last 10 attempts */
  avg: number;
}

/** Two-syllable words by their written tone pair (so 你好 counts as 3 + 3). */
export function pairStats(attempts: Attempt[]): Map<string, PairStat> {
  const out = new Map<string, { a: Tone; b: Tone; scores: number[] }>();
  for (const x of attempts) {
    if (x.deck !== 'pairs' || x.tones.length !== 2) continue;
    const [a, b] = x.tones;
    const k = pairKey(a, b);
    const e = out.get(k) ?? { a, b, scores: [] };
    e.scores.push(x.score);
    out.set(k, e);
  }
  return new Map([...out].map(([key, e]) => [key, { key, a: e.a, b: e.b, n: e.scores.length, avg: Math.round(avg(e.scores.slice(-10))) }]));
}

/** The pair to work on: lowest recent average, preferring pairs tried at least twice. */
export function weakestPair(attempts: Attempt[]): PairStat | null {
  const all = [...pairStats(attempts).values()];
  const pool = all.some((p) => p.n >= 2) ? all.filter((p) => p.n >= 2) : all;
  if (!pool.length) return null;
  return pool.reduce((w, p) => (p.avg < w.avg ? p : w));
}

/** Distinct days with practice, most recent last. */
export function practiceDays(attempts: Attempt[]): string[] {
  return [...new Set(attempts.map((a) => dayOf(a.t)))].sort();
}

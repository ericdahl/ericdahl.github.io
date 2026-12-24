/** Small seeded generator (mulberry32). The state is one number, so it saves with the battle. */
export interface HasRng { rng: number }

export function next(h: HasRng): number {
  h.rng = (h.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(h.rng ^ (h.rng >>> 15), 1 | h.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const int = (h: HasRng, lo: number, hi: number) => lo + Math.floor(next(h) * (hi - lo + 1));
export const pick = <T>(h: HasRng, a: readonly T[]): T => a[Math.floor(next(h) * a.length)];
export const chance = (h: HasRng, pct: number) => next(h) * 100 < pct;

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}

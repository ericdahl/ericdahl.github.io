import type { Sky } from '../data/maps';

/** What stands behind the board: three cut-out layers, far to near, on a strip that wraps round. */
export const VW = 1024, VH = 256;
type Kind = 'hills' | 'peaks' | 'pines' | 'town' | 'sea' | 'arches' | 'cliffs' | 'clouds';
export const VISTA: Record<Sky, Kind> = {
  day: 'hills', dawn: 'hills', dusk: 'peaks', night: 'town', fog: 'pines', snow: 'peaks', storm: 'sea', indoor: 'arches', forge: 'cliffs', crypt: 'arches', ember: 'town', lamp: 'clouds',
};
/** Outdoor skies let cloud shadows cross the ground; some low places hold mist. */
export const CLOUDS: Partial<Record<Sky, number>> = { day: 0.26, dawn: 0.2, dusk: 0.18, snow: 0.2, storm: 0.3, night: 0.12, ember: 0.16 };
export const MIST: Partial<Record<Sky, number>> = { fog: 0.5, crypt: 0.4, storm: 0.22, snow: 0.18, dawn: 0.25, night: 0.14, forge: 0.2 };

const h1 = (n: number, s: number) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Smooth noise that repeats every `per` steps. */
const wave = (x: number, per: number, s: number) => { const i = Math.floor(x), f = x - i, e = f * f * (3 - 2 * f), a = h1(((i % per) + per) % per, s), b = h1((((i + 1) % per) + per) % per, s); return a + (b - a) * e; };
const ridge = (x: number, per: number, s: number, rough: number) => { let v = 0, a = 1, t = 0; for (let o = 0; o < 4; o++) { v += (1 - Math.abs(wave(x * 2 ** o, per * 2 ** o, s + o) * 2 - 1)) * a; t += a; a *= rough; } return v / t; };

const made = new Map<Kind, Uint8Array>();
/** Red, green and blue hold the three layers; alpha holds lit windows, fires and foam. Row 0 is the bottom. */
export function vista(sky: Sky): Uint8Array {
  const kind = VISTA[sky];
  const had = made.get(kind);
  if (had) return had;
  const d = new Uint8Array(VW * VH * 4);
  const top = (l: number, x: number): number => {
    const u = x / VW, s = l * 17 + kind.length * 5;
    const base = [0.62, 0.46, 0.3][l];
    switch (kind) {
      case 'hills': return base + wave(u * (5 + l), 5 + l, s) * 0.2 + wave(u * (17 + l * 6), 17 + l * 6, s) * 0.035;
      case 'peaks': return base - 0.06 + ridge(u * (6 + l * 2), 6 + l * 2, s, 0.5) * (0.36 - l * 0.07);
      case 'cliffs': { const v = ridge(u * (7 + l), 7 + l, s, 0.42); return base - 0.08 + (Math.floor(v * 7) / 7) * 0.3 + v * 0.05; }
      case 'pines': {
        let v = 0;
        for (const [n, q] of [[64 - l * 14, 0], [41 - l * 8, 7]]) { const i = Math.floor(u * n), step = Math.abs(u * n - i - 0.3 - h1(i, s + q + 2) * 0.4) * 2.1, hgt = h1(i, s + q) > 0.25 ? 0.05 + h1(i, s + q + 1) ** 2 * 0.2 : 0; v = Math.max(v, (1 - step + ((step * 5) % 1) * 0.12) * hgt); }
        return base + wave(u * 6, 6, s) * 0.09 + wave(u * 90, 90, s) * 0.012 + v;
      }
      case 'town': {
        const n = 26 + l * 6, i = Math.floor(u * n), f = u * n - i, t = h1(i, s), body = 0.08 + h1(i, s + 3) * 0.12;
        const spire = t > 0.86 ? Math.max(0, 1 - Math.abs(f - 0.5) * 3.2) * 0.3 : 0;
        return base - 0.04 + body + (t < 0.6 ? Math.max(0, 0.5 - Math.abs(f - 0.5)) * 0.16 : t < 0.86 ? (Math.floor(f * 6) % 2 ? 0.018 : 0) : spire);
      }
      case 'arches': { const n = 7 + l * 2, f = (u * n) % 1, a = Math.abs(f - 0.5) * 2; return a > 0.72 ? 2 : l === 2 ? 0.16 : 1 - Math.sqrt(Math.max(0, 0.52 - a * a)) * 0.62; }
      case 'sea': return l === 0 ? 0.5 + ridge(u * 5, 5, s, 0.5) * 0.12 : base - 0.02 + Math.abs(Math.sin(u * Math.PI * (22 + l * 14))) * 0.028 + wave(u * 9, 9, s) * 0.03;
      case 'clouds': { let v = 0; for (let o = 0; o < 3; o++) { const n = (9 + l * 3) * 2 ** o, f = (u * n) % 1, i = Math.floor(u * n); v = Math.max(v, Math.sqrt(Math.max(0, 0.25 - (f - 0.5) ** 2)) * (0.3 + h1(i, s + o) * 0.3) / (1 + o * 0.4)); } return base - 0.12 + v + wave(u * 5, 5, s) * 0.1; }
    }
  };
  for (let x = 0; x < VW; x++) {
    const t = [0, 1, 2].map((l) => top(l, x) * VH);
    for (let y = 0; y < VH; y++) {
      const k = (y * VW + x) * 4;
      for (let l = 0; l < 3; l++) d[k + l] = kind === 'arches' && l < 2 ? (y > t[l] || t[l] > VH ? 255 : 0) : Math.max(0, Math.min(255, (t[l] - y) * 255));
      if (kind === 'town') {
        const cx = Math.floor(x / 5), cy = Math.floor(y / 6);
        for (let l = 1; l < 3; l++) if (y < t[l] - 7 && y > t[l] - 34 && x % 5 < 2 && y % 6 < 3 && h1(cx + cy * 57, l) > 0.72 && (l === 2 || y > t[2] + 1)) d[k + 3] = 255;
      } else if (kind === 'sea') { if (Math.abs(t[1] - y) < 1 && y > t[2] || Math.abs(t[2] - y) < 1) d[k + 3] = 90; } else if (kind === 'cliffs') { const f = h1(Math.floor(x / 3), 5); if (f > 0.93 && Math.abs(y - t[1] + 2) < 2 && y > t[2]) d[k + 3] = 255; }
    }
  }
  made.set(kind, d);
  return d;
}

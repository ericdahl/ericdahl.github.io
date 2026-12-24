// Paints a whole place at once, a pixel at a time, so that no two tiles look alike.
import { bayer, fbm, hash, hex, mix, noise, ramp, makeCanvas, ctxOf, type Ramp } from './px';
import { M, T, type Place, type Mat } from '../world/map';

const PAL: Record<string, Partial<Record<keyof typeof M | 'rock' | 'edge', string>>> = {
  reed: { grass: '#7fa646', meadow: '#a3ad45', dirt: '#b08a55', sand: '#d3b678', mud: '#8a7350', water: '#3f93a0', shallow: '#6bb5a6', bed: '#a08a64', cobble: '#a59a82', flag: '#9c937e', plank: '#b58a54', crop: '#c2a848', moss: '#5f8f4a', rock: '#9a8468', rug: '#a5583e' },
  bell: { grass: '#6b8f4c', meadow: '#8b9a49', dirt: '#96774f', sand: '#bfa679', mud: '#74604a', water: '#3a7590', shallow: '#5f98a0', bed: '#8c7a5e', cobble: '#8f8a86', flag: '#a39a90', plank: '#94693f', crop: '#c9a245', moss: '#557a48', rock: '#8a8078', rug: '#7a3044' },
  mill: { grass: '#707d4c', meadow: '#87864a', dirt: '#7c6650', sand: '#9c8a6c', mud: '#5e5248', water: '#4b6470', shallow: '#697c7c', bed: '#75695a', cobble: '#77737c', flag: '#6d6a76', plank: '#7a5a42', crop: '#b19545', brick: '#8f5a4c', moss: '#5a6c48', rock: '#736c70', rug: '#5a3f58' },
  mill2: { grass: '#72994f', meadow: '#94a24c', dirt: '#96775a', sand: '#b9a47c', mud: '#6b5c4c', water: '#3f86a4', shallow: '#66aab0', bed: '#8a7c66', cobble: '#94909a', flag: '#85828e', plank: '#94693f', crop: '#cfae4c', brick: '#a5654f', moss: '#5f8850', rock: '#878088', rug: '#5a3f58' },
  quiet: { grass: '#858a94', meadow: '#7b808c', dirt: '#6f6d78', sand: '#a5a5ad', mud: '#5b5a68', water: '#56697e', shallow: '#74869a', bed: '#7e7c84', cobble: '#74757f', flag: '#6b6c79', plank: '#6d6870', snow: '#c3c8d2', crop: '#8a8a88', brick: '#70646c', moss: '#6d7a74', rock: '#666874', rug: '#565a70' },
  quiet2: { grass: '#5f9a5c', meadow: '#86ab55', dirt: '#8a7a62', sand: '#c2b48a', mud: '#6b6350', water: '#3b8fae', shallow: '#66b8b8', bed: '#8d8672', cobble: '#8b9088', flag: '#7f8782', plank: '#8a7358', snow: '#a8c48c', crop: '#c2b04c', brick: '#8a6a60', moss: '#4f8a56', rock: '#7c827e', rug: '#565a70' },
  sea: { grass: '#7fa85e', meadow: '#a8b45a', dirt: '#b59a6e', sand: '#e0c890', mud: '#a08a62', water: '#2f94ae', shallow: '#72c8c4', bed: '#c8b080', cobble: '#a8a4a0', flag: '#b0a89c', plank: '#a07850', crop: '#c9b45c', brick: '#b06a4c', moss: '#5f9a6a', rock: '#8a8a94', rug: '#3a6a80' },
  light: { grass: '#5c7086', meadow: '#6a7f94', dirt: '#56607a', sand: '#b0a888', mud: '#474f68', water: '#2f6f94', shallow: '#5aa2ba', bed: '#5e6880', cobble: '#5f6a84', flag: '#6d7a94', plank: '#b08a58', snow: '#a9bccd', crop: '#8b8f78', brick: '#5e6078', moss: '#4a7a80', rock: '#4f5a76', rug: '#4a4f7a' },
  weir: { grass: '#5c7086', meadow: '#6a7f94', dirt: '#56607a', sand: '#8a98ac', mud: '#474f68', water: '#2f6f94', shallow: '#5aa2ba', bed: '#5e6880', cobble: '#5f6a84', flag: '#6d7a94', plank: '#65708a', snow: '#a9bccd', crop: '#8b8f78', brick: '#5e6078', moss: '#4a7a80', rock: '#4f5a76', rug: '#4a4f7a' },
};
export const palette = (theme: string) => ({ ...PAL.bell, brick: '#8f5a4c', snow: '#c3c8d2', dark: '#1a1426', void: '#120e1c', stair: PAL[theme]?.flag, rail: PAL[theme]?.dirt, grate: '#4a4a58', fall: PAL[theme]?.water, ...PAL[theme] }) as Record<string, string>;

const HARD = new Set<Mat>([M.plank, M.flag, M.brick, M.stair, M.dark, M.void, M.rug, M.grate]);
const WET = new Set<Mat>([M.water, M.shallow, M.fall]);
const NAME = Object.fromEntries(Object.entries(M).map(([k, v]) => [v, k])) as Record<number, string>;

function tone(m: Mat, x: number, y: number, s: number, p: Place): number {
  const n = fbm(x / 26, y / 26, s), f = hash(x, y, s);
  switch (m) {
    case M.grass: { const c = fbm(x / 9, y / 7, s + 3); return 0.3 + n * 0.32 + (c > 0.6 ? 0.1 : 0) + (f > 0.93 ? 0.16 : f < 0.06 ? -0.16 : 0); }
    case M.moss: return 0.2 + n * 0.45 + (f > 0.9 ? 0.18 : 0);
    case M.meadow: return 0.28 + n * 0.26 + ((x + Math.floor(n * 9)) % 3 === 0 && f > 0.35 ? 0.2 : 0) - ((y % 5) === 0 ? 0.1 : 0);
    case M.dirt: case M.rail: return 0.36 + n * 0.28 + (f > 0.95 ? 0.2 : f < 0.05 ? -0.18 : 0);
    case M.sand: return 0.44 + n * 0.22 + (f > 0.96 ? 0.18 : 0) + Math.sin(y * 0.8 + n * 14) * 0.03;
    case M.mud: return 0.26 + n * 0.34 + (noise(x / 5, y / 4, s) > 0.66 ? 0.16 : 0);
    case M.bed: { const c = Math.min(Math.abs(noise(x / 7, y / 6, s) - 0.5), Math.abs(noise(x / 6, y / 8, s + 5) - 0.5)); return 0.4 + n * 0.24 - (c < 0.035 ? 0.26 : 0); }
    case M.snow: return 0.5 + n * 0.34 + (f > 0.985 ? 0.2 : 0);
    case M.water: return 0.24 + noise(x / 18, y / 7, s) * 0.26 + (noise(x / 9, y / 3, s + 1) > 0.72 ? 0.12 : 0);
    case M.shallow: return 0.34 + noise(x / 14, y / 6, s) * 0.3;
    case M.crop: { const r = y % 8; return r < 2 ? 0.16 : 0.42 + (r === 2 ? 0.26 : 0) + ((x + (y >> 3) * 5) % 4 === 0 ? -0.18 : 0) + f * 0.12; }
    case M.cobble: { const yy = Math.floor(y / 6), xx = x + (yy % 2) * 4 + Math.floor(hash(yy, 0, s) * 3), cx = Math.floor(xx / 8), fx = xx % 8, fy = y % 6; if (fx === 0 || fy === 0) return 0.14; return 0.36 + hash(cx, yy, s) * 0.22 + (fy === 1 ? 0.13 : fy === 5 ? -0.1 : 0) + n * 0.1; }
    case M.flag: { const yy = Math.floor(y / 16), xx = x + (yy % 2) * 8, cx = Math.floor(xx / 16), fx = xx % 16, fy = y % 16; if (fx === 0 || fy === 0) return 0.14; const crack = Math.abs(noise(x / 9, y / 9, s + 9) - 0.5) < 0.012 ? -0.2 : 0; return 0.36 + hash(cx, yy, s) * 0.18 + (fx === 1 || fy === 1 ? 0.12 : fy === 15 || fx === 15 ? -0.09 : 0) + n * 0.1 + crack; }
    case M.brick: { const yy = Math.floor(y / 5), xx = x + (yy % 2) * 5, cx = Math.floor(xx / 10); if (xx % 10 === 0 || y % 5 === 0) return 0.14; return 0.34 + hash(cx, yy, s) * 0.26; }
    case M.plank: { const vert = p.indoor ? 1 : 0, a = vert ? y : x, b = vert ? x : y, r = Math.floor(a / 5), e = (b + Math.floor(hash(r, 1, s) * 40)) % 32; if (a % 5 === 0) return 0.1; return 0.36 + hash(r, Math.floor((b + hash(r, 1, s) * 40) / 32), s) * 0.22 + (a % 5 === 1 ? 0.12 : 0) + (e === 0 ? -0.24 : 0) + (noise(a / 2, b / 16, s) > 0.7 ? -0.1 : 0) + ((e === 2 || e === 30) && a % 5 === 3 ? -0.2 : 0); }
    case M.stair: { const r = y % 5; return r === 0 ? 0.12 : r === 1 ? 0.78 : 0.46 - r * 0.03 + f * 0.05; }
    case M.grate: return (x % 5 === 0 || y % 5 === 0) ? 0.62 : 0.08;
    case M.rug: { const e = Math.min(x % 64, 63 - (x % 64)); return e === 3 || e === 5 ? 0.8 : 0.42 + (((x >> 2) + (y >> 2)) % 4 === 0 ? 0.12 : 0) + f * 0.06; }
    case M.dark: return 0.3 + (f > 0.97 ? 0.1 : 0);
    default: return 0;
  }
}

export function paintGround(p: Place): HTMLCanvasElement {
  const W = p.w * T, H = p.h * T, pal = palette(p.theme), s = p.seed & 1023;
  const mat = new Uint8Array(W * H), out = new Uint8ClampedArray(W * H * 4), facing = new Uint8Array(W * H);
  const ramps: Ramp[] = [];
  for (const m of Object.values(M)) ramps[m] = ramp(pal[NAME[m]!] ?? '#ff00ff', 6);
  const rock = ramp(p.face === 'rock' ? pal.rock! : p.face === 'brick' ? pal.brick! : p.face === 'stone' ? pal.flag! : p.face, 6);
  const solidRock = p.face === 'brick' || p.face === 'stone';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const cx = x >> 4, cy = y >> 4;
    let m = p.at(cx, cy);
    const k = m === M.stair ? 0 : p.face1(cx, cy);
    if (!k && !HARD.has(m)) {
      const wx = x + (noise(x / 8, y / 8, s) - 0.5) * 11 + (noise(x / 3, y / 3, s + 2) - 0.5) * 3, wy = y + (noise(x / 8, y / 8, s + 40) - 0.5) * 11 + (noise(x / 3, y / 3, s + 42) - 0.5) * 3;
      const q = p.at(Math.max(0, Math.min(p.w - 1, wx >> 4)), Math.max(0, Math.min(p.h - 1, wy >> 4)));
      if (!HARD.has(q) && !p.face1(wx >> 4, wy >> 4)) m = q;
    }
    const i = y * W + x;
    mat[i] = m;
    let r = ramps[m]!, l = tone(m, x, y, s, p);
    if (k && m !== M.fall) {
      facing[i] = 1; r = rock;
      const top = (cy - k + 1) * T, d = y - top;
      if (solidRock) l = p.face === 'brick' ? tone(M.brick, x, y, s, p) + 0.1 : (() => { const yy = Math.floor(y / 8), xx = x + (yy % 2) * 7; return xx % 14 === 0 || y % 8 === 0 ? 0.12 : 0.34 + hash(Math.floor(xx / 14), yy, s) * 0.2 + (y % 8 === 1 ? 0.12 : 0); })();
      else { const v = noise(x / 4, y / 13, s), q = noise(x / 11, y / 5, s + 5); l = 0.18 + v * 0.36 + (q > 0.62 ? 0.16 : 0) - (Math.abs(v - 0.5) < 0.04 ? 0.18 : 0); }
      l -= Math.min(0.2, d / 200);
      const lip = solidRock ? 3 : 3 + Math.floor(noise(x / 3, 0, s) * 5);
      if (d < lip) { r = ramps[p.at(cx, cy - k)]!; l = solidRock ? 0.75 - d * 0.16 : tone(p.at(cx, cy - k), x, y, s, p) + 0.06; }
      else if (d === lip) l = 0;
      // foot of the face
      if (!p.face1(cx, cy + 1) && (y & 15) > 13 - noise(x / 3, 2, s) * 3 && !solidRock) l -= 0.16;
    }
    if (m === M.fall) { const v = noise(x / 2.2, y / 30, s); l = 0.34 + v * 0.55; }
    let j = Math.floor(l * 6 + bayer(x, y) * 0.8); j = j < 0 ? 0 : j > 5 ? 5 : j;
    const c = r[j]!;
    out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = 255;
  }
  const mul = (i: number, k: number) => { i *= 4; out[i] = out[i]! * k; out[i + 1] = out[i + 1]! * k; out[i + 2] = out[i + 2]! * (k + (1 - k) * 0.25); };
  const set = (i: number, c: readonly number[], a = 1) => { i *= 4; for (let q = 0; q < 3; q++) out[i + q] = out[i + q]! + (c[q]! - out[i + q]!) * a; };
  const bank = ramp(pal.mud!, 6), foam = mix(hex(pal.shallow!), [255, 255, 255], 0.55), blade = ramps[M.grass]!;
  // edges between one ground and another
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, m = mat[i] as Mat;
    if (facing[i]) continue;
    const up = y >= 4 ? mat[i - W * 4]! as Mat : m, u1 = y ? mat[i - W]! as Mat : m;
    if (WET.has(m) && m !== M.fall) {
      if (!WET.has(up) || (y >= 4 && facing[i - W * 4])) { if (u1 !== M.plank && up !== M.plank) set(i, bank[y >= 1 && !WET.has(u1) ? 1 : 2]!); else mul(i, 0.45); continue; }
      const near = (y >= 6 && !WET.has(mat[i - W * 6] as Mat)) || (x >= 2 && !WET.has(mat[i - 2] as Mat)) || (x < W - 2 && !WET.has(mat[i + 2] as Mat)) || (y < H - 2 && !WET.has(mat[i + W * 2] as Mat));
      if (near && noise(x / 4, y / 4, s) > 0.3) set(i, foam, 0.75);
      else if (m === M.water && y >= 14 && !WET.has(mat[i - W * 14] as Mat)) mul(i, 0.86);
    } else if (m === M.fall) continue;
    else {
      if ((m === M.dirt || m === M.sand || m === M.cobble || m === M.mud || m === M.bed || m === M.rail) && (u1 === M.grass || u1 === M.meadow || u1 === M.snow || u1 === M.moss)) { set(i, blade[u1 === M.snow ? 2 : 0]!, 0.75); }
      else if ((m === M.grass || m === M.moss) && y < H - 1 && [M.dirt, M.cobble, M.sand, M.flag].includes(mat[i + W] as never) && hash(x, 3, s) > 0.4) set(i, blade[4]!, 0.7);
      if (m === M.snow && y < H - 1 && mat[i + W] !== M.snow) set(i, [235, 240, 248], 0.7);
    }
    // rims and shadows of high ground
    const cx = x >> 4, cy = y >> 4, h = p.hat(cx, cy);
    if (m !== M.stair) {
      if (cx > 0 && p.hat(cx - 1, cy) > h && (x & 15) < 6) mul(i, 0.62);
      if (cx < p.w - 1 && p.hat(cx + 1, cy) > h && (x & 15) > 13) mul(i, 0.55);
      if (cx > 0 && p.hat(cx - 1, cy) < h && (x & 15) < 2) { if (p.at(cx, cy) === M.dark) mul(i, 0.6); else set(i, [255, 246, 214], 0.28); }
      if (cx < p.w - 1 && p.hat(cx + 1, cy) < h && (x & 15) > 13) mul(i, 0.7);
      if (cy > 0 && p.hat(cx, cy - 1) < h && (y & 15) < 2) set(i, p.at(cx, cy) === M.dark ? [60, 50, 84] : [255, 246, 214], 0.3);
      if (cy > 0 && p.face1(cx, cy - 1) && !p.face1(cx, cy) && p.at(cx, cy - 1) !== M.stair && (y & 15) < 5) mul(i, 0.66 + (y & 15) * 0.05);
    }
  }
  // tufts, flowers and pebbles
  for (let cy = 0; cy < p.h; cy++) for (let cx = 0; cx < p.w; cx++) {
    const m = p.at(cx, cy); if (p.face1(cx, cy)) continue;
    for (let k = 0; k < 4; k++) {
      const q = hash(cx * 4 + k, cy, s + 77), x = cx * T + 2 + Math.floor(hash(cx, cy * 4 + k, s + 5) * 12), y = cy * T + 3 + Math.floor(hash(cx * 3, cy + k * 7, s + 6) * 11), i = y * W + x;
      if (i < W * 3 || i > W * (H - 3) || mat[i] !== m) continue;
      if ((m === M.grass || m === M.moss) && q < 0.42) { const c = blade[q < 0.2 ? 5 : 1]!; set(i, c); set(i - W, c); set(i - 1 - W, c, 0.8); set(i + 2, c); set(i + 2 - W, c); set(i + 3 - W * 2, c, 0.8); }
      else if ((m === M.grass || m === M.meadow) && q > 0.9 && p.theme !== 'quiet') { const c = hex(['#f2e6c0', '#e9a24e', '#d86a7a', '#b7a4e0'][Math.floor(hash(cx, cy, s + k) * 4)]!); set(i, c); set(i - 1, c); set(i - W, c); set(i + W, blade[1]!); }
      else if ((m === M.dirt || m === M.sand || m === M.bed || m === M.mud) && q < 0.24) { const c = rock[4]!; set(i, c); set(i + 1, c); set(i + W, rock[1]!); set(i + W + 1, rock[1]!); }
      else if (m === M.snow && q < 0.3) { set(i, [170, 178, 196]); set(i + 1, [170, 178, 196]); set(i + 2, [185, 192, 208]); }
    }
    if (m === M.rail) for (const ry of [4, 11]) for (let x = 0; x < T; x++) { const i = (cy * T + ry) * W + cx * T + x; if (x % 6 < 3 && ry === 4) for (let z = -2; z < 10; z++) set(i + z * W, ramps[M.plank]![1]!); }
    if (m === M.rail) for (const ry of [4, 11]) for (let x = 0; x < T; x++) { const i = (cy * T + ry) * W + cx * T + x; set(i, [178, 184, 198]); set(i + W, [70, 66, 84]); }
  }
  const c = makeCanvas(W, H), g = ctxOf(c), im = g.createImageData(W, H);
  im.data.set(out);
  g.putImageData(im, 0, 0);
  return c;
}

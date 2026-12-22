import * as THREE from 'three';
import type { Terrain } from '../sim/types';
import { clamp, ctxOf, hash2, newCanvas, noise, rgb, type RGB } from './canvas';

/**
 * Ground textures, painted pixel by pixel with small palettes. Each covers 4x4 tiles at 24 pixels a tile and repeats.
 */
const T = 24, SPAN = 4, N = T * SPAN;

type Paint = (x: number, y: number) => RGB;
const cache = new Map<string, THREE.Texture>();

function bake(key: string, paint: Paint, w = N, h = N): THREE.Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = newCanvas(w, h);
  const g = ctxOf(c);
  const im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = paint(x, y);
    const i = (y * w + x) * 4;
    im.data[i] = p[0]; im.data[i + 1] = p[1]; im.data[i + 2] = p[2]; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}

const pal = (...c: string[]) => c.map(rgb);
/** Step through a palette with a little dither, so bands look painted. */
function ramp(p: RGB[], v: number, x: number, y: number, dither = 0.35): RGB {
  const k = clamp(v) * (p.length - 1) + (hash2(x, y, 9) - 0.5) * dither;
  return p[Math.round(clamp(k, 0, p.length - 1))];
}
const fbm = (x: number, y: number, s: number, c = 4) => noise(x / (N / c), y / (N / c), c, s) * 0.5 + noise(x / (N / (c * 2)), y / (N / (c * 2)), c * 2, s + 1) * 0.3 + noise(x / (N / (c * 4)), y / (N / (c * 4)), c * 4, s + 2) * 0.2;

function blades(p: RGB[], s: number, density: number): Paint {
  return (x, y) => {
    let v = fbm(x, y, s) * 0.8 + 0.1;
    // Short strokes, darker at the root
    for (let k = 0; k < 4; k++) {
      const yy = (y + k) % N;
      if (hash2(x, yy, s + 40) < density) v += k === 0 ? -0.25 : 0.12 + 0.05 * k;
    }
    return ramp(p, v, x, y);
  };
}
/** Fitted stones of uneven size. */
function cobble(p: RGB[], gap: RGB, size: number, s: number, round = 0.42): Paint {
  const cells = N / size;
  return (x, y) => {
    let d1 = 9, d2 = 9, id = 0;
    const gx = Math.floor(x / size), gy = Math.floor(y / size);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = ((gx + i) % cells + cells) % cells, cy = ((gy + j) % cells + cells) % cells;
      const px = gx + i + 0.5 + (hash2(cx, cy, s) - 0.5) * 0.6, py = gy + j + 0.5 + (hash2(cx, cy, s + 1) - 0.5) * 0.6;
      const d = Math.hypot(x / size - px, y / size - py);
      if (d < d1) { d2 = d1; d1 = d; id = cx * 97 + cy; } else if (d < d2) d2 = d;
    }
    if (d2 - d1 < 0.13) return gap;
    const v = 0.35 + hash2(id, 3, s) * 0.4 + (d2 - d1) * round - (y / size - gy > 0.7 ? 0.1 : 0) + (hash2(x, y, s) - 0.5) * 0.12;
    return ramp(p, v, x, y);
  };
}
function bricks(p: RGB[], gap: RGB, w: number, h: number, s: number): Paint {
  return (x, y) => {
    const row = Math.floor(y / h);
    const xx = (x + (row % 2) * (w / 2)) % N;
    const col = Math.floor(xx / w);
    const fx = xx % w, fy = y % h;
    if (fy === 0 || fx < 1) return gap;
    let v = 0.3 + hash2(col, row, s) * 0.4 + noise(x / 6, y / 6, 16, s) * 0.25;
    if (fy === 1) v += 0.22;
    if (fy === h - 1 || fx > w - 2) v -= 0.18;
    return ramp(p, v, x, y);
  };
}
function planks(p: RGB[], gap: RGB, w: number, s: number, along: 'x' | 'y'): Paint {
  return (a, b) => {
    const [x, y] = along === 'x' ? [a, b] : [b, a];
    const row = Math.floor(y / w), f = y % w;
    if (f === 0) return gap;
    const cut = Math.floor(hash2(row, 7, s) * 48);
    if ((x + cut) % 48 === 0) return gap;
    let v = 0.35 + hash2(row, Math.floor((x + cut) / 48), s) * 0.35 + (noise(x / 14, y / 1.7, 1000, s) - 0.5) * 0.5;
    if (f === 1) v += 0.18;
    if (((x + cut) % 48 === 3 || (x + cut) % 48 === 45) && f === Math.floor(w / 2)) v = 0;
    return ramp(p, v, a, b);
  };
}

const GRASS = pal('#33502b', '#43682f', '#578037', '#6d9640', '#8aad4f');
const DIRT = pal('#553d2b', '#6b4e35', '#826243', '#977552', '#ab8a63');
const STONE = pal('#57565e', '#6c6b72', '#827f83', '#989493', '#b0aaa2');
const DARKSTONE = pal('#34333f', '#44434f', '#565460', '#686570', '#7d7981');
const SNOW = pal('#a9b9d3', '#c3d0e2', '#dbe4ef', '#edf2f7', '#ffffff');
const SAND = pal('#a78a5e', '#bb9d6c', '#cdb07d', '#dcc292', '#ead4a8');
const MARSH = pal('#2f3a2a', '#3c4a30', '#4b5a36', '#5c6b3d', '#74804a');
const WOOD = pal('#4b3324', '#62442d', '#7a5738', '#926b46', '#aa8158');

const TOP: Record<Terrain, () => THREE.Texture> = {
  grass: () => bake('grass', blades(GRASS, 1, 0.1)),
  moss: () => bake('moss', blades(pal('#2c4030', '#3a5437', '#4a683d', '#5d7c46', '#769152'), 5, 0.08)),
  crop: () => bake('crop', (x, y) => { const f = y % 6; return ramp(pal('#5b4326', '#8a6a2f', '#b8923f', '#d6b355', '#ead07a'), (f < 2 ? 0.05 : 0.5 + (f === 3 ? 0.2 : 0)) + (hash2(x, y, 3) - 0.5) * 0.45, x, y); }),
  dirt: () => bake('dirt', (x, y) => ramp(DIRT, fbm(x, y, 11) * 0.9 + (hash2(x >> 1, y >> 1, 12) < 0.05 ? 0.3 : 0) - (hash2(x, y, 13) < 0.04 ? 0.3 : 0), x, y)),
  road: () => bake('road', cobble(STONE, rgb('#4a4650'), 8, 21)),
  stone: () => bake('stone', bricks(STONE, rgb('#4c4a54'), 24, 12, 31)),
  tile: () => bake('tile', (x, y) => { const a = (Math.floor(x / 12) + Math.floor(y / 12)) % 2; const e = x % 12 === 0 || y % 12 === 0; return e ? rgb('#3d3a46') : ramp(a ? STONE : DARKSTONE, 0.45 + (hash2(x >> 3, y >> 3, 4) - 0.5) * 0.3 + (y % 12 === 1 ? 0.2 : 0), x, y); }),
  sand: () => bake('sand', (x, y) => ramp(SAND, 0.5 + Math.sin((y + noise(x / 16, y / 16, 6, 3) * 20) / 2.4) * 0.16 + (fbm(x, y, 14) - 0.5) * 0.7, x, y)),
  water: () => bake('bed', (x, y) => ramp(pal('#3b4a44', '#4c5a4c', '#5f6a55', '#75795f'), fbm(x, y, 41) + (hash2(x >> 2, y >> 2, 5) < 0.1 ? 0.35 : 0), x, y)),
  deep: () => bake('deep', (x, y) => ramp(pal('#16283a', '#1b3246', '#223d52'), fbm(x, y, 42), x, y)),
  marsh: () => bake('marsh', (x, y) => { const w = fbm(x, y, 51); return w < 0.42 ? ramp(pal('#232e2b', '#2c3b35', '#3a4c42'), w * 2, x, y) : ramp(MARSH, (w - 0.4) * 1.9, x, y); }),
  snow: () => bake('snow', (x, y) => ramp(SNOW, 0.45 + fbm(x, y, 61, 2) * 0.55 + (hash2(x, y, 6) < 0.015 ? 0.4 : 0), x, y, 0.2)),
  ice: () => bake('ice', (x, y) => { const c = Math.abs(noise(x / 12, y / 12, 8, 71) - 0.5); return c < 0.02 ? rgb('#e8f6ff') : ramp(pal('#6fa3c4', '#86b8d4', '#a2cde2', '#c2e2ef'), fbm(x, y, 72) * 1.1, x, y); }),
  wood: () => bake('wood', planks(WOOD, rgb('#2f2018'), 6, 81, 'x')),
  rock: () => bake('rock', (x, y) => { const c = Math.abs(noise(x / 9, y / 9, N / 9 | 0 || 10, 91) - 0.5); return ramp(DARKSTONE, fbm(x, y, 92) * 1.1 - (c < 0.03 ? 0.35 : 0) + 0.1, x, y); }),
  roof: () => bake('roof', (x, y) => {
    const row = Math.floor(y / 6), xx = (x + (row % 2) * 4) % N, f = y % 6, e = xx % 8;
    if (e === 0 || f === 5) return rgb('#4a2322');
    return ramp(pal('#6b2f2b', '#873c33', '#a24c3c', '#b9624a', '#cc7d5e'), 0.2 + hash2(Math.floor(xx / 8), row, 8) * 0.5 + (f < 2 ? 0.2 : 0), x, y);
  }),
  carpet: () => bake('carpet', (x, y) => { const m = Math.abs((x % 24) - 12) + Math.abs((y % 24) - 12); return m === 9 || m === 3 ? rgb('#d6a24a') : ramp(pal('#5d1524', '#76202e', '#8d2b38'), 0.5 + (hash2(x, y, 2) - 0.5) * 0.8, x, y); }),
  lava: () => bake('lava', (x, y) => { const v = fbm(x, y, 95); return ramp(pal('#3a1210', '#7c1f12', '#d4481a', '#f78a24', '#ffd45a'), Math.abs(v - 0.5) < 0.05 ? 1 : 1.3 - Math.abs(v - 0.5) * 5, x, y); }),
  ash: () => bake('ash', (x, y) => ramp(pal('#2a262b', '#38333a', '#4a444a', '#5e575b'), fbm(x, y, 97) + (hash2(x, y, 4) < 0.01 ? 0.6 : 0), x, y)),
  void: () => bake('void', () => [10, 8, 14]),
};
export const topTexture = (t: Terrain) => TOP[t]();

/** Strata seen on the cut side of the board. */
const earth = () => bake('earth', (x, y) => {
  const band = Math.sin((y + noise(x / 20, y / 20, 5, 7) * 14) / 5) * 0.16;
  const pebble = hash2(x >> 2, y >> 2, 15) < 0.05 ? 0.35 : 0;
  return ramp(pal('#3f2c22', '#51392a', '#664a35', '#7a5b41', '#8c6d50'), 0.42 + band + (fbm(x, y, 16) - 0.5) * 0.7 + pebble, x, y);
});
const cliff = (key: string, p: RGB[]) => () => bake(key, (x, y) => {
  const c = Math.abs(noise(x / 10, y / 16, 6, 17) - 0.5);
  return ramp(p, 0.5 + Math.sin((y + noise(x / 12, y / 12, 8, 18) * 22) / 4) * 0.2 + (fbm(x, y, 19) - 0.5) * 0.6 - (c < 0.025 ? 0.4 : 0), x, y);
});
const wall = () => bake('wallside', bricks(STONE, rgb('#454350'), 16, 8, 33));
const darkwall = () => bake('darkwall', bricks(DARKSTONE, rgb('#2a2834'), 16, 8, 34));
/** Plaster and timber, with a window here and there. */
const timber = () => bake('timber', (x, y) => {
  const tx = x % T, ty = y % T;
  const beam = tx < 2 || tx > T - 3 || ty < 3 || (Math.floor(x / T) % 2 === 0 && Math.abs(tx - ty) < 2 && ty > 2);
  const win = Math.floor(x / T) % 2 === 1 && tx > 7 && tx < 17 && ty > 7 && ty < 19;
  if (win) {
    if (tx === 8 || tx === 16 || ty === 8 || ty === 18 || tx === 12 || ty === 13) return rgb('#3a2519');
    return ty < 13 ? rgb('#ffd98a') : rgb('#f3b45c');
  }
  if (beam) return ramp(pal('#3b271b', '#4d3423', '#61432d'), hash2(x, y, 22), x, y);
  return ramp(pal('#b19c7c', '#c5b08d', '#d6c3a0', '#e3d3b4'), fbm(x, y, 23) + 0.15, x, y);
});
const posts = () => bake('posts', (x, y) => { const f = x % 12; return f < 2 ? rgb('#1f1512') : ramp(WOOD, 0.2 + (f < 4 ? 0.3 : 0) + (hash2(x, y >> 3, 24) - 0.5) * 0.4, x, y); });

export type SideKind = 'earth' | 'cliff' | 'wall' | 'darkwall' | 'timber' | 'posts' | 'snowcliff' | 'ashcliff' | 'sandcliff' | 'mudcliff';
const SIDES: Record<SideKind, () => THREE.Texture> = {
  earth, cliff: cliff('cliff', DARKSTONE), wall, darkwall, timber, posts,
  snowcliff: cliff('snowcliff', pal('#4a5268', '#5e6880', '#76829a', '#94a1b6', '#b9c5d6')), ashcliff: cliff('ashcliff', pal('#221e25', '#2f2a32', '#3e383f', '#4f474c')),
  sandcliff: cliff('sandcliff', pal('#7d6240', '#957650', '#ab8b61', '#c0a276')), mudcliff: cliff('mudcliff', pal('#2a251f', '#383127', '#484032', '#5a513e')),
};
export const sideTexture = (k: SideKind) => SIDES[k]();
export const sideOfTerrain: Record<Terrain, SideKind> = {
  grass: 'earth', moss: 'mudcliff', crop: 'earth', dirt: 'earth', road: 'wall', stone: 'wall', tile: 'darkwall', sand: 'sandcliff', water: 'earth', deep: 'earth', marsh: 'mudcliff',
  snow: 'snowcliff', ice: 'snowcliff', wood: 'posts', rock: 'cliff', roof: 'timber', carpet: 'darkwall', lava: 'ashcliff', ash: 'ashcliff', void: 'cliff',
};
/** Colour of the lip that hangs over the top of a side, if there is one. */
export const LIP: Partial<Record<Terrain, [string, string]>> = {
  grass: ['#4f7a35', '#7aa045'], moss: ['#456339', '#66854a'], snow: ['#e6edf5', '#ffffff'], crop: ['#8a6a2f', '#d6b355'], marsh: ['#4b5a36', '#66743f'], ice: ['#a2cde2', '#d8eef7'],
};

/** Ragged fringe with a clear background, one tile wide. */
export function lipTexture(t: Terrain): THREE.Texture | null {
  const c2 = LIP[t];
  if (!c2) return null;
  const key = `lip-${t}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = newCanvas(N, 12);
  const g = ctxOf(c);
  for (let x = 0; x < N; x++) {
    const n = t === 'snow' || t === 'ice' ? 3 + Math.round(noise(x / 7, 0, 100, 4) * 7) : 2 + Math.round(noise(x / 5, 0, 100, 5) * 4 + hash2(x, 1, 6) * 4);
    for (let y = 0; y < Math.min(12, n); y++) { g.fillStyle = y === 0 ? c2[1] : hash2(x, y, 7) < 0.3 ? c2[1] : c2[0]; g.fillRect(x, y, 1, 1); }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

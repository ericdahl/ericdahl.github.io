// Things that stand on the ground. Each is painted once and kept.
import { Art, fbm, hash, hex, mix, noise, ramp, rng, type Ramp } from './px';
import { palette } from './ground';
import { fishPic } from './fish';
import { cat } from './tiny';

export interface Sprite { c: HTMLCanvasElement; ox: number; oy: number; sh?: [number, number] }
type O = Record<string, unknown>;
const cache = new Map<string, Sprite>();
const num = (o: O, k: string, d: number) => (typeof o[k] === 'number' ? (o[k] as number) : d);
const str = (o: O, k: string, d: string) => (typeof o[k] === 'string' ? (o[k] as string) : d);
const GOLD = '#d9a441', IRON = '#6d7488', WOOD = '#8a5f3c', STONE = '#8d8a90';

export function prop(kind: string, o: O, theme: string): Sprite {
  const { b: _b, id: _i, ...rest } = o;
  void _b; void _i;
  const key = kind + theme + JSON.stringify(rest);
  let s = cache.get(key);
  if (!s) { s = PAINT[kind] ? PAINT[kind]!(o, theme) : missing(kind); cache.set(key, s); }
  return s;
}
const missing = (k: string): Sprite => { console.warn('no such prop', k); return done(mk(16, 16, (a) => a.rect(0, 0, 16, 16, [255, 0, 255]))); };
function mk(w: number, h: number, f: (a: Art) => void, line = true): Art { const a = new Art(w, h, w / 2, h - 3); f(a); if (line) a.outline(); return a; }
const done = (a: Art, sh?: [number, number]): Sprite => ({ c: a.canvas(), ox: a.ox, oy: a.oy, sh });

/** Leaves, as overlapping clumps lit from the upper left. */
function leaves(a: Art, cx: number, cy: number, rx: number, ry: number, col: string, seed: number, n = 16, clump = 0.42, tint2?: string) {
  const r = ramp(col, 6), r2 = tint2 ? ramp(tint2, 6) : r, R = rng(seed + 11), list: [number, number, number][] = [];
  for (let i = 0; i < n; i++) { const t = R() * 6.283, q = Math.sqrt(R()) * 0.72; list.push([cx + Math.cos(t) * q * rx, cy + Math.sin(t) * q * ry, clump * (0.8 + R() * 0.45)]); }
  list.sort((p, q) => p[1] - q[1]);
  a.ell(cx, cy, rx * 0.86, ry * 0.86, r, { lift: -0.28 });
  list.forEach(([x, y, k], i) => {
    const h = (y - cy) / ry;
    a.ell(x, y, rx * k, ry * k, i % 4 === 1 ? r2 : r, { lift: -h * 0.16 - 0.04, dither: 0.9, line: i % 2 === 0, tex: (u, v) => (hash(Math.floor(u / 1.7), Math.floor(v / 1.4), seed) - 0.5) * 0.42 });
  });
  // ragged rim
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = (y * a.w + x) * 4; if (a.d[i + 3] && hash(x >> 1, y >> 1, seed + 3) > 0.78) { const e = [i - 4, i + 4, i - a.w * 4, i + a.w * 4].some((q) => q >= 0 && q < a.d.length && !a.d[q + 3]); if (e && y < cy + a.oy + ry * 0.5) a.d[i + 3] = 0; } }
}
function branch(a: Art, x: number, y: number, ang: number, len: number, w: number, r: Ramp, R: () => number, n: number) {
  const x2 = x + Math.sin(ang) * len, y2 = y - Math.cos(ang) * len;
  a.cap(x, y, x2, y2, w, w * 0.7, r, { line: false });
  if (n > 0) for (const k of [-1, 1]) branch(a, x2, y2, ang + k * (0.35 + R() * 0.45), len * (0.62 + R() * 0.2), w * 0.66, r, R, n - 1);
}
const TREE: Record<string, [string, string]> = { oak: ['#5f8a3a', '#7da045'], apple: ['#6f9a45', '#85ad50'], willow: ['#86a050', '#9fb560'], birch: ['#a9ae4a', '#c9b24e'], elder: ['#3f7a4c', '#5a8f4a'], autumn: ['#c07a34', '#d69a3f'], soot: ['#5d6840', '#6d7446'], ash: ['#7d818d', '#8f93a0'], alder: ['#4a7a4a', '#5e8c4c'] };

// ---- walls and roofs -------------------------------------------------------
function wall(a: Art, x: number, y: number, w: number, h: number, kind: string, seed: number, col?: string) {
  const c = ramp(col ?? ({ timber: '#dcc9a0', brick: '#94543f', stone: '#a59c90', reed: '#b89858', plank: '#8a6444', white: '#d5d0c6', soot: '#6f4d48', ash: '#777683' } as Record<string, string>)[kind] ?? '#a59c90', 6);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let l: number;
    const f = hash(i, j, seed);
    if (kind === 'brick' || kind === 'soot') { const yy = j >> 2, xx = i + (yy % 2) * 4; l = j % 4 === 3 || xx % 8 === 7 ? 0.2 : 0.42 + hash(xx >> 3, yy, seed) * 0.26; }
    else if (kind === 'stone' || kind === 'ash') { const yy = Math.floor(j / 6), xx = i + (yy % 2) * 5 + Math.floor(hash(yy, 0, seed) * 4); l = j % 6 === 5 || xx % 10 === 9 ? 0.18 : 0.44 + hash(Math.floor(xx / 10), yy, seed) * 0.24 + (j % 6 === 0 ? 0.1 : 0); }
    else if (kind === 'reed') l = 0.34 + hash(i, Math.floor(j / 9), seed) * 0.42 - (j % 9 === 8 ? 0.22 : 0);
    else if (kind === 'plank') l = i % 5 === 4 ? 0.12 : 0.36 + hash(Math.floor(i / 5), 0, seed) * 0.24 + (noise(i / 1.5, j / 8, seed) > 0.72 ? -0.12 : 0);
    else l = 0.62 + fbm(i / 7, j / 7, seed) * 0.2 - (f > 0.97 ? 0.14 : 0);
    if (j < 4) l -= 0.26 - j * 0.05; // under the eaves
    if (i > w - 4) l -= 0.1; if (i < 2) l += 0.08;
    if (j > h - 5) l -= 0.06;
    a.put(x + i, y + j, c[Math.max(0, Math.min(5, Math.floor(l * 6 + (((i + j) & 1) - 0.5) * 0.5)))]!);
  }
  if (kind === 'timber') { const b = ramp('#5e4030', 6); const beam = (bx: number, by: number, bw: number, bh: number) => { for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) if (bx + i < w && by + j < h) a.put(x + bx + i, y + by + j, b[(bh > bw ? i : j) === 0 ? 3 : 1 + (hash(i >> 2, j >> 2, seed) > 0.6 ? 1 : 0)]!); }; beam(0, 0, 3, h); beam(w - 3, 0, 3, h); beam(0, Math.floor(h * 0.42), w, 2); beam(0, h - 3, w, 3); for (let i = 1; i < Math.round(w / 18); i++) beam(Math.round(i * w / Math.round(w / 18)) - 1, 0, 2, h); }
}
function roof(a: Art, x: number, y: number, w: number, h: number, kind: string, seed: number, inset = 5) {
  const c = ramp(({ thatch: '#b89048', slate: '#5f6a84', tile: '#b05a3c', reed: '#c2a24e', soot: '#54505f', ash: '#8c919e', moss: '#6f8a4a', copper: '#5f9a8a', plank: '#7a5a42' } as Record<string, string>)[kind] ?? kind, 6);
  for (let j = 0; j < h; j++) {
    const k = Math.round(inset * (1 - j / h));
    for (let i = k; i < w - k; i++) {
      let l: number;
      if (kind === 'thatch' || kind === 'reed') { l = 0.36 + hash(i + (j >> 3), j >> 3, seed) * 0.34 - (j % 8 === 7 ? 0.2 : 0) + (hash(i, j, seed) > 0.9 ? 0.16 : 0); }
      else { const row = Math.floor(j / 4), xx = i + (row % 2) * 3; l = j % 4 === 3 ? 0.18 : 0.42 + hash(Math.floor(xx / 6), row, seed) * 0.22 + (j % 4 === 0 ? 0.12 : 0) - (xx % 6 === 5 ? 0.16 : 0); }
      l += 0.14 - j / h * 0.16; if (i < k + 2) l += 0.12; if (i > w - k - 4) l -= 0.14;
      a.put(x + i, y + j, c[Math.max(0, Math.min(5, Math.floor(l * 6 + (((i + j) & 1) - 0.5) * 0.4)))]!);
    }
  }
  for (let i = inset - 1; i < w - inset + 1; i++) { a.put(x + i, y, c[5]!); a.put(x + i, y + 1, c[4]!); a.put(x + i, y - 1, c[1]!); }
  for (let i = 0; i < w; i++) a.put(x + i, y + h - 1, c[0]!);
}
function windowAt(a: Art, x: number, y: number, w: number, h: number, lit: boolean, style = 'sash') {
  const fr = ramp(style === 'arch' ? '#8d8478' : '#5e4030');
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
    if (style === 'arch' && j < w / 2 && Math.hypot(i - (w - 1) / 2, j - w / 2) > w / 2 + 0.6) continue;
    const edge = j < 0 || i < 0 || j === h || i === w || (style === 'arch' && j < w / 2 && Math.hypot(i - (w - 1) / 2, j - w / 2) > w / 2 - 0.4);
    const bar = i === (w >> 1) || (h > 6 && j === (h >> 1));
    a.put(x + i, y + j, edge ? fr[1]! : bar ? fr[lit ? 2 : 1]! : lit ? mix([255, 214, 120], [240, 150, 70], j / h) : mix([64, 78, 108], [34, 36, 62], (i + j) / (w + h)));
  }
  if (style !== 'arch') for (let i = -2; i <= w + 1; i++) { a.put(x + i, y + h + 1, fr[4]!); }
}
function door(a: Art, x: number, y: number, w: number, h: number, col = '#6a4634', open = false) {
  const c = ramp(col);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const e = i === 0 || j === 0 || i === w - 1; a.put(x + i, y + j, open && !e ? [22, 16, 34] : e ? c[0]! : c[i % 4 === 3 ? 1 : 2 + (hash(i >> 2, j >> 2) > 0.6 ? 1 : 0)]!); }
  if (!open) a.put(x + w - 3, y + (h >> 1), hex('#e8c15a'));
}

function house(o: O): Sprite {
  const wc = num(o, 'w', 4), W = wc * 16, wallH = num(o, 'wh', 26), roofH = num(o, 'rh', 30), kind = str(o, 'wall', 'timber'), rf = str(o, 'roof', 'thatch'), seed = num(o, 'v', 0) * 17 + wc;
  const ruin = num(o, 'ruin', 0), stilt = num(o, 'stilt', 0), H = wallH + roofH + 34 + stilt, a = new Art(W + 12, H, W / 2 + 6, H - 3);
  const x = 6, base = H - 3 - stilt, y = base - wallH, lit = !!o.lit;
  if (stilt) { const s = ramp(WOOD); for (let i = 0; i <= wc; i++) for (let j = 0; j < stilt + 1; j++) for (let k = 0; k < 3; k++) a.put(x + 2 + i * (W - 7) / wc + k, base + j, s[k === 0 ? 3 : 1]!); }
  if (o.chimney) { const cx = x + (num(o, 'chimney', 1) > 0 ? W - 18 : 10); wall(a, cx, y - roofH - 9, 8, 18, kind === 'timber' || kind === 'reed' ? 'stone' : kind, seed); a.rect(cx - 1, y - roofH - 10, 10, 2, hex('#4a4050')); }
  wall(a, x + 2, y, W - 4, wallH, kind, seed, o.col as string | undefined);
  const dx = x + Math.round(num(o, 'door', 0.5) * (W - 14)) , dh = Math.min(18, wallH - 5);
  if (o.door !== null) { door(a, dx, base - dh, 12, dh, str(o, 'dcol', '#6a4634'), !!o.open); a.rect(dx - 1, base, 14, 2, hex('#7d7884')); }
  const nw = Math.max(1, Math.floor((W - 20) / 20));
  const storeys = Math.max(1, Math.floor(wallH / 24));
  for (let f = 0; f < storeys; f++) for (let i = 0; i <= nw; i++) { const wx = x + 7 + Math.round(i * (W - 24) / Math.max(1, nw)); if ((f === storeys - 1) && o.door !== null && Math.abs(wx + 5 - dx - 6) < 13) continue; windowAt(a, wx, y + 7 + f * 23, 8, 9, lit && hash(i, f, seed) > 0.25, str(o, 'win', 'sash')); }
  roof(a, x - 3, y - roofH, W + 6, roofH + 5, rf, seed);
  if (o.gable) { const g = Math.min(34, W * 0.5), gx = x + W * num(o, 'gable', 0.5) - g / 2; for (let j = 0; j < g / 2 + 2; j++) { const hw = j; for (let i = -hw; i <= hw; i++) a.put(gx + g / 2 + i, y - g / 2 + j + 3, Math.abs(i) > hw - 3 ? hex('#5a4038') : ramp('#dcc9a0', 6)[4]!); } windowAt(a, Math.round(gx + g / 2 - 3), y - 5, 6, 6, lit); }
  if (o.sign) { const s = ramp(GOLD), sx = dx + 17, sy = base - dh - 5; a.rect(sx - 4, sy - 2, 12, 1, hex('#3a3040')); a.rect(sx, sy, 11, 9, s[1]!); a.rect(sx + 1, sy + 1, 9, 7, hex('#efe3c8')); glyph(a, str(o, 'sign', ''), sx + 2, sy + 2); }
  if (ruin) { // bites out of the roof and walls
    for (let q = 0; q < a.h; q++) for (let p = 0; p < a.w; p++) { const n = fbm(p / 12, q / 12, seed + 31), hgt = 1 - q / a.h; if (n + hgt * 0.42 * ruin > 0.98 - ruin * 0.17) a.d[(q * a.w + p) * 4 + 3] = 0; }
    a.settle();
  }
  if (o.snow) for (let p = 0; p < a.w; p++) { for (let q = 1, run = 0; q < a.h; q++) { const i = (q * a.w + p) * 4; if (a.d[i + 3] && !a.d[i - a.w * 4 + 3]) run = 4 + Math.floor(noise(p / 5, q, seed) * 5); if (run > 0 && a.d[i + 3]) { const c = run > 2 ? [222, 227, 236] : [184, 192, 208]; a.d[i] = c[0]!; a.d[i + 1] = c[1]!; a.d[i + 2] = c[2]!; } run--; } }
  if (o.ivy) for (let p = 0; p < a.w; p++) for (let q = 0; q < a.h; q++) { const i = (q * a.w + p) * 4; if (a.d[i + 3] && fbm(p / 9, q / 9, seed + 8) > 0.58) { const c = ramp('#5c8f4a', 5)[Math.floor(hash(p >> 1, q >> 1, 2) * 5)]!; a.d[i] = c[0]; a.d[i + 1] = c[1]; a.d[i + 2] = c[2]; } }
  a.outline();
  return done(a);
}
/** Tiny pictures for shop signs. */
function glyph(a: Art, k: string, x: number, y: number) {
  const P: Record<string, string> = { letter: '1111111100011010101100010001111111', pot: '0011100000100001111101111111111111011111', hammer: '0111110011111000010000001000000100', coin: '0011100011111001101100111110001110', boat: '0001000001100000110001111111011111', loaf: '0000000011111011111110111111111111' };
  const s = P[k]; if (!s) return;
  for (let i = 0; i < 35; i++) if (s[i] === '1') a.put(x + i % 7, y + Math.floor(i / 7), hex('#5a3a4a'));
}

const stone = (c = STONE) => ramp(c, 6);
const speck = (seed: number, k = 0.22) => (x: number, y: number) => (fbm(x / 4, y / 4, seed) - 0.5) * k * 1.6 + (hash(Math.floor(x), Math.floor(y), seed) - 0.5) * 0.12;

const PAINT: Record<string, (o: O, theme: string) => Sprite> = {
  house: (o) => house(o),
  tree(o, th) {
    const v = num(o, 'v', 0), kind = str(o, 'k', th === 'reed' ? 'elder' : th === 'quiet' ? 'dead' : th === 'mill' ? 'soot' : th === 'bell' ? (v === 1 ? 'autumn' : 'oak') : 'oak'), big = num(o, 's', 1) * (0.9 + v * 0.07);
    const W = Math.ceil(54 * big), H = Math.ceil(72 * big), bark = ramp(kind === 'birch' ? '#c9c4bc' : kind === 'dead' || kind === 'ash' ? '#6b6672' : '#6e5140', 6);
    const a = new Art(W, H, W / 2, H - 4);
    if (kind === 'dead') { branch(a, 0, 0, (v - 1.5) * 0.06, 20 * big, 3.4 * big, bark, rng(v * 31 + 5), 4); a.cap(-4, 1, 0, -6, 1.6, 2.6, bark, { line: false }); a.cap(4, 1, 0, -6, 1.6, 2.6, bark, { line: false }); a.outline(); return done(a, [9, 3]); }
    a.cap(0, 0, 0, -26 * big, 3.8 * big, 3 * big, bark, { tex: (x, y) => (noise(x * 1.2, y / 5, v) - 0.5) * 0.4 });
    for (const k of [-1, 1]) a.cap(k * 5 * big, 1, 0, -7 * big, 1.4, 3, bark, { line: false });
    const [c1, c2] = TREE[kind] ?? TREE.oak!;
    if (kind === 'willow') { leaves(a, 0, -44 * big, 20 * big, 17 * big, c1, v, 14, 0.42, c2); const r = ramp(c1, 6); for (let i = 0; i < 26; i++) { const x = (i / 25 - 0.5) * 42 * big, L = (12 + hash(i, v) * 18) * big, y = (-42 + Math.abs(x) * 0.25) * big; for (let j = 0; j < L; j++) a.dot(x + Math.sin(j / 7 + i) * 1.1, y + j, r[Math.max(0, Math.min(5, 4 - Math.floor(j / L * 3) + (i % 3) - 1))]!, 2, 1); } }
    else leaves(a, 0, -42 * big, 22 * big, 21 * big, c1, v * 7 + kind.length, 17, 0.42, c2);
    if (kind === 'apple') { const R = rng(v + 3); for (let i = 0; i < 13; i++) { const t = R() * 6.28, q = Math.sqrt(R()) * 0.8; a.ell(Math.cos(t) * q * 20 * big, (-42 + Math.sin(t) * q * 18) * big, 1.9, 1.9, ramp('#d0483a')); } }
    a.outline(); return done(a, [15 * big, 5]);
  },
  pine(o, th) {
    const v = num(o, 'v', 0), a = new Art(40, 74, 20, 70), c = ramp(th === 'quiet' ? '#6f7886' : th === 'mill' ? '#4a5a44' : '#3f6b4c', 6);
    a.cap(0, 0, 0, -12, 3, 2.6, ramp('#5e4638'));
    for (let i = 0; i < 5; i++) { const y = -8 - i * 11, w = 17 - i * 3; a.poly([[0, y - 18], [w, y], [w * 0.5, y + 3], [0, y + 1], [-w * 0.5, y + 3], [-w, y]], c, { tex: (x, yy) => (hash(Math.floor(x), Math.floor(yy / 2), v) - 0.5) * 0.36 }); }
    a.outline(); return done(a, [13, 4]);
  },
  // the one tree Teal chooses, grown for some hundreds of years
  greattree(o) {
    const k = str(o, 'k', 'oak'), age = num(o, 'age', 1), S = [0, 1, 1.35, 1.6][age] ?? 1.6, dead = !!o.dead;
    const W = Math.ceil(120 * S), H = Math.ceil(116 * S), a = new Art(W, H, W / 2, H - 5), bark = ramp(dead ? '#7d7884' : '#6b4f3e', 6);
    const tw = k === 'oak' ? 9 : k === 'willow' ? 7 : 5.5;
    a.cap(0, 0, 0, -44 * S, tw * S, tw * 0.7 * S, bark, { tex: (x, y) => (noise(x * 0.8, y / 8, 3) - 0.5) * 0.6 });
    for (const q of [-1, 1]) { a.cap(q * tw * 1.9 * S, 1, 0, -14 * S, 2.4 * S, tw * 0.7 * S, bark, { line: false }); a.cap(0, -36 * S, q * 26 * S, -62 * S, 4 * S, 2 * S, bark); }
    if (dead) { const R = rng(7); for (let i = 0; i < 7; i++) branch(a, (i - 3) * 6 * S, (-50 - Math.abs(3 - i) * -3) * S, (i - 3) * 0.32, 15 * S, 2.2 * S, bark, R, 3); }
    else {
      const [c1, c2] = TREE[k]!;
      for (const [x, y, r] of [[-30, -58, 22], [30, -58, 22], [-15, -76, 24], [16, -78, 24], [0, -62, 26]] as const) leaves(a, x * S, y * S, r * S, r * 0.82 * S, c1, x + 40, 12, 0.42, c2);
      if (k === 'willow') { const r = ramp(c1, 6); for (let i = 0; i < 60; i++) { const x = (i / 59 - 0.5) * 100 * S, L = (20 + hash(i, 4) * 26) * S, y0 = (-60 + Math.abs(x) * 0.2) * S; for (let j = 0; j < L; j++) a.dot(x + Math.sin(j / 9 + i) * 1.6, y0 + j, r[Math.max(0, Math.min(5, 4 - Math.floor(j / L * 3) + (i % 3) - 1))]!, 2, 1); } }
      if (k === 'apple') { const R = rng(5); for (let i = 0; i < 46; i++) a.ell((R() - 0.5) * 92 * S, (-44 - R() * 48) * S, 2.2, 2.2, ramp('#d0483a')); }
    }
    if (k === 'oak') { a.ell(0, -13 * S, 4.4 * S, 8 * S, [[26, 18, 34], [34, 24, 42]]); }
    a.outline(); return done(a, [40 * S, 11 * S]);
  },
  sapling: (o) => done(mk(20, 28, (a) => { a.cap(0, 0, 0, -13, 1, 0.8, ramp('#6e5140')); leaves(a, 0, -17, 7, 6, TREE[str(o, 'k', 'oak')]![0], 2, 6, 0.5); }), [5, 2]),
  bush: (o, th) => done(mk(26, 20, (a) => leaves(a, 0, -7, 10, 7.5, str(o, 'c', th === 'quiet' ? '#7d818d' : th === 'mill' ? '#5d6840' : '#5f8a3a'), num(o, 'v', 0), 8, 0.5)), [9, 3]),
  fern: (_o, th) => done(mk(24, 18, (a) => { const r = ramp(th === 'quiet' ? '#7f8692' : th === 'reed' ? '#4f8f4a' : '#5a8048', 6); for (let i = 0; i < 9; i++) { const t = (i / 8 - 0.5) * 2.5; for (let j = 0; j < 11; j++) { const q = j / 10, x = Math.sin(t) * q * 11, y = -Math.cos(t) * q * 12 + q * q * 5; a.dot(x, y, r[2 + (i % 3)]!, j % 2 ? 3 : 1, 1); } } }, false)),
  reeds: (o, th) => done(mk(20, 30, (a) => { const v = num(o, 'v', 0), r = ramp(th === 'quiet' ? '#8a8d92' : '#93a04c', 6); for (let i = 0; i < 9; i++) { const x = (i - 4) * 1.9 + hash(i, v) * 1.5, L = 13 + hash(i, v + 1) * 12, b = (hash(i, v + 2) - 0.5) * 6; for (let j = 0; j < L; j++) a.dot(x + b * (j / L) ** 2, -j, r[1 + (i % 3) + (j > L * 0.6 ? 1 : 0)]!); if (i % 3 === 0) a.cap(x + b, -L, x + b, -L + 5, 1.2, 1.2, ramp('#7a4f34')); } }, false)),
  rock: (o, th) => { const v = num(o, 'v', 0); return done(mk(22, 18, (a) => { a.poly([[-8, 0], [-7, -6 - v], [-2, -10 - v], [5, -8], [8, -3], [7, 0]], stone(palette(th).rock), { tex: speck(v) }); a.poly([[-7, -6 - v], [-2, -10 - v], [5, -8], [1, -5]], stone(palette(th).rock), { lift: 0.2, line: false }); }), [9, 3]); },
  // the boulder by the landing: there in every age
  boulder: (o, th) => done(mk(42, 34, (a) => { const c = palette(th).rock!; a.poly([[-17, 0], [-18, -9], [-12, -20], [-2, -26], [9, -23], [16, -13], [17, 0]], stone(c), { tex: speck(3, 0.3) }); a.poly([[-12, -20], [-2, -26], [9, -23], [3, -16]], stone(c), { lift: 0.2, line: false }); for (let i = 0; i < 9; i++) a.dot(Math.cos(i * 0.7) * i * 0.7, -10 + Math.sin(i * 0.7) * i * 0.7, stone(c)[0]!, 2, 1); if (o.moss) for (let i = -14; i < 10; i++) a.dot(i, -19 - (i + 14) * 0.18 + hash(i, 1) * 3, hex('#6f8f4a'), 2, 3); }), [18, 5]),
  menhir: (o, th) => { const v = num(o, 'v', 0), h = 34 + v * 4, c = palette(th).rock!; return done(mk(26, 56, (a) => { a.poly([[-8, 0], [-7 + v, -h * 0.7], [-4 + v, -h], [3 + v * 0.5, -h - 3], [7, -h * 0.75], [8, 0]], stone(c), { tex: speck(v + 4, 0.3) }); if (o.lit) for (let i = 0; i < 12; i++) a.dot(Math.sin(i * 1.1) * 3.4, -8 - i * 2.1, hex('#9ff2e6'), 2, 1); else for (let i = 0; i < 12; i++) a.dot(Math.sin(i * 1.1) * 3.4, -8 - i * 2.1, stone(c)[1]!, 2, 1); if (o.crack) for (let i = 0; i < 18; i++) a.dot((noise(i / 3, 1) - 0.5) * 9, -i * 2 - 2, [20, 14, 30], 2, 2); }), [9, 3]); },
  stump: () => done(mk(22, 14, (a) => { a.cap(0, -1, 0, -5, 7, 6, ramp('#6e5140')); a.ell(0, -6, 6, 3, ramp('#c9a26a')); a.ell(0, -6, 3.4, 1.6, ramp('#a98450')); }), [8, 3]),
  log: () => done(mk(38, 16, (a) => { a.cap(-13, -4, 12, -4, 4.6, 4.6, ramp('#6e5140'), { tex: (x, y) => (noise(x / 6, y, 2) - 0.5) * 0.4 }); a.ell(13, -4, 3, 4.4, ramp('#c9a26a')); }), [16, 3]),
  fence: (_o, th) => done(mk(18, 16, (a) => { const r = ramp(th === 'quiet' ? '#7a7782' : WOOD); for (const x of [-6, 5]) a.rect(a.ox + x, a.oy - 11, 3, 12, r[2]!); for (const y of [-9, -5]) a.rect(a.ox - 9, a.oy + y, 18, 2, r[3]!); }), undefined),
  railing: () => done(mk(18, 18, (a) => { for (let x = -8; x < 9; x += 4) a.rect(a.ox + x, a.oy - 12, 1, 13, hex('#3a3848')); a.rect(a.ox - 9, a.oy - 12, 18, 2, hex('#565a70')); }), undefined),
  well: () => done(mk(36, 42, (a) => { a.cap(-8, -5, 8, -5, 6, 6, stone(), { tex: speck(1) }); a.ell(0, -10, 11, 3.6, [[20, 16, 40], [36, 50, 80]]); for (const x of [-11, 10]) a.rect(a.ox + x, a.oy - 30, 3, 26, ramp(WOOD)[2]!); roof(a, a.ox - 16, a.oy - 38, 33, 11, 'thatch', 3, 4); a.rect(a.ox - 1, a.oy - 27, 1, 14, hex('#c9b28a')); }), [14, 4]),
  stall: (o) => done(mk(54, 44, (a) => { const c = [ramp(str(o, 'c', '#b04a44')), ramp('#e6dcc4')]; for (const x of [-22, 20]) a.rect(a.ox + x, a.oy - 30, 2, 30, ramp(WOOD)[1]!); wall(a, a.ox - 23, a.oy - 12, 46, 12, 'plank', 4); const g = [ '#d9a441', '#7fa646', '#c65a3a', '#8f6fae', '#d9c79a']; for (let i = 0; i < 10; i++) a.ell(-19 + i * 4.2, -14, 2.4, 2.2, ramp(g[(i >> 1) % 5]!)); for (let j = 0; j < 12; j++) for (let i = 0; i < 48; i++) a.put(a.ox - 24 + i, a.oy - 36 + j + (j > 9 && i % 8 > 5 ? -9 : 0), c[(i >> 3) % 2]![j < 2 ? 4 : j > 8 ? 1 : 3]!); }), [22, 3]),
  crate: () => done(mk(20, 20, (a) => { wall(a, a.ox - 7, a.oy - 9, 14, 10, 'plank', 2); a.rect(a.ox - 7, a.oy - 14, 14, 5, ramp('#b08a5a')[3]!); a.rect(a.ox - 7, a.oy - 9, 14, 1, ramp(WOOD)[0]!); a.rect(a.ox - 7, a.oy - 9, 2, 10, ramp(WOOD)[3]!); a.rect(a.ox + 5, a.oy - 9, 2, 10, ramp(WOOD)[1]!); }), [8, 3]),
  barrel: () => done(mk(18, 22, (a) => { a.cap(0, -3, 0, -11, 6, 5.4, ramp('#8a5a36'), { tex: (x) => (Math.floor(x + 20) % 3 === 0 ? -0.14 : 0) }); for (const y of [-4, -11]) a.rect(a.ox - 6, a.oy + y, 12, 1, hex('#5a5f70')); a.ell(0, -14, 5, 2.2, ramp('#b08a5a')); }), [7, 3]),
  sacks: () => done(mk(26, 20, (a) => { const r = ramp('#c2aa80'); a.ell(-5, -5, 6, 5.6, r); a.ell(6, -4.6, 5.6, 5, r); a.ell(1, -10, 5.6, 5, r); }), [10, 3]),
  lamp: (o) => done(mk(16, 48, (a) => { const r = ramp('#3a3d50'); a.cap(0, 0, 0, -34, 1.6, 1.1, r); a.ell(0, -1, 3.6, 2, r); a.poly([[-4, -42], [4, -42], [3, -34], [-3, -34]], o.off ? ramp('#5a6070') : [[255, 190, 90], [255, 226, 150], [255, 244, 210]], { flat: 0.7 }); a.poly([[-5, -42], [5, -42], [0, -46]], r); if (o.vane) a.dot(0, -46, hex('#9ff2e6'), 2, 2); }), [4, 2]),
  lantern: () => done(mk(12, 26, (a) => { a.cap(0, 0, 0, -16, 1, 1, ramp(WOOD)); a.ell(0, -17, 3.4, 4, [[230, 130, 60], [255, 206, 110], [255, 240, 190]], { flat: 0.6 }); }), [3, 2]),
  sign: () => done(mk(20, 22, (a) => { a.rect(a.ox - 1, a.oy - 10, 3, 11, ramp(WOOD)[1]!); wall(a, a.ox - 8, a.oy - 17, 17, 9, 'plank', 1, '#b08a5a'); for (const y of [-15, -12]) a.rect(a.ox - 5, a.oy + y, 11, 1, hex('#5a4038')); }), [4, 2]),
  cross: (_o, th) => done(mk(26, 50, (a) => { const r = stone(palette(th).flag); a.poly([[-10, 0], [-9, -5], [9, -5], [10, 0]], r); a.poly([[-7, -5], [-6, -9], [6, -9], [7, -5]], r); a.poly([[-3, -9], [-2.4, -40], [2.4, -40], [3, -9]], r, { tex: speck(2) }); a.cap(-7, -33, 7, -33, 2.2, 2.2, r); a.ell(0, -33, 6, 6, r, { clip: (x, y) => Math.hypot(x, y + 33) > 4 }); }), [10, 3]),
  // little reed boats, left for a child
  shrine: (o, th) => done(mk(34, 34, (a) => { const r = stone(palette(th).flag); a.poly([[-9, 0], [-8, -20], [0, -27], [8, -20], [9, 0]], r, { tex: speck(5) }); a.poly([[-5, -3], [-5, -16], [0, -20], [5, -16], [5, -3]], [[30, 24, 46], [44, 36, 62]]); a.cap(-3, -6, 3, -6, 1.6, 1.6, ramp('#d8c07a')); a.poly([[0, -8], [4, -9], [0, -14]], ramp('#efe3c8')); for (let i = 0; i < num(o, 'n', 4); i++) { const x = -13 + i * 26 / 3.2, y = 1 - (i % 2); a.cap(x - 2, y, x + 2, y, 1.2, 1.2, ramp('#d8c07a')); a.poly([[x, y - 1], [x + 3, y - 2], [x, y - 6]], ramp(['#efe3c8', '#e07a3c', '#7fb0b8', '#d9a441'][i % 4]!)); } }), [12, 3]),
  statue: (o, th) => done(mk(38, 66, (a) => {
    const r = stone(palette(th).flag), z = ramp(str(o, 'c', '#7d8a80'), 6); a.poly([[-15, 0], [-14, -5], [14, -5], [15, 0]], r); a.poly([[-11, -5], [-11, -18], [11, -18], [11, -5]], r, { tex: speck(5) }); a.rect(a.ox - 6, a.oy - 13, 12, 4, hex('#c9a45a'));
    const k = str(o, 'k', 'crake');
    if (k === 'heron') { a.cap(0, -18, 0, -30, 1, 1, z); a.ell(-1, -33, 8, 4.6, z, {}, -0.3); a.cap(5, -35, 7, -44, 2, 1.4, z); a.cap(7, -44, 3, -52, 1.4, 1.4, z); a.ell(4, -54, 3, 2.4, z); a.cap(6, -54, 13, -52, 1, 0.5, z); }
    else if (k === 'none') { a.poly([[-4, -18], [-3, -22], [2, -20], [4, -18]], r); }
    else { a.poly([[-6, -18], [-5, -36], [5, -36], [6, -18]], z); a.ell(0, -41, 4.4, 4.6, z); if (k === 'crake') { a.rect(a.ox - 4, a.oy - 54, 8, 9, z[2]!); a.rect(a.ox - 6, a.oy - 46, 12, 2, z[1]!); a.cap(5, -34, 9, -24, 1.8, 1.4, z); } else { a.cap(4, -34, 11, -46, 1.9, 1.5, z); a.ell(12, -48, 2, 2, z); } }
  }), [15, 4]),
  bench: () => done(mk(32, 18, (a) => { const r = ramp(WOOD); for (const x of [-12, 10]) a.rect(a.ox + x, a.oy - 7, 3, 8, hex('#3a3d50')); a.rect(a.ox - 14, a.oy - 8, 29, 3, r[3]!); a.rect(a.ox - 14, a.oy - 14, 29, 3, r[2]!); }), [13, 2]),
  cart: () => done(mk(44, 32, (a) => { a.poly([[-17, -9], [-19, -20], [15, -20], [13, -9]], ramp(WOOD), { tex: (x) => (Math.floor(x + 30) % 5 === 0 ? -0.2 : 0) }); a.cap(13, -11, 20, -5, 1, 1, ramp(WOOD)); for (const x of [-9, 7]) { a.ell(x, -6, 6, 6, ramp('#5e4030')); a.ell(x, -6, 3.8, 3.8, ramp('#a08a5a')); a.ell(x, -6, 1.4, 1.4, ramp('#5e4030')); } a.ell(-3, -21, 14, 4, ramp('#c9a245'), { tex: speck(2, 0.5) }); }), [18, 4]),
  postbox: (o) => done(mk(16, 30, (a) => { const r = ramp(o.old ? '#7d5a62' : '#b8383c'); a.cap(0, -3, 0, -19, 5, 5, r); a.ell(0, -23, 6, 3, r); a.rect(a.ox - 3, a.oy - 18, 7, 2, hex('#1c1426')); a.rect(a.ox - 2, a.oy - 13, 5, 4, hex('#efe3c8')); a.rect(a.ox - 6, a.oy - 2, 12, 3, hex('#2c2838')); }), [6, 2]),
  bell: (o) => { const s = num(o, 's', 1), up = num(o, 'up', 0); return done(mk(48 * s, 52 * s + up, (a) => { const r = ramp(str(o, 'c', '#b98a3c'), 6), y = -up; a.poly([[-15 * s, y - 2 * s], [-13 * s, y - 8 * s], [-10 * s, y - 20 * s], [-7 * s, y - 30 * s], [0, y - 34 * s], [7 * s, y - 30 * s], [10 * s, y - 20 * s], [13 * s, y - 8 * s], [15 * s, y - 2 * s]], r, { tex: speck(6, 0.14) }); a.ell(0, y - 2 * s, 15 * s, 3 * s, r, { lift: -0.2 }); a.ell(0, y - 1.6 * s, 11 * s, 1.8 * s, [[30, 20, 34]]); a.ell(0, y + 0.5 * s, 2.6 * s, 2.6 * s, r); for (const q of [-9, -25]) for (let i = -10; i <= 10; i++) a.dot(i * s * (q === -9 ? 1.1 : 0.72), y + q * s, r[1]!, Math.ceil(s), 1); a.ell(0, y - 35 * s, 3 * s, 3 * s, r); if (o.crack) for (let i = 0; i < 12 * s; i++) a.dot(3 * s + (noise(i / 3, 1) - 0.5) * 6, y - 3 - i, [26, 16, 30], 1, 1); }), [15 * s, 4]); },
  planter: () => done(mk(38, 40, (a) => { a.poly([[-15, 0], [-13, -8], [-9, -20], [9, -20], [13, -8], [15, 0]], ramp('#8a7a58', 6), { tex: speck(6) }); leaves(a, 0, -23, 12, 7, '#6f9a45', 4, 8); for (let i = 0; i < 9; i++) a.ell(-10 + i * 2.5, -24 - (i % 3) * 3, 1.5, 1.5, ramp(['#e07a3c', '#d86a7a', '#f2e6c0'][i % 3]!)); }), [14, 4]),
  grave: (o, th) => done(mk(18, 22, (a) => a.poly([[-6, 0], [-6, -11], [-3, -16], [3, -16], [6, -11], [6, 0]], stone(palette(th).flag), { tex: speck(num(o, 'v', 0)) })), [6, 2]),
  fire: (o) => done(mk(26, 26, (a) => { for (let i = 0; i < 8; i++) a.ell(Math.cos(i * 0.785) * 8, -2 + Math.sin(i * 0.785) * 3, 2.6, 2.2, stone()); if (!o.out) { a.poly([[-5, -2], [-5, -9], [-2, -7], [0, -17], [3, -8], [5, -11], [5, -2]], [[214, 82, 40], [240, 130, 50], [255, 190, 80], [255, 236, 170]], { flat: 0.5, tex: (_x, y) => -y / 34 - 0.2 }); } }), [9, 3]),
  rack: () => done(mk(38, 32, (a) => { const r = ramp(WOOD); for (const x of [-15, 13]) a.rect(a.ox + x, a.oy - 24, 2, 25, r[1]!); for (const y of [-24, -15]) { a.rect(a.ox - 17, a.oy + y, 34, 2, r[3]!); for (let i = 0; i < 6; i++) { const x = -13 + i * 5; a.poly([[x, y + 2], [x + 2, y + 6], [x, y + 9], [x - 2, y + 6]], ramp(['#b0b8c0', '#c9a27a'][i % 2]!)); } } }), [15, 3]),
  hay: () => done(mk(36, 28, (a) => a.ell(0, -8, 15, 13, ramp('#d3ae52', 6), { clip: (_x, y) => y < 1, tex: (x, y) => (hash(Math.floor(x), Math.floor(y / 4), 2) - 0.5) * 0.4 })), [15, 4]),
  peat: () => done(mk(24, 20, (a) => { const r = ramp('#5e4434'); for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - j; i++) a.rect(a.ox - 10 + i * 5 + j * 2.5, a.oy - 4 - j * 4, 4, 3, r[2 + ((i + j) % 2)]!); }), [9, 3]),
  heap: (o, th) => done(mk(40, 24, (a) => { a.ell(0, 0, 16, 14, ramp(str(o, 'c', palette(th).rock!), 6), { clip: (_x, y) => y < 1, tex: speck(num(o, 'v', 0), 0.6) }); }), [16, 4]),
  gear: (o) => done(mk(44, 44, (a) => { const r = ramp(str(o, 'c', '#7a6a5a'), 6), R = 17; for (let i = 0; i < 10; i++) { const t = i / 10 * 6.283 + num(o, 'v', 0) * 0.2; a.cap(Math.cos(t) * R * 0.8, -20 + Math.sin(t) * R * 0.8, Math.cos(t) * R, -20 + Math.sin(t) * R, 3, 2.6, r); } a.ell(0, -20, R * 0.86, R * 0.86, r); a.ell(0, -20, R * 0.6, R * 0.6, r, { lift: -0.2 }); a.ell(0, -20, 4, 4, ramp(GOLD)); for (let i = 0; i < 3; i++) { const t = i * 1.047 + num(o, 'v', 0) * 0.2; a.cap(Math.cos(t) * 11, -20 + Math.sin(t) * 11, -Math.cos(t) * 11, -20 - Math.sin(t) * 11, 1.4, 1.4, r, { line: false }); } }), [16, 4]),
  boiler: (o) => done(mk(44, 62, (a) => { const r = ramp(str(o, 'c', '#6a5a5e'), 6); a.cap(0, -9, 0, -40, 15, 15, r, { tex: (x, y) => (Math.floor(-y) % 14 === 0 ? -0.2 : (Math.floor(-y) % 14 === 7 && Math.floor(x + 40) % 5 === 0 ? 0.3 : 0)) }); a.cap(9, -50, 9, -58, 3, 3, r); a.poly([[-7, -3], [-7, -13], [7, -13], [7, -3]], o.cold ? [[30, 26, 40], [40, 34, 52]] : [[200, 70, 36], [255, 150, 60], [255, 220, 130]], { flat: 0.6 }); for (let i = -6; i <= 6; i += 3) a.rect(a.ox + i, a.oy - 13, 1, 10, hex('#2c2536')); a.ell(-5, -30, 4, 4, ramp('#e6dcc4')); a.dot(-4, -31, hex('#a33a42'), 1, 4); }), [16, 5]),
  loom: (o) => done(mk(38, 38, (a) => { const r = ramp('#6a4a38'); for (const x of [-15, 12]) a.rect(a.ox + x, a.oy - 30, 4, 31, r[2]!); a.rect(a.ox - 16, a.oy - 31, 33, 4, r[3]!); a.rect(a.ox - 16, a.oy - 8, 33, 4, r[3]!); const c = ramp(['#b04a44', '#4a7a8c', '#d9c79a', '#6f8a5a'][num(o, 'v', 0)]!); for (let x = -10; x < 11; x += 2) a.rect(a.ox + x, a.oy - 27, 1, 19, hex('#e6dcc4')); for (let y = 0; y < 9; y++) a.rect(a.ox - 11, a.oy - 17 + y, 23, 1, c[y % 3 + 1]!); }), [15, 3]),
  candles: () => done(mk(18, 28, (a) => { a.cap(0, 0, 0, -11, 1.4, 1.2, ramp(IRON)); a.rect(a.ox - 6, a.oy - 13, 13, 2, ramp(IRON)[3]!); for (const x of [-5, 0, 5]) { a.rect(a.ox + x, a.oy - 18, 2, 5, hex('#efe3c8')); a.dot(x + 0.5, -20, hex('#ffd98a'), 2, 3); } }), [5, 2]),
  pillar: (o, th) => done(mk(22, 58, (a) => { const r = stone(str(o, 'c', palette(th).flag!)); a.poly([[-8, 0], [-7, -5], [7, -5], [8, 0]], r); a.poly([[-5.5, -5], [-5, -46], [5, -46], [5.5, -5]], r, { tex: speck(3) }); a.poly([[-7, -46], [-8, -52], [8, -52], [7, -46]], r); if (o.broken) for (let q = 0; q < a.w; q++) for (let p = 0; p < 30 + noise(q / 4, 1) * 10; p++) a.d[(p * a.w + q) * 4 + 3] = 0; }), [8, 3]),
  table: (o) => done(mk(36, 24, (a) => { const r = ramp(WOOD); a.rect(a.ox - 14, a.oy - 8, 3, 9, r[1]!); a.rect(a.ox + 11, a.oy - 8, 3, 9, r[1]!); for (let j = 0; j < 8; j++) a.rect(a.ox - 16, a.oy - 16 + j, 32, 1, r[j === 7 ? 1 : 3]!); a.ell(-7, -15, 3, 2, ramp('#e6dcc4')); a.ell(6, -14, 4, 2, ramp('#c9a26a')); void o; }), [14, 3]),
  counter: (o) => done(mk(36, 28, (a) => { wall(a, a.ox - 16, a.oy - 12, 32, 13, 'plank', 3, str(o, 'c', '#7a5238')); a.rect(a.ox - 17, a.oy - 17, 34, 6, ramp('#a87a4e')[3]!); a.rect(a.ox - 17, a.oy - 12, 34, 1, ramp('#a87a4e')[0]!); a.rect(a.ox - 9, a.oy - 16, 8, 4, hex('#efe3c8')); a.ell(8, -17, 3, 2.6, ramp(GOLD)); }), [15, 3]),
  shelf: (o) => done(mk(36, 46, (a) => { wall(a, a.ox - 16, a.oy - 40, 32, 41, 'plank', 3, '#5e4030'); for (const y of [-37, -25, -13]) { a.rect(a.ox - 14, a.oy + y, 28, 10, [28, 20, 38]); for (let i = 0; i < 9; i++) { const h = 5 + Math.floor(hash(i, y) * 4), c = str(o, 'k', 'books') === 'letters' ? '#efe3c8' : ['#a33a42', '#4a7a8c', '#c9a245', '#6f8a5a', '#7a5a8c'][Math.floor(hash(i, y, 2) * 5)]!; a.rect(a.ox - 13 + i * 3, a.oy + y + 10 - h, 2, h, ramp(c)[2 + (i % 2)]!); } } }), [15, 2]),
  bed: () => done(mk(20, 36, (a) => { a.rect(a.ox - 8, a.oy - 30, 16, 31, ramp(WOOD)[1]!); a.rect(a.ox - 7, a.oy - 27, 14, 7, hex('#efe8d8')); for (let j = 0; j < 19; j++) a.rect(a.ox - 7, a.oy - 20 + j, 14, 1, ramp('#7a4a5c')[j < 2 ? 4 : 2 + (j % 6 === 0 ? 1 : 0)]!); }), undefined),
  stove: () => done(mk(20, 40, (a) => { a.cap(3, -20, 3, -36, 2, 2, ramp('#3a3d50')); a.poly([[-8, 0], [-8, -17], [8, -17], [8, 0]], ramp('#4a4a58')); a.rect(a.ox - 4, a.oy - 9, 8, 6, hex('#ff9a4a')); a.ell(-2, -19, 4, 3, ramp('#a5583e')); }), [7, 2]),
  chest: (o) => done(mk(22, 20, (a) => { const r = ramp('#7a4a34'), g = ramp(GOLD); if (o.open) { a.rect(a.ox - 8, a.oy - 15, 16, 6, r[1]!); a.rect(a.ox - 7, a.oy - 10, 14, 4, [24, 16, 32]); } else { a.cap(-5, -8, 5, -8, 4, 4, r); } a.rect(a.ox - 8, a.oy - 7, 16, 8, r[2]!); a.rect(a.ox - 8, a.oy - 7, 16, 1, g[3]!); for (const x of [-8, 6]) a.rect(a.ox + x, a.oy - 7, 2, 8, g[2]!); if (!o.open) a.rect(a.ox - 1, a.oy - 8, 3, 4, g[4]!); }), [8, 2]),
  anvil: () => done(mk(24, 20, (a) => { a.poly([[-5, 0], [-3, -6], [3, -6], [5, 0]], ramp('#6e5140')); a.poly([[-10, -11], [8, -12], [8, -8], [3, -6], [-3, -6], [-5, -9]], ramp(IRON)); }), [8, 2]),
  fountain: (_o, th) => done(mk(56, 50, (a) => { const r = stone(palette(th).flag); a.ell(0, -7, 25, 10, r); a.ell(0, -9, 21, 7, ramp('#5fa8c0')); a.poly([[-4, -9], [-3, -24], [3, -24], [4, -9]], r); a.ell(0, -25, 9, 3, r); const z = ramp('#7d9a8c', 6); a.cap(0, -27, 0, -33, 0.8, 0.8, z); a.ell(-1, -36, 6, 3.4, z, {}, -0.3); a.cap(4, -38, 5, -45, 1.4, 1, z); a.cap(5, -45, 10, -44, 0.9, 0.5, z); for (let i = 0; i < 20; i++) a.dot(Math.sin(i * 2) * 12, -12 - Math.abs(Math.cos(i)) * 9, [220, 240, 248]); }), [22, 7]),
  altar: (o, th) => done(mk(38, 28, (a) => { const r = stone(palette(th).flag); a.poly([[-15, 0], [-15, -13], [15, -13], [15, 0]], r, { tex: speck(8) }); a.rect(a.ox - 17, a.oy - 17, 34, 5, r[4]!); a.rect(a.ox - 5, a.oy - 17, 10, 14, ramp(str(o, 'c', '#7a3044'))[2]!); }), [15, 3]),
  lever: (o) => done(mk(18, 24, (a) => { a.poly([[-6, 0], [-5, -5], [5, -5], [6, 0]], ramp(IRON)); const k = o.on ? 1 : -1; a.cap(0, -5, k * 5, -15, 1.1, 1.1, ramp('#8a8fa4')); a.ell(k * 5.4, -16, 2.6, 2.6, ramp(o.on ? '#5fd0b8' : '#c8443c')); }), [6, 2]),
  pipe: (o) => done(mk(18, 34, (a) => { const r = ramp('#7a6a5a'); a.cap(0, 0, 0, -26, 5, 5, r); a.ell(0, -27, 7, 3, r); a.ell(0, -8, 6.4, 2, r); void o; }), [6, 2]),
  truck: () => done(mk(40, 26, (a) => { a.poly([[-15, -5], [-17, -19], [17, -19], [15, -5]], ramp('#5a5f70')); a.ell(0, -19, 14, 4, ramp('#8a8088'), { tex: speck(3, 0.6) }); for (const x of [-9, 9]) a.ell(x, -4, 4, 4, ramp('#3a3d50')); }), [15, 3]),
  block: (o, th) => done(mk(20, 28, (a) => { wall(a, a.ox - 8, a.oy - 14, 16, 15, 'stone', 2, palette(th).rock); a.rect(a.ox - 8, a.oy - 22, 16, 8, stone(palette(th).rock)[4]!); a.rect(a.ox - 8, a.oy - 14, 16, 1, stone(palette(th).rock)[1]!); if (o.rune) a.ell(0, -7, 4, 4, ramp('#5fd0b8'), { clip: (x, y) => Math.hypot(x, y + 7) > 2 }); }), [8, 2]),
  shut: (o, th) => done(mk(18, 36, (a) => { if (o.k === 'grate') { for (let x = -7; x < 8; x += 4) a.rect(a.ox + x, a.oy - 28, 2, 29, ramp(IRON)[2]!); for (const y of [-26, -14, -3]) a.rect(a.ox - 8, a.oy + y, 16, 2, ramp(IRON)[3]!); } else wall(a, a.ox - 8, a.oy - 30, 16, 31, o.k === 'plank' ? 'plank' : 'stone', 3, o.k === 'plank' ? '#6a4a38' : palette(th).rock); }), [8, 2]),
  stillwall: () => done(mk(20, 44, (a) => { a.shape(1, 1, 18, 41, ramp('#9fb4c8', 6), (x, y) => [Math.sin(x * 0.7 + y * 0.14) * 0.6, Math.cos(y * 0.22) * 0.5, 0.5], { alpha: 0.62, line: false, tex: (x, y) => (noise(x / 3, y / 9, 1) - 0.5) * 0.6 }); }, false)),
  ferry: (o) => done(mk(64, 40, (a) => { const r = ramp(str(o, 'c', '#7a4f38'), 6), g = ramp('#2f6f78', 6); a.poly([[-29, -13], [-24, -2], [-16, 1], [16, 1], [24, -2], [29, -13], [20, -8], [-20, -8]], r, { tex: (_x, y) => (Math.floor(-y) % 4 === 0 ? -0.2 : 0) }); a.poly([[-27, -12], [-20, -7], [20, -7], [27, -12], [20, -16], [-20, -16]], ramp('#5a3a30', 6), { lift: -0.2 }); for (const x of [-11, 1, 11]) a.rect(a.ox + x, a.oy - 14, 3, 7, r[4]!); a.poly([[-29, -13], [-24, -4], [24, -4], [29, -13], [25, -8], [-25, -8]], g, { line: false }); a.cap(26, -13, 26, -25, 0.8, 0.8, ramp(WOOD)); a.ell(26, -27, 2.8, 3.4, [[230, 130, 60], [255, 206, 110], [255, 240, 190]], { flat: 0.6 }); }), undefined),
  reedboat: () => done(mk(40, 24, (a) => { a.poly([[-18, -12], [-12, -2], [12, -2], [18, -12], [12, -6], [-12, -6]], ramp('#c9ae62', 6), { tex: (x) => (Math.floor(x + 40) % 4 === 0 ? -0.2 : 0) }); }), undefined),
  barge: () => done(mk(84, 38, (a) => { a.poly([[-38, -12], [-34, 0], [34, 0], [38, -12]], ramp('#5a4a4a', 6)); a.poly([[-36, -12], [-30, -8], [30, -8], [36, -12]], ramp('#a33a42')); for (let i = 0; i < 5; i++) a.ell(-22 + i * 9, -15, 7, 6, ramp('#c2aa80')); wall(a, a.ox + 18, a.oy - 24, 14, 13, 'plank', 2); }), undefined),
  // ---- the big ones
  abbey: (o) => {
    const ruin = num(o, 'ruin', 0), a = new Art(260, 176, 130, 172), w = 'stone', c = '#b0a698';
    wall(a, 20, 92, 170, 80, w, 3, c); roof(a, 14, 60, 182, 36, 'slate', 3, 10);
    for (let i = 0; i < 6; i++) { windowAt(a, 34 + i * 25, 108, 11, 30, !!o.lit, 'arch'); wall(a, 24 + i * 25, 100, 5, 72, w, 9, '#9a9084'); }
    wall(a, 184, 34, 56, 138, w, 5, c); wall(a, 180, 126, 6, 46, w, 9, '#9a9084'); wall(a, 238, 126, 6, 46, w, 9, '#9a9084');
    for (let i = 0; i < 7; i++) wall(a, 184 + i * 8 + 1, 27, 5, 8, w, 1, c);
    a.rect(197, 48, 30, 28, [28, 20, 40]); for (const x of [197, 211, 225]) a.rect(x, 48, 2, 28, hex('#8d8478'));
    if (!o.nobell) { const b = ramp('#b98a3c', 6); for (let j = 0; j < 17; j++) { const q = 3 + j * 0.45 + (j > 13 ? 1.4 : 0); for (let i = -q; i <= q; i++) a.put(212 + i, 55 + j, b[Math.max(0, Math.min(5, 4 - Math.floor((i / q + 1) * 1.8)))]!); } }
    windowAt(a, 204, 92, 16, 22, !!o.lit, 'arch'); door(a, 201, 138, 22, 34, '#5a3a30', !!o.open);
    if (ruin) for (let q = 0; q < a.h; q++) for (let p = 0; p < a.w; p++) if (fbm(p / 18, q / 18, 31) + (1 - q / a.h) * 0.5 * ruin > 0.8) a.d[(q * a.w + p) * 4 + 3] = 0;
    if (ruin) a.settle();
    a.outline(); return done(a);
  },
  mill: (o) => {
    const ruin = num(o, 'ruin', 0), wk = ruin ? 'ash' : 'soot', a = new Art(290, 214, 145, 210);
    for (const x of [40, 82]) { wall(a, x, 18, 17, 110, ruin ? 'ash' : 'brick', x); a.rect(x - 2, 18, 21, 5, hex(ruin ? '#666674' : '#4a3040')); a.rect(x - 1, 34, 19, 2, hex(ruin ? '#5a5a68' : '#4a3040')); }
    wall(a, 12, 96, 200, 114, wk, 4); roof(a, 8, 78, 208, 22, ruin ? 'ash' : 'soot', 4, 8);
    for (let f = 0; f < 4; f++) for (let i = 0; i < 10; i++) if (!(f === 3 && i > 3 && i < 6)) windowAt(a, 20 + i * 19, 106 + f * 25, 10, 14, !!o.lit && hash(i, f, 3) > 0.2);
    door(a, 98, 178, 26, 32, '#4a3a44', !!o.open); a.rect(92, 172, 38, 5, hex(ruin ? '#8a8a96' : '#c9a45a'));
    wall(a, 208, 118, 72, 92, wk, 7); roof(a, 204, 104, 80, 18, ruin ? 'ash' : 'soot', 8, 6);
    const r = ramp(ruin ? '#77747f' : '#5e4838', 6); a.ox = 244; a.oy = 170; for (let i = 0; i < 12; i++) { const t = i / 12 * 6.283; a.cap(Math.cos(t) * 26, Math.sin(t) * 26, Math.cos(t) * 33, Math.sin(t) * 33, 3.4, 3.4, r); a.cap(0, 0, Math.cos(t) * 28, Math.sin(t) * 28, 1.2, 1.2, r, { line: false }); } a.ell(0, 0, 31, 31, r, { clip: (x, y) => Math.hypot(x, y) > 25 }); a.ell(0, 0, 5, 5, ramp(ruin ? '#8a8a96' : GOLD)); a.ox = 145; a.oy = 210;
    if (ruin) for (let q = 0; q < a.h; q++) for (let p = 0; p < a.w; p++) if (fbm(p / 20, q / 20, 12) + (1 - q / a.h) * 0.5 * ruin > 0.83) a.d[(q * a.w + p) * 4 + 3] = 0;
    if (ruin) a.settle();
    if (o.ivy) for (let p = 0; p < a.w; p++) for (let q = 0; q < a.h; q++) { const i = (q * a.w + p) * 4; if (a.d[i + 3] && fbm(p / 14, q / 14, 8) > 0.55) { const c = ramp('#5c8f4a', 5)[Math.floor(hash(p >> 1, q >> 1, 2) * 5)]!; a.d[i] = c[0]; a.d[i + 1] = c[1]; a.d[i + 2] = c[2]; } }
    a.outline(); return done(a);
  },
  // a wall across the river; `broken` leaves a gap in the middle
  dam: (o) => {
    const wc = num(o, 'w', 20), W = wc * 16, h = num(o, 'h', 92), a = new Art(W, h + 8, W / 2, h + 5), c = ramp(str(o, 'c', '#6a6474'), 6);
    for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) {
      const px = x % 48, rib = px < 7, row = y % 14; let l = rib ? 0.6 - px * 0.05 : 0.38 + hash(Math.floor(x / 16), Math.floor(y / 14), 3) * 0.14 - (row === 13 ? 0.18 : 0);
      if (!rib && (row === 3 || row === 10) && px % 8 === 3) l += 0.3;
      l -= y / h * 0.1; if (fbm(x / 9, y / 22, 5) > 0.62) l -= 0.12;
      a.put(x, y + 5, c[Math.max(0, Math.min(5, Math.floor(l * 6 + (((x + y) & 1) - 0.5) * 0.5)))]!);
    }
    for (let x = 0; x < W; x++) for (let y = 0; y < 5; y++) a.put(x, y + 3, c[y < 2 ? 5 : 3]!);
    if (o.gates) for (let i = 0; i < 3; i++) { const gx = W / 2 - 52 + i * 40; a.rect(gx, 40, 24, h - 38, [26, 20, 36]); for (let x = 0; x < 24; x += 4) a.rect(gx + x, 40, 2, h - 40, c[2]!); }
    if (o.broken) for (let y = 0; y < a.h; y++) for (let x = 0; x < W; x++) { const g = Math.abs(x - W / 2) - num(o, 'gap', 46) - (noise(y / 9, 1) - 0.5) * 26 - (1 - y / h) * 22; if (g < 0) a.d[(y * W + x) * 4 + 3] = 0; }
    a.outline(); return done(a);
  },
  hut: (o) => house({ w: 3, wh: 20, rh: 28, wall: 'reed', roof: 'reed', stilt: 8, ...o }),
  gate: (o, th) => done(mk(64, 62, (a) => { const c = palette(th).flag; for (const x of [-28, 14]) wall(a, a.ox + x, a.oy - 46, 14, 47, 'stone', 3, c); wall(a, a.ox - 28, a.oy - 56, 56, 14, 'stone', 5, c); if (!o.open) for (let j = 0; j < 42; j++) for (let i = 0; i < 28; i++) a.put(a.ox - 14 + i, a.oy - 41 + j, ramp('#5a3a30')[i % 7 === 6 ? 0 : j % 14 < 2 ? 1 : 2]!); }), undefined),
  doorway: (o, th) => done(mk(34, 44, (a) => { const c = stone(palette(th).flag); a.poly([[-14, 0], [-14, -26], [-8, -36], [8, -36], [14, -26], [14, 0]], c, { tex: speck(4) }); a.poly([[-9, 0], [-9, -23], [-5, -30], [5, -30], [9, -23], [9, 0]], [[14, 10, 24], [22, 16, 34]]); if (o.shut) wall(a, a.ox - 9, a.oy - 24, 18, 25, 'plank', 2); }), undefined),
  arch: (o, th) => done(mk(80, 74, (a) => { const c = palette(th).flag; wall(a, a.ox - 36, a.oy - 50, 14, 51, 'stone', 3, c); wall(a, a.ox + 22, a.oy - 38, 14, 39, 'stone', 3, c); a.shape(0, 0, 80, 40, stone(c), (x, y) => { const d = Math.hypot(x - 40, y - 34); return d < 34 && d > 22 && y < 26 && x < 58 ? [0, -0.4, 0.6] : null; }, { tex: speck(2, 0.4) }); void o; }), undefined),
  bunting: (o) => done(mk(num(o, 'w', 6) * 16, 22, (a) => { const n = num(o, 'w', 6) * 2; for (let x = 0; x < a.w; x++) a.put(x, 3 + Math.sin(x / a.w * 3.14) * 9, hex('#4a4050')); for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * a.w, y = 4 + Math.sin(x / a.w * 3.14) * 9; const c = ramp(['#e07a3c', '#efe3c8', '#4a8fa0', '#d9a441'][i % 4]!); for (let j = 0; j < 6; j++) a.rect(Math.round(x - 3 + j / 2), Math.round(y + j), 6 - j, 1, c[3]!); } }, false)),
  nest: () => done(mk(26, 34, (a) => { a.cap(0, 0, 0, -16, 1.4, 1, ramp(WOOD)); a.ell(0, -17, 9, 4, ramp('#8a6a44'), { tex: speck(3, 0.8) }); const z = ramp('#aab6c4', 6); a.ell(0, -22, 6, 4, z); a.cap(4, -23, 6, -29, 1.5, 1, z); a.cap(6, -29, 11, -28, 0.8, 0.5, ramp(GOLD)); }), [5, 2]),
  heron: () => done(mk(26, 38, (a) => { const z = ramp('#a9b6c8', 6), k = ramp('#4a5266'); a.cap(-1, 0, -1, -14, 0.7, 0.7, ramp('#8a7a5a')); a.cap(2, 0, 1, -14, 0.7, 0.7, ramp('#8a7a5a')); a.ell(-1, -17, 7.4, 4.4, z, {}, -0.35); a.cap(-7, -14, -9, -11, 1.6, 0.8, k); a.cap(4, -20, 5, -27, 1.8, 1.3, z); a.cap(5, -27, 3, -31, 1.3, 1.4, z); a.ell(4, -32, 2.8, 2.2, z); a.cap(1, -33, -2, -34, 0.7, 0.4, k); a.cap(6, -32, 12, -31, 0.9, 0.5, ramp(GOLD)); a.dot(4.6, -32.5, hex('#241a38')); }), [6, 2]),
  letters: () => done(mk(20, 14, (a) => { for (let i = 0; i < 4; i++) { a.rect(a.ox - 8 + i * 2, a.oy - 4 - i * 2, 11, 7, ramp('#e6dcc4')[2 + (i % 2)]!); a.rect(a.ox - 3 + i * 2, a.oy - 3 - i * 2, 2, 2, hex('#b8383c')); } }), [7, 2]),
  skylight: () => done(mk(40, 60, (a) => a.shape(0, 0, 40, 58, [[255, 236, 190]], (x, y) => (Math.abs(x - 20) < 8 + y * 0.18 ? [0, 0, 1] : null), { alpha: 0.2, line: false }), false)),
  // ---- things to do with fishing, letters and the sea
  rod: () => done(mk(26, 44, (a) => { a.cap(-3, 0, 7, -38, 0.9, 0.5, ramp('#8a5f3c')); a.cap(7, -38, 9, -14, 0.3, 0.3, ramp('#e6e0d0'), { line: false }); a.rect(a.ox + 7, a.oy - 15, 4, 3, hex('#d2483a')); a.rect(a.ox + 7, a.oy - 17, 4, 2, hex('#f2ead8')); a.cap(-6, -2, -6, -7, 3.4, 3, ramp('#6d7488')); a.ell(-6, -8, 3, 1.2, [[60, 110, 130]]); }), [6, 2]),
  puss: () => { const c = cat('grey', 'loaf', false); return { c, ox: c.width / 2, oy: c.height - 1, sh: [6, 2] }; },
  goldsign: (o) => done(mk(38, 56, (a) => { const r = ramp(WOOD); a.cap(-12, 0, -12, -46, 1.5, 1.3, r); a.cap(-12, -44, 10, -44, 1, 1, r); for (const x of [-4, 8]) a.rect(a.ox + x, a.oy - 43, 1, 5, hex('#3a3040')); a.rect(a.ox - 8, a.oy - 38, 22, 15, r[1]!); a.rect(a.ox - 7, a.oy - 37, 20, 13, hex(o.old ? '#8a8a96' : '#2f5f6c')); const z = ramp(o.old ? '#b0a890' : '#e8b03a'); a.ell(2, -31, 6, 3, z); a.poly([[7, -31], [11, -35], [11, -27]], z); a.dot(-2, -32, hex('#241a38')); }), [6, 2]),
  bigbones: () => done(mk(92, 40, (a) => { const w = ramp('#d8d0c0', 6); a.cap(-22, -5, 30, -4, 2, 1.4, w); for (let i = 0; i < 11; i++) { const x = -18 + i * 4.4, h = 24 * Math.sin((i + 1.4) / 12.4 * 3.14); a.cap(x, -5, x + 3, -5 - h, 1.3, 0.7, w); } a.poly([[-44, -3], [-34, -16], [-23, -14], [-22, -1], [-34, 0]], w); a.ell(-31, -10, 2.6, 2.4, [[40, 34, 56]]); a.poly([[30, -4], [42, -18], [38, -5], [43, 1]], w); for (let i = 0; i < 5; i++) a.poly([[-43 + i * 4, -3], [-41 + i * 4, -3], [-42 + i * 4, 1]], w); }), [40, 5]),
  board: (o) => done(mk(34, 36, (a) => { const r = ramp(WOOD); for (const x of [-12, 11]) a.rect(a.ox + x, a.oy - 28, 2, 29, r[1]!); a.rect(a.ox - 14, a.oy - 30, 29, 20, r[2]!); a.rect(a.ox - 12, a.oy - 28, 25, 16, hex(o.old ? '#5f6a70' : '#2f4a44')); const k = o.old ? [200, 206, 214] : [236, 240, 228]; for (const [x, y, w] of [[-9, -25, 4], [-3, -25, 5], [4, -25, 4], [-9, -20, 7], [1, -20, 8], [-9, -15, 5], [-2, -15, 4]] as const) a.rect(a.ox + x, a.oy + y, w, 1, k as [number, number, number]); a.rect(a.ox - 9, a.oy - 23, 1, 2, k as [number, number, number]); a.rect(a.ox - 6, a.oy - 23, 1, 2, k as [number, number, number]); }), [13, 2]),
  chalk: () => done(mk(40, 26, (a) => { const r = ramp('#8a8c98'); wall(a, a.ox - 17, a.oy - 19, 34, 20, 'ash', 3, r[2] ? '#7f818e' : undefined); const k: [number, number, number] = [240, 244, 250]; for (const [x, y, w] of [[-12, -15, 3], [-7, -15, 5], [0, -15, 2], [4, -15, 7], [-12, -10, 8], [-1, -10, 4], [5, -10, 5], [-12, -5, 4], [-6, -5, 9]] as const) { a.rect(a.ox + x, a.oy + y, w, 1, k); a.rect(a.ox + x, a.oy + y - 2, 1, 2, k); } }), [16, 3]),
  catbowl: (o) => done(mk(18, 12, (a) => { a.ell(0, -3, 6, 3, ramp(str(o, 'c', '#c9b28a'))); a.ell(0, -4, 4.4, 1.6, ramp(o.full ? '#b07a5a' : '#efe3c8')); }), [6, 2]),
  cords: (o) => done(mk(40, 38, (a) => { const r = ramp(WOOD), n = num(o, 'n', 6); for (const x of [-16, 15]) a.rect(a.ox + x, a.oy - 29, 2, 30, r[1]!); a.rect(a.ox - 18, a.oy - 30, 37, 2, r[3]!); for (let i = 0; i < n; i++) { const x = -13 + i * (26 / Math.max(1, n - 1)), L = 12 + Math.floor(hash(i, 3) * 10), c = ramp(['#d8c79a', '#e07a3c', '#4a8fb0', '#b5543a', '#7fa646'][i % 5]!); for (let j = 0; j < L; j++) a.dot(x + Math.sin(j * 0.6 + i) * 0.7, -28 + j, c[3]!, 1, 1); for (let j = 3; j < L; j += 5) a.dot(x, -28 + j, c[4]!, 3, 2); } }), [16, 3]),
  case: (o) => done(mk(38, 40, (a) => { const r = ramp('#6a4a38'); a.rect(a.ox - 16, a.oy - 12, 32, 13, r[2]!); a.rect(a.ox - 16, a.oy - 13, 32, 2, r[4]!); a.rect(a.ox - 8, a.oy - 8, 16, 5, hex('#efe3c8')); for (const y of [-7, -5]) a.rect(a.ox - 6, a.oy + y, 12, 1, hex('#7a6a5a')); a.rect(a.ox - 15, a.oy - 34, 30, 21, [150, 196, 204]); a.rect(a.ox - 14, a.oy - 33, 28, 20, [196, 226, 226]);
    const k = str(o, 'k', 'kettle'), x = a.ox, y = a.oy - 14; const put = (c: HTMLCanvasElement) => { const g = c.getContext('2d')!, im = g.getImageData(0, 0, c.width, c.height), z = Math.min(1, 26 / c.width, 19 / c.height), w = Math.floor(c.width * z), h = Math.floor(c.height * z); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = (Math.floor(j / z) * c.width + Math.floor(i / z)) * 4; if (im.data[q + 3]! > 100) a.put(Math.round(x - w / 2) + i, y - h + j, [im.data[q]!, im.data[q + 1]!, im.data[q + 2]!]); } };
    if (k === 'kettle' || k === 'spoon' || k === 'boot') put(fishPic(k, { body: k === 'boot' ? '#7a4f38' : k === 'spoon' ? '#c8a848' : '#6d7488', belly: '#888888', fin: '#888888', len: 26, ht: 18, shape: k }, 1)); else put(prop(k, o.p as O ?? {}, 'bell').c);
    for (let i = 0; i < 9; i++) a.put(a.ox - 11 + i, a.oy - 23 - i, [236, 250, 250]); for (const q of [-16, 15]) a.rect(a.ox + q, a.oy - 35, 1, 23, r[3]!); a.rect(a.ox - 16, a.oy - 35, 32, 1, r[4]!); }), [15, 3]),
  net: () => done(mk(48, 34, (a) => { const r = ramp(WOOD); for (const x of [-20, 19]) a.rect(a.ox + x, a.oy - 27, 2, 28, r[1]!); a.rect(a.ox - 21, a.oy - 28, 43, 2, r[3]!); const c = hex('#a8987a'); for (let i = 0; i < 40; i++) { const x = -18 + i, L = 15 + Math.sin(i / 37 * 3.14) * 8; for (let j = 0; j < L; j++) if ((i + j) % 5 === 0 || (i - j + 60) % 5 === 0) a.dot(x, -26 + j, c); if (i % 9 === 4) a.ell(x, -26 + L, 1.8, 1.8, ramp('#e07a3c')); } }), [19, 3]),
  buoy: () => done(mk(22, 30, (a) => { a.poly([[-7, -2], [-4, -14], [4, -14], [7, -2]], ramp('#d2483a')); a.rect(a.ox - 5, a.oy - 9, 11, 3, hex('#f2ead8')); a.ell(0, -2, 8, 3, ramp('#8a3a35')); a.cap(0, -14, 0, -22, 0.8, 0.8, ramp(IRON)); a.ell(0, -23, 2, 2, ramp('#ffe08a')); }), [8, 3]),
  sail: (o) => done(mk(70, 92, (a) => { const c = ramp(str(o, 'c', '#e07a3c')), h = ramp('#6a4a38'); a.poly([[-30, -13], [-22, 0], [22, 0], [32, -14], [20, -9], [-20, -9]], h, { tex: (_x, y) => (Math.floor(-y) % 4 === 0 ? -0.2 : 0) }); a.cap(0, -8, 0, -84, 1.4, 1, h); a.poly([[2, -82], [26, -18], [2, -16]], c, { tex: (x) => (Math.floor(x + 40) % 8 === 0 ? -0.14 : 0) }); a.poly([[-2, -74], [-22, -18], [-2, -16]], ramp('#efe3c8'), { tex: (x) => (Math.floor(x + 40) % 8 === 0 ? -0.14 : 0) }); a.poly([[0, -88], [9, -85], [0, -82]], ramp('#4a8fb0')); }), undefined),
  tower: (o) => done(mk(96, 170, (a) => { const w = ramp('#d8d2c6', 6), r2 = ramp('#b8483c', 6), rock = ramp('#6d7888', 6); a.ell(0, -4, 40, 13, rock, { tex: speck(4, 0.6) }); a.ell(-20, -9, 13, 9, rock, { tex: speck(5, 0.6) }); a.ell(22, -8, 12, 9, rock, { tex: speck(6, 0.6) }); const L = 9; for (let y = 0; y < 116; y++) { const q = 21 - y * 0.075, cx = y / 116 * L; for (let x = -q; x <= q; x++) { const band = Math.floor(y / 23) % 2, l = 0.62 - (x / q) * 0.34 + (hash(Math.floor((x + 40) / 7), Math.floor(y / 6), 3) - 0.5) * 0.12 - (y % 6 === 0 ? 0.12 : 0) - (y < 26 ? 0.12 : 0); a.dot(cx + x, -8 - y, (band ? r2 : w)[Math.max(0, Math.min(5, Math.floor(l * 6)))]!); } }
    a.rect(a.ox + L - 17, a.oy - 128, 34, 4, hex('#4a4a5c')); a.rect(a.ox + L - 11, a.oy - 145, 22, 17, o.lit ? [255, 240, 170] : [86, 104, 128]); for (let x = -11; x < 12; x += 5) a.rect(a.ox + L + x, a.oy - 145, 1, 17, hex('#3a3a4c')); a.poly([[L - 14, -145], [L + 14, -145], [L, -160]], ramp('#4a4a5c')); a.cap(L, -160, L, -166, 0.7, 0.7, ramp('#4a4a5c')); for (const y of [-52, -84]) { a.rect(a.ox + Math.round(-y / 116 * L) - 4, a.oy + y, 8, 11, hex('#33405a')); a.rect(a.ox + Math.round(-y / 116 * L) - 4, a.oy + y - 1, 8, 1, w[5]!); } a.poly([[-9, -6], [-9, -24], [-4, -30], [4, -30], [9, -24], [9, -6]], [[20, 16, 34], [30, 24, 46]]); for (let i = 0; i < 16; i++) a.dot(-20 + hash(i, 2) * 40, -9 - hash(i, 5) * 16, ramp('#4a7a5a')[2 + (i % 3)]!, 3, 2); }), [38, 8]),
  drift: (o) => done(mk(54, 40, (a) => { const v = num(o, 'v', 0), R = rng(v * 7 + 3), C = ['#7a4f38', '#6d7488', '#b98a3c', '#a8485a', '#4a7a8c', '#efe3c8', '#5a4a40']; a.ell(0, 0, 21, 15, ramp('#8a7a62', 6), { clip: (_x, y) => y < 1, tex: speck(v, 0.8) }); for (let i = 0; i < 20; i++) { const x = (R() - 0.5) * 38, y = -1 - R() * 17 * (1 - Math.abs(x) / 22), c = ramp(C[Math.floor(R() * C.length)]!), k = i % 5; if (k === 0) a.cap(x, y, x + 6, y - 3, 1.7, 1.4, c); else if (k === 1) a.ell(x, y, 3, 2.6, c); else if (k === 2) a.poly([[x - 3, y], [x - 2, y - 5], [x + 2, y - 5], [x + 3, y]], c); else if (k === 3) { a.rect(a.ox + x, a.oy + y - 4, 5, 4, c[3]!); a.rect(a.ox + x, a.oy + y - 4, 5, 1, c[4]!); } else a.ell(x, y, 2, 2, c, { clip: (p, q) => Math.hypot(p - x, q - y) > 1 }); } }), [20, 5]),
  raft: () => done(mk(20, 20, (a) => { const r = ramp('#9a7048'); for (let y = 0; y < 3; y++) a.rect(a.ox - 8, a.oy - 13 + y * 5, 17, 4, r[2 + (y % 2)]!); a.rect(a.ox - 7, a.oy - 14, 2, 16, hex('#c9b28a')); a.rect(a.ox + 5, a.oy - 14, 2, 16, hex('#c9b28a')); }), undefined),
  lens: (o) => done(mk(60, 84, (a) => { const m = ramp('#8a6a3a'); a.poly([[-18, 0], [-14, -12], [14, -12], [18, 0]], ramp('#4a4a5c')); a.rect(a.ox - 16, a.oy - 16, 32, 5, m[3]!); a.ell(0, -42, 19, 25, o.lit ? [[255, 220, 120], [255, 244, 190], [255, 255, 240]] : [[70, 96, 120], [120, 160, 176], [190, 220, 224]], { tex: (x, y) => (Math.floor(Math.hypot(x, (y + 42) * 0.8)) % 5 === 0 ? -0.24 : 0) }); for (const x of [-20, 19]) a.rect(a.ox + x, a.oy - 66, 2, 52, m[2]!); a.rect(a.ox - 18, a.oy - 70, 37, 5, m[3]!); a.poly([[-10, -70], [10, -70], [0, -80]], m); }), [18, 5]),
};
export const propKinds = () => Object.keys(PAINT);

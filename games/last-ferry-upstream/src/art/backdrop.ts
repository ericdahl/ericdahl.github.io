// The long view: sky, hills and what stands on the hill, for battles and the title.
import { Art, bayer, fbm, hash, hex, mix, noise, ramp } from './px';
import { palette } from './ground';
import { prop } from './props';
import { ctxOf, makeCanvas } from './px';

interface Look { sky: [string, string, string]; far: string; mid: string; near: string; ground: string; g2: string }
const SKY: Record<string, Look> = {
  reed: { sky: ['#5f9ab8', '#e8b46a', '#ffe2a0'], far: '#8fa07a', mid: '#6a8a4a', near: '#4f7038', ground: 'grass', g2: 'meadow' },
  bell: { sky: ['#5a88b4', '#b8cbd0', '#f0dcb4'], far: '#8a94a0', mid: '#6f8260', near: '#54704a', ground: 'grass', g2: 'dirt' },
  mill: { sky: ['#4a4a5c', '#8a7a74', '#c9a07a'], far: '#6d6670', mid: '#55525a', near: '#454848', ground: 'cobble', g2: 'dirt' },
  mill2: { sky: ['#4f8fc0', '#a8d0dc', '#fae8c4'], far: '#8f9aa8', mid: '#6f8a68', near: '#54784c', ground: 'cobble', g2: 'grass' },
  quiet: { sky: ['#4a5470', '#8892ac', '#c0c8d8'], far: '#7d86a0', mid: '#68708a', near: '#565d74', ground: 'snow', g2: 'bed' },
  quiet2: { sky: ['#4a9ac0', '#a4dcd8', '#f4f4c8'], far: '#8fb0a8', mid: '#5f9a74', near: '#468058', ground: 'grass', g2: 'meadow' },
  weir: { sky: ['#1c2450', '#3f5a9a', '#8fb0d8'], far: '#46588a', mid: '#36487a', near: '#2c3a66', ground: 'moss', g2: 'flag' },
  sea: { sky: ['#4a9ac8', '#a8dce0', '#ffeac0'], far: '#5aa0b8', mid: '#4a90ac', near: '#8fae74', ground: 'sand', g2: 'mud' },
  light: { sky: ['#142038', '#22405a', '#38647a'], far: '#3a5a6c', mid: '#4a6e7c', near: '#1f3a4c', ground: 'flag', g2: 'flag' },
  crypt: { sky: ['#1a1428', '#2a2240', '#3a3054'], far: '#3a3252', mid: '#4a4064', near: '#2c2440', ground: 'flag', g2: 'flag' },
  belfry: { sky: ['#1c2048', '#3a4a86', '#7a8fc0'], far: '#5a5a80', mid: '#4a4668', near: '#2f2a48', ground: 'plank', g2: 'plank' },
  barrow: { sky: ['#1c1420', '#33242c', '#4a3634'], far: '#4a3a38', mid: '#5a463e', near: '#33262a', ground: 'dirt', g2: 'dirt' },
  dam: { sky: ['#1e2236', '#343c58', '#4c5878'], far: '#46506e', mid: '#56607e', near: '#2c3248', ground: 'brick', g2: 'grate' },
  factory: { sky: ['#241a24', '#43302f', '#6a4438'], far: '#54403e', mid: '#644a44', near: '#33262c', ground: 'plank', g2: 'brick' },
};
const SETS: Record<string, string> = { crypt: 'bell', belfry: 'bell', barrow: 'reed', dam: 'quiet', factory: 'mill', light: 'light', weir: 'weir' };

/** w by h, with the ground starting at `hz`. `what` is a place kind (wood, fen) or an indoor set. */
export function backdrop(theme: string, what: string, w: number, h: number, hz: number, seed = 1): HTMLCanvasElement {
  const indoor = !!SETS[what] && what !== 'weir', L = SKY[SETS[what] ? what : theme] ?? SKY.bell!, pal = palette(SETS[what] && what !== 'weir' ? SETS[what]! : what === 'weir' ? 'weir' : theme);
  const a = new Art(w, h), s0 = hex(L.sky[0]), s1 = hex(L.sky[1]), s2 = hex(L.sky[2]);
  for (let y = 0; y < hz; y++) for (let x = 0; x < w; x++) {
    let t = y / hz + bayer(x, y) * 0.07; const c = t < 0.6 ? mix(s0, s1, Math.floor(t / 0.6 * 9) / 9) : mix(s1, s2, Math.floor((t - 0.6) / 0.4 * 7) / 7);
    a.put(x, y, c);
    if (!indoor) { const n = fbm(x / 70 + seed, y / 16, seed); if (n > 0.56) a.put(x, y, mix(c, theme === 'mill' || theme === 'quiet' ? [150, 146, 156] : [255, 250, 236], Math.floor(Math.min(1, (n - 0.56) * 6) * 4 + bayer(x, y)) / 5)); }
  }
  if (indoor) wallSet(a, what, L, hz, seed);
  else {
    const line = (base: number, amp: number, f: number, col: string, sd: number, trees = 0) => { const r = ramp(col, 6); for (let x = 0; x < w; x++) { let top = base - fbm(x / f, 0.5, seed + sd) * amp; if (trees) top -= Math.abs(Math.sin(x * 0.5 + noise(x / 5, sd) * 6)) * trees * noise(x / 9, sd + 3) * 2; for (let y = Math.floor(top); y < hz + 2; y++) { const l = 0.62 - (y - top) / 46 + (noise(x / 5, y / 3, sd) - 0.5) * 0.16; a.put(x, y, r[Math.max(0, Math.min(5, Math.floor(l * 6 + bayer(x, y))))]!); } } };
    if (theme === 'sea') { for (let y = hz - 26; y < hz + 2; y++) for (let x = 0; x < w; x++) { const r = ramp(L.far, 6), l = 0.72 - (y - hz + 26) / 60 + (noise(x / 16, y / 1.6, seed) > 0.7 ? 0.22 : 0); a.put(x, y, r[Math.max(0, Math.min(5, Math.floor(l * 6 + bayer(x, y) * 0.6)))]!); } } else { line(hz - 14, 44, 80, L.far, 3); line(hz - 6, 30, 46, L.mid, 9, 3); }
  }
  const c = a.canvas(), g = ctxOf(c);
  if (!indoor && what !== 'weir') {
    // the hill, and what each age has put on it
    const k = theme === 'sea' ? 'tower' : theme === 'reed' ? 'menhir' : theme === 'bell' ? 'abbey' : 'mill', hx = w * 0.56;
    g.globalAlpha = 0.92;
    if (k === 'menhir') for (let i = 0; i < 7; i++) { const q = prop('menhir', { v: i % 4 }, 'reed').c; g.drawImage(q, hx - 60 + i * 20, hz - 52 - Math.sin(i / 6 * 3.14) * 6, q.width * 0.8, q.height * 0.8); }
    else { const q = prop(k, theme.startsWith('quiet') ? { ruin: 1, ivy: theme === 'quiet2' ? 1 : undefined } : { lit: 1 }, theme).c; const z = k === 'tower' ? 0.42 : 0.6; g.imageSmoothingEnabled = false; g.drawImage(q, hx - q.width * z / 2, hz - q.height * z + 4, q.width * z, q.height * z); }
    g.globalAlpha = 1;
  }
  // near things along the horizon
  const kinds: Record<string, string[]> = { wood: ['tree', 'tree', 'pine', 'bush', 'fern'], fen: ['reeds', 'reeds', 'bush', 'tree'], gorge: ['pine', 'rock', 'pine', 'tree'], strand: ['reeds', 'rock', 'drift', 'reeds', 'rock', 'buoy', 'net'], town: ['bush', 'tree', 'fence'], hill: ['tree', 'rock', 'bush'], weir: ['menhir', 'rock', 'reeds'] };
  const b = new Art(w, h - hz + 26); // ground with a ragged top, laid over the far view
  const gr = ramp(pal[L.ground] ?? pal.grass!, 6), g2 = ramp(pal[what === 'fen' && theme !== 'quiet' ? 'mud' : what === 'gorge' ? 'dirt' : L.g2] ?? pal.dirt!, 6);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < w; x++) {
    const yy = y - 8 - noise(x / 14, 1, seed) * 5; if (yy < 0 && !indoor) continue; if (indoor && y < 26) continue;
    const z = 24 / (y + 14), px = (x - w / 2) * z * 1.6, py = z * 150, tile = L.ground === 'flag' || L.ground === 'plank' || L.ground === 'cobble' || L.ground === 'brick';
    let l: number, r = gr;
    if (tile) { const row = Math.floor(py / 9), cx = px + (row % 2) * 9, e = Math.abs(((cx % 18) + 18) % 18), f = ((py % 9) + 9) % 9; l = e < z * 1.5 || f < z * 1.4 ? 0.12 : 0.36 + hash(Math.floor(cx / 18), row, seed) * 0.24; }
    else { const n = fbm(px / 26, py / 13, seed); l = 0.3 + n * 0.42 + (hash(x, y, seed) > 0.94 ? 0.16 : 0); if (fbm(px / 60 + 9, py / 26, seed + 4) > 0.56) r = g2; }
    l -= Math.max(0, (y / b.h - 0.55)) * 0.3; if (indoor && y < 34) l -= 0.12;
    b.put(x, y, r[Math.max(0, Math.min(5, Math.floor(l * 6 + bayer(x, y) * 0.8)))]!);
  }
  g.imageSmoothingEnabled = false;
  if (!indoor) for (let i = 0; i < 26; i++) { const x = (hash(i, 3, seed) * 1.1 - 0.05) * w, set = kinds[theme === 'sea' && what === 'town' ? 'strand' : what] ?? kinds.wood!, q = prop(set[Math.floor(hash(i, 5, seed) * set.length)]!, { v: i % 4 }, what === 'weir' ? 'weir' : theme.startsWith('quiet') ? theme : theme.replace('2', '')); g.globalAlpha = 1; g.drawImage(q.c, x - q.ox, hz + 1 + (i % 3) * 2 - q.oy); }
  g.drawImage(b.canvas(), 0, hz - 26 + (indoor ? 0 : 14));
  return c;
}
function wallSet(a: Art, what: string, L: Look, hz: number, seed: number) {
  const r = ramp(L.far, 6), m = ramp(L.mid, 6), n = ramp(L.near, 6), w = a.w;
  for (let y = 0; y < hz; y++) for (let x = 0; x < w; x++) {
    let l: number;
    if (what === 'barrow') { const v = noise(x / 9, y / 16, seed), q = noise(x / 22, y / 9, seed + 2); l = 0.12 + v * 0.3 + (q > 0.6 ? 0.12 : 0) + y / hz * 0.1; }
    else if (what === 'dam') { l = 0.26 + hash(Math.floor(x / 40), Math.floor(y / 22), seed) * 0.12 + (y % 22 === 0 || x % 40 === 0 ? -0.18 : 0) + (x % 40 === 4 && y % 11 === 5 ? 0.3 : 0); }
    else { const h = what === 'factory' ? 6 : 12, bw = what === 'factory' ? 14 : 24, row = Math.floor(y / h), xx = x + (row % 2) * bw / 2; l = y % h === 0 || Math.floor(xx) % bw === 0 ? 0.06 : 0.22 + hash(Math.floor(xx / bw), row, seed) * 0.16; }
    l += Math.max(0, 0.24 - Math.abs(x - w * 0.5) / w * 0.5);
    a.put(x, y, r[Math.max(0, Math.min(5, Math.floor(l * 6 + bayer(x, y) * 0.8)))]!);
  }
  const step = what === 'factory' ? 96 : 84;
  for (let i = -1; i < w / step + 1; i++) {
    const x = i * step + 20;
    if (what === 'belfry') { a.shape(x, 14, x + 56, hz - 14, [[70, 90, 150], [110, 136, 190], [170, 190, 220]], (px, py) => (py > 40 || Math.hypot(px - x - 28, py - 42) < 28 ? [0, (py - 60) / 90, 0.6] : null)); for (let k = 0; k < 6; k++) a.dot(x + 8 + hash(i, k) * 40, 20 + hash(k, i, 3) * 50, [240, 244, 255]); }
    if (what === 'crypt') a.shape(x, 18, x + 48, hz - 4, [[14, 10, 22], [24, 18, 36]], (px, py) => (py > 42 || Math.hypot(px - x - 24, py - 42) < 24 ? [0, 0, 0.6] : null));
    if (what === 'factory') { a.shape(x, 20, x + 44, 74, [[180, 96, 50], [236, 160, 80], [255, 214, 130]], (px, py) => (Math.floor(px - x) % 11 > 1 && Math.floor(py - 20) % 13 > 1 ? [0, 0, 0.5] : null)); a.cap(x + 70, 0, x + 70, hz, 5, 5, n); }
    if (what === 'dam') { a.ell(x + 30, 46, 22, 22, m); a.ell(x + 30, 46, 15, 15, [[20, 24, 40], [34, 40, 62]]); for (let k = 0; k < 6; k++) a.cap(x + 30, 46, x + 30 + Math.cos(k * 1.047 + i) * 20, 46 + Math.sin(k * 1.047 + i) * 20, 2, 2, m, { line: false }); }
    if (what === 'light') { a.ell(x + 30, 44, 17, 17, m); a.ell(x + 30, 44, 12, 12, [[34, 96, 116], [70, 150, 164], [150, 214, 214]], { tex: (px, py) => Math.sin(py * 0.5 + px * 0.12) * 0.3 }); for (let k = 0; k < 9; k++) a.cap(x + 62 + Math.sin(k * 0.9 + i) * 3, k * 9, x + 62 + Math.sin(k * 0.9 + 0.9 + i) * 3, k * 9 + 9, 2.2, 2, [[34, 74, 66], [54, 104, 84]], { line: false }); }
    if (what === 'barrow') a.poly([[x + 20, hz], [x + 22, 40], [x + 32, 26], [x + 42, 44], [x + 46, hz]], m, { tex: (px, py) => (fbm(px / 7, py / 7, i + 5) - 0.5) * 0.5 });
    if (what === 'crypt' || what === 'belfry') a.poly([[x - 16, hz], [x - 14, 10], [x - 18, 0], [x - 2, 0], [x - 6, 10], [x - 4, hz]], m, { tex: (px, py) => (fbm(px / 6, py / 6, i) - 0.5) * 0.3 });
  }
}
void makeCanvas;

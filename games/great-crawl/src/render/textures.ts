import * as THREE from 'three';
import type { House, Rug } from '../sim/house';
import { rng } from '../sim/util';
import { LAYER } from './geo';

type Ctx = CanvasRenderingContext2D;
let maker = (w: number, h: number): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const setCanvasMaker = (f: typeof maker): void => { maker = f; };
export const canvas = (w: number, h: number): [HTMLCanvasElement, Ctx] => { const c = maker(w, h); return [c, c.getContext('2d', { willReadFrequently: true })!]; };
export const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

const S = 256;
/** Red says how much of the second colour, green says how light. */
const px = (mix: number, light: number) => `rgb(${Math.round(mix * 255)},${Math.round(light * 255)},0)`;

function paintLayer(g: Ctx, name: string): void {
  const r = rng(name.length * 77 + name.charCodeAt(0)); g.fillStyle = px(0, 0.5); g.fillRect(0, 0, S, S);
  const speck = (n: number, a: number, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = px(0, 0.5 + (r() - 0.5) * a); g.fillRect(r() * S, r() * S, 1 + r() * s, 1 + r() * s); } };
  if (name === 'plain') speck(300, 0.03, 6);
  if (name === 'wood') { for (let y = 0; y < S; y++) { const v = 0.5 + Math.sin(y * 0.29 + Math.sin(y * 0.05) * 3) * 0.03 + (r() - 0.5) * 0.05; g.fillStyle = px(0, v); g.fillRect(0, y, S, 1); } for (let i = 0; i < 50; i++) { g.fillStyle = px(0, 0.42); g.fillRect(r() * S, r() * S, 20 + r() * 60, 1); } }
  if (name === 'fabric') for (let y = 0; y < S; y += 4) for (let x = 0; x < S; x += 4) { g.fillStyle = px(0, 0.5 + (((x + y) / 4) % 2 ? 0.035 : -0.035) + (r() - 0.5) * 0.05); g.fillRect(x, y, 4, 4); }
  if (name === 'knit') { // rows of little Vs, with a broad stripe of the second colour
    const n = 8, w = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const m = j % 8 === 2 || j % 8 === 3 || (j % 8 === 6 && i % 2) ? 1 : 0; for (const k of [0, 1]) { g.save(); g.translate(i * w + (k ? w * 0.72 : w * 0.28), j * w + w / 2); g.rotate(k ? 0.5 : -0.5); const q = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.62); q.addColorStop(0, px(m, 0.6)); q.addColorStop(1, px(m, 0.36)); g.fillStyle = q; g.beginPath(); g.ellipse(0, 0, w * 0.27, w * 0.62, 0, 0, 7); g.fill(); g.restore(); } }
  }
  if (name === 'tile') { speck(200, 0.03, 8); g.fillStyle = px(0, 0.38); g.fillRect(0, 0, S, 5); g.fillRect(0, 0, 5, S); g.fillStyle = px(0, 0.56); g.fillRect(5, 5, S, 3); g.fillRect(5, 5, 3, S); }
  if (name === 'check') { g.fillStyle = px(1, 0.5); g.fillRect(0, 0, S / 2, S / 2); g.fillRect(S / 2, S / 2, S / 2, S / 2); speck(260, 0.02, 6); for (let i = 0; i < 260; i++) { /* keep the mix under the specks */ } g.globalAlpha = 1; g.fillStyle = px(1, 0.5); g.fillRect(4, 4, S / 2 - 8, S / 2 - 8); g.fillRect(S / 2 + 4, S / 2 + 4, S / 2 - 8, S / 2 - 8); }
  if (name === 'boards') { const n = 4, w = S / n; for (let i = 0; i < n; i++) { const base = 0.5 + (r() - 0.5) * 0.09; for (let y = 0; y < w; y++) { g.fillStyle = px(0, base + Math.sin(y * 0.7 + i) * 0.012 + (r() - 0.5) * 0.035); g.fillRect(0, i * w + y, S, 1); } for (let k = 0; k < 14; k++) { g.fillStyle = px(0, base - 0.05); g.fillRect(r() * S, i * w + r() * w, 20 + r() * 70, 1); } g.fillStyle = px(0, 0.3); g.fillRect(0, i * w, S, 2); g.fillRect(((i * 97) % S), i * w, 2, w); } }
  if (name === 'paper') speck(900, 0.05, 2);
  if (name === 'metal') for (let x = 0; x < S; x++) { g.fillStyle = px(0, 0.5 + (r() - 0.5) * 0.025); g.fillRect(x, 0, 1, S); }
  if (name === 'foam') for (let i = 0; i < 70; i++) { const q = 8 + r() * 26, x = r() * S, y = r() * S; for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) { const h = g.createRadialGradient(x + a - q * 0.3, y + b - q * 0.3, 0, x + a, y + b, q); h.addColorStop(0, px(0, 0.56)); h.addColorStop(0.8, px(0, 0.51)); h.addColorStop(1, px(0, 0.45)); g.fillStyle = h; g.beginPath(); g.arc(x + a, y + b, q, 0, 7); g.fill(); } }
  if (name === 'wall') { // small stars and dots on wallpaper
    speck(300, 0.015, 5); for (const [x, y, k] of [[64, 64, 0], [192, 192, 0], [192, 64, 1], [64, 192, 1]] as const) { g.fillStyle = px(0.5, 0.52); g.beginPath(); if (k) g.arc(x, y, 7, 0, 7); else for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 - 1.57, q = i % 2 ? 7 : 17; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); } }
}
export function layers(): THREE.DataArrayTexture {
  const names = Object.keys(LAYER), d = new Uint8Array(S * S * 4 * names.length);
  names.forEach((n, i) => { const [, g] = canvas(S, S); paintLayer(g, n); d.set(g.getImageData(0, 0, S, S).data, i * S * S * 4); });
  const t = new THREE.DataArrayTexture(d, S, S, names.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** The rugs, painted from above over the whole house. Alpha is how deep the pile is. */
export const MAPW = 340, MAPH = 290;
function rug(g: Ctx, r: Rug): void {
  const [a, b, c, d] = r.pal.map(hex); g.save(); g.translate(r.x, r.z);
  const fill = (col: string, f: () => void) => { g.fillStyle = col; g.beginPath(); f(); g.fill(); };
  if (r.kind === 0) { // a sun, in rings
    const R = r.hx; fill(d, () => g.arc(0, 0, R, 0, 7)); fill(a, () => g.arc(0, 0, R * 0.92, 0, 7)); for (let i = 0; i < 16; i++) { const t = (i / 16) * 6.283; fill(i % 2 ? b : c, () => { g.moveTo(Math.cos(t - 0.14) * R * 0.44, Math.sin(t - 0.14) * R * 0.44); g.lineTo(Math.cos(t) * R * 0.82, Math.sin(t) * R * 0.82); g.lineTo(Math.cos(t + 0.14) * R * 0.44, Math.sin(t + 0.14) * R * 0.44); }); } fill(b, () => g.arc(0, 0, R * 0.42, 0, 7)); fill(a, () => g.arc(0, 0, R * 0.35, 0, 7)); fill(b, () => g.arc(0, 0, R * 0.3, 0, 7)); fill(c, () => { g.arc(-R * 0.1, -R * 0.05, R * 0.03, 0, 7); }); fill(c, () => g.arc(R * 0.1, -R * 0.05, R * 0.03, 0, 7)); g.strokeStyle = c; g.lineWidth = R * 0.025; g.beginPath(); g.arc(0, 0, R * 0.14, 0.4, 2.74); g.stroke();
  } else {
    const box = (col: string, m: number) => { g.fillStyle = col; g.fillRect(-r.hx + m, -r.hz + m, 2 * (r.hx - m), 2 * (r.hz - m)); };
    if (r.kind === 1) { box(a, 0); box(b, 0.8); box(a, 1.4); for (let x = -r.hx + 5; x < r.hx - 2; x += 9) { fill(c, () => { g.moveTo(x, -4); g.lineTo(x + 4, 0); g.lineTo(x, 4); g.lineTo(x - 4, 0); }); fill(b, () => { g.moveTo(x, -2); g.lineTo(x + 2, 0); g.lineTo(x, 2); g.lineTo(x - 2, 0); }); fill(d, () => g.arc(x + 4.5, -4.6, 0.7, 0, 7)); fill(d, () => g.arc(x + 4.5, 4.6, 0.7, 0, 7)); } }
    if (r.kind === 2) { box(a, 0); for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(-r.hx, -r.hz + (i / 9) * 2 * r.hz, 2 * r.hx, (2 * r.hz) / 9); } }
    if (r.kind === 3) { box(b, 0); box(a, 1.6); box(d, 4); box(a, 5); const w = 12; for (let j = -2; j <= 2; j++) for (let i = -4; i <= 4; i++) { const x = i * w, z = j * w; fill((i + j) % 2 ? c : d, () => { g.moveTo(x, z - 5.4); g.quadraticCurveTo(x + 1.6, z - 1.6, x + 5.4, z); g.quadraticCurveTo(x + 1.6, z + 1.6, x, z + 5.4); g.quadraticCurveTo(x - 1.6, z + 1.6, x - 5.4, z); g.quadraticCurveTo(x - 1.6, z - 1.6, x, z - 5.4); }); fill((i + j) % 2 ? b : c, () => g.arc(x, z, 1.5, 0, 7)); } }
  }
  g.restore();
}
export function floorMap(h: House): { rugs: THREE.DataTexture; shade: THREE.DataTexture } {
  const k = 6, W = MAPW * k, H = MAPH * k, [, g] = canvas(W, H); g.setTransform(k, 0, 0, k, 0, 0); for (const r of h.rugs) rug(g, r);
  const d = g.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H * 4); out.set(d);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (d[i + 3] < 128) { out[i + 3] = 0; continue; } let f = 0; for (const r of h.rugs) if (Math.abs(x / k - r.x) <= r.hx && Math.abs(y / k - r.z) <= r.hz) f = Math.max(f, r.fuzz); out[i + 3] = 90 + f * 100; }
  const rugs = new THREE.DataTexture(out, W, H); rugs.minFilter = rugs.magFilter = THREE.LinearFilter; rugs.colorSpace = THREE.SRGBColorSpace; rugs.needsUpdate = true;
  // Soft dark under and around furniture
  const q = 2, w = MAPW * q, e = MAPH * q; let a = new Float32Array(w * e);
  for (const s of h.world.all) {
    if (s.y0 > 22 || s.y1 < 0.3 || s === h.lint || s.hx > 160 || s.hz > 140) continue; const m = 0.95 * Math.max(0, 1 - s.y0 / 24), ex = Math.abs(s.c) * s.hx + Math.abs(s.s) * s.hz, ez = Math.abs(s.s) * s.hx + Math.abs(s.c) * s.hz;
    for (let y = Math.max(0, Math.floor((s.z - ez) * q)); y <= Math.min(e - 1, (s.z + ez) * q); y++) for (let x = Math.max(0, Math.floor((s.x - ex) * q)); x <= Math.min(w - 1, (s.x + ex) * q); x++) { const dx = (x + 0.5) / q - s.x, dz = (y + 0.5) / q - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (s.k === 'cyl' ? dx * dx + dz * dz < s.hx * s.hx : Math.abs(lx) < s.hx && Math.abs(lz) < s.hz) a[y * w + x] = Math.max(a[y * w + x], m); }
  }
  for (let pass = 0; pass < 3; pass++) for (const [st, n, o, c] of [[1, w, w, e], [w, e, 1, w]] as const) { const R = pass ? 5 : 3, b = new Float32Array(a.length); for (let l = 0; l < c; l++) { let sum = 0; for (let i = -R; i < n; i++) { if (i + R < n) sum += a[l * o + (i + R) * st]; if (i - R - 1 >= 0) sum -= a[l * o + (i - R - 1) * st]; if (i >= 0) b[l * o + i * st] = sum / (2 * R + 1); } } a = b; }
  const sh = new Uint8Array(w * e * 4); for (let i = 0; i < a.length; i++) { sh[i * 4] = Math.min(255, a[i] * 255); sh[i * 4 + 3] = 255; }
  const shade = new THREE.DataTexture(sh, w, e); shade.minFilter = shade.magFilter = THREE.LinearFilter; shade.needsUpdate = true;
  return { rugs, shade };
}

/** Little pictures for the walls and the fridge. */
export function picture(g: Ctx, p: string, w: number, h: number): void {
  const f = (c: string, fn: () => void) => { g.fillStyle = c; g.beginPath(); fn(); g.fill(); }, star = (x: number, y: number, r: number) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 - 1.57, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } };
  if (p === 'tv') { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#1c2030'); q.addColorStop(0.5, '#2b3247'); q.addColorStop(0.55, '#1f2435'); q.addColorStop(1, '#171a28'); g.fillStyle = q; g.fillRect(0, 0, w, h); return; }
  if (p === 'drawing') { g.fillStyle = '#fffdf5'; g.fillRect(0, 0, w, h); g.lineWidth = w * 0.02; g.lineCap = 'round'; const s = (c: string, fn: () => void) => { g.strokeStyle = c; g.beginPath(); fn(); g.stroke(); }; s('#e8a33d', () => g.arc(w * 0.8, h * 0.2, w * 0.09, 0, 7)); for (let i = 0; i < 3; i++) { const x = w * (0.28 + i * 0.2), k = [1, 0.9, 0.55][i], c = ['#3f7f86', '#d9534a', '#7fae58'][i]; s(c, () => g.arc(x, h * (0.85 - 0.45 * k), w * 0.07 * (0.7 + k * 0.4), 0, 7)); s(c, () => { g.moveTo(x, h * (0.92 - 0.42 * k)); g.lineTo(x, h * 0.78); g.lineTo(x - w * 0.05, h * 0.9); g.moveTo(x, h * 0.78); g.lineTo(x + w * 0.05, h * 0.9); g.moveTo(x - w * 0.08, h * (0.9 - 0.25 * k)); g.lineTo(x + w * 0.08, h * (0.9 - 0.25 * k)); }); } s('#5b8f4a', () => { g.moveTo(w * 0.05, h * 0.92); g.lineTo(w * 0.95, h * 0.92); }); return; }
  g.fillStyle = '#fbf5e6'; g.fillRect(0, 0, w, h); const m = w * 0.07; g.save(); g.beginPath(); g.rect(m, m, w - 2 * m, h - 2 * m); g.clip();
  if (p === 'moon') { g.fillStyle = '#35507d'; g.fillRect(0, 0, w, h); f('#f7dc8a', () => g.arc(w * 0.5, h * 0.5, w * 0.24, 0, 7)); f('#35507d', () => g.arc(w * 0.6, h * 0.44, w * 0.2, 0, 7)); for (const [x, y, r] of [[0.25, 0.25, 0.05], [0.75, 0.75, 0.04], [0.8, 0.28, 0.06], [0.24, 0.76, 0.035]]) f('#fdf3cf', () => star(x * w, y * h, r * w)); }
  if (p === 'whale') { g.fillStyle = '#bfe0e4'; g.fillRect(0, 0, w, h); f('#5b9cb0', () => g.rect(0, h * 0.62, w, h)); f('#46709a', () => { g.arc(w * 0.48, h * 0.62, w * 0.24, Math.PI, 0); g.lineTo(w * 0.86, h * 0.42); g.lineTo(w * 0.84, h * 0.7); g.lineTo(w * 0.24, h * 0.72); }); f('#fff', () => g.arc(w * 0.36, h * 0.54, w * 0.018, 0, 7)); f('#eaf6f7', () => { g.arc(w * 0.44, h * 0.26, w * 0.04, 0, 7); g.arc(w * 0.52, h * 0.22, w * 0.045, 0, 7); g.arc(w * 0.48, h * 0.3, w * 0.03, 0, 7); }); }
  if (p === 'hills') { g.fillStyle = '#f7d9a8'; g.fillRect(0, 0, w, h); f('#f08e5a', () => g.arc(w * 0.62, h * 0.45, w * 0.13, 0, 7)); f('#8fae6a', () => g.ellipse(w * 0.25, h, w * 0.5, h * 0.5, 0, 0, 7)); f('#648f5b', () => g.ellipse(w * 0.85, h * 1.05, w * 0.5, h * 0.48, 0, 0, 7)); f('#3f6f55', () => g.ellipse(w * 0.45, h * 1.2, w * 0.6, h * 0.42, 0, 0, 7)); }
  if (p === 'boat') { g.fillStyle = '#d7ebe6'; g.fillRect(0, 0, w, h); f('#4f93a8', () => g.rect(0, h * 0.68, w, h)); f('#d9534a', () => { g.moveTo(w * 0.25, h * 0.62); g.lineTo(w * 0.75, h * 0.62); g.lineTo(w * 0.65, h * 0.78); g.lineTo(w * 0.35, h * 0.78); }); f('#fff', () => { g.moveTo(w * 0.52, h * 0.18); g.lineTo(w * 0.52, h * 0.58); g.lineTo(w * 0.74, h * 0.58); }); f('#f3b843', () => { g.moveTo(w * 0.48, h * 0.26); g.lineTo(w * 0.48, h * 0.58); g.lineTo(w * 0.3, h * 0.58); }); }
  g.restore();
}

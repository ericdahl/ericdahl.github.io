import type { Look } from '../sim/types';
import { clamp, hash2, mix, shade, type Ctx } from '../render/canvas';
import { cached } from './gui';

export type Mood = 'calm' | 'angry' | 'sad' | 'smile' | 'shock' | 'grim';

const LEAD = '#17121c';
type P = [number, number][];

/** Stained-glass busts: flat panes, dark leading, light from the upper left. Drawn in a 100 by 120 box. */
/** `face` 1 is mid-word, 2 is mid-blink. */
export function portrait(look: Look, job: string, mood: Mood = 'calm', px = 200, face = 0): HTMLCanvasElement {
  const key = `p${face}:${px}:${mood}:${job}:${JSON.stringify(look)}`;
  return cached(key, px, px * 1.2, (g) => { g.scale(px / 100, px / 100); g.lineJoin = 'round'; g.lineCap = 'round'; paint(g, look, job, mood, face); });
}

function poly(g: Ctx, p: P, fill: string, lead = 1.5): void {
  g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.fillStyle = fill; g.fill();
  if (lead) { g.lineWidth = lead; g.strokeStyle = LEAD; g.stroke(); }
}
/** A closed smooth curve through points. */
function blob(g: Ctx, p: P, fill: string, lead = 1.6): void {
  g.beginPath();
  const n = p.length, m = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const s = m(p[n - 1], p[0]);
  g.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const e = m(p[i], p[(i + 1) % n]); g.quadraticCurveTo(p[i][0], p[i][1], e[0], e[1]); }
  g.closePath(); g.fillStyle = fill; g.fill();
  if (lead) { g.lineWidth = lead; g.strokeStyle = LEAD; g.stroke(); }
}
const line = (g: Ctx, p: P, w: number, c = LEAD) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
const curve = (g: Ctx, a: number[], c: number[], b: number[], w: number, col = LEAD) => { g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(c[0], c[1], b[0], b[1]); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };

function backdrop(g: Ctx, c1: string, c2: string, seed: number, dark = 0): void {
  g.fillStyle = shade(c1, -0.45); g.fillRect(0, 0, 100, 120);
  const cx = 50, cy = 46, n = 14;
  // Rays of glass, then a border of small panes
  for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832 + r * 0.22, b = ((i + 1) / n) * 6.2832 + r * 0.22, r0 = 16 + r * 24, r1 = 40 + r * 24;
    const v = hash2(i, r, seed);
    const col = shade(v < 0.2 ? c2 : v < 0.55 ? c1 : mix(c1, '#20283f', 0.45), -0.12 - dark + (Math.cos(a + 2.4) * 0.5 + 0.5) * 0.36 + (hash2(i, r, seed + 5) - 0.5) * 0.14);
    poly(g, [[cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1], [cx + Math.cos(b) * r1, cy + Math.sin(b) * r1], [cx + Math.cos(b) * r0, cy + Math.sin(b) * r0]], col, 1.1);
  }
  g.beginPath(); g.arc(cx, cy, 17, 0, 7); g.fillStyle = mix(c2, '#fff2c8', 0.45); g.fill(); g.lineWidth = 1.2; g.strokeStyle = LEAD; g.stroke();
  const glow = g.createRadialGradient(cx, cy, 6, cx, cy, 60);
  glow.addColorStop(0, 'rgba(255,240,200,0.42)'); glow.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = glow; g.fillRect(0, 0, 100, 120);
}
function frame(g: Ctx): void {
  g.globalCompositeOperation = 'source-atop';
  const v = g.createLinearGradient(0, 0, 100, 120);
  v.addColorStop(0, 'rgba(255,248,225,0.16)'); v.addColorStop(0.45, 'rgba(255,255,255,0)'); v.addColorStop(1, 'rgba(10,6,26,0.34)');
  g.fillStyle = v; g.fillRect(0, 0, 100, 120);
  for (let i = 0; i < 260; i++) { g.fillStyle = hash2(i, 1, 9) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'; g.fillRect(hash2(i, 2, 9) * 100, hash2(i, 3, 9) * 120, 1.6, 1.2); }
  g.globalCompositeOperation = 'source-over';
  g.lineWidth = 3; g.strokeStyle = LEAD; g.strokeRect(0.5, 0.5, 99, 119);
}

function paint(g: Ctx, L: Look, job: string, mood: Mood, face_ = 0): void {
  const seed = (L.c1.charCodeAt(2) + L.hair.charCodeAt(3) * 3) | 0;
  if (!['human', 'hollow', 'ismene'].includes(L.body)) { backdrop(g, '#3a3550', L.c2, seed, 0.12); creature(g, L); frame(g); return; }
  const hollow = L.body === 'hollow', keeper = L.body === 'ismene';
  backdrop(g, hollow ? '#4a5a4c' : L.c1, L.c2, seed);
  const f = !!L.fem, old = L.age === 'old', young = L.age === 'young';
  const skin = hollow ? '#95a08c' : L.skin, sh = shade(mix(skin, '#7a3a4a', 0.22), -0.12), hi = shade(skin, 0.22);
  const hair = L.hair, hd = shade(hair, -0.3), hl = shade(hair, 0.18);
  const cloth = job === 'nightwarden' ? '#2b2a38' : L.c1, cd = shade(cloth, -0.32), cl = shade(cloth, 0.16);
  const robe = keeper || ['kindler', 'lampwright', 'apostate', 'hourkeeper', 'hexer', 'invoker', 'lampchild'].includes(job);
  const plate = ['vanguard', 'lancer', 'blackblade', 'oldguard'].includes(job);
  const metal = job === 'blackblade' ? '#565468' : '#a3a9b6';
  const jaw = f ? 14.5 : young ? 15 : 17.5, chin = f || young ? 73 : 76;
  const hatted = L.hood || ['vanguard', 'ranger', 'lancer', 'nightwarden', 'hexer', 'lampchild'].includes(job);

  // hair behind
  const back = (): void => {
    if (L.style === 'long') blob(g, [[27, 40], [22, 70], [20, 98], [34, 104], [50, 96], [66, 104], [80, 98], [78, 70], [73, 40], [50, 16]], hd);
    if (L.style === 'bob') blob(g, [[26, 38], [23, 62], [27, 78], [50, 80], [73, 78], [77, 62], [74, 38], [50, 16]], hd);
    if (L.style === 'tail') { blob(g, [[66, 26], [82, 30], [90, 52], [84, 82], [78, 88], [78, 62], [70, 42]], hd); poly(g, [[66, 26], [73, 24], [76, 33], [69, 36]], L.c2, 1.2); }
    if (L.style === 'bun') blob(g, [[42, 14], [41, 4], [50, -1], [60, 4], [59, 14], [50, 18]], hd);
    if (L.style === 'curly') for (let i = 0; i < 11; i++) { const a = 2.6 + (i / 10) * 4.2; g.beginPath(); g.arc(50 + Math.cos(a) * 25, 42 + Math.sin(a) * 25, 9.5, 0, 7); g.fillStyle = i % 2 ? hd : shade(hair, -0.15); g.fill(); g.lineWidth = 1.4; g.strokeStyle = LEAD; g.stroke(); }
  };
  if (!(hatted && ['bun', 'curly'].includes(L.style))) back();
  if (keeper || job === 'lampwright') { for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832; poly(g, [[50 + Math.cos(a - 0.05) * 36, 40 + Math.sin(a - 0.05) * 36], [50 + Math.cos(a) * (i % 2 ? 43 : 48), 40 + Math.sin(a) * (i % 2 ? 43 : 48)], [50 + Math.cos(a + 0.05) * 36, 40 + Math.sin(a + 0.05) * 36]], '#ffd27a', 0.8); } g.beginPath(); g.arc(50, 40, 35, 0, 7); g.lineWidth = 5.4; g.strokeStyle = LEAD; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#ffd98a'; g.stroke(); }

  // shoulders
  const sw = f || young ? 33 : 40;
  blob(g, [[50 - sw, 122], [50 - sw + 1, 100], [50 - sw * 0.62, 89], [42, 84], [58, 84], [50 + sw * 0.62, 89], [50 + sw - 1, 100], [50 + sw, 122], [50, 130]], plate ? metal : cloth, 1.8);
  poly(g, [[50, 86], [50 + sw * 0.62, 90], [50 + sw - 2, 102], [50 + sw - 1, 120], [50, 120]], plate ? shade(metal, -0.25) : cd, 1);
  if (plate) { for (const s of [-1, 1]) { blob(g, [[50 + s * 20, 94], [50 + s * 30, 87], [50 + s * 42, 95], [50 + s * 44, 110], [50 + s * 30, 112], [50 + s * 21, 106]], s < 0 ? shade(metal, 0.2) : shade(metal, -0.12)); curve(g, [50 + s * 22, 104], [50 + s * 33, 100], [50 + s * 43, 106], 1.2); } poly(g, [[40, 96], [60, 96], [62, 120], [38, 120]], cloth); poly(g, [[50, 100], [55, 107], [50, 114], [45, 107]], L.c2, 1.1); } else if (robe) {
    poly(g, [[36, 86], [46, 86], [54, 120], [38, 120]], job === 'lampwright' || keeper || job === 'apostate' ? L.c2 : cl, 1.2); poly(g, [[64, 86], [54, 86], [54, 120], [66, 120]], job === 'lampwright' || keeper || job === 'apostate' ? shade(L.c2, -0.15) : cd, 1.2);
  } else { poly(g, [[38, 86], [50, 103], [62, 86], [56, 83], [44, 83]], cl, 1.2); poly(g, [[47, 100], [53, 100], [54, 120], [46, 120]], L.c2, 1); }
  // neck
  poly(g, [[42, 66], [58, 66], [59, 86], [50, 93], [41, 86]], sh, 1.4);
  // ears
  if (!hatted) for (const s of [-1, 1]) blob(g, [[50 + s * 20, 47], [50 + s * 26, 45], [50 + s * 26, 56], [50 + s * 20, 58]], s < 0 ? skin : sh, 1.2);
  // face
  const face: P = [[30, 34], [29.5, 52], [50 - jaw, 66], [50 - jaw * 0.42, chin + 2], [50 + jaw * 0.42, chin + 2], [50 + jaw, 66], [70.5, 52], [70, 34], [60, 20], [40, 20]];
  blob(g, face, skin, 1.8);
  g.save(); g.beginPath();
  { const n = face.length; const m = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const s = m(face[n - 1], face[0]); g.moveTo(s[0], s[1]); for (let i = 0; i < n; i++) { const e = m(face[i], face[(i + 1) % n]); g.quadraticCurveTo(face[i][0], face[i][1], e[0], e[1]); } g.closePath(); g.clip(); }
  poly(g, [[60, 22], [58, 40], [64, 50], [60, 62], [56, 78], [80, 78], [80, 20]], sh, 0);
  poly(g, [[34, 52], [42, 55], [40, 61], [33, 60]], mix(skin, '#e0705f', 0.22), 0); poly(g, [[33, 30], [48, 26], [46, 36], [34, 40]], hi, 0);
  g.restore();
  // eyes
  const ey = 50, ec = L.eyes ?? (hollow || keeper ? '#ffb050' : ['#4a6b8a', '#5b4a2e', '#4d6b46', '#3a2c26'][seed % 4]);
  const open = face_ === 2 ? 0.5 : mood === 'shock' ? 5.4 : mood === 'grim' || mood === 'angry' ? 3.1 : mood === 'smile' ? 3.4 : mood === 'sad' ? 3.4 : 4.1;
  for (const s of [-1, 1]) {
    const x = 50 + s * 9.6;
    if (L.patch && s === 1) { blob(g, [[x - 7, 44], [x + 7, 43], [x + 6, 55], [x, 58], [x - 6, 54]], '#241c22'); line(g, [[30, 34], [x, 46], [71, 40]], 1.6, '#241c22'); continue; }
    if (hollow || keeper) { g.fillStyle = 'rgba(255,170,70,0.35)'; g.beginPath(); g.arc(x, ey, 8, 0, 7); g.fill(); }
    g.beginPath(); g.moveTo(x - 6, ey + 0.8); g.quadraticCurveTo(x - s * 1, ey - open - 1.4, x + 6, ey - (s > 0 ? 0.4 : -0.6)); g.quadraticCurveTo(x, ey + open * 0.86, x - 6, ey + 0.8); g.closePath();
    g.fillStyle = hollow ? '#2a2420' : '#fbf4e6'; g.fill();
    g.save(); g.clip(); g.fillStyle = ec; g.beginPath(); g.arc(x - 0.6, ey - 0.4, 3.5, 0, 7); g.fill(); g.fillStyle = hollow ? '#fff2b0' : '#120d14'; g.beginPath(); g.arc(x - 0.6, ey - 0.4, 1.7, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(x - 2.6, ey - 2.4, 1.5, 1.5); g.restore();
    curve(g, [x - 6.4, ey + 0.8], [x - s, ey - open - 1.8], [x + 6.4, ey - 0.4], f ? 2 : 1.6);
    if (f) line(g, [[x + s * 6, ey - 0.6], [x + s * 8.4, ey - 2.8]], 1.3);
    if (old) curve(g, [x - 4, ey + 6], [x, ey + 8], [x + 5, ey + 6], 0.7, sh);
    // brows carry the mood
    const by = ey - 9.5, t = { calm: [0, 0], angry: [3.4, -1.6], sad: [-2.6, 1.6], smile: [-1, -0.6], shock: [-2.4, -2.6], grim: [2, 0] }[mood];
    curve(g, [x - s * 6.4, by + t[0]], [x, by - 2.4 - (mood === 'shock' ? 2 : 0)], [x + s * 7, by + t[1] + 0.8], f ? 1.8 : 2.8, L.style === 'bald' && !L.beard ? shade(skin, -0.45) : hd);
  }
  // nose, mouth
  line(g, [[51, 50], [54, 60], [49.5, 61.4]], 1.1, shade(sh, -0.22));
  const my = 67.5;
  if (face_ === 1) { g.fillStyle = '#4a1c28'; g.beginPath(); g.ellipse(50, my + 0.6, mood === 'smile' ? 5 : 3.8, mood === 'shock' || mood === 'angry' ? 4.2 : 2.8, 0, 0, 7); g.fill(); g.fillStyle = '#c86a70'; g.beginPath(); g.ellipse(50, my + 2, 2.6, 1.1, 0, 0, 7); g.fill(); } else if (mood === 'smile') { curve(g, [43, my - 1], [50, my + 4.4], [57.5, my - 1.6], 1.7, '#5a2430'); } else if (mood === 'shock') { g.fillStyle = '#4a1c28'; g.beginPath(); g.ellipse(50, my + 0.8, 3, 3.8, 0, 0, 7); g.fill(); } else if (mood === 'sad') curve(g, [44, my + 1.4], [50, my - 1.8], [56, my + 1.4], 1.6, '#5a2430'); else if (mood === 'angry') { poly(g, [[43.5, my - 1], [56.5, my - 1.6], [55, my + 2.4], [45, my + 2.4]], '#f4ead8', 1.1); line(g, [[44, my + 0.5], [56, my + 0.3]], 0.7); } else curve(g, [44, my], [50, my + (mood === 'grim' ? -1 : 1.2)], [56, my - 0.4], 1.7, '#5a2430');
  if (f && mood !== 'angry' && mood !== 'shock') curve(g, [47, my + 2.8], [50, my + 4], [53, my + 2.6], 1, mix(skin, '#c04858', 0.5));
  if (L.scar) { line(g, [[36, 40], [39, 48], [38, 60]], 1.5, mix(skin, '#8a2a3a', 0.55)); line(g, [[36.5, 45], [40, 44.6]], 0.9, mix(skin, '#8a2a3a', 0.55)); }
  if (old) { curve(g, [40, 60], [39, 65], [41, 69], 0.8, shade(sh, -0.1)); curve(g, [60, 60], [61, 65], [59, 69], 0.8, shade(sh, -0.15)); curve(g, [40, 31], [50, 29], [60, 31], 0.8, sh); }
  // beard
  if (L.beard === 'full') { blob(g, [[31, 56], [34, 72], [42, 86], [50, 90], [58, 86], [66, 72], [69, 56], [60, 63], [50, 62.5], [40, 63]], hair); blob(g, [[50, 63], [60, 63], [68, 58], [65, 72], [57, 85], [50, 88]], hd, 0.8); curve(g, [44, my + 1], [50, my + 2], [56, my + 0.6], 2, '#4a1c28'); for (const x of [40, 46, 54, 60]) curve(g, [x, 74], [x + 1, 79], [49 + (x - 50) * 0.5, 85], 0.8); } else if (L.beard === 'moustache') { blob(g, [[50, 62], [40, 65], [36, 70], [44, 68], [50, 66], [56, 68], [64, 70], [60, 65]], hair, 1.1); } else if (L.beard === 'stubble') { g.save(); g.globalAlpha = 0.28; blob(g, [[33, 58], [36, 68], [44, 77], [56, 77], [64, 68], [67, 58], [58, 64], [42, 64]], hd, 0); g.restore(); }
  // front hair
  if (L.style !== 'bald' && !hatted) {
    const capd = ['hourkeeper', 'envoy', 'duelist', 'skald'].includes(job);
    if (!capd || true) {
      if (L.style === 'spiky') { for (let i = 0; i < 9; i++) { const x = 28 + i * 5.5; poly(g, [[x - 5, 36 - Math.sin((i / 8) * 3.14) * 9], [x + (i - 4) * 1.6, 8 + Math.abs(i - 4) * 3.4], [x + 6, 35 - Math.sin((i / 8) * 3.14) * 9]], i % 2 ? hair : hl, 1.4); } }
      blob(g, [[27, 48], [25, 30], [33, 15], [50, 10], [67, 15], [75, 30], [73, 48], [70, 38], [64, 30], [54, 32], [44, 26], [36, 34], [31, 38]], hair);
      blob(g, [[54, 12], [67, 16], [75, 31], [73, 47], [70, 37], [64, 30], [58, 30], [60, 20]], hd, 0.8);
      curve(g, [36, 18], [33, 25], [33, 33], 1, hd); curve(g, [46, 13], [42, 19], [43, 26], 1, hd); curve(g, [36, 16], [42, 12.5], [49, 12.5], 2, hl);
      if (['long', 'bob', 'braid'].includes(L.style)) { blob(g, [[29, 34], [25, 52], [25, 68], [30, 72], [32, 56], [33, 42]], hair, 1.3); blob(g, [[71, 34], [75, 52], [75, 68], [70, 72], [68, 56], [67, 42]], hd, 1.3); }
      if (L.style === 'braid') for (let i = 0; i < 5; i++) blob(g, [[70 - i, 70 + i * 8], [77 - i, 70 + i * 8], [76 - i, 79 + i * 8], [69 - i, 79 + i * 8]], i % 2 ? hd : hair, 1.2);
      if (L.style === 'curly') for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(31 + i * 7.6, 25 - Math.sin((i / 5) * 3.14) * 8, 6.6, 0, 7); g.fillStyle = i % 2 ? hair : hl; g.fill(); g.lineWidth = 1.2; g.strokeStyle = LEAD; g.stroke(); }
    }
  }
  headgear(g, L, job, cloth, cd, cl, metal, keeper);
  frame(g);
}

function headgear(g: Ctx, L: Look, job: string, cloth: string, cd: string, cl: string, metal: string, keeper: boolean): void {
  const gold = '#e8b04a', c2 = L.c2;
  const hood = (c: string) => { g.lineJoin = 'round'; blob(g, [[50, 0], [28, 8], [19, 34], [20, 66], [30, 88], [38, 90], [30, 70], [28, 46], [33, 27], [50, 20], [67, 27], [72, 46], [70, 70], [62, 90], [70, 88], [80, 66], [81, 34], [72, 8]], c); blob(g, [[52, 2], [72, 9], [81, 34], [80, 66], [70, 88], [64, 88], [71, 70], [73, 46], [68, 27], [54, 19]], shade(c, -0.25), 0.8); };
  if (keeper) { poly(g, [[28, 30], [25, 8], [34, 18], [40, 0], [46, 16], [50, -4], [54, 16], [60, 0], [66, 18], [75, 8], [72, 30], [50, 25]], gold); poly(g, [[28, 30], [50, 25], [72, 30], [71, 36], [50, 31], [29, 36]], shade(gold, -0.2)); g.fillStyle = '#ff9a3c'; g.beginPath(); g.arc(50, 20, 3.4, 0, 7); g.fill(); g.lineWidth = 1; g.strokeStyle = LEAD; g.stroke(); return; }
  switch (job) {
    case 'recruit': case 'pugilist': case 'waywarden': { const c = job === 'waywarden' ? '#5d7c46' : job === 'recruit' ? c2 : cloth; poly(g, [[27, 33], [50, 28], [73, 33], [73, 40], [50, 35], [27, 40]], c); if (job === 'waywarden') for (const s of [-1, 1]) { line(g, [[50 + s * 18, 28], [50 + s * 30, 12], [50 + s * 30, 0]], 5); line(g, [[50 + s * 18, 28], [50 + s * 30, 12], [50 + s * 30, 0]], 2.8, '#b59a6c'); line(g, [[50 + s * 28, 14], [50 + s * 41, 6]], 4.6); line(g, [[50 + s * 28, 14], [50 + s * 41, 6]], 2.4, '#b59a6c'); } break; }
    case 'apothecary': poly(g, [[26, 31], [50, 26], [74, 31], [74, 36], [50, 31], [26, 36]], '#6b4a33'); for (const s of [-1, 1]) { g.beginPath(); g.arc(50 + s * 9, 30, 6.4, 0, 7); g.fillStyle = '#bfe6ea'; g.fill(); g.lineWidth = 2.6; g.strokeStyle = '#8a6a3a'; g.stroke(); g.lineWidth = 0.9; g.strokeStyle = LEAD; g.stroke(); line(g, [[50 + s * 9 - 3, 28], [50 + s * 9, 26]], 1.4, '#ffffff'); } break;
    case 'vanguard': blob(g, [[26, 46], [24, 24], [36, 8], [50, 4], [64, 8], [76, 24], [74, 46], [69, 40], [50, 34], [31, 40]], metal); blob(g, [[52, 5], [64, 8], [76, 24], [74, 46], [69, 40], [54, 35]], shade(metal, -0.25), 0.8); poly(g, [[47, 32], [53, 32], [52.4, 58], [47.6, 58]], shade(metal, 0.12)); blob(g, [[44, 10], [40, -6], [56, -8], [78, 2], [82, 24], [72, 10], [56, 6]], cloth); line(g, [[28, 38], [50, 32], [72, 38]], 1.2); break;
    case 'lancer': blob(g, [[26, 46], [24, 24], [36, 8], [50, 4], [64, 8], [76, 24], [74, 46], [69, 38], [50, 32], [31, 38]], metal); poly(g, [[38, 30], [50, 44], [62, 30], [50, 14]], shade(metal, 0.2)); blob(g, [[50, 6], [66, -6], [92, 2], [98, 20], [80, 12], [62, 12]], cloth); blob(g, [[56, 12], [80, 14], [94, 34], [90, 46], [76, 26]], c2); break;
    case 'ranger': hood(shade(cloth, -0.05)); break;
    case 'nightwarden': hood('#2b2a38'); blob(g, [[29, 56], [50, 60], [71, 56], [67, 72], [50, 80], [33, 72]], '#1f1e2a'); curve(g, [31, 62], [50, 67], [69, 62], 0.9, '#3a3948'); break;
    case 'lampchild': hood(cloth); break;
    case 'cutpurse': blob(g, [[29, 58], [50, 61], [71, 58], [68, 74], [50, 84], [32, 74]], cloth); curve(g, [32, 66], [50, 71], [68, 66], 1, cd); poly(g, [[34, 84], [66, 84], [70, 94], [50, 99], [30, 94]], cl); break;
    case 'envoy': blob(g, [[22, 30], [20, 14], [44, 2], [72, 6], [84, 20], [76, 32], [50, 26]], cloth); poly(g, [[25, 31], [50, 25], [75, 31], [74, 36], [50, 30], [26, 36]], cd, 1.2); blob(g, [[66, 12], [84, -4], [98, -4], [96, 8], [78, 18]], c2); break;
    case 'kindler': { poly(g, [[28, 96], [22, 72], [36, 84], [50, 92], [64, 84], [78, 72], [72, 96], [50, 104]], c2); poly(g, [[27, 34], [22, 6], [36, 18], [42, -4], [50, 14], [58, -4], [64, 18], [78, 6], [73, 34], [50, 27]], '#e2662a'); poly(g, [[37, 28], [40, 10], [50, 22], [60, 10], [63, 28], [50, 25]], '#ffc04a', 1.1); break; }
    case 'hourkeeper': blob(g, [[27, 32], [26, 12], [50, 6], [74, 12], [73, 32], [50, 26]], cloth); poly(g, [[26, 32], [50, 26], [74, 32], [73, 38], [50, 32], [27, 38]], gold); g.beginPath(); g.arc(50, 17, 7, 0, 7); g.fillStyle = '#f3ead2'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = LEAD; g.stroke(); line(g, [[50, 17], [50, 12]], 1.1); line(g, [[50, 17], [53.6, 18.6]], 1.1); break;
    case 'hexer': hood(shade(cloth, -0.42)); for (const s of [-1, 1]) blob(g, [[50 + s * 16, 14], [50 + s * 24, 16], [50 + s * 36, 4], [50 + s * 35, -8], [50 + s * 28, 2]], '#d9cfb8'); poly(g, [[33, 27], [50, 21], [67, 27], [66, 32], [50, 26], [34, 32]], c2, 1.1); g.save(); g.globalAlpha = 0.45; blob(g, [[32, 57], [50, 59], [68, 57], [66, 76], [50, 84], [34, 76]], shade(cloth, -0.4)); g.restore(); break;
    case 'skald': blob(g, [[27, 34], [12, 22], [6, 40], [2, 30], [14, 6], [36, 8], [50, 16]], cloth); blob(g, [[73, 34], [88, 22], [94, 40], [98, 30], [86, 6], [64, 8], [50, 16]], c2); blob(g, [[26, 34], [34, 16], [50, 12], [66, 16], [74, 34], [50, 27]], cl); for (const x of [5, 95]) { g.beginPath(); g.arc(x, 41, 4, 0, 7); g.fillStyle = gold; g.fill(); g.lineWidth = 1.1; g.strokeStyle = LEAD; g.stroke(); } break;
    case 'invoker': for (const s of [-1, 1]) blob(g, [[50 + s * 14, 26], [50 + s * 26, 28], [50 + s * 36, 10], [50 + s * 32, -8], [50 + s * 24, 8]], c2); poly(g, [[27, 34], [32, 14], [50, 2], [68, 14], [73, 34], [50, 27]], c2); poly(g, [[50, 6], [56, 15], [50, 24], [44, 15]], '#bfe6ff'); break;
    case 'duelist': blob(g, [[2, 34], [28, 22], [72, 22], [98, 34], [72, 36], [50, 32], [28, 36]], cd); blob(g, [[30, 26], [32, 4], [50, -2], [68, 4], [70, 26], [50, 22]], cloth); poly(g, [[30, 20], [50, 16], [70, 20], [70, 26], [50, 22], [30, 26]], c2, 1.1); break;
    case 'captain': blob(g, [[14, 100], [28, 88], [40, 92], [38, 104], [20, 110]], '#a3a9b6'); g.beginPath(); g.arc(50, 106, 7, 0, 7); g.fillStyle = gold; g.fill(); g.lineWidth = 1.4; g.strokeStyle = LEAD; g.stroke(); line(g, [[45, 103], [55, 109]], 1.2, shade(gold, -0.4)); break;
    case 'poacher': for (let i = 0; i < 8; i++) blob(g, [[22 + i * 7, 88], [28 + i * 7, 84], [31 + i * 7, 92], [25 + i * 7, 97]], i % 2 ? '#8d7355' : '#b09670', 1); break;
    default:
  }
  if (L.hood && !['ranger', 'nightwarden', 'lampchild', 'hexer'].includes(job)) hood(shade(L.c1, -0.12));
  if (L.crown) { poly(g, [[29, 26], [27, 8], [38, 17], [50, 3], [62, 17], [73, 8], [71, 26], [50, 21]], gold); for (const x of [38, 50, 62]) { g.fillStyle = '#c8413c'; g.beginPath(); g.arc(x, 19 - (x === 50 ? 3 : 0), 1.9, 0, 7); g.fill(); } }
}

function creature(g: Ctx, L: Look): void {
  const a = L.c1, b = L.c2, c = L.c3 ?? '#222', d = shade(a, -0.28);
  const eye = (x: number, y: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, r * 1.4, r, 0, 0, 7); g.fill(); g.lineWidth = 1.2; g.strokeStyle = LEAD; g.stroke(); g.fillStyle = LEAD; g.beginPath(); g.ellipse(x, y, r * 0.35, r * 0.9, 0, 0, 7); g.fill(); };
  switch (L.body) {
    case 'wolf': for (const s of [-1, 1]) poly(g, [[50 + s * 12, 36], [50 + s * 31, 8], [50 + s * 32, 48]], s < 0 ? a : d); blob(g, [[50, 26], [22, 38], [14, 74], [26, 100], [50, 110], [74, 100], [86, 74], [78, 38]], a); blob(g, [[52, 28], [78, 38], [86, 74], [74, 100], [52, 108], [58, 70]], d, 0.8); blob(g, [[50, 58], [36, 70], [36, 98], [50, 106], [64, 98], [64, 70]], b); blob(g, [[42, 84], [58, 84], [54, 94], [46, 94]], c); eye(34, 60, 4.4, '#ffd45a'); eye(66, 60, 4.4, '#ffd45a'); break;
    case 'boar': case 'bear': for (const s of [-1, 1]) blob(g, [[50 + s * 20, 30], [50 + s * 34, 18], [50 + s * 40, 34], [50 + s * 30, 44]], d); blob(g, [[50, 20], [20, 34], [12, 70], [26, 100], [50, 110], [74, 100], [88, 70], [80, 34]], a); blob(g, [[54, 24], [80, 34], [88, 70], [74, 100], [52, 108], [60, 66]], d, 0.8); blob(g, [[50, 64], [32, 74], [32, 96], [50, 104], [68, 96], [68, 74]], b); blob(g, [[38, 76], [62, 76], [58, 88], [42, 88]], L.body === 'bear' ? '#1c1512' : '#c98a7a'); eye(32, 56, 3.6, L.body === 'bear' ? '#c9a060' : '#ff7a4a'); eye(68, 56, 3.6, L.body === 'bear' ? '#c9a060' : '#ff7a4a'); if (L.body === 'boar') for (const s of [-1, 1]) blob(g, [[50 + s * 18, 98], [50 + s * 32, 90], [50 + s * 34, 66], [50 + s * 24, 84]], c); break;
    case 'bogmaw': for (const s of [-1, 1]) { poly(g, [[50 + s * 14, 50], [50 + s * 18, 24], [50 + s * 28, 26], [50 + s * 28, 54]], a); eye(50 + s * 23, 22, 10, '#f3e6a0'); } blob(g, [[50, 36], [14, 48], [4, 84], [18, 112], [82, 112], [96, 84], [86, 48]], a); blob(g, [[50, 70], [18, 74], [16, 88], [50, 98], [84, 88], [82, 74]], '#3a1c22'); for (let i = 0; i < 8; i++) poly(g, [[20 + i * 8, 74], [28 + i * 8, 74], [24 + i * 8, 84]], '#efe8d8', 1); blob(g, [[30, 92], [70, 92], [64, 110], [36, 110]], b); for (const [x, y] of [[26, 56], [70, 58], [50, 48]]) blob(g, [[x - 5, y], [x, y - 5], [x + 6, y], [x, y + 5]], c, 1); break;
    case 'wisp': poly(g, [[26, 34], [74, 34], [80, 96], [20, 96]], '#3a3348'); blob(g, [[50, 36], [34, 58], [32, 82], [50, 94], [68, 82], [66, 58]], a); blob(g, [[50, 52], [42, 66], [42, 82], [50, 88], [58, 82], [58, 66]], '#fff6d8', 1); for (const x of [26, 42, 58, 74]) line(g, [[50 + (x - 50) * 0.94, 34], [50 + (x - 50) * 1.2, 96]], 3.4, '#6b6278'); poly(g, [[20, 34], [80, 34], [62, 14], [38, 14]], '#5b5464'); poly(g, [[16, 96], [84, 96], [78, 106], [22, 106]], '#5b5464'); eye(42, 70, 3.4, '#ff8a3a'); eye(58, 70, 3.4, '#ff8a3a'); break;
    case 'harpy': for (const s of [-1, 1]) for (let i = 0; i < 4; i++) blob(g, [[50 + s * 14, 78], [50 + s * (30 + i * 6), 42 + i * 14], [50 + s * (46 + i * 2), 40 + i * 17], [50 + s * (30 + i * 3), 68 + i * 12]], i % 2 ? c : d); blob(g, [[50, 60], [26, 82], [28, 116], [72, 116], [74, 82]], a); for (let i = 0; i < 3; i++) blob(g, [[44 + i * 4, 28], [36 + i * 10, 2], [46 + i * 8, 6], [54 + i * 2, 28]], b); blob(g, [[50, 20], [28, 34], [28, 62], [50, 74], [72, 62], [72, 34]], a); blob(g, [[50, 46], [38, 54], [50, 88], [62, 54]], '#e0a840'); eye(38, 46, 4.4, '#ff5a3a'); eye(62, 46, 4.4, '#ff5a3a'); break;
    default: // saint
      for (let i = 0; i < 18; i++) { const q = (i / 18) * 6.2832; poly(g, [[50 + Math.cos(q - 0.06) * 36, 48 + Math.sin(q - 0.06) * 36], [50 + Math.cos(q) * (i % 2 ? 44 : 50), 48 + Math.sin(q) * (i % 2 ? 44 : 50)], [50 + Math.cos(q + 0.06) * 36, 48 + Math.sin(q + 0.06) * 36]], '#ffd27a', 0.8); }
      blob(g, [[50, 84], [10, 98], [6, 126], [94, 126], [90, 98]], '#5a4a52'); blob(g, [[50, 14], [28, 28], [27, 58], [38, 72], [40, 86], [60, 86], [62, 72], [73, 58], [72, 28]], a); blob(g, [[54, 16], [72, 28], [73, 58], [62, 72], [60, 86], [52, 86]], d, 0.8);
      for (const s of [-1, 1]) { blob(g, [[50 + s * 6, 44], [50 + s * 18, 42], [50 + s * 18, 56], [50 + s * 8, 58]], '#2a1a16'); g.fillStyle = '#ff9a3c'; g.beginPath(); g.arc(50 + s * 12, 50, 3.6, 0, 7); g.fill(); g.fillStyle = '#fff2c4'; g.beginPath(); g.arc(50 + s * 12, 50, 1.6, 0, 7); g.fill(); } poly(g, [[47, 60], [53, 60], [50, 67]], '#2a1a16', 1); for (let i = 0; i < 6; i++) poly(g, [[39 + i * 3.8, 74], [42 + i * 3.8, 74], [42 + i * 3.8, 80], [39 + i * 3.8, 80]], '#efe8d8', 0.9); poly(g, [[28, 30], [50, 22], [72, 30], [70, 20], [50, 10], [30, 20]], '#c99a3a');
  }
}
export const crop = (look: Look, job: string, s: number) => { void clamp; return portrait(look, job, 'calm', s); };

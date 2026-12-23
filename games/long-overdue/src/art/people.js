// The cast. Everyone faces +x; +y is their right hand.
import { mix } from '../core/raster.js';

const INK = 0x241d2e, WHITE = 0xfffaf0;
export const { sin, cos, PI, abs, max, min } = Math;
const wave = (t, a = 1) => sin(t * PI * 2) * a;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- poses
// aL, aR: arm [swing forward, spread outward]; w: weapon tilt; all in radians.
const base = () => ({ aL: [0.1, 0.25], aR: [0.1, 0.25], w: 0, lean: 0, twist: 0, down: 0, up: 0, nod: 0, tilt: 0, sq: 0, legs: 0, stride: 0, roll: 0, fly: 0, talk: 0 });
/** A pose by name. t runs 0..1 through it (loops for idle, walk, talk, win). */
export function pose(name, t = 0) {
  const p = base();
  switch (name) {
    case 'walk': p.stride = wave(t); p.aL = [-wave(t, 0.75), 0.25]; p.aR = [wave(t, 0.75), 0.25]; p.up = abs(cos(t * PI * 2)) * 0.05; p.lean = 0.08; p.twist = wave(t, 0.12); p.fly = t; break;
    case 'jump': p.aL = [2.3, 0.7]; p.aR = [2.3, 0.7]; p.stride = 0.8; p.sq = -0.06; p.lean = 0.1; p.fly = t; break;
    case 'fall': p.aL = [1.9, 1.1]; p.aR = [1.9, 1.1]; p.stride = -0.5; p.sq = -0.03; p.fly = t; break;
    case 'windup': { const e = ease(t); p.aR = [0.1 + e * 2.7, 0.3]; p.aL = [e * 1.7, 0.1]; p.twist = -e * 0.5; p.lean = -e * 0.16; p.w = -e * 0.7; p.down = e * 0.06; p.stride = -e * 0.4; break; }
    case 'strike': { const e = ease(t * 2.2); p.aR = [2.8 - e * 2.2, 0.25]; p.aL = [1.5 - e * 1.9, 0.4]; p.twist = -0.5 + e * 0.9; p.lean = -0.1 + e * 0.5; p.w = -0.7 + e * 1.5; p.down = 0.05 + e * 0.06; p.stride = 0.7 * e; break; }
    case 'cast': { const e = ease(t * 2); p.aR = [e * 2.5, 0.5 + wave(t * 2, 0.1)]; p.aL = [e * 2.5, 0.5 - wave(t * 2, 0.1)]; p.up = e * 0.04; p.nod = -0.2 * e; p.fly = t; break; }
    case 'point': p.aR = [1.55, 0.02]; p.aL = [0.3, 0.7]; p.lean = 0.12; p.w = 0; break;
    case 'hurt': { const e = sin(clamp(t) * PI); p.lean = -0.5 * e; p.aL = [0.9 * e, 0.9]; p.aR = [0.9 * e, 0.9]; p.nod = -0.3 * e; p.sq = 0.1 * e; break; }
    case 'block': p.aL = [1.5, -0.35]; p.aR = [1.5, -0.35]; p.w = 1.2; p.down = 0.09; p.lean = -0.08; p.nod = 0.2; p.stride = 0.35; break;
    case 'ko': p.roll = 1.45; p.aL = [0.3, 0.9]; p.aR = [2.5, 0.6]; break;
    case 'win': { const u = abs(wave(t)); p.aR = [2.9, 0.3]; p.aL = [2.9 - u * 0.4, 0.3]; p.up = u * 0.16; p.sq = u < 0.2 ? 0.06 : -0.03; p.fly = t; break; }
    case 'talk': p.aR = [0.7 + wave(t, 0.25), 0.4]; p.aL = [0.15, 0.3]; p.nod = wave(t, 0.06); p.talk = 1; p.fly = t; break;
    case 'think': p.aR = [2.0, -0.5]; p.aL = [0.9, -0.5]; p.tilt = 0.14; p.fly = t; break;
    case 'sit': p.down = 0.2; p.stride = 9; p.aL = [0.7, 0.1]; p.aR = [0.7, 0.1]; p.sq = wave(t, 0.008); break;
    case 'read': p.aL = [1.15, -0.25]; p.aR = [1.15, -0.25]; p.nod = 0.3; p.sq = wave(t, 0.008); p.book = 1; break;
    case 'shock': p.aL = [2.7, 0.9]; p.aR = [2.7, 0.9]; p.up = 0.1; p.sq = -0.07; break;
    case 'bow': p.lean = ease(t) * 0.7; p.nod = ease(t) * 0.4; p.aR = [0.9 * ease(t), -0.5]; break;
    default: p.sq = wave(t, 0.016); p.aL = [0.1, 0.25 + wave(t, 0.04)]; p.aR = [0.1, 0.25 + wave(t, 0.04)]; p.fly = t;
  }
  return p;
}

// ---------------------------------------------------------------- faces
/** Eyes, brows and mouth on a head of radius rx, ry, rz centred on the frame. */
function face(g, h, o = {}, mood = 'ok', talk = 0) {
  const eye = o.eye ?? INK, gap = o.gap ?? 0.36, up = o.eyeUp ?? 0, size = o.size ?? 1, f = 0.965;
  const spot = (yaw, pit) => [cos(yaw) * cos(pit) * h[0] * f, sin(yaw) * cos(pit) * h[1] * f, sin(pit) * h[2] * f];
  for (const s of [-1, 1]) {
    const a = spot(s * gap, up), shut = mood === 'happy' || mood === 'shut';
    if (shut) g.ball([a[0] + 0.012, a[1], a[2]], [0.02, 0.055 * size, 0.017 * size], eye, { rot: [s * (mood === 'happy' ? 0.35 : -0.2), 0, s * gap] });
    else {
      const big = mood === 'shock' ? 1.3 : 1;
      if (o.whites) g.ball([a[0] - 0.012, a[1], a[2]], [0.03, 0.075 * size, 0.1 * size * big], WHITE, { rot: [0, 0, s * gap] });
      g.ball([a[0] + 0.006, a[1], a[2] - (mood === 'sad' ? 0.01 : 0)], [0.026, 0.038 * size * big, (mood === 'angry' || mood === 'smug' ? 0.05 : 0.066) * size * big], eye, { rot: [0, 0, s * gap] });
      g.ball([a[0] + 0.03, a[1] - 0.012, a[2] + 0.028 * size], 0.014 * size, WHITE, { glow: 1 });
    }
    if (o.brow !== undefined || mood !== 'ok') {
      const b = spot(s * gap * 1.05, up + 0.34 + (mood === 'shock' ? 0.12 : 0)), k = { angry: -0.45, sad: 0.45, shock: 0.1, smug: s * 0.3 }[mood] ?? 0.08;
      g.ball([b[0] + 0.008, b[1], b[2]], [0.02, (o.browW ?? 0.062) * size, (o.browH ?? 0.016) * size], o.brow ?? INK, { rot: [-s * k, 0, s * gap] });
    }
    if (o.blush) { const c = spot(s * gap * 1.75, up - 0.3); g.ball(c, [0.02, 0.045, 0.028], o.blush, { rot: [0, 0, s * gap * 1.7] }); }
  }
  if (o.nose) { const n = spot(0, up - 0.2); g.ball([n[0] + 0.02, 0, n[2]], (o.noseR ?? 0.036), o.nose); }
  if (o.mouth !== 0) {
    const m = spot(0, up - 0.48), open = talk || mood === 'shock';
    if (open) g.ball([m[0] + 0.004, 0, m[2]], [0.02, 0.036, mood === 'shock' ? 0.05 : 0.034], 0x6b2230);
    else g.ball([m[0] + 0.006, 0, m[2]], [0.014, mood === 'happy' ? 0.06 : 0.036, 0.012], o.lip ?? 0x5a2b30, { rot: [mood === 'smug' ? 0.3 : 0, 0, 0] });
  }
}

const hairs = {
  bun(g, c) { cap(g, c); g.ball([-0.1, 0, 0.42], [0.17, 0.18, 0.16], c); g.limb([-0.16, 0.24, 0.36], [-0.04, -0.26, 0.5], 0.017, 0.017, 0xe8b23a); g.ball([-0.04, -0.27, 0.503], 0.026, 0xd8607a); for (const s of [-1, 1]) g.ball([0.1, s * 0.33, 0.02], [0.09, 0.06, 0.16], c); },
  short(g, c) { cap(g, c); },
  long(g, c) { cap(g, c); g.ball([-0.17, 0, -0.14], [0.2, 0.34, 0.36], c); },
  curls(g, c) { for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; g.ball([-0.08 + cos(a) * 0.24, sin(a) * 0.3, 0.16 + (cos(a) < 0 ? -0.1 : 0.08)], 0.145, c); } g.ball([-0.05, 0, 0.27], [0.26, 0.28, 0.15], c); },
  bald(g, c) { for (const s of [-1, 1]) g.ball([-0.1, s * 0.3, -0.03], [0.16, 0.09, 0.12], c); },
  tuft(g, c) { g.ball([-0.02, 0, 0.36], [0.07, 0.06, 0.1], c, { rot: [0, 0.4, 0] }); g.ball([0.05, 0, 0.4], [0.05, 0.04, 0.09], c, { rot: [0, 0.9, 0] }); },
  pony(g, c) { cap(g, c); g.limb([-0.3, 0, 0.2], [-0.5, 0, -0.2], 0.12, 0.05, c); },
  spikes(g, c) { cap(g, c); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; g.limb([cos(a) * 0.15 - 0.05, sin(a) * 0.18, 0.25], [cos(a) * 0.32 - 0.05, sin(a) * 0.34, 0.45], 0.11, 0.02, c); } },
};
function cap(g, c) { g.at(0, 0, 0, 0, -0.35, 0, () => g.ball([-0.03, 0, 0.04], [0.36, 0.385, 0.355], c, { cut: 0.12 })); g.ball([-0.1, 0, 0], [0.32, 0.37, 0.33], c, { lid: 0.4 }); }

const hats = {
  chef(g, c = WHITE) { g.tube([-0.02, 0, 0.36], 0.24, 0.1, c); for (let i = 0; i < 5; i++) { const a = i * 1.257; g.ball([cos(a) * 0.14 - 0.03, sin(a) * 0.14, 0.52], 0.15, c); } g.ball([-0.03, 0, 0.58], 0.15, c); },
  fedora(g, c, band) { g.at(0, 0, 0.2, 0, 0.1, 0, q => { q.tube([0, 0, 0], [0.5, 0.46], 0.022, c); q.tube([0, 0, 0.13], 0.29, 0.13, c, { top: 0.82 }); q.tube([0, 0, 0.06], 0.3, 0.04, band ?? 0x7a2f35, { top: 0.98 }); }); },
  cap(g, c) { g.ball([-0.03, 0, 0.12], [0.38, 0.4, 0.3], c, { cut: 0.1 }); g.ball([0.27, 0, 0.15], [0.24, 0.27, 0.04], c); },
  bowler(g, c) { g.tube([0, 0, 0.22], [0.42, 0.4], 0.02, c); g.ball([0, 0, 0.23], [0.3, 0.3, 0.26], c, { cut: 0 }); },
  sou(g, c) { g.ball([-0.02, 0, 0.1], [0.4, 0.41, 0.34], c, { cut: 0.1 }); g.tube([-0.1, 0, 0.12], [0.52, 0.47], 0.02, c, { rot: [0, -0.24, 0] }); },
  crown(g, c = 0xf0c040) { g.tube([0, 0, 0.36], 0.22, 0.07, c, { gloss: 0.5, open: 1 }); for (let i = 0; i < 6; i++) g.tube([cos(i * 1.047) * 0.21, sin(i * 1.047) * 0.21, 0.48], 0.06, 0.07, c, { top: 0.05, gloss: 0.5 }); },
  nightcap(g, c) { g.ball([-0.02, 0, 0.12], [0.37, 0.39, 0.3], c, { cut: 0 }); g.limb([-0.08, 0, 0.36], [-0.42, 0.1, 0.3], 0.2, 0.05, c); g.ball([-0.46, 0.11, 0.24], 0.09, WHITE); },
  kerchief(g, c) { g.ball([-0.05, 0, 0.04], [0.38, 0.4, 0.37], c, { cut: 0.05 }); g.ball([-0.38, 0, 0], [0.12, 0.14, 0.08], c); },
  top(g, c, band) { g.tube([0, 0, 0.24], [0.42, 0.4], 0.02, c); g.tube([0, 0, 0.36], 0.27, 0.12, c, { top: 1.06 }); g.tube([0, 0, 0.29], 0.28, 0.035, band ?? 0xb03030); },
};

// ---------------------------------------------------------------- held things
export const tools = {
  /** The long-handled date stamp. */
  stamp(g, c = 0xb8423a, wood = 0x9a6236) { g.limb([0, 0, -0.42], [0, 0, 0.5], 0.032, 0.032, wood); g.ball([0, 0, -0.46], 0.07, wood); g.box([0, 0, 0.6], [0.15, 0.2, 0.11], c, { bev: 0.06, gloss: 0.25 }); g.box([0, 0, 0.74], [0.125, 0.175, 0.035], 0x2c2838); g.tube([0, 0, 0.47], 0.075, 0.035, 0xe0b04a, { gloss: 0.6 }); },
  pin(g, c = 0xd9a868) { g.tube([0, 0, 0.32], 0.095, 0.27, c, { gloss: 0.1 }); g.limb([0, 0, -0.1], [0, 0, 0.74], 0.04, 0.04, 0xa8713e); },
  lid(g) { g.ball([0.02, 0, 0], [0.09, 0.27, 0.27], 0xaab6c4, { gloss: 0.7 }); g.ball([0.12, 0, 0], 0.045, 0x39323e); },
  bone(g, c = 0xf3ead2) { g.limb([0, 0, -0.12], [0, 0, 0.52], 0.045, 0.045, c); for (const s of [-1, 1]) { g.ball([0, s * 0.055, 0.56], 0.07, c); g.ball([0, s * 0.05, -0.15], 0.06, c); } },
  anchor(g, c = 0x5d6b7a) { g.limb([0, 0, -0.1], [0, 0, 0.6], 0.045, 0.045, c, { gloss: 0.4 }); g.limb([0, -0.16, 0.02], [0, 0.16, 0.02], 0.035, 0.035, c, { gloss: 0.4 }); for (const s of [-1, 1]) { g.limb([0, 0, 0.62], [0, s * 0.24, 0.5], 0.05, 0.045, c, { gloss: 0.4 }); g.limb([0, s * 0.24, 0.5], [0, s * 0.29, 0.34], 0.055, 0.01, c, { gloss: 0.4 }); } },
  shears(g, c = 0xc8d2dc, open = 0.3) { for (const s of [-1, 1]) g.at(0, 0, 0, s * open, 0, 0, q => { q.box([0, 0, 0.5], [0.018, 0.055, 0.5], c, { gloss: 0.8, bev: 0.02 }); q.limb([0, 0, 0], [0, -s * 0.02, -0.2], 0.04, 0.04, 0x9c2c34); q.ball([0, -s * 0.03, -0.3], [0.035, 0.11, 0.13], 0x9c2c34); q.ball([0.01, -s * 0.03, -0.3], [0.04, 0.06, 0.08], 0x1c1824); }); g.ball([0, 0, 0], 0.05, 0xe0b04a, { gloss: 0.7 }); },
  tray(g) { g.tube([0, 0, 0.12], 0.3, 0.018, 0xd5dce6, { gloss: 0.8 }); },
  ladle(g) { g.limb([0, 0, -0.2], [0, 0, 0.5], 0.03, 0.03, 0xaab6c4, { gloss: 0.6 }); g.ball([0.06, 0, 0.56], 0.12, 0xaab6c4, { gloss: 0.6, lid: 0.4 }); },
  cane(g) { g.limb([0, 0, -0.5], [0, 0, 0.12], 0.03, 0.03, 0x5a3a2a); },
  book(g, c = 0x3a6ea5) { openBook(g, c); },
};
export function openBook(g, c = 0x3a6ea5) { for (const s of [-1, 1]) g.at(0, 0, 0, s * 0.28, 0, 0, q => { q.box([0, s * 0.13, 0], [0.18, 0.13, 0.018], c); q.box([0, s * 0.125, 0.025], [0.165, 0.12, 0.012], 0xfff6e0); }); }

// ---------------------------------------------------------------- a person
/** look: skin, hair, style, top, skirt, legs, shoes, hat, size, fat, extra(g), head(g), tool, off, ... */
export function person(g, k, p, mood = 'ok') {
  const size = k.size ?? 1, fat = k.fat ?? 1, skin = k.skin ?? 0xe0a878, sit = p.stride === 9;
  g.at(0, 0, p.up * size, p.roll, 0, 0, () => {
    const q = 1 - p.sq, w = 1 + p.sq * 0.6;
    g.at(0, 0, p.roll ? 0.25 : 0, 0, 0, 0, () => {
      const hip = 0.36 - p.down, st = sit ? 0 : p.stride;
      for (const s of [-1, 1]) {
        const a = st * s * 0.75, fx = sit ? 0.32 : sin(a) * 0.3, fz = sit ? 0.12 : 0.07 + max(0, -s * st) * 0.09;
        g.limb([0, s * 0.115 * fat, hip], [fx * 0.9, s * 0.12 * fat, fz + 0.06], 0.085, 0.07, k.legs ?? 0x4a4058);
        g.ball([fx + 0.045, s * 0.12 * fat, fz], [0.135, 0.085, 0.075], k.shoes ?? 0x5a3a2c);
      }
      g.at(0, 0, hip, 0, p.lean, p.twist, () => {
        const b = k.top ?? 0x4a8a8a;
        g.ball([0, 0, 0.25], [0.215 * fat, 0.235 * fat, 0.29], b);
        const ap = k.apron;
        if (k.skirt || ap) g.tube([0, 0, 0.02], [0.33 * fat, 0.34 * fat], 0.15, k.skirt ?? k.legs ?? b, { top: 0.6, tex: ap ? l => l[0] > 0.2 && abs(l[1]) < 0.62 ? ap : 1 : undefined });
        if (k.belt) g.tube([0, 0, 0.13], [0.222 * fat, 0.24 * fat], 0.028, k.belt);
        if (k.coat) { g.tube([-0.01, 0, 0.04], [0.29 * fat, 0.31 * fat], 0.22, k.coat, { top: 0.72 }); }
        if (k.apron) { g.ball([0.03, 0, 0.23], [0.205 * fat, 0.17 * fat, 0.25], k.apron); }
        if (k.collar) g.tube([0, 0, 0.47], [0.17, 0.18], 0.035, k.collar, { top: 0.75 });
        if (k.tie) { g.ball([0.2, 0, 0.4], [0.03, 0.04, 0.035], k.tie); g.ball([0.225, 0, 0.29], [0.025, 0.04, 0.09], k.tie); }
        if (k.bow) for (const s of [-1, 1]) g.ball([0.2, s * 0.055, 0.42], [0.035, 0.06, 0.045], k.bow);
        if (k.scarf) { g.ball([0, 0, 0.46], [0.22, 0.23, 0.08], k.scarf); g.limb([-0.14, 0.1, 0.44], [-0.34, 0.16, 0.24 + wave(p.fly, 0.05)], 0.07, 0.05, k.scarf); }
        k.extra?.(g, p);
        for (const s of [-1, 1]) {
          const a = s > 0 ? p.aR : p.aL, sh = [0, s * 0.225 * fat, 0.39], l = 0.34;
          const hx = sin(a[0]) * cos(a[1]) * l, hy = s * sin(a[1]) * l, hz = -cos(a[0]) * cos(a[1]) * l;
          const hand = [sh[0] + hx, sh[1] + hy, sh[2] + hz];
          g.limb(sh, hand, 0.085, 0.07, k.sleeve ?? b);
          g.ball(hand, 0.078, k.glove ?? skin);
          const hold = s > 0 ? k.tool : k.off;
          if (hold && !p.book) g.at(...hand, 0, (s > 0 ? a[0] - 0.25 + p.w : a[0] - PI / 2), 0, () => hold(g, p));
        }
        if (p.book) g.at(0.34, 0, 0.3, 0, -0.5, 0, () => openBook(g, p.book === 1 ? 0xb8423a : p.book));
        g.at(0, 0, 0.8, p.tilt, p.nod - p.lean * 0.6, -p.twist * 0.6, () => {
          const h = k.headR ?? [0.335, 0.36, 0.345];
          g.ball([0, 0, 0], h, skin);
          if (!k.noEars) for (const s of [-1, 1]) g.ball([-0.02, s * h[1], -0.03], [0.05, 0.04, 0.07], skin);
          face(g, h, { nose: mix(skin, 0xd05a50, 0.25), blush: mix(skin, 0xe0605a, 0.45), brow: k.hair ? mix(k.hair, INK, 0.3) : INK, ...k.face }, mood, p.talk);
          if (k.style) hairs[k.style](g, k.hair ?? 0x5a3420);
          if (k.hat) hats[k.hat](g, k.hatC, k.band);
          if (k.specs) for (const s of [-1, 1]) { g.tube([0.335, s * 0.13, 0.01], 0.1, 0.012, k.specs, { rot: [0, PI / 2, s * 0.3], open: 1, gloss: 0.4 }); g.limb([0.3, s * 0.21, 0.02], [0, s * 0.37, 0.03], 0.012, 0.012, k.specs); }
          if (k.beard) { g.ball([0.17, 0, -0.24], [0.2, 0.25, 0.2], k.beard); g.ball([0.1, 0, -0.16], [0.24, 0.33, 0.16], k.beard, { lid: 0.2 }); }
          k.head?.(g, p, mood);
        });
      });
    }, w * size, w * size, q * size);
  });
}

// ---------------------------------------------------------------- the party
export const LOOKS = {
  wren: { skin: 0xb87650, hair: 0x3c2430, style: 'bun', top: 0x2f8f86, sleeve: 0x2f8f86, skirt: 0xe0a13a, legs: 0x4b3a55, shoes: 0x7a3b30, collar: 0xfff3dc, tool: g => tools.stamp(g), extra(g) { g.limb([0.1, -0.24, 0.42], [0.06, 0.25, 0.08], 0.028, 0.028, 0x8a5a34); g.box([0, 0.3, 0.02], [0.14, 0.055, 0.11], 0x9a6236, { bev: 0.04 }); g.box([0, 0.355, 0.05], [0.14, 0.01, 0.06], 0x7a4a28); } },
  marrow: { skin: 0xf2e9d0, noEars: 1, headR: [0.31, 0.33, 0.35], top: 0x3a3a48, coat: 0xa8895c, sleeve: 0xa8895c, glove: 0xf2e9d0, legs: 0xe8dcc0, shoes: 0x3a2f33, hat: 'fedora', hatC: 0x7a6242, tool: g => tools.bone(g), tie: 0x7a2f35,
    face: { mouth: 0, nose: 0, eye: 0xffd76a, blush: 0, brow: undefined, size: 0.55 },
    extra(g) { g.tube([0, 0, 0.45], [0.23, 0.25], 0.06, 0xb89a6a, { top: 0.8 }); },
    head(g, p, mood) { for (const s of [-1, 1]) g.ball([0.255, s * 0.125, 0.0], [0.06, 0.09, mood === 'happy' ? 0.06 : 0.1], 0x2a2230); g.ball([0.305, 0, -0.11], [0.03, 0.03, 0.045], 0x2a2230); g.box([0.21, 0, -0.27 - (p.talk ? 0.04 + 0.03 * sin(p.fly * 40) : 0)], [0.09, 0.15, 0.05], 0xe6dabb, { bev: 0.04 }); for (let i = -2; i <= 2; i++) g.box([0.3, i * 0.05, -0.235], [0.012, 0.019, 0.03], 0xfffbea); } },
};

function crumb(g, p, mood) {
  const crust = 0xb8702c, inner = 0xf0d49a, steel = 0x9aa8b8;
  g.at(0, 0, p.up, p.roll, 0, 0, () => g.at(0, 0, p.roll ? 0.3 : 0, 0, 0, 0, () => {
    const hip = 0.24 - p.down * 0.6, st = p.stride === 9 ? 0 : p.stride;
    for (const s of [-1, 1]) { const fx = sin(st * s * 0.7) * 0.22; g.limb([0, s * 0.17, hip], [fx, s * 0.17, 0.12], 0.08, 0.075, steel, { gloss: 0.5 }); g.ball([fx + 0.05, s * 0.17, 0.08 + max(0, -s * st) * 0.07], [0.15, 0.1, 0.085], steel, { gloss: 0.6 }); }
    g.at(0, 0, hip, 0, p.lean, p.twist, () => {
      // The loaf, standing on end, with his face on the cut side.
      g.box([-0.03, 0, 0.34], [0.2, 0.31, 0.3], crust, { bev: 0.1 });
      g.box([0.155, 0, 0.34], [0.035, 0.275, 0.27], inner, { bev: 0.03 });
      g.ball([-0.03, 0, 0.68], [0.235, 0.37, 0.24], mix(crust, 0xe0a050, 0.15), { gloss: 0.12 });
      g.ball([0.16, 0, 0.67], [0.05, 0.32, 0.2], inner);
      for (const s of [-1, 0, 1]) g.ball([-0.05, s * 0.17, 0.87 - abs(s) * 0.05], [0.17, 0.03, 0.03], 0xf0c880, { rot: [0, 0, 0.5] });
      g.tube([-0.03, 0, 0.12], [0.25, 0.345], 0.05, steel, { gloss: 0.5 }); g.box([0.2, 0, 0.12], [0.03, 0.06, 0.06], 0xe0b04a, { gloss: 0.6 });
      g.at(-0.04, 0, 0.93, 0, 0.1, 0.3, () => g.box([0, 0, 0.03], [0.12, 0.12, 0.055], 0xffe27a, { gloss: 0.35, bev: 0.04 }));
      g.at(0.19, 0, 0.62, 0, 0, 0, () => face(g, [0.04, 0.32, 0.26], { gap: 0.42, brow: 0x8a4a1c, browW: 0.085, browH: 0.034, blush: 0xe89a6a, lip: 0x7a3b20, size: 1.05 }, mood, p.talk));
      for (const s of [-1, 1]) {
        const a = s > 0 ? p.aR : p.aL, sh = [0, s * 0.34, 0.46], l = 0.32, hand = [sin(a[0]) * cos(a[1]) * l, sh[1] + s * sin(a[1]) * l, sh[2] - cos(a[0]) * cos(a[1]) * l];
        g.ball(sh, 0.11, steel, { gloss: 0.6 }); g.limb(sh, hand, 0.07, 0.065, crust); g.ball(hand, 0.095, steel, { gloss: 0.6 });
        if (s > 0) g.at(...hand, 0, a[0] - 0.25 + p.w, 0, () => tools.pin(g)); else g.at(hand[0] + 0.08, hand[1] - 0.03, hand[2] + 0.02, 0, 0, -0.35, () => tools.lid(g));
      }
    });
  }, 1 + p.sq * 0.6, 1 + p.sq * 0.6, 1 - p.sq));
}

function nibs(g, p, mood) {
  const flap = sin(p.fly * PI * 6) * 0.55, hover = p.roll ? 0.1 : 0.42 + sin(p.fly * PI * 2) * 0.05, fur = 0xf0e2c4;
  g.at(0, 0, hover + p.up, p.roll * 0.8, 0, 0, () => g.at(0, 0, 0, 0, p.lean * 0.7, p.twist, () => {
    for (const s of [-1, 1]) g.at(-0.12, s * 0.12, 0.42, 0, 0, s * (0.25 + (p.roll ? 0.9 : flap)), () => {
      g.ball([-0.04, s * 0.38, 0.15], [0.02, 0.38, 0.3], 0xc79a62, { rot: [s * 0.5, 0, 0], tex: (l) => { const d = Math.hypot(l[1] - s * 0.15, l[2] + 0.05); return d < 0.2 ? 0x2c2030 : d < 0.36 ? 0xf6d873 : d < 0.46 ? 0x8a4a3a : Math.hypot(l[1], l[2]) > 0.88 ? 0x7a4a38 : 1; } });
      g.ball([-0.05, s * 0.28, -0.2], [0.02, 0.25, 0.22], 0xb3824e, { rot: [-s * 0.4, 0, 0], tex: (l) => Math.hypot(l[1], l[2]) > 0.85 ? 0x7a4a38 : 1 });
    });
    g.ball([-0.05, 0, 0.18], [0.17, 0.17, 0.27], 0xd8b88a, { rot: [0, -0.3, 0], tex: l => (l[2] * 5 & 1) ? 0.85 : 1 });
    g.ball([0, 0, 0.42], [0.22, 0.24, 0.16], fur); for (let i = 0; i < 7; i++) { const a = i * 0.9; g.ball([cos(a) * 0.15, sin(a) * 0.18, 0.4], 0.1, fur); }
    for (const s of [-1, 1]) { const a = s > 0 ? p.aR : p.aL; g.limb([0.08, s * 0.16, 0.36], [0.08 + sin(a[0]) * 0.24, s * (0.2 + a[1] * 0.12), 0.36 - cos(a[0]) * 0.22], 0.035, 0.035, 0x6a4a3a); }
    g.limb([-0.05, 0.16, 0.4], [-0.32, 0.2, 0.28 + sin(p.fly * PI * 2) * 0.05], 0.06, 0.05, 0xc8443a); g.ball([0, 0, 0.47], [0.21, 0.23, 0.07], 0xc8443a);
    g.at(0.05, 0, 0.7, p.tilt, p.nod, 0, () => {
      g.ball([0, 0, 0], [0.27, 0.29, 0.25], fur);
      for (const s of [-1, 1]) {
        const big = mood === 'shock' ? 1.15 : 1, shut = mood === 'happy' || mood === 'shut';
        g.ball([0.17, s * 0.15, 0.03], [0.1, 0.115 * big, (shut ? 0.03 : 0.14) * big], 0x33203a, { gloss: 0.7 }); if (!shut) { g.ball([0.255, s * 0.15 - 0.03, 0.08], 0.032, WHITE, { glow: 1 }); g.ball([0.25, s * 0.15 + 0.03, 0], 0.017, WHITE, { glow: 1 }); }
        if (mood === 'angry' || mood === 'sad') g.ball([0.24, s * 0.14, 0.19], [0.02, 0.08, 0.018], 0x6a4a3a, { rot: [s * (mood === 'angry' ? 0.5 : -0.5), 0, 0] });
        g.limb([0.05, s * 0.08, 0.2], [0.16, s * 0.24, 0.5], 0.02, 0.012, 0x7a5a42); for (let i = 1; i < 6; i++) g.ball([0.05 + 0.022 * i, s * (0.08 + 0.032 * i), 0.2 + 0.06 * i], [0.015, 0.07 - i * 0.004, 0.018], 0xa8764a, { rot: [s * -0.5, 0, 0] });
      }
      g.ball([0.27, 0, -0.1], [0.02, 0.035, p.talk ? 0.035 : 0.012], 0x6b2230);
    });
  }));
}

function tilda(g, p, mood) {
  const stone = 0xf4efe4, stripe = 0x2f6f9a;
  g.at(0, 0, p.up, p.roll * 0.95, 0, 0, () => g.at(0, 0, p.roll ? 0.25 : 0, 0, 0, 0, () => {
    const st = p.stride === 9 ? 0 : p.stride, hip = 0.2 - p.down * 0.5;
    for (const s of [-1, 1]) { const fx = sin(st * s * 0.7) * 0.2; g.ball([fx + 0.03, s * 0.17, 0.1 + max(0, -s * st) * 0.08], [0.19, 0.14, 0.12], 0x6d7480); g.ball([fx + 0.12, s * 0.22, 0.17], 0.04, 0xd8c8a8); }
    g.at(0, 0, hip, 0, p.lean * 0.7, p.twist, () => {
      g.ball([0, 0, 0.04], [0.32, 0.34, 0.13], 0x7d8590); for (let i = 0; i < 6; i++) g.ball([cos(i) * 0.3, sin(i * 1.7) * 0.3, 0.06], 0.045, i % 2 ? 0x5a8a5a : 0xd8c8a8);
      g.tube([0, 0, 0.5], 0.275, 0.42, stone, { top: 0.7, tex: l => (l[2] > -0.55 && l[2] < -0.1) || (l[2] > 0.72) ? stripe : 1 });
      g.box([0.255, 0, 0.14], [0.03, 0.075, 0.12], 0x7a4a30, { bev: 0.02 });
      g.tube([0, 0, 0.93], 0.29, 0.03, 0x39424e, { gloss: 0.3 }); for (let i = 0; i < 9; i++) g.tube([cos(i * 0.7) * 0.27, sin(i * 0.7) * 0.27, 1.01], 0.013, 0.06, 0x39424e); g.tube([0, 0, 1.07], 0.285, 0.012, 0x39424e, { open: 1 });
      const lit = p.lamp ?? 0.75; g.tube([0, 0, 1.12], 0.155, 0.16, mix(0x8fb0b8, 0xffe88a, lit), { glow: lit, gloss: 0.6 }); for (let i = 0; i < 4; i++) g.tube([cos(i * PI / 2 + 0.78) * 0.155, sin(i * PI / 2 + 0.78) * 0.155, 1.12], 0.016, 0.16, 0x39424e);
      g.tube([0, 0, 1.36], 0.21, 0.09, 0xc8443a, { top: 0.15, gloss: 0.2 }); g.ball([0, 0, 1.47], 0.045, 0xe0b04a, { gloss: 0.6 });
      g.at(0.0, 0, 0.63, 0, p.nod * 0.3, 0, () => face(g, [0.245, 0.245, 0.3], { gap: 0.42, brow: 0x8d97a5, browW: 0.07, browH: 0.028, blush: 0xe8a09a, lip: 0x4a3b48, size: 0.95 }, mood === 'ok' ? 'ok' : mood, p.talk));
      for (const s of [-1, 1]) {
        const a = s > 0 ? p.aR : p.aL, sh = [0, s * 0.235, 0.46], l = 0.36, hand = [sin(a[0]) * cos(a[1]) * l, sh[1] + s * sin(a[1]) * l, sh[2] - cos(a[0]) * cos(a[1]) * l];
        g.limb(sh, hand, 0.045, 0.045, 0xc9a86a); g.ball(hand, 0.08, 0xc9a86a);
        if (s > 0) g.at(...hand, 0, a[0] - 0.25 + p.w, 0, () => tools.anchor(g));
      }
    });
  }, 1 + p.sq * 0.5, 1 + p.sq * 0.5, 1 - p.sq));
}

/** Madam Colophon, a heron, head librarian. */
function colophon(g, p, mood) {
  const c = 0x7f93b0, w = 0xeef0f4, st = p.stride === 9 ? 0 : p.stride;
  g.at(0, 0, p.up, 0, 0, 0, () => {
    for (const s of [-1, 1]) { const fx = sin(st * s * 0.7) * 0.25; g.limb([0, s * 0.09, 0.7], [fx * 0.4 - 0.04, s * 0.09, 0.36], 0.03, 0.026, 0xd8a040); g.limb([fx * 0.4 - 0.04, s * 0.09, 0.36], [fx, s * 0.09, 0.04], 0.026, 0.026, 0xd8a040); g.ball([fx + 0.07, s * 0.09, 0.03], [0.11, 0.06, 0.025], 0xd8a040); }
    g.at(0, 0, 0.72, 0, p.lean, p.twist, () => {
      g.ball([-0.08, 0, 0.2], [0.33, 0.24, 0.24], c, { rot: [0, 0.45, 0] }); g.ball([0.12, 0, 0.16], [0.18, 0.18, 0.22], w); g.limb([-0.3, 0, 0.08], [-0.52, 0, -0.1], 0.12, 0.04, mix(c, 0x2a3040, 0.4));
      g.ball([0.03, 0, 0.2], [0.27, 0.265, 0.2], 0x6b2f45, { cut: -0.3 });
      for (const s of [-1, 1]) { const a = s > 0 ? p.aR : p.aL; g.limb([-0.02, s * 0.22, 0.28], [-0.12 + sin(a[0]) * 0.35, s * (0.26 + a[1] * 0.2), 0.28 - cos(a[0]) * 0.32], 0.1, 0.05, c); }
      g.limb([0.12, 0, 0.32], [0.04, 0, 0.62], 0.1, 0.075, w); g.limb([0.04, 0, 0.62], [0.12, 0, 0.88], 0.075, 0.08, w);
      if (p.book) g.at(0.4, 0, 0.3, 0, -0.5, 0, () => openBook(g, 0x6b2f45));
      g.at(0.16, 0, 0.98, p.tilt, p.nod - p.lean * 0.8, 0, () => {
        g.ball([0, 0, 0], [0.18, 0.155, 0.15], w); g.ball([-0.03, 0, 0.08], [0.18, 0.14, 0.09], 0x2f3a50); g.limb([-0.14, 0, 0.1], [-0.42, 0, 0.06], 0.045, 0.012, 0x2f3a50);
        g.limb([0.14, 0, -0.01], [0.56, 0, -0.07], 0.06, 0.012, 0xe8b040); g.limb([0.14, 0, -0.05], [0.46, 0, -0.09 - (p.talk ? 0.05 : 0)], 0.04, 0.012, 0xc89030);
        for (const s of [-1, 1]) { g.ball([0.1, s * 0.125, 0.03], [0.035, 0.03, mood === 'happy' || mood === 'shut' ? 0.012 : 0.042], INK); g.tube([0.13, s * 0.135, 0.02], 0.068, 0.012, 0xe0b04a, { rot: [0, PI / 2, s * 1.0], open: 1, gloss: 0.5 }); if (mood === 'angry' || mood === 'sad') g.ball([0.12, s * 0.12, 0.1], [0.05, 0.02, 0.012], INK, { rot: [0, mood === 'angry' ? 0.4 : -0.4, 0] }); }
      });
    });
  });
}

/** Mrs Vellum, a snail, who carries the bookmobile. */
function vellum(g, p, mood) {
  const b = 0xc8a070; const w = sin(p.fly * PI * 2) * 0.03;
  g.ball([0.1, 0, 0.12], [0.78 + w, 0.3, 0.16], b); g.limb([0.6, 0, 0.2], [0.82, 0, 0.72], 0.2, 0.16, b);
  g.at(-0.12, 0, 0.62, 0, 0, 0, () => {
    g.tube([0, 0, 0.12], [0.6, 0.6], 0.3, 0x9a4a3a, { rot: [PI / 2, 0, 0], gloss: 0.2 }); g.tube([0, 0, 0.12], [0.5, 0.5], 0.31, 0xc87848, { rot: [PI / 2, 0, 0] });
    g.box([0, 0.31, 0.12], [0.38, 0.03, 0.02], 0x6a3a26); g.box([0, 0.31, 0.36], [0.3, 0.03, 0.02], 0x6a3a26); g.box([0, 0.31, -0.12], [0.34, 0.03, 0.02], 0x6a3a26);
    const cs = [0xc8443a, 0x3a6ea5, 0xe0a13a, 0x4a8a5a, 0x7a4a8a, 0xf0e0c0]; for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - (r === 2 ? 1 : 0); i++) g.box([-0.26 + i * 0.1, 0.32, -0.01 + r * 0.24 - (r === 0 ? 0 : 0)], [0.036, 0.04, 0.085 + (i * 7 % 3) * 0.012], cs[(i + r * 2) % 6], { bev: 0.01 });
    g.tube([0, 0, 0.78], [0.42, 0.4], 0.03, 0xf2e6c8); g.box([0, 0, 0.84], [0.45, 0.42, 0.03], 0x2f8f86);
  });
  g.at(0.84, 0, 0.8, 0, p.nod, 0, () => {
    g.ball([0, 0, 0], [0.24, 0.24, 0.21], b); for (const s of [-1, 1]) { g.limb([0.04, s * 0.1, 0.14], [0.1, s * 0.17, 0.4], 0.035, 0.03, b); g.ball([0.1, s * 0.17, 0.44], 0.08, WHITE); g.ball([0.16, s * 0.17, 0.44], [0.03, 0.04, mood === 'happy' ? 0.012 : 0.05], INK); g.tube([0.13, s * 0.17, 0.44], 0.1, 0.012, 0x7a2f45, { rot: [0, PI / 2, 0], open: 1 }); }
    g.ball([0.22, 0, -0.04], [0.02, p.talk ? 0.04 : 0.07, p.talk ? 0.04 : 0.014], 0x6b3a30); g.ball([0, 0, 0.17], [0.2, 0.2, 0.07], 0xd8607a); g.ball([0, 0, 0.24], [0.09, 0.09, 0.05], 0xd8607a);
  });
}

/** The Abridger. He has cut out his own middle. */
function abridger(g, p, mood) {
  const c = 0x2c2838, st = p.stride === 9 ? 0 : p.stride;
  g.at(0, 0, p.up, p.roll, 0, 0, () => {
    for (const s of [-1, 1]) { const fx = sin(st * s * 0.7) * 0.3; g.limb([0, s * 0.11, 0.62], [fx, s * 0.12, 0.1], 0.09, 0.055, 0x4a4458); g.ball([fx + 0.08, s * 0.12, 0.06], [0.18, 0.08, 0.06], 0x1c1824, { gloss: 0.6 }); }
    g.tube([0, 0, 0.66], [0.15, 0.2], 0.07, 0x4a4458); g.tube([0, 0, 0.735], [0.13, 0.18], 0.006, 0xc8443a);
    const f = 1.02 + sin(p.fly * PI * 2) * 0.03;
    g.at(0, 0, f, 0, p.lean, p.twist, () => {
      g.tube([0, 0, 0.0], [0.2, 0.24], 0.006, 0xc8443a); g.tube([0, 0, 0.17], [0.21, 0.25], 0.17, c, { top: 1.25 }); g.ball([0, 0, 0.36], [0.24, 0.32, 0.12], c);
      g.box([0.24, 0, 0.22], [0.02, 0.07, 0.14], 0xf4ecd8); g.ball([0.27, 0, 0.36], [0.03, 0.06, 0.035], 0xc8443a);
      for (const s of [-1, 1]) {
        g.ball([-0.02, s * 0.3, 0.4], [0.13, 0.13, 0.08], c); const a = s > 0 ? p.aR : p.aL, sh = [0, s * 0.31, 0.36], l = 0.52, hand = [sin(a[0]) * cos(a[1]) * l, sh[1] + s * sin(a[1]) * l, sh[2] - cos(a[0]) * cos(a[1]) * l];
        g.limb(sh, hand, 0.075, 0.055, c); g.ball(hand, 0.075, 0xf0e8dc);
        if (s > 0) g.at(...hand, 0, a[0] - 0.25 + p.w, 0, () => tools.shears(g, undefined, p.snip ?? 0.22));
      }
      g.at(0.03, 0, 0.72, p.tilt, p.nod - p.lean * 0.6, 0, () => {
        g.ball([0, 0, 0], [0.23, 0.215, 0.3], 0xe8dcc8); g.limb([0.2, 0, -0.02], [0.36, 0, -0.08], 0.05, 0.025, 0xdcc8b0);
        face(g, [0.23, 0.215, 0.3], { gap: 0.42, brow: INK, browW: 0.07, browH: 0.02, size: 0.85, lip: 0x6a2530 }, mood === 'ok' ? 'smug' : mood, p.talk);
        g.tube([0.215, 0.09, 0.0], 0.085, 0.012, 0xe0b04a, { rot: [0, PI / 2, 0.35], open: 1, gloss: 0.6 });
        for (const s of [-1, 1]) g.ball([-0.05, s * 0.18, 0.05], [0.14, 0.07, 0.17], 0x5a5468);
        g.tube([0, 0, 0.2], [0.36, 0.34], 0.018, c); g.tube([0, 0, 0.27], [0.23, 0.225], 0.06, c); g.tube([0, 0, 0.245], [0.236, 0.23], 0.025, 0xc8443a); g.tube([0, 0, 0.334], [0.21, 0.205], 0.006, 0xc8443a);
      });
    });
  });
}

const V1 = (h, k = {}) => ({ ...h, ...k });
Object.assign(LOOKS, {
  // Margin
  tobble: { skin: 0xe8b48c, hair: 0xb0a89a, style: 'bald', beard: 0xd8d0c4, top: 0x6a7a4a, legs: 0x5a4a3a, belt: 0x7a4a28, fat: 1.2 },
  netty: { skin: 0x8a5a3c, hair: 0x2a2028, style: 'curls', top: 0xc85a6a, skirt: 0x7a3a5a, apron: 0xf4ecd8, legs: 0x3a2f3a, tool: null },
  oriel: { skin: 0xf0c4a0, hair: 0xc8743a, style: 'pony', top: 0x5a7ab8, legs: 0x3a4a6a, size: 0.8 },
  finch: { skin: 0xc08a5a, hair: 0x4a3020, style: 'spikes', top: 0xe0a13a, legs: 0x5a4a3a, size: 0.76 },
  grocer: { skin: 0xd89a70, hair: 0x2a2028, style: 'short', top: 0xf4ecd8, apron: 0x4a8a5a, legs: 0x4a4058, fat: 1.25, hat: 'cap', hatC: 0x4a8a5a },
  innkeep: { skin: 0xf0c8a8, hair: 0x8a5a7a, style: 'bun', top: 0x7a5a9a, skirt: 0x5a3f7a, apron: 0xf4ecd8, fat: 1.15 },
  mayor: { skin: 0xe0a080, hair: 0xe8e0d4, style: 'bald', top: 0x7a2f45, coat: 0x5a2035, sleeve: 0x7a2f45, legs: 0x3a2f3a, hat: 'top', hatC: 0x3a2f3a, band: 0xe0b04a, fat: 1.3, tie: 0xe0b04a },
  poet: { skin: 0x9a6848, hair: 0x3a2a3a, style: 'long', top: 0x3a3a48, legs: 0x3a3a48, scarf: 0xc8443a },
  // Simmer Fen
  ladle: { skin: 0xf0b890, hair: 0xe0703a, style: 'curls', hat: 'chef', top: 0xf8f4ea, apron: 0xf0e0c0, legs: 0x5a6a8a, tool: g => tools.ladle(g), fat: 1.2, scarf: 0xc8443a },
  potboy: { skin: 0xd8a070, hair: 0x5a3420, style: 'short', hat: 'chef', top: 0xf8f4ea, legs: 0x4a4a5a, size: 0.8 },
  // Gallowglass Hall
  lady: { skin: 0xf4d4c0, hair: 0xd8d0e0, style: 'bun', top: 0x4a2a5a, skirt: 0x3a2048, legs: 0x2a2030, collar: 0xe8e0f0, shoes: 0x2a2030 },
  colonel: { skin: 0xe08a6a, hair: 0xf0f0f0, style: 'bald', beard: 0xf0f0f0, top: 0x8a3a2a, belt: 0xe0b04a, legs: 0x3a3a48, fat: 1.25 },
  cook: { skin: 0xc88a60, hair: 0x5a3a2a, style: 'bun', top: 0x7a8a9a, skirt: 0x5a6a7a, apron: 0xf8f4ea, fat: 1.35 },
  butler: { skin: 0xf0dcc8, hair: 0x2a2430, style: 'short', top: 0x2a2838, coat: 0x2a2838, sleeve: 0x2a2838, legs: 0x3a3848, shoes: 0x14121c, glove: 0xffffff, bow: 0xf4f0e8, off: g => tools.tray(g), size: 1.12 },
  // The Dry Sea
  skipper: { skin: 0xc87a58, hair: 0xe8e0d4, style: 'bald', beard: 0xe8e0d4, hat: 'sou', hatC: 0xf0c040, top: 0xf0c040, coat: 0xf0c040, sleeve: 0xf0c040, legs: 0x3a4a6a },
  deckhand: { skin: 0x7a4e34, hair: 0x2a2028, style: 'short', hat: 'kerchief', hatC: 0xc8443a, top: 0xf4f0e8, legs: 0x3a5a8a },
  // The Pop-Up Castle
  king: { skin: 0xf0c4a0, hair: 0xb0a89a, style: 'curls', beard: 0xb0a89a, hat: 'crown', top: 0xa83a4a, coat: 0xa83a4a, sleeve: 0xa83a4a, legs: 0x5a2f3a, fat: 1.25, size: 0.9 },
  page: { skin: 0xe8b48c, hair: 0xe0b04a, style: 'short', top: 0x4a7ab0, legs: 0xd8607a, size: 0.8 },
  guard: { skin: 0xd8a070, hair: 0x4a3020, style: 'short', top: 0x8a96a8, belt: 0x5a3a2a, legs: 0x5a6474, hat: 'bowler', hatC: 0x9aa8b8 },
  // The Long Goodnight
  dot: { skin: 0xc88a62, hair: 0x2a1c1c, style: 'curls', top: 0xf0b8c8, skirt: 0xf0b8c8, legs: 0xc88a62, shoes: 0x7ab0d8, size: 0.74 },
  nod: { skin: 0xe8c8a8, hair: 0xf0ece0, style: 'bald', beard: 0xf0ece0, hat: 'nightcap', hatC: 0x4a5a9a, top: 0x4a5a9a, coat: 0x4a5a9a, sleeve: 0x4a5a9a, legs: 0x4a5a9a, shoes: 0xc8a870, fat: 1.15 },
  wink: { skin: 0xa8704a, hair: 0x5a4a4a, style: 'pony', hat: 'kerchief', hatC: 0x7a9ac8, top: 0xd8c8a8, skirt: 0x7a6a9a, apron: 0xf4ecd8, legs: 0x4a4058, tool: g => tools.cane(g) },
  dreamer: { skin: 0xb87a54, hair: 0x4a3020, style: 'long', hat: 'nightcap', hatC: 0x6a7ac8, top: 0x9aa8e0, skirt: 0x8090d0 },
});

const BUILT = { crumb, nibs, tilda, colophon, vellum, abridger, colo: (g, p, m) => g.at(0, 0, 0, 0, 0, 0, () => colophon(g, p, m), 0.52) };
/** Add a member of the cast to a rig. */
export function cast(g, who, p, mood = 'ok') {
  if (BUILT[who]) BUILT[who](g, p, mood); else person(g, LOOKS[who] ?? LOOKS.finch, p, mood);
}
export const CAST = [...Object.keys(LOOKS), ...Object.keys(BUILT)];

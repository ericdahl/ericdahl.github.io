// What is beyond the edge of a room: far-off bits of country that drift by more slowly than the floor does,
// and the small things in the air of a place. Nothing here can be touched, so nothing here needs keeping.
import { Rig, sprite, mix } from '../core/raster.js';
import { PROPS } from '../art/props.js';
import { tile, VOID } from './room.js';
import { isLiquid } from '../art/ground.js';

const { sin, cos, floor, abs, min, max, PI } = Math, TAU = PI * 2;
const hash = (i, k = 0) => { let n = Math.imul(i + 11, 374761393) + Math.imul(k + 5, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- far things, as little models
const MODEL = {
  cloud(g, o) { const c = o.c ?? 0xffffff; for (let i = 0; i < 7; i++) g.ball([(i - 3) * 0.36 + 0.2 * hash(i, o.n), (3 - i) * 0.36, hash(i, o.n + 3) * 0.3], [0.5 + hash(i, o.n + 1) * 0.25, 0.4, 0.3 + (3 - abs(i - 3)) * 0.13], c, { lid: 9, cut: -0.5 }); },
  /** A lump of the country with something standing on it. */
  islet(g, o) { const w = o.w ?? 1.6; g.ball([0, 0, 0], [w, w * 0.9, 1.1 + w * 0.25], o.dirt ?? 0x8a6a4c, { lid: 0, tex: l => 0.86 + (hash(floor(l[0] * 6), floor(l[2] * 9)) > 0.7 ? 0.16 : 0) }); g.tube([0, 0, 0.05], [w * 1.02, w * 0.92], 0.07, o.top ?? 0x7fbc58); for (const [k, x, y, q] of o.on ?? []) g.at(x, y, 0.1, 0, 0, 0, () => PROPS[k].draw(g, q ?? { seed: 2 })); },
  prop(g, o) { PROPS[o.k].draw(g, o.q ?? { seed: 1 }); },
  moon(g, o) { g.ball([0, 0, 0], 1, o.c ?? 0xf8f0d0, { glow: 0.92, tex: l => (hash(floor(l[1] * 2.6 + 9), floor(l[2] * 2.6 + 9)) > 0.74 ? 0.93 : 1) }); if (o.face) { for (const s of [-1, 1]) g.at(0.62, 0.62, 0, 0, 0, PI / 4, () => { g.ball([0.38, s * 0.3, 0.18], [0.05, 0.13, 0.03], 0x8a7a9a, { rot: [s * -0.25, 0, 0], glow: 0.6 }); }); g.at(0.62, 0.62, 0, 0, 0, PI / 4, () => g.ball([0.42, 0, -0.18], [0.04, 0.1, 0.035], 0x8a7a9a, { glow: 0.6 })); } },
  star(g) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + PI / 2; g.limb([0, 0, 0], [cos(a) * 0.35, -cos(a) * 0.35, sin(a) * 0.5], 0.13, 0.03, 0xf8e08a, { glow: 0.7 }); } },
  gull(g, o) { const f = [0.5, 0.1, -0.35, 0.1][o.f]; g.ball([0, 0, 0], [0.3, 0.1, 0.1], 0xffffff); for (const s of [-1, 1]) g.limb([0, s * 0.05, 0.04], [-0.05, s * 0.55, 0.04 + f * 0.6], 0.07, 0.02, 0xf4f4f8); g.ball([0.28, 0, 0.05], 0.09, 0xffffff); g.limb([0.34, 0, 0.04], [0.46, 0, 0.02], 0.03, 0.01, 0xf0b040); },
  bird(g, o) { const f = [0.5, 0.1, -0.35, 0.1][o.f]; for (const s of [-1, 1]) g.box([0, s * 0.24, f * 0.25], [0.12, 0.26, 0.015], o.c ?? 0xf8f0dc, { rot: [s * f, 0, 0], bev: 0.005 }); g.box([0.12, 0, 0], [0.24, 0.03, 0.03], 0xe8b0a0, { bev: 0.005 }); },
  pillow(g, o) { g.box([0, 0, 0], [0.9, 0.62, 0.22], o.c ?? 0xf4f0ff, { bev: 0.22 }); },
  shelves(g, o) { for (let i = 0; i < 3; i++) g.at(0, 0, i * 1.7, 0, 0, 0, () => PROPS.shelf.draw(g, { seed: (o.n ?? 1) + i })); },
};
const kept = new Map();
/** A model as a picture, faded towards the colour of the air. */
function far(kind, o, hw, air, k) {
  const key = kind + hw + '|' + air + '|' + k + JSON.stringify(o); let s = kept.get(key); if (s) return s; const g = new Rig(); MODEL[kind](g, o); s = sprite(g.p, hw, { line: 0 }); const r = air >> 16 & 255, e = air >> 8 & 255, b = air & 255;
  for (let i = 0; i < s.px.length; i++) { const p = s.px[i]; if (p) s.px[i] = (255 << 24 | ((p >> 16 & 255) * (1 - k) + b * k) << 16 | ((p >> 8 & 255) * (1 - k) + e * k) << 8 | ((p & 255) * (1 - k) + r * k)) >>> 0; }
  if (kept.size > 90) kept.delete(kept.keys().next().value); kept.set(key, s); return s;
}

// Layers run from the furthest to the nearest: [model, options, pixels per tile, haze, how much it follows the floor, height on the screen 0..1, sideways drift, how many]
const isle = (top, dirt, on, w) => ({ top, dirt, on, w });
const SCENES = {
  day: { air: 0xb8dce8, L: [['cloud', { n: 1 }, 9, 0.45, 0.06, 0.1, 3, 3], ['islet', isle(0x7fbc58, 0x8a6a4c, [['tree', 0, 0]], 1.3), 8, 0.42, 0.12, 0.72, 0, 2], ['cloud', { n: 4 }, 14, 0.25, 0.16, 0.34, 6, 3], ['islet', isle(0x7fbc58, 0x8a6a4c, [['cottage', 0, -0.2, { roof: 0x5a7aa8 }], ['tree', 1.4, 0.6, { seed: 4 }]], 2.0), 10, 0.3, 0.22, 0.86, 0, 2], ['cloud', { n: 7 }, 19, 0.15, 0.3, 0.7, 10, 2]] },
  fen: { air: 0xf4d4a0, L: [['cloud', { n: 2, c: 0xfff0d8 }, 10, 0.5, 0.06, 0.14, 2, 3], ['islet', isle(0x5b9862, 0x6a5a48, [['broccoli', 0, 0, { seed: 3 }]], 1.3), 8, 0.45, 0.12, 0.5, 0, 3], ['prop', { k: 'fork' }, 13, 0.4, 0.17, 0.92, 0, 2], ['islet', isle(0xf0e8d0, 0xd8c8a0, [['pot', 0, 0, { soup: 0xd8903a }], ['carrot', 1.2, 0.5]], 1.9), 11, 0.3, 0.22, 0.8, 0, 2], ['cloud', { n: 5, c: 0xfff4e0 }, 17, 0.3, 0.3, 0.6, 7, 2]] },
  rain: { air: 0x1c2038, stars: 30, L: [['moon', {}, 17, 0.25, 0.02, 0.16, 0, 1], ['cloud', { n: 3, c: 0x5a6484 }, 16, 0.45, 0.07, 0.12, 6, 4], ['islet', isle(0x3a6a50, 0x3a3848, [['pine', 0, 0], ['pine', 0.9, 0.5]], 1.4), 9, 0.55, 0.14, 0.66, 0, 3], ['cloud', { n: 6, c: 0x4a5474 }, 22, 0.35, 0.2, 0.3, 11, 3], ['islet', isle(0x3a6a50, 0x3a3848, [['house', 0, 0, { roof: 0x3a3a58, wall: 0x7a7690, lit: 1 }]], 2.2), 9, 0.45, 0.2, 0.86, 0, 1]] },
  sea: { air: 0xc4dce0, L: [['cloud', { n: 1 }, 10, 0.4, 0.05, 0.12, 4, 3], ['islet', isle(0xf0dcaa, 0xc49a62, [['palm', 0, 0]], 1.3), 9, 0.4, 0.12, 0.6, 0, 3], ['prop', { k: 'ship' }, 8, 0.4, 0.15, 0.82, -3, 1], ['cloud', { n: 8 }, 18, 0.2, 0.24, 0.42, 9, 2]], birds: ['gull', 5] },
  dusk: { air: 0xf4b890, L: [['moon', { c: 0xfff0d0 }, 14, 0.25, 0.02, 0.18, 0, 1], ['cloud', { n: 1, c: 0xffd8c0 }, 11, 0.4, 0.05, 0.12, 3, 3], ['islet', isle(0xe0b888, 0xa87a5a, [['palm', 0, 0]], 1.3), 9, 0.45, 0.12, 0.62, 0, 2], ['cloud', { n: 8, c: 0xffc8b0 }, 18, 0.25, 0.24, 0.4, 7, 2]], birds: ['gull', 3] },
  card: { air: 0xc8e4ec, strings: 1, L: [['prop', { k: 'psun', q: {} }, 17, 0.15, 0.03, 0.2, 0, 1], ['prop', { k: 'cloud', q: {} }, 15, 0.3, 0.08, 0.16, 2, 3], ['islet', isle(0x8fc070, 0xc9a878, [['ptree', 0, 0], ['ptree', 1, 0.5, { c: 0xe8a060 }]], 1.5), 9, 0.32, 0.15, 0.66, 0, 2], ['prop', { k: 'cloud', q: {} }, 22, 0.12, 0.22, 0.5, 5, 2], ['islet', isle(0x8fc070, 0xc9a878, [['tower', 0, 0, { cap: 0x4a7ab0 }]], 1.6), 9, 0.3, 0.2, 0.9, 0, 2]], birds: ['bird', 4] },
  stacks: { air: 0x1a1224, L: [['shelves', { n: 1 }, 7, 0.72, 0.05, 0.42, 0, 4], ['shelves', { n: 4 }, 10, 0.6, 0.12, 0.66, 0, 3], ['shelves', { n: 7 }, 14, 0.5, 0.24, 1.02, 0, 2]] },
  closed: { air: 0x1a1428, L: [['shelves', { n: 2 }, 8, 0.7, 0.05, 0.36, 0, 4], ['prop', { k: 'letter', q: { ch: 'A' } }, 16, 0.62, 0.1, 0.24, 4, 2], ['prop', { k: 'scissors', q: {} }, 12, 0.62, 0.14, 0.86, 0, 2], ['prop', { k: 'letter', q: { ch: 'S' } }, 22, 0.55, 0.18, 0.7, -5, 2], ['shelves', { n: 5 }, 13, 0.55, 0.22, 1.0, 0, 2]] },
  deep: { air: 0x143050, L: [['prop', { k: 'coral', q: { seed: 2, c: 0x4a80a8 } }, 18, 0.6, 0.08, 0.6, 0, 3], ['prop', { k: 'ship' }, 9, 0.68, 0.12, 0.84, 0, 1], ['prop', { k: 'weed', q: {} }, 26, 0.55, 0.2, 0.95, 0, 4]], bubbles: 14 },
  dawn: { air: 0xe8c8c8, L: [['moon', { c: 0xfff0c0 }, 26, 0.02, 0.02, 0.62, 0, 1], ['cloud', { n: 2, c: 0xffe8e0 }, 13, 0.3, 0.06, 0.24, 2, 3], ['islet', isle(0x9a98d0, 0x6a68a8, [['bed', 0, 0, { c: 0xd8607a }]], 1.4), 10, 0.3, 0.14, 0.66, 0, 2], ['pillow', { c: 0xffffff }, 14, 0.2, 0.2, 0.86, 3, 2], ['cloud', { n: 6, c: 0xffd8c8 }, 20, 0.2, 0.26, 0.5, 5, 2]], birds: ['bird', 4] },
  night: { air: 0x2a2858, stars: 90, L: [['moon', { face: 1 }, 25, 0.04, 0.02, 0.2, 0, 1], ['cloud', { n: 2, c: 0x8a88c8 }, 13, 0.4, 0.06, 0.3, 2, 3], ['star', {}, 15, 0.15, 0.09, 0.26, 0, 3], ['islet', isle(0x7a78c0, 0x4a4888, [['bed', 0, 0, { c: 0xd8607a }]], 1.4), 10, 0.35, 0.14, 0.66, 0, 2], ['pillow', { c: 0xd8d0f4 }, 14, 0.35, 0.2, 0.86, 3, 2], ['cloud', { n: 6, c: 0x7470b8 }, 20, 0.3, 0.26, 0.62, 5, 2]] },
};
const WHERE = {
  margin: 'day', road: 'day', fen1: 'fen', fen2: 'fen', fen3: 'fen', fen: 'fen', gate: 'rain', gallery: 'rain', shore: 'sea', wreck: 'sea', pools: 'sea', sea: 'sea', point: 'dusk', trench: 'deep', meadow: 'card', gatehouse: 'card', throne: 'card', castle: 'card', roof: 'card',
  hall: 'stacks', stacks: 'stacks', closed1: 'closed', closed2: 'closed', closed: 'closed', top: 'closed', finale: 'closed', quilt: 'night', pens: 'night', quilts: 'night',
};
/** Paint the distance into whatever sky is showing. */
export function backdrop(scr, id, camX, camY, t, f) {
  const S = SCENES[f?.b6 && WHERE[id] === 'night' ? 'dawn' : WHERE[id]]; if (!S) return; const { w, h } = scr;
  if (S.stars) for (let i = 0; i < S.stars; i++) { const x = (hash(i, 1) * (w + 40) - camX * 0.015) % w, y = hash(i, 2) * h * 0.95, k = 0.45 + 0.45 * sin(t * (0.6 + hash(i, 3)) + i * 7); scr.farDot((x + w) % w, y, i % 7 ? 0xe8e8ff : 0xffe8b0, k); if (i % 11 === 0 && k > 0.6) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) scr.farDot((x + w) % w + a, y + b, 0xe8e8ff, k * 0.4); }
  S.L.forEach(([kind, o, hw, haze, stick, at, drift, n], l) => {
    const s = far(kind, o, hw, S.air, haze), span = max(w + s.w + 30, n * (s.w + 40));
    for (let i = 0; i < n; i++) { const x = (((i + hash(i, l) * 0.6) / n * span - camX * stick + t * drift) % span + span) % span - s.w - 10, y = at * h + (hash(i, l + 9) - 0.5) * h * 0.18 - camY * stick * 0.35 + sin(t * 0.5 + i * 2 + l) * 2; if (S.strings && kind === 'prop') { const X = x + s.ax; for (let q = 0; q < y; q += 3) scr.farDot(X, q, 0xa89880, 0.5); } scr.far(s, x, y - s.ay); }
  });
  if (S.birds) { const [kind, n] = S.birds; for (let i = 0; i < n; i++) { const q = 26 + i * 5, span = w + 260, x = (hash(i, 40) * span + t * q) % span - 130, y = h * (0.08 + hash(i, 41) * 0.5) + sin(t * 0.9 + i) * 9, s = far(kind, { f: floor(t * 7 + i * 1.7) % 4 }, 9 + i % 3 * 2, S.air, 0.12); scr.far(s, x, y); } }
  if (S.bubbles) for (let i = 0; i < S.bubbles; i++) { const y = h - (hash(i, 5) * h + t * (12 + i % 5 * 4)) % (h + 20), x = hash(i, 6) * w + sin(t * 1.4 + i) * 5; scr.farDot(x, y, 0x9ad0f0, 0.7); scr.farDot(x + 1, y, 0x9ad0f0, 0.7); scr.farDot(x, y + 1, 0x6aa8d8, 0.6); }
}

// ---------------------------------------------------------------- in the air
const AIR = {
  margin: ['butterflies'], fen1: ['steam', 'pops'], fen2: ['steam', 'pops', 'butterflies'], fen3: ['steam', 'pops'], kitchen: ['steam', 'motes'], hall: ['motes'], stacks: ['motes'], inn: ['motes'], foyer: ['motes'], dining: ['motes'], gallery: ['motes'], study: ['motes'],
  gate: ['splashes', 'glints'], shore: ['blown'], wreck: ['blown'], pools: ['glints'], point: ['glints'], trench: ['glow'], meadow: ['snips'], gatehouse: ['snips'], throne: ['snips'], roof: ['snips'], closed1: ['words'], closed2: ['words'], top: ['words'],
  quilt: ['fireflies', 'zeds'], pens: ['fireflies', 'zeds'], stair: ['fireflies'], under: ['fluff'], bedroom: ['motes'],
};
/** Tiles of one sort in a room, found once. */
const spots = (p, want) => (p[want] ??= (() => { const l = []; for (let y = 0; y < p.H; y++) for (let x = 0; x < p.W; x++) { const m = p.mat[y * p.W + x]; if (m !== null && (want === 'wet') === isLiquid(m)) l.push([x, y, p.h[y * p.W + x]]); } return l; })());
const DRAW = {
  motes(scr, p, t, def) { const L = def.lamps ?? []; for (let i = 0; i < 26; i++) { const l = L.length ? L[i % L.length] : [p.W / 2, p.H / 2, 1], a = hash(i, 1) * TAU, r = hash(i, 2) * 2.6, x = l[0] + cos(a + t * 0.07) * r, y = l[1] + sin(a + t * 0.05) * r, z = 0.4 + ((hash(i, 3) * 2.4 + t * 0.09) % 2.4), k = sin(t * 0.8 + i * 3) * 0.5 + 0.5; const [X, Y] = scr.at(x, y, z); scr.dot(X, Y, 0xffe8b0, 0.2 + k * 0.45); } },
  butterflies(scr, p, t) { const G = spots(p, 'dry'); for (let i = 0; i < 6; i++) { const [gx, gy, gz] = G[floor(hash(i, 8) * G.length)], x = gx + sin(t * 0.5 + i * 2.1) * 1.7 + sin(t * 1.7 + i) * 0.4, y = gy + cos(t * 0.43 + i * 1.3) * 1.6, z = gz + 0.8 + sin(t * 1.9 + i * 2) * 0.35, [X, Y] = scr.at(x, y, z), f = floor(t * 9 + i) % 2, c = [0xf8f0d0, 0xf0a0b0, 0xf0c850, 0xa8c8f0][i % 4]; if (f) { scr.rect(X - 2, Y - 1, 2, 2, c); scr.rect(X + 1, Y - 1, 2, 2, c); } else { scr.rect(X - 1, Y - 2, 1, 3, c); scr.rect(X + 1, Y - 2, 1, 3, c); } scr.dot(X, Y, 0x3a2a30); } },
  steam(scr, p, t) { const W = spots(p, 'wet'); if (!W.length) return; for (let i = 0; i < 20; i++) { const n = floor(t / 3.2 + hash(i, 4)), u = (t / 3.2 + hash(i, 4)) % 1, [x, y, z] = W[floor(hash(i + n * 31, 7) * W.length)], [X, Y] = scr.at(x + 0.5, y + 0.5, z + u * 1.5); scr.disc(X + sin(u * 5 + i) * 3, Y, 2 + u * 5, 0xfff8ec, 0.17 * (1 - u) * min(1, u * 6)); } },
  pops(scr, p, t) { const W = spots(p, 'wet'); if (!W.length) return; for (let i = 0; i < 14; i++) { const n = floor(t / 1.5 + hash(i, 14)), u = (t / 1.5 + hash(i, 14)) % 1, [x, y, z] = W[floor(hash(i + n * 17, 9) * W.length)]; if (tile(p, x + 1, y) > z + 0.3 || tile(p, x, y + 1) > z + 0.3) continue; const [X, Y] = scr.at(x + hash(i + n, 2), y + hash(i + n, 3), z); if (u < 0.6) scr.disc(X, Y, 1 + u * 3, 0xffe8b8, 0.5); else scr.hoop(X, Y, 3 + (u - 0.6) * 14, 2 + (u - 0.6) * 7, 0xfff4d8, (1 - u) * 1.4, 1); } },
  splashes(scr, p, t) { const G = spots(p, 'dry'); for (let i = 0; i < 26; i++) { const n = floor(t / 0.6 + hash(i, 1)), u = (t / 0.6 + hash(i, 1)) % 1, [x, y, z] = G[floor(hash(i + n * 13, 5) * G.length)]; if (z > 1.2) continue; const [X, Y] = scr.at(x + hash(i + n, 6), y + hash(i + n, 7), z); scr.hoop(X, Y, 1 + u * 5, 0.6 + u * 2.6, 0xb8c8e8, 0.5 * (1 - u), 1); } },
  glints(scr, p, t) { const W = spots(p, 'wet'); if (!W.length) return; for (let i = 0; i < 18; i++) { const n = floor(t / 1.8 + hash(i, 3)), u = (t / 1.8 + hash(i, 3)) % 1, k = sin(u * PI), [x, y, z] = W[floor(hash(i + n * 29, 8) * W.length)], [X, Y] = scr.at(x + hash(i + n, 1), y + hash(i + n, 2), z); if (k > 0.5) { const a = (k - 0.5) * 1.6; scr.dot(X, Y, 0xffffff, a); scr.dot(X - 1, Y, 0xffffff, a * 0.6); scr.dot(X + 1, Y, 0xffffff, a * 0.6); scr.dot(X, Y - 1, 0xffffff, a * 0.5); } } },
  blown(scr, p, t) { for (let i = 0; i < 26; i++) { const x = (hash(i, 1) * scr.w + t * (46 + i % 4 * 14)) % scr.w, y = (hash(i, 2) * scr.h + sin(t + i) * 6 + t * 5) % scr.h; scr.rect(x, y, 3, 1, 0xfff0c8, 0.32); } },
  glow(scr, p, t) { for (let i = 0; i < 22; i++) { const x = 2 + hash(i, 1) * (p.W - 4) + sin(t * 0.3 + i) * 0.8, y = 1 + hash(i, 2) * (p.H - 3) + cos(t * 0.27 + i) * 0.8, z = 0.5 + hash(i, 3) * 2.4 + sin(t * 0.6 + i * 2) * 0.3, k = 0.4 + 0.5 * sin(t * 1.1 + i * 4), [X, Y] = scr.at(x, y, z); if (k > 0) { scr.disc(X, Y, 2.4, 0x60d8f0, k * 0.25); scr.dot(X, Y, 0xd8ffff, k); } } },
  snips(scr, p, t) { for (let i = 0; i < 16; i++) { const y = (hash(i, 1) * (scr.h + 20) + t * (10 + i % 4 * 4)) % (scr.h + 20) - 10, x = hash(i, 2) * scr.w + sin(t * 0.9 + i) * 14, f = floor(t * 4 + i) % 3; scr.rect(x, y, f ? 3 : 1, f === 1 ? 1 : 2, [0xf6f0e2, 0xe8a0b0, 0x7ab0d8, 0xf0c878][i % 4], 0.8); } },
  words(scr, p, t) { for (let i = 0; i < 16; i++) { const u = (hash(i, 1) + t * 0.035 * (1 + i % 3 * 0.4)) % 1, x = hash(i, 2) * scr.w + sin(t * 0.5 + i) * 10, y = scr.h * (1.05 - u * 1.1), a = min(1, u * 5, (1 - u) * 5) * 0.5; scr.mid('abcdefghklmnoprstuvwy'[floor(hash(i, 4) * 21)], x, y, i % 5 ? 0xd8c8e8 : 0xe87868, { a }); } },
  fireflies(scr, p, t) { const G = spots(p, 'dry'); for (let i = 0; i < 18; i++) { const [gx, gy, gz] = G[floor(hash(i, 8) * G.length)], k = max(0, sin(t * 0.9 + i * 2.7)), [X, Y] = scr.at(gx + sin(t * 0.4 + i) * 1.2, gy + cos(t * 0.33 + i * 2) * 1.2, gz + 0.6 + sin(t * 0.8 + i) * 0.4); if (k > 0.1) { scr.disc(X, Y, 2.6, 0xf8e080, k * 0.22); scr.dot(X, Y, 0xfff8c8, k); } } },
  zeds(scr, p, t) { for (let i = 0; i < 9; i++) { const u = (hash(i, 1) + t * 0.05) % 1, a = min(1, u * 5, (1 - u) * 3) * 0.5; scr.text(u > 0.5 ? 'Z' : 'z', hash(i, 2) * scr.w + sin(t * 0.8 + i) * 8 + u * 20, scr.h * (1 - u * 0.95), 0xd8d0ff, { a }); } },
  fluff(scr, p, t) { for (let i = 0; i < 26; i++) { const x = (hash(i, 1) * scr.w + t * (3 + i % 4) + sin(t * 0.4 + i) * 10) % scr.w, y = (hash(i, 2) * scr.h + sin(t * 0.6 + i * 2) * 8 + scr.h) % scr.h; scr.disc(x, y, 1 + i % 3 * 0.6, 0xa8a0b8, 0.35); } },
};
export function inTheAir(scr, id, p, t, def) { for (const k of AIR[id] ?? []) DRAW[k](scr, p, t, def); }
export const airOf = id => AIR[id] ?? [];
void VOID; void mix;

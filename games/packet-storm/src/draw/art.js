// Everything with a face or a purpose. Drawn from shapes, centred on 0,0, about as wide as its size says.
export const C = { ink: '#172a33', paper: '#fbf2dc', cream: '#efe0bd', coral: '#f4623f', gold: '#ffc02e', teal: '#23a798', sky: '#69c1e8', plum: '#8755b5', brick: '#c9533a', wood: '#b57b45', bark: '#7c4c2b', steel: '#8fa3ad', leaf: '#5fae57', pink: '#ef8fa0', white: '#ffffff', night: '#10202a' };
export const THEMES = [
  { name: 'Drizzle', ground: '#a6c79c', patch: '#97bb8f', deep: '#5d8468', cable: '#fbf2dc', edge: '#4c6f62', core: '#e8d6a8', pad: '#d9dcc4', roof: ['#d9694a', '#e2a24b', '#5c93a8'], wall: '#f6ead0', tree: '#5b9460', rain: 40, sky: '#cfe0d2', dark: 0 },
  { name: 'Wind', ground: '#e6bf7c', patch: '#dbb06a', deep: '#a8733f', cable: '#fff6df', edge: '#96602f', core: '#f1dba6', pad: '#f2dfb4', roof: ['#a8452f', '#4f7f7b', '#8a5a86'], wall: '#fff0d2', tree: '#c98a35', rain: 55, sky: '#f2ddb0', dark: 0 },
  { name: 'Thunder', ground: '#6d79ad', patch: '#616da1', deep: '#3b4375', cable: '#ece9f8', edge: '#2f3666', core: '#c6c4e6', pad: '#a7aed4', roof: ['#c05a6a', '#d8a04a', '#46507f'], wall: '#d9daf0', tree: '#46608e', rain: 90, sky: '#4b5488', dark: 0.06 },
  { name: 'The Storm', ground: '#2f4a5c', patch: '#294253', deep: '#16293a', cable: '#d6eeee', edge: '#0f2030', core: '#9fcfd0', pad: '#7d9aa8', roof: ['#a8483f', '#c98b3c', '#365f73'], wall: '#b9cfd2', tree: '#23505a', rain: 130, sky: '#1b3040', dark: 0.1 },
];
const TAU = Math.PI * 2;
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
const ink = (g, w = 2) => { g.strokeStyle = C.ink; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(); };
const box = (g, x, y, w, h, r, f, s = 2) => { rr(g, x, y, w, h, r); g.fillStyle = f; g.fill(); if (s) ink(g, s); };
const ball = (g, x, y, r, f, s = 2) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = f; g.fill(); if (s) ink(g, s); };
const poly = (g, pts, f, s = 2, close = true) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); if (f) { g.fillStyle = f; g.fill(); } if (s) ink(g, s); };
const line = (g, pts, color, w) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
const oval = (g, x, y, a, b, f, s = 2, rot = 0) => { g.beginPath(); g.ellipse(x, y, a, b, rot, 0, TAU); g.fillStyle = f; g.fill(); if (s) ink(g, s); };

// Eyes that look cross (or not).
function eyes(g, x, y, gap, r, { cross = 1, look = 0 } = {}) {
  for (const s of [-1, 1]) {
    ball(g, x + s * gap, y, r, C.white, 0); ball(g, x + s * gap + look * r * 0.35, y + r * 0.15, r * 0.52, C.ink, 0);
    if (cross) line(g, [[x + s * (gap - r * 1.05), y - r * 0.55], [x + s * (gap + r * 1.05), y - r * 1.35]], C.ink, Math.max(1.4, r * 0.55));
  }
}

// ---- Towers ---------------------------------------------------------------------------------------------------------
// z: { t: time, a: aim angle, kick: 0..1 just fired, off: locked, lure: 0..1 }
export function tower(g, k, lv = 1, br = '', z = {}) {
  const t = z.t || 0, kick = z.kick || 0, big = 1 + (lv - 1) * 0.05 + (br ? 0.06 : 0);
  g.save(); oval(g, 0, 13, 19, 8, 'rgba(10,25,32,.25)', 0); g.scale(big, big); TOW[k](g, lv, br, t, z.a ?? -1.57, kick, z); g.restore();
  if (lv > 1 || br) { const n = br ? 1 : lv - 1; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 8; if (br) star(g, x, 19, 5.4, C.gold); else ball(g, x, 19, 2.7, C.gold, 1.4); } }
}
export function star(g, x, y, r, f, s = 1.4) { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } poly(g, p, f, s); }
function flame(g, x, y, h, a, c1, c2) {
  g.save(); g.translate(x, y); g.rotate(a); for (const [s, c] of [[1, c1], [0.55, c2]]) { g.beginPath(); g.moveTo(-h * 0.36 * s, 0); g.quadraticCurveTo(-h * 0.42 * s, -h * 0.5 * s, 0, -h * s); g.quadraticCurveTo(h * 0.42 * s, -h * 0.5 * s, h * 0.36 * s, 0); g.quadraticCurveTo(0, h * 0.2 * s, -h * 0.36 * s, 0); g.fillStyle = c; g.fill(); if (s === 1) ink(g, 1.8); } g.restore();
}
const TOW = {
  firewall(g, lv, br, t, a, kick) {
    const top = -8 - lv * 1.5; // a brick tower
    poly(g, [[-13, 13], [-11, top], [11, top], [13, 13]], C.brick); g.save(); g.beginPath(); g.moveTo(-13, 13); g.lineTo(-11, top); g.lineTo(11, top); g.lineTo(13, 13); g.clip();
    g.strokeStyle = '#8d3324'; g.lineWidth = 1.3; for (let y = top + 6, i = 0; y < 13; y += 5, i++) { g.beginPath(); g.moveTo(-14, y); g.lineTo(14, y); for (let x = -12 + (i % 2) * 4; x < 14; x += 8) { g.moveTo(x, y); g.lineTo(x, y + 5); } g.stroke(); } g.restore();
    const lean = Math.cos(a) * 0.5, f = 1 + Math.sin(t * 9) * 0.08 + kick * 0.5;
    const col = br === 'a' ? ['#3d8fe0', '#c9f0ff'] : [C.coral, C.gold];
    if (br === 'b') { flame(g, -7, top + 1, 12 * f, lean - 0.25, ...col); flame(g, 7, top + 1, 12 * f, lean + 0.25, ...col); } flame(g, 0, top + 2, (13 + lv * 1.5 + (br ? 3 : 0)) * f, lean, ...col);
    for (const x of [-10, -3.4, 3.4]) box(g, x - 1, top - 3, 6.4, 6.5, 1.5, '#dd6a4c', 1.7);
    rr(g, -4.5, 3, 9, 10, [5, 5, 0, 0]); g.fillStyle = C.ink; g.fill(); oval(g, 0, 11, 3, 2.4 + Math.sin(t * 7), C.gold, 0);
    if (br === 'a') { ball(g, 9, 3, 5.4, 'rgba(200,240,255,.9)', 2); line(g, [[5.5, 7], [2, 11]], C.ink, 3); }
  },
  limiter(g, lv, br, t, a, kick) {
    const goo = br === 'a' ? '#3a2b3d' : C.gold; // a token bucket
    g.save(); poly(g, [[-13, -7], [-10, 13], [10, 13], [13, -7]], br === 'b' ? '#c85a4a' : '#5a9fc4'); line(g, [[-12, 0], [12, 0]], 'rgba(255,255,255,.45)', 3); line(g, [[-11, 7], [11, 7]], 'rgba(20,40,50,.25)', 2.5); oval(g, 0, -7, 13, 5, C.ink, 2); oval(g, 0, -6.5, 10.5, 3.6, goo, 0);
    if (br === 'a') { for (const [x, l] of [[-9, 9], [2, 13], [8, 7]]) { line(g, [[x, -4], [x, -4 + l + Math.sin(t * 1.4 + x) * 1.5]], goo, 4.4); } ball(g, -3 + Math.sin(t) * 2, -7, 2 + Math.sin(t * 2), '#6b5270', 0); }
    else for (let i = 0; i < 2 + lv; i++) { const x = (i - (1 + lv) / 2) * 5.4; oval(g, x, -8 - (i % 2) * 2.4, 4, 2.6, C.gold, 1.5); }
    const d = (t * 0.7) % 1; if (br !== 'a') { oval(g, 0, -20 + d * 11, 3.4, 3.4 * Math.abs(Math.cos(t * 3)) + 0.6, C.gold, 1.5); }
    if (br === 'b') { g.beginPath(); g.arc(0, 4, 5, -0.6, 3.6); g.strokeStyle = C.paper; g.lineWidth = 2.6; g.stroke(); poly(g, [[7.6, 1], [1.2, 0], [5, -4]], C.paper, 0); }
    g.restore();
  },
  scrubber(g, lv, br, t, a, kick) {
    box(g, -13, -9 - lv, 26, 23 + lv, 5, C.paper); box(g, -13, -9 - lv, 26, 6, [5, 5, 0, 0], br === 'a' ? C.teal : br === 'b' ? C.plum : C.sky); ball(g, 8, -6 - lv, 1.5, C.coral, 0); ball(g, 3.6, -6 - lv, 1.5, C.gold, 0); // a washing machine
    ball(g, 0, 4, 8, C.steel); g.save(); g.beginPath(); g.arc(0, 4, 6, 0, TAU); g.fillStyle = '#2f7fa6'; g.fill(); g.clip(); g.translate(0, 4); g.rotate(t * 2.2); g.fillStyle = '#d9f5ff'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(Math.cos(i * 1.26) * 3.8, Math.sin(i * 1.26) * 3.8, 1.9, 0, TAU); g.fill(); } g.restore();
    const n = br === 'a' ? 3 : 1; for (let i = 0; i < n; i++) { g.save(); g.translate((i - (n - 1) / 2) * 8, -10 - lv); g.rotate((a + 1.57) * 0.35 + (i - (n - 1) / 2) * 0.3); box(g, -3, -7 + kick * 3, 6, 9, 2, C.steel, 1.8); g.restore(); }
    for (let i = 0; i < (br === 'b' ? 5 : 3); i++) { const q = (t * 0.5 + i * 0.37) % 1; ball(g, -9 + i * 6 + Math.sin(t * 2 + i) * 2, -14 - lv - q * 9, 2.6 * (1 - q) + 0.6, 'rgba(235,250,255,.85)', 0); }
  },
  cache(g, lv, br, t, a, kick) {
    const w = Math.sin(t * 3) * 0.12; // a squirrel and its store
    g.save(); g.translate(8, -2); g.rotate(0.25 + w); g.beginPath(); g.moveTo(-2, 8); g.bezierCurveTo(14, 8, 14, -8, 5, -14); g.bezierCurveTo(0, -18, -7, -12, -2, -9); g.bezierCurveTo(4, -6, 3, 2, -2, 8); g.fillStyle = br === 'a' ? '#8a5a86' : '#d07a34'; g.fill(); ink(g); g.restore();
    oval(g, -1, -2, 6.5, 8, '#d98a42'); oval(g, -1, 0, 3.6, 5.5, C.paper, 0); ball(g, -2, -11, 6, '#d98a42'); poly(g, [[-7, -14], [-7, -20], [-3, -16]], '#d98a42', 1.8); poly(g, [[0, -16], [3, -20], [3.4, -13]], '#d98a42', 1.8);
    ball(g, -4.4, -11.5, 1.3, C.ink, 0); ball(g, 0.6, -11.5, 1.3, C.ink, 0); oval(g, -2, -8.6, 1.6, 1.1, C.ink, 0); if (br === 'b') line(g, [[-8, -15], [4, -15.5]], C.coral, 3);
    box(g, -14, 2, 24, 12, 3, C.wood); line(g, [[-13, 6.5], [9, 6.5]], C.bark, 1.6); for (let i = 0; i < 2 + lv; i++) acorn(g, -11 + i * 4.8, 1.4 - (i % 2) * 2.4, 3); box(g, -4.4, 5, 5, 4.4, 1, C.gold, 1.4);
  },
  sniffer(g, lv, br, t, a, kick, z) {
    poly(g, [[-15, -4], [0, -17 - lv], [15, -4]], br === 'b' ? C.plum : br === 'a' ? C.teal : C.coral); box(g, -12, -4, 24, 17, 2, C.wood); rr(g, -8, -2, 16, 15, [8, 8, 0, 0]); g.fillStyle = C.ink; g.fill(); // a kennel
    const dx = Math.cos(a) * 2.4, dy = Math.sin(a) * 2, s = Math.sin(t * 6) * 0.5; g.save(); g.translate(dx, 4 + dy - kick * 3); oval(g, 0, 0, 7.4, 7, '#e0a45e', 1.8); // the hound
    g.save(); g.rotate(0.1 + s * 0.06); oval(g, -7.4, 1.5, 3, 6.4, C.bark, 1.7, 0.2); oval(g, 7.4, 1.5, 3, 6.4, C.bark, 1.7, -0.2); g.restore();
    ball(g, -2.9, -2.2, 1.35, C.ink, 0); ball(g, 2.9, -2.2, 1.35, C.ink, 0); oval(g, 0, 3.2, 4.6, 3.8, C.paper, 1.5); oval(g, 0, 1.4 + s * 0.5, 2.6, 1.9, C.ink, 0); if (kick > 0.2) { oval(g, 0, 6.4, 2.6, 2, C.coral, 1.2); } g.restore();
    if (br === 'a') { ball(g, 10, -9, 4.6, C.gold, 1.7); line(g, [[8, -9], [9.6, -7.4], [12.4, -10.8]], C.ink, 1.6); } if (br === 'b') { box(g, 6, -13, 9, 6.5, 1.5, C.steel, 1.6); ball(g, 10.5, -9.8, 2, C.ink, 0); }
  },
  balancer(g, lv, br, t, a, kick) {
    const w = Math.sin(t * 1.8) * (br === 'a' ? 0.26 : 0.16); // a pair of scales
    poly(g, [[-9, 13], [-3, 8], [3, 8], [9, 13]], C.teal); line(g, [[0, 9], [0, -13]], C.ink, 6.4); line(g, [[0, 9], [0, -13]], C.gold, 3); g.save(); g.translate(0, -13); g.rotate(w); line(g, [[-14, 0], [14, 0]], C.ink, 6); line(g, [[-14, 0], [14, 0]], C.gold, 2.8);
    for (const s of [-1, 1]) { g.save(); g.translate(s * 13, 0); g.rotate(-w); line(g, [[0, 0], [-6, 11]], C.ink, 1.5); line(g, [[0, 0], [6, 11]], C.ink, 1.5); g.beginPath(); g.arc(0, 10.5, 7, 0, Math.PI); g.closePath(); g.fillStyle = C.paper; g.fill(); ink(g); for (let i = 0; i < Math.min(3, lv); i++) box(g, -4.5 + i * 3, 6.6, 3.4, 4, 1, s < 0 ? C.coral : C.sky, 1.2); g.restore(); } g.restore();
    ball(g, 0, -13, 3.8, br === 'b' ? C.pink : br === 'a' ? C.sky : C.coral); if (br === 'b') { line(g, [[-6, 11], [-3, 11], [-1, 7.5], [1.5, 13], [3, 11], [6, 11]], C.paper, 1.5); }
  },
  honeypot(g, lv, br, t, a, kick, z) {
    const l = z.lure || 0; g.beginPath(); g.moveTo(-8, -8); g.bezierCurveTo(-19, -4, -16, 13, -7, 13); g.lineTo(7, 13); g.bezierCurveTo(16, 13, 19, -4, 8, -8); g.closePath(); g.fillStyle = br === 'b' ? '#4f7f93' : '#c98142'; g.fill(); ink(g); // a pot of honey
    line(g, [[-10, 6], [-9, 9]], 'rgba(255,255,255,.4)', 3); g.beginPath(); g.moveTo(-9, -8); g.bezierCurveTo(-11, 2, -6, 3, -5, -2); g.bezierCurveTo(-3, 6 + lv, 2, 6 + lv, 2.5, -1); g.bezierCurveTo(4, 3, 9, 2, 9, -8); g.closePath(); g.fillStyle = C.gold; g.fill(); ink(g, 1.7); box(g, -11, -12, 22, 5.6, 2.8, '#ffd873', 2);
    g.save(); g.translate(3, -13); g.rotate(0.4 + l * Math.sin(t * 12) * 0.2); line(g, [[0, 0], [0, -9]], C.ink, 5); line(g, [[0, 0], [0, -9]], C.wood, 2.4); g.restore();
    if (br === 'b') { ball(g, 0, 5.5, 4, C.paper, 1.6); ball(g, 0, 5.5, 1.7, C.ink, 0); }
    for (let i = 0; i < (br === 'a' ? 3 : 1); i++) { const q = t * 2.4 + i * 2.1, x = Math.cos(q) * 15, y = -11 + Math.sin(q * 1.7) * 6; oval(g, x + 1, y - 2.4, 2.2, 1.6, 'rgba(255,255,255,.85)', 0.8); oval(g, x, y, 2.8, 2, C.gold, 1.3); }
  },
};
export function acorn(g, x, y, r) { oval(g, x, y + r * 0.35, r * 0.78, r, '#c98a3c', 1.2); g.beginPath(); g.arc(x, y - r * 0.1, r * 0.95, Math.PI, 0); g.closePath(); g.fillStyle = C.bark; g.fill(); ink(g, 1.1); }

// ---- Traffic --------------------------------------------------------------------------------------------------------
// Drawn at real size s (half width). v: { t, seed, again, veiled, learned }
export function foe(g, k, s, v = {}) { g.save(); FOE[k](g, s, v.t || 0, v); g.restore(); }
const coats = ['#fff8e6', '#e4f5ea', '#e6f1fb', '#fdeae4'], hats = [C.teal, C.sky, C.leaf, C.plum];
function envelope(g, s, f, smile = true, w = 1.18, h = 0.86) {
  box(g, -s * w, -s * h, s * w * 2, s * h * 2, s * 0.25, f, 1.8); line(g, [[-s * w * 0.9, -s * h * 0.8], [0, s * 0.02], [s * w * 0.9, -s * h * 0.8]], C.ink, 1.3);
  if (smile) { ball(g, -s * 0.42, s * 0.18, s * 0.13, C.ink, 0); ball(g, s * 0.42, s * 0.18, s * 0.13, C.ink, 0); g.beginPath(); g.arc(0, s * 0.26, s * 0.3, 0.2, Math.PI - 0.2); ink(g, 1.5); }
}
const FOE = {
  user(g, s, t, v) { const i = (v.seed || 0) % 4; envelope(g, s, coats[i]); poly(g, [[-s * 0.6, -s * 0.8], [0, -s * 1.7], [s * 0.6, -s * 0.8]], hats[i], 1.6); ball(g, 0, -s * 1.72, s * 0.24, C.white, 1.2); },
  ping(g, s) { ball(g, 0, 0, s, C.coral); eyes(g, 0, -s * 0.22, s * 0.38, s * 0.27); oval(g, 0, s * 0.45, s * 0.34, s * 0.26, C.ink, 0); oval(g, 0, s * 0.55, s * 0.18, s * 0.1, C.pink, 0); },
  syn(g, s) { g.beginPath(); g.moveTo(0, -s * 1.45); g.quadraticCurveTo(s * 1.25, 0, s * 0.8, s * 0.6); g.quadraticCurveTo(0, s * 1.4, -s * 0.8, s * 0.6); g.quadraticCurveTo(-s * 1.25, 0, 0, -s * 1.45); g.fillStyle = '#ffd23f'; g.fill(); ink(g, 1.6); ball(g, 0, s * 0.1, s * 0.46, C.white, 0); ball(g, 0, s * 0.18, s * 0.25, C.ink, 0); line(g, [[-s * 0.6, -s * 0.35], [s * 0.6, -s * 0.5]], C.ink, 1.6); },
  frag(g, s) { box(g, -s, -s, s * 2, s * 2, s * 0.22, C.plum); line(g, [[-s * 0.2, -s], [s * 0.15, -s * 0.4], [-s * 0.25, s * 0.35], [s * 0.1, s]], '#4c2a70', 2.2); line(g, [[s * 0.15, -s * 0.4], [s, -s * 0.1]], '#4c2a70', 2); line(g, [[-s * 0.25, s * 0.35], [-s, s * 0.2]], '#4c2a70', 2); eyes(g, 0, -s * 0.18, s * 0.45, s * 0.25); },
  shard(g, s) { poly(g, [[-s, s * 0.8], [-s * 0.3, -s * 1.1], [s * 0.4, -s * 0.5], [s * 1.1, s * 0.7]], '#a878d0', 1.7); eyes(g, 0, s * 0.15, s * 0.34, s * 0.24); },
  jumbo(g, s) { box(g, -s * 1.12, -s * 0.92, s * 2.24, s * 1.84, s * 0.2, '#7d929d', 2.2); box(g, -s * 1.12, -s * 0.92, s * 2.24, s * 0.4, [s * 0.2, s * 0.2, 0, 0], '#a9bac2', 1.8); for (const x of [-0.9, 0.9]) for (const y of [-0.72, 0.72]) ball(g, s * x, s * y, s * 0.09, C.ink, 0); eyes(g, 0, -s * 0.06, s * 0.42, s * 0.24); box(g, -s * 0.5, s * 0.34, s, s * 0.26, s * 0.08, C.ink, 0); for (let i = 0; i < 4; i++) box(g, -s * 0.44 + i * s * 0.23, s * 0.36, s * 0.16, s * 0.22, 1, C.white, 0); },
  trojan(g, s, t, v) {
    if (v.veiled) { envelope(g, s * 0.8, coats[(v.seed || 0) % 4]); poly(g, [[-s * 0.55, -s * 0.62], [-s * 0.42, -s * 1.15], [-s * 0.1, -s * 0.66]], '#c68a4c', 1.5); poly(g, [[s * 0.55, -s * 0.62], [s * 0.42, -s * 1.15], [s * 0.1, -s * 0.66]], '#c68a4c', 1.5); line(g, [[s * 0.9, s * 0.1], [s * 1.25, -s * 0.1], [s * 1.35, s * 0.4]], C.bark, 2.4); return; }
    line(g, [[-s * 0.8, s * 0.9], [s * 0.8, s * 0.9]], C.ink, 3); ball(g, -s * 0.7, s * 0.92, s * 0.26, C.gold, 1.6); ball(g, s * 0.7, s * 0.92, s * 0.26, C.gold, 1.6); line(g, [[-s * 0.6, 0], [-s * 0.6, s * 0.75]], C.bark, 4); line(g, [[s * 0.5, 0], [s * 0.5, s * 0.75]], C.bark, 4);
    box(g, -s * 0.9, -s * 0.35, s * 1.7, s * 0.85, s * 0.3, '#c68a4c', 1.9); poly(g, [[s * 0.25, -s * 0.2], [s * 0.45, -s * 1.15], [s * 0.7, -s * 1.4], [s * 0.85, -s * 1.05], [s * 1.4, -s * 0.75], [s * 1.25, -s * 0.4], [s * 0.85, -s * 0.5], [s * 0.8, 0]], '#c68a4c', 1.9); line(g, [[s * 0.38, -s * 1.1], [s * 0.2, -s * 0.4]], C.bark, 3.4); ball(g, s * 0.82, -s * 0.85, s * 0.13, C.coral, 0); line(g, [[-s * 0.9, -s * 0.1], [-s * 1.25, s * 0.35]], C.bark, 3); box(g, -s * 0.45, -s * 0.18, s * 0.5, s * 0.46, 2, C.bark, 1.2); },
  worm(g, s, t) { for (let i = 3; i >= 0; i--) { const x = -i * s * 0.62 + s * 0.8, y = Math.sin(t * 9 - i * 1.1) * s * 0.28; ball(g, x, y, s * (0.72 - i * 0.07), i % 2 ? '#e88ea0' : '#f3adb9', 1.7); if (!i) { ball(g, x + s * 0.12, y - s * 0.2, s * 0.22, C.white, 0); ball(g, x + s * 0.2, y - s * 0.18, s * 0.12, C.ink, 0); line(g, [[x - s * 0.15, y - s * 0.5], [x + s * 0.45, y - s * 0.28]], C.ink, 1.6); } } },
  tls(g, s) { envelope(g, s * 0.95, '#d7e3ea', false); ball(g, 0, s * 0.02, s * 0.46, '#c62f3e', 1.7); box(g, -s * 0.17, -s * 0.06, s * 0.34, s * 0.26, 1.4, C.paper, 0); g.beginPath(); g.arc(0, -s * 0.05, s * 0.12, Math.PI, 0); g.strokeStyle = C.paper; g.lineWidth = 1.4; g.stroke(); eyes(g, 0, -s * 0.52, s * 0.52, s * 0.2); },
  ransom(g, s) { g.beginPath(); g.arc(0, -s * 0.45, s * 0.58, Math.PI, 0); g.lineTo(s * 0.58, 0); g.moveTo(-s * 0.58, -s * 0.45); g.lineTo(-s * 0.58, 0); g.strokeStyle = C.ink; g.lineWidth = s * 0.5; g.stroke(); g.strokeStyle = '#c9d4d9'; g.lineWidth = s * 0.22; g.stroke(); box(g, -s, -s * 0.4, s * 2, s * 1.45, s * 0.3, C.gold); box(g, -s * 0.96, -s * 0.22, s * 1.92, s * 0.52, s * 0.2, C.ink, 0); eyes(g, 0, s * 0.03, s * 0.42, s * 0.2, { cross: 0 }); ball(g, 0, s * 0.56, s * 0.14, C.ink, 0); line(g, [[0, s * 0.56], [0, s * 0.8]], C.ink, 2.4); },
  retry(g, s, t, v) { if (v.again) g.globalAlpha = 0.85; ball(g, 0, 0, s * 0.95, v.again ? '#9fd8ee' : '#3f9ccf'); g.beginPath(); g.arc(0, 0, s * 0.98 + 3, -2.5, 1.9); g.strokeStyle = C.ink; g.lineWidth = 4.2; g.stroke(); g.strokeStyle = C.paper; g.lineWidth = 2; g.stroke(); g.save(); g.rotate(1.9); poly(g, [[s + 3 - 4.6, -1], [s + 3 + 4.6, -1], [s + 3, 6]], C.paper, 1.4); g.restore(); eyes(g, 0, -s * 0.12, s * 0.36, s * 0.26); line(g, [[-s * 0.3, s * 0.5], [0, s * 0.38], [s * 0.3, s * 0.5]], C.ink, 1.7); },
  amp(g, s) { poly(g, [[-s * 0.8, -s * 0.4], [s * 0.9, -s * 1.15], [s * 0.9, s * 1.15], [-s * 0.8, s * 0.4]], '#f08a2c', 1.9); oval(g, s * 0.9, 0, s * 0.34, s * 1.12, '#ffd9a0', 1.8); box(g, -s * 1.15, -s * 0.42, s * 0.5, s * 0.84, s * 0.16, C.ink, 0); eyes(g, -s * 0.02, -s * 0.12, s * 0.3, s * 0.22); },
  zero(g, s, t, v) { const p = []; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, q = s * (i % 2 ? 1.16 : 0.84); p.push([Math.cos(a) * q, Math.sin(a) * q]); } poly(g, p, v.learned ? '#5a6b75' : '#2b1c3b', 2); line(g, [[-s * 0.7, -s * 0.52], [s * 0.1, -s * 0.52]], '#ff4fa3', 1.8); line(g, [[-s * 0.1, s * 0.62], [s * 0.7, s * 0.62]], '#4fe3ff', 1.8); eyes(g, 0, -s * 0.08, s * 0.38, s * 0.27); if (v.learned) { box(g, s * 0.3, s * 0.25, s * 1.1, s * 0.8, 2, C.paper, 1.5); line(g, [[s * 0.55, s * 0.62], [s * 0.78, s * 0.86], [s * 1.2, s * 0.42]], C.teal, 2.2); } else { g.fillStyle = C.gold; g.font = `800 ${s * 0.8}px sans-serif`; g.textAlign = 'center'; g.fillText('?', 0, s * 0.82); } },
  botnet(g, s, t) { // a toaster that takes orders
    line(g, [[-s * 0.5, -s * 0.7], [-s * 0.72, -s * 1.3]], C.ink, 3); line(g, [[s * 0.5, -s * 0.7], [s * 0.72, -s * 1.3]], C.ink, 3); ball(g, -s * 0.72, -s * 1.32, s * 0.14, C.coral, 1.8); ball(g, s * 0.72, -s * 1.32, s * 0.14, C.coral, 1.8); box(g, -s * 0.62, -s * 1.02, s * 0.5, s * 0.6, 4, '#e2b06a'); box(g, s * 0.12, -s * 1.02, s * 0.5, s * 0.6, 4, '#e2b06a');
    box(g, -s, -s * 0.66, s * 2, s * 1.5, s * 0.34, '#b9c7ce', 2.6); box(g, -s * 0.8, -s * 0.42, s * 1.6, s * 0.72, s * 0.2, C.ink, 0); for (const q of [-1, 1]) { ball(g, q * s * 0.38, -s * 0.08, s * 0.22, C.coral, 0); ball(g, q * s * 0.38, -s * 0.08, s * 0.1, C.white, 0); } line(g, [[-s * 0.4, s * 0.56], [-s * 0.2, s * 0.48], [0, s * 0.58], [s * 0.2, s * 0.48], [s * 0.4, s * 0.56]], C.ink, 2.6); box(g, s * 0.98, -s * 0.2, s * 0.22, s * 0.44, 3, C.coral, 2); line(g, [[-s * 0.6, s * 0.84], [-s * 0.6, s * 1.05]], C.ink, 5); line(g, [[s * 0.6, s * 0.84], [s * 0.6, s * 1.05]], C.ink, 5); },
  smith(g, s) { g.beginPath(); g.arc(0, -s * 0.35, s * 0.6, Math.PI, 0); g.lineTo(s * 0.6, 0); g.moveTo(-s * 0.6, -s * 0.35); g.lineTo(-s * 0.6, 0); g.strokeStyle = C.ink; g.lineWidth = s * 0.46; g.stroke(); g.strokeStyle = '#d7e0e4'; g.lineWidth = s * 0.26; g.stroke(); box(g, -s, -s * 0.3, s * 2, s * 1.35, s * 0.26, '#e0912c', 2.6);
    box(g, -s * 0.52, -s * 1.5, s * 1.04, s * 0.62, 3, C.ink, 0); box(g, -s * 0.82, -s * 0.96, s * 1.64, s * 0.2, 3, C.ink, 0); line(g, [[-s * 0.5, -s * 1.04], [s * 0.5, -s * 1.04]], C.coral, 3); eyes(g, 0, s * 0.05, s * 0.4, s * 0.24); g.beginPath(); g.moveTo(-s * 0.6, s * 0.5); g.quadraticCurveTo(-s * 0.25, s * 0.2, 0, s * 0.42); g.quadraticCurveTo(s * 0.25, s * 0.2, s * 0.6, s * 0.5); g.quadraticCurveTo(s * 0.2, s * 0.62, 0, s * 0.48); g.quadraticCurveTo(-s * 0.2, s * 0.62, -s * 0.6, s * 0.5); g.fillStyle = C.ink; g.fill(); ball(g, 0, s * 0.8, s * 0.1, C.ink, 0); },
  herd(g, s, t) { const st = Math.sin(t * 10) * s * 0.12; for (const [x, q] of [[-0.6, 1], [-0.25, -1], [0.3, 1], [0.62, -1]]) line(g, [[s * x, s * 0.4], [s * x + st * q, s * 0.95]], C.ink, 6); oval(g, -s * 0.15, 0, s, s * 0.66, '#7a4632', 2.6); oval(g, -s * 0.4, -s * 0.42, s * 0.46, s * 0.3, '#93583f', 0); line(g, [[-s * 1.1, -s * 0.2], [-s * 1.38, s * 0.3 + st]], C.ink, 3);
    line(g, [[s * 0.52, -s * 0.5], [s * 0.4, -s * 0.98]], C.ink, 7); line(g, [[s * 0.52, -s * 0.5], [s * 0.4, -s * 0.98]], C.paper, 3.6); line(g, [[s * 0.94, -s * 0.5], [s * 1.12, -s * 0.96]], C.ink, 7); line(g, [[s * 0.94, -s * 0.5], [s * 1.12, -s * 0.96]], C.paper, 3.6); oval(g, s * 0.74, -s * 0.1, s * 0.46, s * 0.52, '#8d5039', 2.4); oval(g, s * 0.82, s * 0.22, s * 0.32, s * 0.22, '#e0a98c', 2); ball(g, s * 0.72, s * 0.22, s * 0.05, C.ink, 0); ball(g, s * 0.94, s * 0.22, s * 0.05, C.ink, 0); eyes(g, s * 0.75, -s * 0.2, s * 0.2, s * 0.13); g.beginPath(); g.arc(s * 0.83, s * 0.4, s * 0.12, 0, Math.PI); g.strokeStyle = C.gold; g.lineWidth = 2.6; g.stroke(); },
  dns(g, s, t, v) { for (let i = 0; i < 6; i++) { const a = 0.35 + i * 0.49, w = Math.sin(t * 3 + i) * s * 0.12; g.beginPath(); g.moveTo(Math.cos(a) * s * 0.5, s * 0.5); g.quadraticCurveTo(Math.cos(a) * s * 1.2 + w, s * 0.8, Math.cos(a) * s * 1.1 - w, s * 1.2); g.strokeStyle = C.ink; g.lineWidth = s * 0.26; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#3e6f8f'; g.lineWidth = s * 0.14; g.stroke(); } // a telephone directory with opinions
    box(g, -s * 0.95, -s * 1.02, s * 1.9, s * 1.75, s * 0.12, '#f3c73d', 2.8); box(g, s * 0.7, -s * 0.92, s * 0.26, s * 1.56, 2, C.paper, 1.8); for (let i = 0; i < 4; i++) line(g, [[s * 0.75, -s * 0.7 + i * s * 0.34], [s * 0.93, -s * 0.7 + i * s * 0.34]], C.steel, 1.4); eyes(g, -s * 0.12, -s * 0.36, s * 0.36, s * 0.25); g.beginPath(); g.arc(-s * 0.12, s * 0.42, s * 0.36, Math.PI + 0.3, -0.3); ink(g, 3); g.fillStyle = C.ink; g.font = `900 ${s * 0.34}px sans-serif`; g.textAlign = 'center'; g.fillText('DNS', -s * 0.12, s * 0.64); },
};

// The thing you are looking after. mood 0..1.
export function server(g, mood, t, bump = 0) {
  oval(g, 0, 21, 34, 9, 'rgba(10,25,32,.28)', 0); g.save(); g.scale(1 + bump * 0.06, 1 - bump * 0.06); box(g, -27, -20, 54, 40, 8, mood > 0.6 ? '#3bb39f' : mood > 0.3 ? '#e5a43a' : '#d3543f', 2.4); box(g, -22, -15, 44, 21, 5, C.ink, 0);
  const b = (t % 3.4) < 0.12 ? 0.15 : 1; for (const s of [-1, 1]) { if (mood > 0.3) oval(g, s * 9, -6, 3.4, 4.4 * b, C.paper, 0); else { line(g, [[s * 9 - 3, -9], [s * 9 + 3, -3]], C.paper, 2.4); line(g, [[s * 9 + 3, -9], [s * 9 - 3, -3]], C.paper, 2.4); } }
  g.beginPath(); if (mood > 0.6) g.arc(0, -4, 5, 0.3, Math.PI - 0.3); else if (mood > 0.3) { g.moveTo(-4, 1); g.lineTo(4, 1); } else g.arc(0, 4, 5, Math.PI + 0.3, -0.3); g.strokeStyle = C.paper; g.lineWidth = 2; g.lineCap = 'round'; g.stroke();
  for (let i = 0; i < 6; i++) ball(g, -18 + i * 7.2, 13, 2.2, Math.sin(t * (3 + i) + i * 2) > 0 ? C.gold : 'rgba(20,40,50,.5)', 0); g.restore();
}
export function cloud(g, x, y, s, f, edge = null) { g.beginPath(); for (const [a, b, r] of [[-1, 0.1, 0.5], [-0.45, -0.3, 0.62], [0.25, -0.35, 0.7], [0.9, 0.05, 0.52]]) { g.moveTo(x + (a + r) * s, y + b * s); g.arc(x + a * s, y + b * s, r * s, 0, TAU); } g.rect(x - s, y, s * 1.9, s * 0.55); if (edge) { g.strokeStyle = edge; g.lineWidth = 4; g.stroke(); } g.fillStyle = f; g.fill(); }
export function coin(g, x, y, r) { ball(g, x, y, r, C.gold, Math.max(1.2, r * 0.18)); g.fillStyle = C.ink; const w = r * 0.26; g.fillRect(x - w / 2, y - r * 0.5, w, r); }
export function heart(g, x, y, r, f) { g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.9, y - r * 1.3, x, y - r * 0.4); g.bezierCurveTo(x + r * 0.9, y - r * 1.3, x + r * 1.7, y - r * 0.1, x, y + r); g.fillStyle = f; g.fill(); }
export { box, ball, line, oval, poly, ink, TAU };

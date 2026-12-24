// What the blocks are made of. Each ground gives a colour for a point on a face:
// face 1 looks lower right, 2 lower left, 3 is the top.
const hash = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
export const noise = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = sm(x - a), v = sm(y - b); return (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - v) + (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * v; };
const fr = v => v - Math.floor(v);
const o = [0, 0, 0, 0];
const C = (h, k = 1, g = 0) => { o[0] = (h >> 16 & 255) * k; o[1] = (h >> 8 & 255) * k; o[2] = (h & 255) * k; o[3] = g; return o; };
const along = (f, x, y) => f === 1 ? y : x;

/** Patchy ground with a crumbly side under a lip of itself. */
const turf = (a, b, dirt, blade = 0.1) => (f, x, y, z, h) => {
  if (f === 3) { const n = noise(x * 1.1, y * 1.1), g = hash(x * 20, y * 20); return C(n > 0.55 ? b : a, 0.94 + g * blade + (n - 0.5) * 0.12); }
  const u = along(f, x, y), lip = 0.12 + noise(u * 9, 3) * 0.12; if (h - z < lip) return C(a, 0.9);
  const r = hash(u * 5, z * 7); return C(dirt, 0.86 + noise(u * 4, z * 5) * 0.22 + (r > 0.92 ? 0.16 : 0));
};
/** Laid stones or tiles. */
const slabs = (a, line, size = 1, wob = 0.12, wall = a) => (f, x, y, z) => {
  const u = f === 3 ? x / size : along(f, x, y) / size, v = f === 3 ? y / size : z / size * 2, r = Math.floor(v), q = u + (f === 3 ? 0 : (r & 1) * 0.5);
  if (fr(q) < 0.05 / size || fr(v) < 0.06 / size) return C(line);
  return C(f === 3 ? a : wall, 1 - wob / 2 + hash(Math.floor(q) + 7, r) * wob + (hash(x * 16 + z * 9, y * 16) - 0.5) * 0.05);
};
const planks = (a, line, dir = 0, w = 0.25) => (f, x, y, z) => {
  if (f !== 3) { const u = along(f, x, y); return C(a, fr(z * 2) < 0.1 ? 0.62 : 0.8 + noise(u * 3, z * 12) * 0.14); }
  const u = dir ? x : y, v = dir ? y : x, r = Math.floor(u / w); if (fr(u / w) < 0.1) return C(line);
  if (fr((v + r * 0.77) / 2.3) < 0.02) return C(line); return C(a, 0.9 + hash(r, 4) * 0.12 + noise(v * 2.2, u * 16) * 0.1);
};
const checker = (a, b, size = 1, side = a) => (f, x, y, z) => f === 3 ? C((Math.floor(x / size) + Math.floor(y / size)) & 1 ? a : b, 0.97 + hash(x * 14, y * 14) * 0.05) : C(side, 0.8 + (fr(z) < 0.08 ? 0.12 : 0));
const paperWall = (a, b, wood = 0x6a4430) => (f, x, y, z, h) => {
  if (f === 3) return C(wood, 0.8); const u = along(f, x, y); if (h - z < 0.14) return C(wood, 1.25); if (z < 1.0) return C(wood, (fr(u * 1.0) < 0.06 || z > 0.92 || z < 0.12 ? 1.25 : 0.95) + (fr(u) > 0.2 && fr(u) < 0.86 && z > 0.25 && z < 0.8 ? 0.1 : 0));
  const p = fr(u * 1.5) < 0.5; const m = Math.abs(fr(u * 1.5) - 0.25) + Math.abs(fr(z * 1.5 + 0.2) - 0.5) * 0.6; return C(p ? a : b, m < 0.14 ? 1.18 : 1);
};
const shelfWall = (a, dim = 1) => (f, x, y, z, h) => {
  if (f === 3) return C(a, 0.75); const u = along(f, x, y), r = Math.floor(z / 0.62), v = fr(z / 0.62);
  if (h - z < 0.12 || v < 0.11 || fr(u / 2) < 0.045) return C(a, 1.12 * dim);
  const i = Math.floor(u * 9 + hash(r, 1) * 4), t = 0.62 + hash(i, r + 3) * 0.3; if (v > t || hash(i, r * 5) > 0.93) return C(0x2a1a20, dim);
  const cs = [0xa83c34, 0x35608f, 0xc9923a, 0x3f7a58, 0x6d4580, 0xd8cbb0, 0x7a3f2a, 0x2f7a78]; return C(cs[hash(i, r) * 8 | 0], (0.8 + (fr(u * 9 + hash(r, 1) * 4) < 0.2 ? -0.22 : 0) + (v > 0.24 && v < 0.31 ? 0.3 : 0)) * dim);
};
const liquid = (a, foam) => { const f = (q, x, y) => C(a, 0.96 + noise(x * 1.3, y * 1.3) * 0.08); f.liquid = foam; return f; };
const bread = (crust, inner) => (f, x, y, z, h) => f === 3 ? C(crust, 0.93 + noise(x * 2, y * 2) * 0.14 + (hash(x * 9, y * 9) > 0.96 ? 0.12 : 0)) : h - z < 0.13 ? C(crust, 0.92) : C(inner, 0.95 + (hash(along(f, x, y) * 9, z * 9) > 0.86 ? -0.12 : 0.03));
const card = (a, edge = 0xc9a878) => (f, x, y, z, h) => { if (f === 3) return C(a, 0.97 + hash(x * 12, y * 12) * 0.05); const u = along(f, x, y); if (h - z < 0.09) return C(a, 1); return C(edge, h - z < 0.24 ? (fr(u * 6 + (fr(z * 5) > 0.5 ? 0.5 : 0)) < 0.5 ? 0.72 : 1.05) : 0.9 + (fr(z * 1.0) < 0.05 ? -0.12 : 0)); };
const rug = (a, b, over) => (f, x, y, z, h, cx, cy) => { if (f !== 3) return over(f, x, y, z, h, cx, cy); const m = Math.abs(fr(x) - 0.5) + Math.abs(fr(y) - 0.5); return C(m < 0.2 ? b : m > 0.44 && m < 0.5 ? b : a, 0.95 + hash(x * 24, y * 24) * 0.09); };
const page = (a, ink) => (f, x, y, z, h) => { if (f !== 3) return C(a, fr(z * 9) < 0.35 ? 0.82 : 0.98); const l = fr(y * 4), i = Math.floor(y * 4), e = hash(i, Math.floor(x / 6)) * 2; return l > 0.4 && l < 0.6 && hash(Math.floor(x * 5), i) > 0.2 && fr(x / 6) * 6 > 0.3 && fr(x / 6) * 6 < 5.6 - e ? C(ink) : C(a, 0.98 + hash(x * 14, y * 14) * 0.03); };

/** Patchwork: every tile its own scrap of cloth, sewn to the next. */
const quilt = (cs, seam = 0xf4ecdc) => (f, x, y, z, h) => {
  if (f !== 3) { const u = along(f, x, y), v = h - z; if (v < 0.1) return C(cs[0], 1.1); return C(cs[1], 0.82 + (fr(u * 2 + v) < 0.12 ? -0.1 : 0) + noise(u * 3, z * 4) * 0.1); }
  const a = Math.floor(x), b = Math.floor(y), u = fr(x), v = fr(y), e = Math.min(u, v, 1 - u, 1 - v), i = hash(a, b) * cs.length | 0, k = Math.floor(hash(b, a + 9) * 5); if (e < 0.035) return C(cs[i], 0.72); if (e < 0.11 && e > 0.07 && fr((u < 0.12 || u > 0.88 ? v : u) * 7) < 0.6) return C(seam, 0.95);
  const puff = 0.93 + Math.min(0.3, e) * 0.34, p = k === 0 ? Math.hypot(fr(u * 3) - 0.5, fr(v * 3) - 0.5) < 0.2 : k === 1 ? fr((u + v) * 4) < 0.3 : k === 2 ? fr(u * 5) < 0.3 : k === 3 ? (fr(u * 4) < 0.5) !== (fr(v * 4) < 0.5) : false; return C(cs[i], puff * (p ? 1.16 : 1));
};
const creaky = (a, line) => (f, x, y, z, h) => { if (f !== 3) return planks(a, line)(f, x, y, z, h); const d = Math.abs(fr(x) - 0.5); return C(a, d > 0.44 || fr(y * 2) < 0.07 ? 0.45 : 0.72 + noise(x * 3, y * 14) * 0.14); };
const starWall = (a, b, wood) => { const w = paperWall(a, a, wood); return (f, x, y, z, h) => { if (f === 3 || z < 1.0 || h - z < 0.14) return w(f, x, y, z, h); const u = along(f, x, y) * 1.3, v = z * 1.3, i = Math.floor(u), j = Math.floor(v), p = fr(u) - 0.5 - (hash(i, j) - 0.5) * 0.4, q = fr(v) - 0.5 - (hash(j, i) - 0.5) * 0.4; return Math.abs(p) + Math.abs(q) < 0.1 || (Math.abs(p) < 0.03 && Math.abs(q) < 0.16) || (Math.abs(q) < 0.03 && Math.abs(p) < 0.16) ? C(b, 1, 0.4) : C(a, 0.97 + hash(x * 9 + y * 7, z * 9) * 0.05); }; };

const oak = planks(0xa8703f, 0x6d4528), dark = planks(0x5c3d3a, 0x39252a);
export const GROUND = {
  grass: turf(0x6fae4e, 0x7fbc58, 0x8a6242), moss: turf(0x4f8a58, 0x5b9862, 0x5f5648), autumn: turf(0xb99a48, 0xc7a852, 0x7a5a40),
  path: turf(0xd3b57e, 0xdcc18c, 0x8a6242, 0.07), dirt: turf(0x9a7350, 0xa57e59, 0x7a5638, 0.07), sand: turf(0xe9d29a, 0xf0dcaa, 0xc49a62, 0.05), wet: turf(0xb79a72, 0xbfa37c, 0x8a6e50, 0.05),
  stone: slabs(0xb4b0a6, 0x807c78, 1, 0.16), cobble: slabs(0xb9a98f, 0x8a7a68, 0.5, 0.26), slate: slabs(0x6f7890, 0x4b5268, 1, 0.16), brick: slabs(0xb86850, 0x8a4a3c, 0.5, 0.2), marble: slabs(0xe6e2dc, 0xb8b2b4, 1, 0.07),
  plank: oak, plankx: planks(0xa8703f, 0x6d4528, 1), dark, deck: planks(0xc79a66, 0x8a6240), deckx: planks(0xc79a66, 0x8a6240, 1),
  tiles: checker(0xf2ead8, 0x7fa8a0), kitchen: checker(0xf4ecdc, 0xd8784e, 1, 0xc8a888), chess: checker(0xd8d0c8, 0x4a4458, 1, 0x5a5268),
  redrug: rug(0xa83a40, 0xe0b04a, dark), bluerug: rug(0x35608f, 0xd8cbb0, oak), greenrug: rug(0x3f7a58, 0xe0c070, oak),
  shelf: shelfWall(0x7a4a30), oldshelf: shelfWall(0x4a3444, 0.72), wallgreen: paperWall(0x5f8a72, 0x67937a), wallwine: paperWall(0x6d3448, 0x763b50, 0x4a2f2c), wallcream: paperWall(0xe6d3a8, 0xecdbb4, 0x8a5a38), wallblue: paperWall(0x4a5a80, 0x52638a, 0x3a2a34),
  crust: bread(0xc8843c, 0xf0d8a2), toast: bread(0xd8a058, 0xf4e2b8), cheese: (f, x, y, z) => { const u = f === 3 ? x : along(f, x, y), v = f === 3 ? y : z, a = Math.floor(u * 1.6), b = Math.floor(v * 1.6), d = Math.hypot(fr(u * 1.6) - 0.5, fr(v * 1.6) - 0.5); return C(0xf4c64e, d < hash(a, b) * 0.36 ? 0.8 : 1); },
  cream: turf(0xf8f0e0, 0xfff8ea, 0xe8c8a0, 0.03), rice: turf(0xf0e8d0, 0xf8f2e0, 0xd8c8a0, 0.1), butter: (f, x, y) => C(0xf8dc7a, 0.98 + noise(x * 3, y * 3) * 0.05),
  broth: liquid(0xd8903a, 0xffd890), gravy: liquid(0x8a5230, 0xc88a58), pea: liquid(0x8ab048, 0xc8e088), water: liquid(0x3a86b0, 0xc8f0ff), deep: liquid(0x2a5a8a, 0x90c8e8), rain: liquid(0x46566f, 0x90a0b8), ink: liquid(0x2a2440, 0x6a5a90),
  card: card(0xe8b86a), cardgreen: card(0x8fc070), cardblue: card(0x7ab0d8), cardred: card(0xd8685a), cardwhite: card(0xf6f0e2), cardgrey: card(0xa8b0bc), cardpink: card(0xe8a0b0),
  quilt: quilt([0x8a86c8, 0x6a68a8, 0xd890a8, 0x90b8d8, 0xe0c890, 0xa8c8a0]), quiltred: quilt([0xc86878, 0x9a4a68, 0xe8b880, 0xf0dcc8, 0xd88898, 0x8a86c8]), linen: (f, x, y, z) => C(0xf2eef8, f === 3 ? 0.95 + noise(x * 1.7, y * 5) * 0.1 : 0.84 + noise(along(f, x, y) * 4, z * 2) * 0.12), milk: liquid(0xe8e6f4, 0xffffff),
  creak: creaky(0x7a5a58, 0x39252a), landing: planks(0x9a7468, 0x5a3f42), bedwood: planks(0x6a4048, 0x452830), dusty: planks(0x6a6078, 0x4a4258), wallnight: starWall(0x4a5490, 0xf0e0a0, 0x5a4058),
  page: page(0xf6ecd2, 0x6a6072), pagered: page(0xf6ecd2, 0xc8443a), blank: (f, x, y, z) => C(0xfaf4e4, f === 3 ? 0.98 + hash(x * 12, y * 12) * 0.03 : fr(z * 8) < 0.3 ? 0.86 : 0.98), cut: (f, x, y, z, h) => f === 3 ? C(0xfaf4e4) : h - z < 0.1 ? C(0xc8443a) : C(0xeee4cc, fr(z * 8) < 0.3 ? 0.86 : 0.98),
};
export const isLiquid = m => m !== null && GROUND[m]?.liquid !== undefined;
export const ground = (m, face, x, y, z, h, cx, cy) => (GROUND[m] ?? missing(m))(face, x, y, z, h, cx, cy);
function missing(m) { throw new Error('no ground called ' + m); }

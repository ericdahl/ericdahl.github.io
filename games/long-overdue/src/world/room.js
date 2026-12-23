// Rooms: a grid of blocks with things on them, drawn once into a lit picture with depth.
import { Rig, SUN, R, U, V, surface, trace, sprite, light } from '../core/raster.js';
import { ground, isLiquid } from '../art/ground.js';
import { PROPS } from '../art/props.js';

export const HW = 20, UPZ = 1.224745, DXY = V[0], DZ = V[2];
export const VOID = -99;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const l = Math.hypot(...v); return v.map(q => q / l); };
const SR = unit(cross([0, 0, 1], SUN)), SU = cross(SUN, SR);

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(q => (q + 0.5) / 16);
const cache = new Map();
/** A thing's shapes and its picture, kept. */
export function propArt(kind, o, hw) {
  const key = kind + '|' + hw + '|' + JSON.stringify(o ?? 0);
  let a = cache.get(key);
  if (!a) {
    const g = new Rig(); PROPS[kind].draw(g, o ?? {});
    a = { prims: g.p, pic: sprite(g.p, hw) };
    if (cache.size > 400) cache.clear();
    cache.set(key, a);
  }
  return a;
}

/**
 * A room from its plan.
 * map: rows of characters; key: char -> [height, ground]; marks: char -> char under it (places to name).
 */
export function plan(def) {
  const rows = def.map, H = rows.length, W = Math.max(...rows.map(q => q.length));
  const h = new Float32Array(W * H).fill(VOID), mat = new Array(W * H).fill(null), at = {};
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c = rows[y][x] ?? ' ';
    if (def.marks && c in def.marks) { (at[c] ||= []).push([x, y]); c = def.marks[c]; }
    if (c === ' ') continue;
    const k = def.key[c]; if (!k) throw new Error(`room ${def.id}: no key for "${c}" at ${x},${y}`);
    h[y * W + x] = k[0]; mat[y * W + x] = k[1];
  }
  return { W, H, h, mat, at };
}
export const tile = (p, x, y) => x < 0 || y < 0 || x >= p.W || y >= p.H ? VOID : p.h[(y | 0) * p.W + (x | 0)];

/** The light at a spot, from the room's own dimness and its lamps. */
export function lightAt(def, x, y, z, out = [1, 1, 1]) {
  const a = def.amb ?? [1, 1, 1]; out[0] = a[0]; out[1] = a[1]; out[2] = a[2];
  for (const l of def.lamps ?? []) {
    const d = Math.hypot(x - l[0], y - l[1], (z - l[2]) * 0.8) / l[3]; if (d >= 1) continue;
    const k = (1 - d) * (1 - d) * (l[5] ?? 1.3), c = l[4] ?? 0xffc878;
    out[0] += k * (c >> 16 & 255) / 255; out[1] += k * (c >> 8 & 255) / 255; out[2] += k * (c & 255) / 255;
  }
  return out;
}

/** Draw the whole room. props: [{kind, x, y, z, o, turn}] that never move. */
export function drawRoom(def, p, props, hw = HW) {
  const { W, H, h, mat } = p, s = hw * Math.SQRT2, zs = hw * UPZ, base = def.base ?? -2.2;
  let top = 0; for (const q of h) if (q > top) top = q;
  const tall = Math.max(top, 0) + (def.head ?? 4);
  const w = (W + H) * hw + 8, ox = H * hw + 4, oy = Math.ceil(tall * zs) + 4, hh = Math.ceil(oy + (W + H) * hw / 2 - base * zs) + 4;
  const n = w * hh, px = new Uint8ClampedArray(n * 4), z = new Float32Array(n).fill(-1e9);
  let fx = null; const indoor = def.indoor;

  // What the sun can see: blocks that stand up, and things.
  const cast = [], low = def.floor ?? 0;
  if (!def.nosun) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = h[y * W + x]; if (q > low && !(indoor && (x < 1 || y < 1))) cast.push({ sh: 2, c: [x + 0.5, y + 0.5, (q + base) / 2], L: [0.5, 0, 0, 0, 0.5, 0, 0, 0, (q - base) / 2], h: [0.5, 0.5, (q - base) / 2] }); }
  }
  const pics = [];
  for (const q of props) {
    const o = q.turn !== undefined ? { ...q.o, turn: q.turn } : q.o, a = propArt(q.kind, o, hw);
    pics.push([q, a.pic]);
    if (!PROPS[q.kind].flat) for (const e of a.prims) cast.push({ sh: e.sh, L: e.L, h: e.h, inv: e.inv, top: e.top, cut: e.cut, lid: e.lid, open: e.open, c: [e.c[0] + q.x, e.c[1] + q.y, e.c[2] + q.z] });
  }
  const ms = 14, far = (W + H + tall) * ms, mw = Math.ceil(far), sm = surface(mw, mw, mw / 2, mw * 0.62);
  sm.ox -= Math.round((W / 2 * SR[0] + H / 2 * SR[1]) * ms); sm.oy += Math.round((W / 2 * SU[0] + H / 2 * SU[1]) * ms);
  trace(cast, ms, sm, 1, { R: SR, U: SU, V: SUN }, true);
  const shade = (x, y, zz) => {
    const a = sm.ox + (x * SR[0] + y * SR[1]) * ms, b = sm.oy - (x * SU[0] + y * SU[1] + zz * SU[2]) * ms, d = x * SUN[0] + y * SUN[1] + zz * SUN[2] + 0.12;
    let k = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const X = Math.floor(a + i - 0.5), Y = Math.floor(b + j - 0.5); if (X >= 0 && Y >= 0 && X < mw && Y < mw && sm.t[Y * mw + X] > d) k++; }
    return 1 - k * 0.25;
  };

  const get = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? VOID : h[y * W + x];
  const start = top + 0.01, dx = V[0], dz = V[2], bg = def.sink ?? [18, 16, 30];
  for (let Y = 0; Y < hh; Y++) {
    const v = (oy - Y - 0.5) / s;
    for (let X = 0; X < w; X++) {
      const u = (X + 0.5 - ox) / s;
      // Walk the line of sight down through the blocks.
      let t = (start - v * U[2]) / dz; let x = u * R[0] + v * U[0] + t * dx, y = u * R[1] + v * U[1] + t * dx;
      const skip = Math.max(0, (x - W) / dx, (y - H) / dx); t -= skip; x -= skip * dx; y -= skip * dx;
      if (x <= 0 || y <= 0) continue;
      let zz = start - skip * dz, cx = Math.min(W - 1, Math.floor(x - 1e-6)), cy = Math.min(H - 1, Math.floor(y - 1e-6)), face = skip > 0 ? (x >= W - 1e-4 ? 1 : 2) : 0, hit = 0;
      while (cx >= 0 && cy >= 0) {
        const q = h[cy * W + cx];
        if (q !== VOID && q >= zz && face) { hit = face; break; }
        const tx = (x - cx) / dx, ty = (y - cy) / dx, d = tx < ty ? tx : ty;
        if (q !== VOID && q >= zz - d * dz) { const e = (zz - q) / dz; x -= e * dx; y -= e * dx; t -= e; zz = q; hit = 3; break; }
        x -= d * dx; y -= d * dx; zz -= d * dz; t -= d;
        if (tx < ty) { cx--; face = 1; } else { cy--; face = 2; }
        if (zz < base) break;
      }
      if (!hit) continue;
      const i = Y * w + X, m = mat[cy * W + cx], hq = h[cy * W + cx];
      let k = 1, key;
      const fxv = x - cx, fyv = y - cy;
      if (hit === 3) {
        // Corners gather shade; open edges catch light.
        const L = get(cx - 1, cy), Rr = get(cx + 1, cy), T = get(cx, cy - 1), B = get(cx, cy + 1), ao = (o, d) => { if (o > hq + 0.05) { const f = Math.min(1, o - hq) * 0.3; if (d < 0.5) k *= 1 - f * (1 - d * 2); } };
        ao(L, fxv); ao(Rr, 1 - fxv); ao(T, fyv); ao(B, 1 - fyv);
        const c = Math.min(1, Math.max(0, get(cx - 1, cy - 1) - hq)); if (c > 0 && L <= hq && T <= hq) { const d = Math.hypot(fxv, fyv); if (d < 0.5) k *= 1 - 0.3 * c * (1 - d * 2); }
        if ((Rr < hq - 0.05 && fxv > 0.94) || (B < hq - 0.05 && fyv > 0.94)) k *= 1.22;
        key = shade(x, y, zz);
      } else {
        const o = hit === 1 ? get(cx + 1, cy) : get(cx, cy + 1), f = zz - (o === VOID ? base : o);
        if (o !== VOID && f < 0.5) k *= 0.72 + f * 0.56;
        key = hit === 1 ? shade(x + 0.03, y, zz) : shade(x, y + 0.03, zz);
      }
      if (indoor && (cx < 1 || cy < 1) && hit !== 3) key = Math.max(key, 0.75);
      const c = ground(m, hit, x, y, zz, hq, cx, cy);
      const li = light(c[0] * k, c[1] * k, c[2] * k, hit === 1 ? 1 : 0, hit === 2 ? 1 : 0, hit === 3 ? 1 : 0, 0, c[3] || 0, hit === 3 ? key : 0.25 + key * 0.75);
      const sink = zz < -0.6 ? Math.min(1, (-0.6 - zz) / (-0.6 - base)) : 0; if (sink > 0.35 && (sink - 0.35) / 0.6 > BAYER[(Y & 3) * 4 + (X & 3)]) continue;
      const j = i * 4; px[j] = li[0] + (bg[0] - li[0]) * sink; px[j + 1] = li[1] + (bg[1] - li[1]) * sink; px[j + 2] = li[2] + (bg[2] - li[2]) * sink; px[j + 3] = 255; z[i] = t;
      if (hit === 3 && isLiquid(m)) { fx ||= new Uint16Array(n); fx[i] = 1 + ((Math.floor(y * 14) & 63) << 6 | Math.floor(x * 14) & 63); }
    }
  }
  const P = new Uint32Array(px.buffer);
  for (const [q, a] of pics) {
    const X = Math.round(ox + (q.x - q.y) * hw) - a.ax, Y = Math.round(oy + (q.x + q.y) * hw / 2 - q.z * zs) - a.ay, D = (q.x + q.y) * DXY + q.z * DZ + (PROPS[q.kind].bias ?? 0);
    for (let y = 0; y < a.h; y++) { const yy = Y + y; if (yy < 0 || yy >= hh) continue; for (let x = 0; x < a.w; x++) { const xx = X + x, c = a.px[y * a.w + x]; if (!c || xx < 0 || xx >= w) continue; const i = yy * w + xx, d = a.z[y * a.w + x] + D; if (d > z[i]) { z[i] = d; P[i] = c; if (fx) fx[i] = 0; } } }
  }
  if (def.amb || def.lamps) {
    const o = [0, 0, 0];
    for (let Y = 0; Y < hh; Y++) for (let X = 0; X < w; X++) {
      const i = Y * w + X; if (z[i] < -1e8) continue;
      const u = (X + 0.5 - ox) / s, v = (oy - Y - 0.5) / s, t = z[i]; lightAt(def, u * R[0] + v * U[0] + t * V[0], u * R[1] + v * U[1] + t * V[1], v * U[2] + t * V[2], o);
      const j = i * 4, br = px[j] + px[j + 1] + px[j + 2] > 600 ? 0.6 : 0; px[j] *= o[0] + (1 - o[0]) * (o[0] < 1 ? br : 0); px[j + 1] *= o[1] + (1 - o[1]) * (o[1] < 1 ? br : 0); px[j + 2] *= o[2] + (1 - o[2]) * (o[2] < 1 ? br : 0);
    }
  }
  return { w, h: hh, ox, oy, hw, zs, px: P, z, fx };
}

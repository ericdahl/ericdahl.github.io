// A tiny model renderer. Everything in the game is built from balls, tubes and
// boxes, drawn here once into a small lit picture with depth, and kept.
//
// World axes: x runs to the lower right of the screen, y to the lower left, z up.

const r = Math.SQRT1_2, SE = 0.5, CE = Math.sqrt(3) / 2;
export const R = [r, -r, 0], U = [-SE * r, -SE * r, CE], V = [CE * r, CE * r, SE];

/** hw: half the width of one floor tile, in pixels. */
export const camera = hw => ({ hw, s: hw * Math.SQRT2, R, U, V });

const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const SUN = norm([-0.12, 0.62, 0.84]);
const HALF = norm([SUN[0] + V[0], SUN[1] + V[1], SUN[2] + V[2]]);

export const rgb = h => [h >> 16 & 255, h >> 8 & 255, h & 255];
export const mix = (a, b, t) => {
  const A = rgb(a), B = rgb(b);
  return (A[0] + (B[0] - A[0]) * t) << 16 | (A[1] + (B[1] - A[1]) * t) << 8 | (A[2] + (B[2] - A[2]) * t);
};

const mul = (a, b) => [
  a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
  a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
  a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8]];
const app = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const inv = m => {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g;
  const q = 1 / ((a * A + b * B + c * C) || 1e-9);
  return [A * q, (c * h - b * i) * q, (b * f - c * e) * q, B * q, (a * i - c * g) * q, (c * d - a * f) * q, C * q, (b * g - a * h) * q, (a * e - b * d) * q];
};
/** Turn about x, then y, then z. */
export const rot = (x = 0, y = 0, z = 0) => {
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  return mul([cz, -sz, 0, sz, cz, 0, 0, 0, 1], mul([cy, 0, sy, 0, 1, 0, -sy, 0, cy], [1, 0, 0, 0, cx, -sx, 0, sx, cx]));
};

const BALL = 0, TUBE = 1, BOX = 2;

/**
 * Collects shapes. Sizes are half sizes; a tube stands along its own z.
 * Options: rot [x,y,z], gloss 0..1, glow 0..1, tex (a function), cut (keep z above), lid (keep z below), top (tube top radius), open.
 */
export class Rig {
  constructor() { this.p = []; this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1]; this.o = [0, 0, 0]; }
  /** Draw with a moved, turned and scaled frame. */
  at(x, y, z, rx, ry, rz, fn, sx = 1, sy = sx, sz = sx) {
    const m = this.m, o = this.o, t = app(m, [x, y, z]);
    this.o = [o[0] + t[0], o[1] + t[1], o[2] + t[2]];
    this.m = mul(m, mul(rot(rx, ry, rz), [sx, 0, 0, 0, sy, 0, 0, 0, sz]));
    fn(this); this.m = m; this.o = o;
    return this;
  }
  add(sh, c, h, col, op = {}) {
    const t = app(this.m, c);
    let m = this.m;
    if (op.rot) m = mul(m, rot(...op.rot));
    if (op.mat) m = mul(m, op.mat);
    this.p.push({ sh, c: [this.o[0] + t[0], this.o[1] + t[1], this.o[2] + t[2]], L: mul(m, [h[0], 0, 0, 0, h[1], 0, 0, 0, h[2]]), h, col, ...op });
    return this;
  }
  ball(c, h, col, op) { return this.add(BALL, c, typeof h === 'number' ? [h, h, h] : h, col, op); }
  tube(c, rad, half, col, op) { return this.add(TUBE, c, Array.isArray(rad) ? [rad[0], rad[1], half] : [rad, rad, half], col, op); }
  box(c, h, col, op) { return this.add(BOX, c, h, col, op); }
  /** A rounded, tapered stick between two points. */
  limb(a, b, ra, rb, col, op = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1e-6, z = [d[0] / l, d[1] / l, d[2] / l];
    const h = Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const x = norm([h[1] * z[2] - h[2] * z[1], h[2] * z[0] - h[0] * z[2], h[0] * z[1] - h[1] * z[0]]);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    this.tube([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], ra, l / 2, col, { ...op, top: rb / ra, mat: [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]] });
    if (!op.flat) { this.ball(a, ra, col, op); this.ball(b, rb, col, op); }
    return this;
  }
}

/** Half extents on screen, in world units, along R and U. */
const reach = (p, a) => {
  const L = p.L, x = a[0] * L[0] + a[1] * L[3] + a[2] * L[6], y = a[0] * L[1] + a[1] * L[4] + a[2] * L[7], z = a[0] * L[2] + a[1] * L[5] + a[2] * L[8];
  if (p.sh === BALL) return Math.hypot(x, y, z);
  if (p.sh === TUBE) return Math.hypot(x, y) * Math.max(1, p.top ?? 1) + Math.abs(z);
  return Math.abs(x) + Math.abs(y) + Math.abs(z);
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A drawing surface: depth t, which shape, and its normal. ox, oy: where the world's middle falls. */
export const surface = (w, h, ox, oy) => {
  const n = w * h;
  return { w, h, ox, oy, t: new Float32Array(n).fill(-1e9), id: new Int32Array(n), nx: new Float32Array(n), ny: new Float32Array(n), nz: new Float32Array(n) };
};

/** Draw shapes into a surface. axes: the view to draw from (the sun's, for shadows). base is added to each shape's number. */
export function trace(prims, s, G, base = 1, axes = null, depthOnly = false) {
  const A = axes || { R, U, V }, { w, h, ox, oy } = G;
  for (let k = 0; k < prims.length; k++) {
    const p = prims[k], L = p.L, M = p.inv ||= inv(L), c = p.c;
    const cu = dot(c, A.R), cv = dot(c, A.U), ru = reach(p, A.R), rv = reach(p, A.U);
    const x0 = Math.max(0, Math.floor(ox + (cu - ru) * s)), x1 = Math.min(w - 1, Math.ceil(ox + (cu + ru) * s));
    const y0 = Math.max(0, Math.floor(oy - (cv + rv) * s)), y1 = Math.min(h - 1, Math.ceil(oy - (cv - rv) * s));
    if (x0 > x1 || y0 > y1) continue;
    const d = app(M, A.V), dR = app(M, A.R), dU = app(M, A.U), o0 = app(M, [-c[0], -c[1], -c[2]]);
    const [dx, dy, dz] = d, id = base + k, sh = p.sh, cut = p.cut ?? -9, lid = p.lid ?? 9;
    const top = p.top ?? 1, mm = (1 + top) / 2, kk = (top - 1) / 2, bev = p.bev ?? 0.04, H = p.h;
    const a = sh === BALL ? dx * dx + dy * dy + dz * dz : dx * dx + dy * dy - kk * kk * dz * dz;
    for (let y = y0; y <= y1; y++) {
      const v = (oy - y - 0.5) / s;
      const bx = o0[0] + v * dU[0], by = o0[1] + v * dU[1], bz = o0[2] + v * dU[2];
      for (let x = x0; x <= x1; x++) {
        const u = (x + 0.5 - ox) / s, X = bx + u * dR[0], Y = by + u * dR[1], Z = bz + u * dR[2], i = y * w + x;
        let t = -1e9, nx = 0, ny = 0, nz = 0;
        if (sh === BALL) {
          const b = X * dx + Y * dy + Z * dz, q = b * b - a * (X * X + Y * Y + Z * Z - 1);
          if (q < 0) continue;
          const sq = Math.sqrt(q); let sg = 1;
          t = (-b + sq) / a; let z = Z + t * dz;
          if (z < cut || z > lid) { t = (-b - sq) / a; z = Z + t * dz; sg = -1; if (z < cut || z > lid) continue; }
          if (t <= G.t[i]) continue;
          nx = (X + t * dx) * sg; ny = (Y + t * dy) * sg; nz = z * sg;
        } else if (sh === TUBE) {
          const e = mm + kk * Z, b = X * dx + Y * dy - e * kk * dz, q = b * b - a * (X * X + Y * Y - e * e);
          if (q >= 0) {
            const sq = Math.sqrt(q);
            for (let g = 0; g < 2; g++) {
              const tt = (-b + (g ? -sq : sq)) / a, z = Z + tt * dz;
              if (tt > t && z >= -1 && z <= 1 && mm + kk * z >= 0) { t = tt; nx = X + tt * dx; ny = Y + tt * dy; nz = -kk * (mm + kk * z); if (p.open && nx * dx + ny * dy < 0) { nx = -nx; ny = -ny; } }
            }
          }
          if (!p.open) for (let g = -1; g < 2; g += 2) {
            const tt = (g - Z) / dz, px = X + tt * dx, py = Y + tt * dy, rr = g > 0 ? top : 1;
            if (tt > t && px * px + py * py <= rr * rr) { t = tt; nx = ny = 0; nz = g; }
          }
          if (t <= G.t[i]) continue;
        } else {
          const ax = (1 - X) / dx, bxx = (-1 - X) / dx, ay = (1 - Y) / dy, byy = (-1 - Y) / dy, az = (1 - Z) / dz, bzz = (-1 - Z) / dz;
          const hx = ax > bxx ? ax : bxx, hy = ay > byy ? ay : byy, hz = az > bzz ? az : bzz;
          t = Math.min(hx, hy, hz);
          if (t < Math.max(Math.min(ax, bxx), Math.min(ay, byy), Math.min(az, bzz)) || t <= G.t[i]) continue;
          const px = X + t * dx, py = Y + t * dy, pz = Z + t * dz;
          const ex = (1 - Math.abs(px)) * H[0], ey = (1 - Math.abs(py)) * H[1], ez = (1 - Math.abs(pz)) * H[2];
          nx = ex < bev ? Math.sign(px) * (1 - ex / bev) * H[0] : 0; ny = ey < bev ? Math.sign(py) * (1 - ey / bev) * H[1] : 0; nz = ez < bev ? Math.sign(pz) * (1 - ez / bev) * H[2] : 0;
          if (t === hx) nx = Math.sign(dx) * H[0]; else if (t === hy) ny = Math.sign(dy) * H[1]; else nz = Math.sign(dz) * H[2];
        }
        G.t[i] = t; G.id[i] = id;
        if (depthOnly) continue;
        // Back to world: the normal goes through the inverse, transposed.
        const wx = M[0] * nx + M[3] * ny + M[6] * nz, wy = M[1] * nx + M[4] * ny + M[7] * nz, wz = M[2] * nx + M[5] * ny + M[8] * nz;
        const l = 1 / (Math.sqrt(wx * wx + wy * wy + wz * wz) || 1);
        G.nx[i] = wx * l; G.ny[i] = wy * l; G.nz[i] = wz * l;
      }
    }
  }
}

const out = [0, 0, 0];
/** Light one point. key: how much sun reaches it. Returns 0..255 floats in a shared array. */
export function light(cr, cg, cb, nx, ny, nz, gloss, glow, key = 1) {
  const l = Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) * key, up = 0.5 + 0.5 * nz;
  const kr = 0.36 + up * 0.17 + l * 0.66, kg = 0.36 + up * 0.2 + l * 0.61, kb = 0.44 + up * 0.24 + l * 0.48;
  const f = Math.max(0, 1 - (nx * V[0] + ny * V[1] + nz * V[2])), rim = f * f * f * 46 * up;
  let sp = 0;
  if (gloss) { const h = Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]); sp = Math.pow(h, 10 + gloss * 60) * gloss * 210 * key; }
  const g = glow || 0;
  out[0] = cr * (kr * (1 - g) + g * 1.15) + rim * (1 - g) + sp;
  out[1] = cg * (kg * (1 - g) + g * 1.15) + rim * (1 - g) + sp;
  out[2] = cb * (kb * (1 - g) + g * 1.15) + rim * 1.2 * (1 - g) + sp;
  return out;
}

const point = [0, 0, 0];
/** Where in the world a pixel of a surface is. */
export const where = (G, s, x, y, t) => {
  const u = (x + 0.5 - G.ox) / s, v = (G.oy - y - 0.5) / s;
  point[0] = u * R[0] + v * U[0] + t * V[0]; point[1] = u * R[1] + v * U[1] + t * V[1]; point[2] = v * U[2] + t * V[2];
  return point;
};

const loc = [0, 0, 0], tint = [0, 0, 0];
/** The colour of a shape at a world point, through its texture if it has one. */
export function paint(p, w) {
  const c = p.col; let k = 1;
  if (p.tex) {
    const M = p.inv, x = w[0] - p.c[0], y = w[1] - p.c[1], z = w[2] - p.c[2];
    loc[0] = M[0] * x + M[1] * y + M[2] * z; loc[1] = M[3] * x + M[4] * y + M[5] * z; loc[2] = M[6] * x + M[7] * y + M[8] * z;
    const q = p.tex(loc, p.h, w);
    if (typeof q === 'object') { tint[0] = q[0]; tint[1] = q[1]; tint[2] = q[2]; return tint; }
    if (q >= 256) { tint[0] = q >> 16 & 255; tint[1] = q >> 8 & 255; tint[2] = q & 255; return tint; }
    k = q;
  }
  tint[0] = (c >> 16 & 255) * k; tint[1] = (c >> 8 & 255) * k; tint[2] = (c & 255) * k;
  return tint;
}

/** Shapes to a finished sprite: {w,h,ax,ay,px,z}. ax, ay is where the world's middle sits in it. */
export function sprite(prims, hw, { ss = 2, line = 0.42, clip } = {}) {
  const s = hw * Math.SQRT2;
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  for (const p of prims) {
    const u = dot(p.c, R), v = dot(p.c, U), ru = reach(p, R), rv = reach(p, U);
    a = Math.min(a, u - ru); b = Math.max(b, u + ru); c = Math.min(c, v - rv); d = Math.max(d, v + rv);
  }
  if (clip) { a = Math.max(a, clip[0]); b = Math.min(b, clip[1]); c = Math.max(c, clip[2]); d = Math.min(d, clip[3]); }
  const ax = Math.ceil(-a * s) + 1, ay = Math.ceil(d * s) + 1, w = ax + Math.ceil(b * s) + 1, h = ay + Math.ceil(-c * s) + 1;
  const G = surface(w * ss, h * ss, ax * ss, ay * ss);
  trace(prims, s * ss, G);
  const px = new Uint8ClampedArray(w * h * 4), z = new Float32Array(w * h).fill(-1e9), W = w * ss, need = ss * ss / 2, S = s * ss;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0, cr = 0, cg = 0, cb = 0, far = 1e9, near = -1e9;
    for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) {
      const X = x * ss + i, Y = y * ss + j, q = Y * W + X, id = G.id[q];
      if (!id) continue;
      const p = prims[id - 1], t = G.t[q], k = paint(p, where(G, S, X, Y, t));
      const o = light(k[0], k[1], k[2], G.nx[q], G.ny[q], G.nz[q], p.gloss || 0, p.glow || 0);
      n++; cr += o[0]; cg += o[1]; cb += o[2]; if (t < far) far = t; if (t > near) near = t;
    }
    if (n < need) continue;
    const q = y * w + x;
    // A step in depth inside the figure gets a soft crease.
    const k = near - far > 0.16 ? 0.8 / n : 1 / n;
    px[q * 4] = cr * k; px[q * 4 + 1] = cg * k; px[q * 4 + 2] = cb * k; px[q * 4 + 3] = 255; z[q] = near;
  }
  if (line) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const q = y * w + x; if (!px[q * 4 + 3]) continue;
    const e = (x === 0 || !px[q * 4 - 1]) || (x === w - 1 || !px[q * 4 + 7]) || (y === 0 || !px[(q - w) * 4 + 3]) || (y === h - 1 || !px[(q + w) * 4 + 3]);
    if (e) { px[q * 4] = px[q * 4] * line + 8; px[q * 4 + 1] *= line; px[q * 4 + 2] = px[q * 4 + 2] * line + 14; }
  }
  return { w, h, ax, ay, px: new Uint32Array(px.buffer), z };
}

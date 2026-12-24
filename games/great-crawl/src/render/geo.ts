import * as THREE from 'three';

/** Texture layers, in the order textures.ts paints them. */
export const LAYER = { plain: 0, wood: 1, fabric: 2, knit: 3, tile: 4, check: 5, boards: 6, paper: 7, metal: 8, glow: 9, foam: 10, wall: 11 } as const;
export type LayerName = keyof typeof LAYER;
const SCALE: Record<LayerName, number> = { plain: 0.1, wood: 0.09, fabric: 0.3, knit: 0.42, tile: 1 / 16, check: 1 / 10, boards: 1 / 24, paper: 0.12, metal: 0.05, glow: 0.1, foam: 0.12, wall: 1 / 26 };

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3(), N = new THREE.Vector3(), C = new THREE.Color();

export interface Look { col: number; col2?: number; mat?: LayerName; x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number }

/** Gathers simple rounded shapes into one mesh. Colours are per point; the pattern comes from a texture layer. */
export class Geo {
  pos: number[] = []; nor: number[] = []; col: number[] = []; col2: number[] = []; uv: number[] = []; ix: number[] = [];
  private a = [1, 1, 1]; private b = [1, 1, 1]; private lay = 0; private sc = 1;
  get size(): number { return this.pos.length / 3; }

  look(o: Look): this {
    E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ'); M.compose(P.set(o.x ?? 0, o.y ?? 0, o.z ?? 0), Q.setFromEuler(E), S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1));
    C.setHex(o.col); this.a = [C.r, C.g, C.b]; C.setHex(o.col2 ?? o.col); this.b = [C.r, C.g, C.b]; const m = o.mat ?? 'plain'; this.lay = LAYER[m]; this.sc = SCALE[m]; return this;
  }
  /** One point: where it is, which way it faces, and where it sits on the pattern. */
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number): number {
    V.set(x, y, z).applyMatrix4(M); this.pos.push(V.x, V.y, V.z);
    N.set(nx / S.x, ny / S.y, nz / S.z).normalize().applyQuaternion(Q); this.nor.push(N.x, N.y, N.z);
    this.col.push(...this.a); this.col2.push(...this.b); this.uv.push(u * this.sc, w * this.sc, this.lay); return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number): void { this.ix.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number): void { this.ix.push(a, b, c, a, c, d); }

  /** A box with soft edges, standing on y = 0. */
  box(w: number, h: number, d: number, bev = 0.2): this {
    const X = w / 2, Y = h / 2, Z = d / 2, e = Math.min(bev, X * 0.98, Y * 0.98, Z * 0.98), x = X - e, y = Y - e, z = Z - e, id: number[] = [];
    // Three points for each corner, one per face it touches
    for (let i = 0; i < 8; i++) { const a = i & 1 ? 1 : -1, b = i & 2 ? 1 : -1, c = i & 4 ? 1 : -1; id.push(this.v(a * X, b * y + Y, c * z, a, 0, 0, c * z, b * y), this.v(a * x, b * Y + Y, c * z, 0, b, 0, a * x, c * z), this.v(a * x, b * y + Y, c * Z, 0, 0, c, a * x, b * y)); }
    const f = (a: number, b: number, c: number, q: number, k: number) => this.quad(id[a * 3 + k], id[b * 3 + k], id[c * 3 + k], id[q * 3 + k]);
    f(1, 3, 7, 5, 0); f(0, 4, 6, 2, 0); f(2, 6, 7, 3, 1); f(0, 1, 5, 4, 1); f(4, 5, 7, 6, 2); f(0, 2, 3, 1, 2);
    const g = (a: number, b: number, k: number, l: number, flip: boolean) => { const p = [id[a * 3 + k], id[b * 3 + k], id[b * 3 + l], id[a * 3 + l]]; flip ? this.quad(p[0], p[3], p[2], p[1]) : this.quad(p[0], p[1], p[2], p[3]); };
    // Edges along x, y and z
    g(0, 1, 1, 2, true); g(2, 3, 1, 2, false); g(4, 5, 1, 2, false); g(6, 7, 1, 2, true);
    g(0, 2, 0, 2, false); g(1, 3, 0, 2, true); g(4, 6, 0, 2, true); g(5, 7, 0, 2, false);
    g(0, 4, 0, 1, true); g(1, 5, 0, 1, false); g(2, 6, 0, 1, false); g(3, 7, 0, 1, true);
    for (let i = 0; i < 8; i++) { const odd = ((i & 1) + ((i >> 1) & 1) + ((i >> 2) & 1)) % 2 === 1; odd ? this.tri(id[i * 3], id[i * 3 + 1], id[i * 3 + 2]) : this.tri(id[i * 3], id[i * 3 + 2], id[i * 3 + 1]); }
    return this;
  }
  /** Spun around the upright axis. Points are [radius, height]. */
  lathe(pts: [number, number][], seg = 14, sm = true): this {
    const rows: number[][] = [], n = pts.length; let len = 0; const R = Math.max(...pts.map((p) => p[0]));
    for (let j = 0; j < n; j++) {
      const p = pts[j], a = pts[Math.max(0, j - 1)], b = pts[Math.min(n - 1, j + 1)]; if (j) len += Math.hypot(p[0] - a[0], p[1] - a[1]);
      let nr = b[1] - a[1], ny = a[0] - b[0]; const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l; const row: number[] = [];
      for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); row.push(this.v(p[0] * c, p[1], p[0] * s, nr * c, ny, nr * s, (i / seg) * R * 6.28, len)); }
      rows.push(row);
    }
    void sm; for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { if (pts[j][0] > 1e-5) this.tri(rows[j][i], rows[j + 1][i], rows[j][i + 1]); if (pts[j + 1][0] > 1e-5) this.tri(rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1]); }
    return this;
  }
  cyl(r: number, h: number, bev = 0.2, seg = r > 3 ? 24 : 14): this { const e = Math.min(bev, r * 0.6, h * 0.45); return this.lathe([[0, 0], [r - e, 0], [r - e, 0], [r, e], [r, e], [r, h - e], [r, h - e], [r - e, h], [r - e, h], [0, h]], seg); }
  cone(r: number, h: number, r2 = 0, seg = 16): this { return this.lathe(r2 ? [[r * 0.9, 0], [r, 0], [r, 0.01], [r2, h], [r2, h], [r2 * 0.9, h]] : [[0, 0], [r * 0.96, 0], [r, h * 0.03], [r * 0.5, h * 0.52], [0.001, h]], seg); }
  /** A ball, stretched to w, h, d and centred. */
  ball(w: number, h = w, d = w, seg = 14, sq = 1): this {
    const rows: number[][] = [], m = Math.max(6, Math.round(seg * 0.7)), pw = (v: number) => Math.sign(v) * Math.abs(v) ** sq;
    for (let j = 0; j <= m; j++) { const f = (j / m) * Math.PI, y = Math.cos(f), r = Math.sin(f), row: number[] = []; for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2, a = Math.cos(t), b = Math.sin(t), X = pw(r) * pw(a), Y = pw(y), Z = pw(r) * pw(b); row.push(this.v((X * w) / 2, (Y * h) / 2, (Z * d) / 2, (r * a) / w, y / h, (r * b) / d, (i / seg) * w * 3.1, (j / m) * h * 1.57)); } rows.push(row); }
    for (let j = 0; j < m; j++) for (let i = 0; i < seg; i++) { if (j) this.tri(rows[j][i], rows[j][i + 1], rows[j + 1][i]); if (j < m - 1) this.tri(rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]); }
    return this;
  }
  ring(R: number, r: number, seg = 24, sub = 8, arc = Math.PI * 2): this {
    const rows: number[][] = []; for (let i = 0; i <= seg; i++) { const t = (i / seg) * arc, c = Math.cos(t), s = Math.sin(t), row: number[] = []; for (let j = 0; j <= sub; j++) { const u = (j / sub) * Math.PI * 2, a = Math.cos(u), b = Math.sin(u); row.push(this.v((R + r * a) * c, r * b, (R + r * a) * s, a * c, b, a * s, t * R, u * r)); } rows.push(row); }
    for (let i = 0; i < seg; i++) for (let j = 0; j < sub; j++) this.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
    return this;
  }
  /** A rounded limb from one place to another. */
  limb(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r0: number, r1 = r0, seg = 10): this {
    const d = new THREE.Vector3(bx - ax, by - ay, bz - az), L = d.length() || 0.001, keep = M.clone(), kq = Q.clone(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L));
    M.multiply(new THREE.Matrix4().compose(new THREE.Vector3(ax, ay, az), q, new THREE.Vector3(1, 1, 1))); Q.multiply(q);
    const pts: [number, number][] = []; for (let i = 0; i <= 4; i++) { const t = -Math.PI / 2 + (i / 4) * (Math.PI / 2); pts.push([Math.max(0.0001, Math.cos(t) * r0), Math.sin(t) * r0]); } for (let i = 0; i <= 4; i++) { const t = (i / 4) * (Math.PI / 2); pts.push([Math.max(0.0001, Math.cos(t) * r1), L + Math.sin(t) * r1]); }
    this.lathe(pts, seg); M.copy(keep); Q.copy(kq); return this;
  }
  /** Hanging or standing blade, for tufts: a thin bent spike. */
  blade(x: number, z: number, h: number, w: number, a: number, lean: number): this {
    const c = Math.cos(a), s = Math.sin(a), n = 3, L: number[] = [], R: number[] = [];
    for (let i = 0; i <= n; i++) { const t = i / n, q = w * (1 - t * 0.85) * 0.5, o = lean * t * t; L.push(this.v(x + c * -q - s * o, h * t, z + s * -q + c * o, -s * 0.5, 0.8, c * 0.5, 0, t / this.sc)); R.push(this.v(x + c * q - s * o, h * t, z + s * q + c * o, -s * 0.5, 0.8, c * 0.5, 1, t / this.sc)); }
    for (let i = 0; i < n; i++) this.quad(L[i], R[i], R[i + 1], L[i + 1]); return this;
  }
  /** Darken or tint points by where they ended up. */
  paint(f: (x: number, y: number, z: number, c: number[]) => void, from = 0): this { for (let i = from; i < this.size; i++) { const c = [this.col[i * 3], this.col[i * 3 + 1], this.col[i * 3 + 2]]; f(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2], c); this.col[i * 3] = c[0]; this.col[i * 3 + 1] = c[1]; this.col[i * 3 + 2] = c[2]; } return this; }

  make(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), f = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k));
    f('position', this.pos, 3); f('normal', this.nor, 3); f('color', this.col, 3); f('tone', this.col2, 3); f('pat', this.uv, 3);
    g.setIndex(this.size > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.ix), 1) : new THREE.BufferAttribute(new Uint16Array(this.ix), 1)); g.computeBoundingSphere(); return g;
  }
}

import * as THREE from 'three';
import type { Stage } from './stage';
import { CLOUDS, MIST, VH, VW, vista } from './vista';

// Draws the same scene without a graphics card, for browsers that have WebGL switched off.
// It is a small z-buffer rasteriser. The camera is flat-on, so every value across a triangle is a straight line.

const SH = 512; // shadow map side
const NOISE = 64;
const noise = new Float32Array(NOISE * NOISE);
for (let y = 0; y < NOISE; y++) for (let x = 0; x < NOISE; x++) {
  // Smooth noise that tiles: random values every 4 cells, eased between
  const h = (a: number, b: number) => { const s = Math.sin(((a + 16) % 16) * 41.3 + ((b + 16) % 16) * 289.1) * 43758.5453; return s - Math.floor(s); };
  const i = x >> 2, j = y >> 2, e = (t: number) => t * t * (3 - 2 * t), fx = e((x & 3) / 4), fy = e((y & 3) / 4);
  noise[y * NOISE + x] = (h(i, j) * (1 - fx) + h(i + 1, j) * fx) * (1 - fy) + (h(i, j + 1) * (1 - fx) + h(i + 1, j + 1) * fx) * fy;
}
const wob = (x: number, y: number) => noise[((Math.floor(y) & 63) << 6) | (Math.floor(x) & 63)];
const GAMMA = new Uint8ClampedArray(4097);
for (let i = 0; i <= 4096; i++) { const c = i / 4096; GAMMA[i] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); }
const UNGAMMA = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; UNGAMMA[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }

interface Pic { w: number; h: number; d: Float32Array }
interface Item { o: THREE.Mesh; m: THREE.Material; order: number; clear: boolean; z: number }
type Lamp = { x: number; y: number; z: number; r: number; g: number; b: number; d: number };

export class Soft {
  private W = 0; private H = 0;
  private rgb = new Float32Array(0);
  private z = new Float32Array(0);
  private low = new Float32Array(0); private low2 = new Float32Array(0);
  private img: ImageData | null = null;
  private g: CanvasRenderingContext2D;
  private pics = new Map<THREE.Texture, Pic>();
  private still = new Float32Array(SH * SH);
  private shade = new Float32Array(SH * SH);
  private stillKey: unknown = null;

  constructor(private canvas: HTMLCanvasElement) { this.g = canvas.getContext('2d')!; }

  resize(w: number, h: number): void {
    this.W = this.canvas.width = w; this.H = this.canvas.height = h;
    this.rgb = new Float32Array(w * h * 3); this.z = new Float32Array(w * h);
    this.low = new Float32Array((w >> 2) * (h >> 2) * 3); this.low2 = new Float32Array(this.low.length);
    this.img = this.g.createImageData(w, h);
  }

  private pic(t: THREE.Texture): Pic {
    let p = this.pics.get(t);
    if (!p) {
      const c = t.image as HTMLCanvasElement, s = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      p = { w: c.width, h: c.height, d: new Float32Array(s.length) };
      for (let i = 0; i < s.length; i++) p.d[i] = i % 4 === 3 ? s[i] / 255 : UNGAMMA[s[i]];
      this.pics.set(t, p);
    }
    return p;
  }

  render(s: Stage): void {
    if (!this.img) return;
    const { scene, camera } = s;
    scene.updateMatrixWorld();
    const items: Item[] = [], casters: THREE.Mesh[] = [];
    scene.traverseVisible((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const m = o.material as THREE.Material;
      if (!o.geometry.attributes.position) return;
      items.push({ o, m, order: o.renderOrder, clear: m.transparent, z: 0 });
      if (o.castShadow) casters.push(o);
    });
    items.sort((a, b) => Number(a.clear) - Number(b.clear) || a.order - b.order);

    // Where the sun reaches: scenery once per board, figures every frame
    const sc = s.sun.shadow.camera;
    s.sun.updateMatrixWorld(); s.sun.target.updateMatrixWorld();
    sc.position.copy(s.sun.position); sc.lookAt(s.sun.target.position); sc.updateMatrixWorld();
    sc.matrixWorldInverse.copy(sc.matrixWorld).invert();
    const light = new THREE.Matrix4().multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse);
    const isStill = (o: THREE.Object3D) => o.parent === s.terrain.group || o.parent === s.scenery;
    const key = s.terrain.group.children[0];
    if (this.stillKey !== key) { this.stillKey = key; this.still.fill(9); for (const o of casters) if (isStill(o)) this.cast(o, light, this.still); }
    this.shade.set(this.still);
    for (const o of casters) if (!isStill(o)) this.cast(o, light, this.shade);

    this.z.fill(1e9);
    const lamps: Lamp[] = s.lights.filter((l) => l.intensity > 0).map((l) => ({ x: l.position.x, y: l.position.y, z: l.position.z, r: l.color.r * l.intensity, g: l.color.g * l.intensity, b: l.color.b * l.intensity, d: l.distance }));
    const view = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (const it of items) this.mesh(it, s, view, light, lamps);
    this.finish(s);
  }

  /** Depth only, as the sun sees it. */
  private cast(o: THREE.Mesh, light: THREE.Matrix4, to: Float32Array): void {
    const e = new THREE.Matrix4().multiplyMatrices(light, o.matrixWorld).elements;
    const p = o.geometry.attributes.position.array as Float32Array, half = SH / 2;
    for (let i = 0; i < p.length; i += 9) {
      const X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        const x = p[i + k * 3], y = p[i + k * 3 + 1], z = p[i + k * 3 + 2];
        X[k] = (e[0] * x + e[4] * y + e[8] * z + e[12] + 1) * half; Y[k] = (e[1] * x + e[5] * y + e[9] * z + e[13] + 1) * half; Z[k] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
      const ar = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]);
      if (Math.abs(ar) < 1e-6) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(X[0], X[1], X[2]) - 0.5)), x1 = Math.min(SH - 1, Math.floor(Math.max(X[0], X[1], X[2]) - 0.5));
      const y0 = Math.max(0, Math.ceil(Math.min(Y[0], Y[1], Y[2]) - 0.5)), y1 = Math.min(SH - 1, Math.floor(Math.max(Y[0], Y[1], Y[2]) - 0.5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - X[0], py = y + 0.5 - Y[0];
        const b = (px * (Y[2] - Y[0]) - (X[2] - X[0]) * py) / ar, c = ((X[1] - X[0]) * py - px * (Y[1] - Y[0])) / ar;
        if (b < 0 || c < 0 || b + c > 1) continue;
        const z = Z[0] + b * (Z[1] - Z[0]) + c * (Z[2] - Z[0]);
        if (z < to[y * SH + x]) to[y * SH + x] = z;
      }
    }
  }

  private mesh(it: Item, s: Stage, view: THREE.Matrix4, light: THREE.Matrix4, lamps: Lamp[]): void {
    const { o, m } = it, { W, H, rgb, z: zb, shade } = this;
    const at = o.geometry.attributes, p = at.position.array as Float32Array, ix = o.geometry.index?.array;
    const n = ix ? ix.length : at.position.count;
    const inst = o instanceof THREE.InstancedMesh ? o : null;
    const mm = m as THREE.MeshBasicMaterial;
    const shader = m instanceof THREE.ShaderMaterial ? m : null;
    const tuv = at.tuv;
    const kind = shader ? (m.depthFunc === THREE.GreaterDepth ? 'ghost' : tuv?.itemSize === 3 ? (shader === s.terrain.lava ? 'lava' : 'water') : tuv ? 'tile' : 'skip') : m instanceof THREE.MeshLambertMaterial ? 'lit' : 'plain';
    if (kind === 'skip') return;
    const nor = at.normal?.array as Float32Array | undefined, col = at.color?.array as Float32Array | undefined, glow = at.glow?.array as Float32Array | undefined, uv = at.uv?.array as Float32Array | undefined;
    const map = kind === 'lit' && mm.map ? this.pic(mm.map) : null;
    const flash = (m as unknown as { u?: { flash: { value: THREE.Vector4 } } }).u?.flash.value;
    const two = m.side === THREE.DoubleSide, back = m.side === THREE.BackSide, add = m.blending === THREE.AdditiveBlending;
    const write = m.depthWrite && kind !== 'ghost', test = m.depthTest;
    const u = shader?.uniforms;
    const flat = u?.c ? (u.c.value as THREE.Color) : mm.color ?? new THREE.Color(1, 1, 1);
    const near = kind === 'tile' ? 0.03 : 0;
    const sun = s.sun, up = s.hemi.color, dn = s.hemi.groundColor, amb = s.hemi.intensity / Math.PI, pow = sun.intensity / Math.PI;
    const dir = sun.position.clone().sub(sun.target.position).normalize();
    const world = new THREE.Matrix4(), one = new THREE.Matrix4(), M = new THREE.Matrix4(), L = new THREE.Matrix4();
    const range = s.camera.far - s.camera.near, t = s.time;
    const X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0], id = [0, 0, 0];

    for (let q = 0; q < (inst ? inst.count : 1); q++) {
      world.copy(o.matrixWorld);
      let cr = flat.r, cg = flat.g, cb = flat.b;
      if (inst) {
        inst.getMatrixAt(q, one);
        if (!one.elements[0]) continue;
        world.multiply(one);
        const ic = inst.instanceColor?.array;
        if (ic) { cr *= ic[q * 3]; cg *= ic[q * 3 + 1]; cb *= ic[q * 3 + 2]; }
      }
      M.multiplyMatrices(view, world);
      const e = M.elements, w = world.elements, l = L.multiplyMatrices(light, world).elements;
      const len = Math.hypot(w[0], w[1], w[2]) || 1;
      for (let i = 0; i < n; i += 3) {
        for (let k = 0; k < 3; k++) {
          const v = (id[k] = ix ? ix[i + k] : i + k) * 3, x = p[v], y = p[v + 1], z = p[v + 2];
          X[k] = (e[0] * x + e[4] * y + e[8] * z + e[12] + 1) * 0.5 * W; Y[k] = (1 - (e[1] * x + e[5] * y + e[9] * z + e[13])) * 0.5 * H; Z[k] = (e[2] * x + e[6] * y + e[10] * z + e[14] + 1) * 0.5 * range - near;
        }
        const ax = X[1] - X[0], ay = Y[1] - Y[0], bx = X[2] - X[0], by = Y[2] - Y[0], ar = ax * by - bx * ay;
        if (ar === 0 || (!two && (back ? ar < 0 : ar > 0))) continue;
        const x0 = Math.max(0, Math.ceil(Math.min(X[0], X[1], X[2]) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(X[0], X[1], X[2]) - 0.5));
        const y0 = Math.max(0, Math.ceil(Math.min(Y[0], Y[1], Y[2]) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(Y[0], Y[1], Y[2]) - 0.5));
        if (x0 > x1 || y0 > y1) continue;

        // One light level for the whole face: shaded part, and what the sun adds
        const v0 = id[0] * 3, v1 = id[1] * 3, v2 = id[2] * 3;
        let sr = 1, sg = 1, sb = 1, dr = 0, dg = 0, db = 0, fr = cr, fg = cg, fb = cb, mix = 0, over = 1;
        const wx = w[0] * p[v0] + w[4] * p[v0 + 1] + w[8] * p[v0 + 2] + w[12], wy = w[1] * p[v0] + w[5] * p[v0 + 1] + w[9] * p[v0 + 2] + w[13], wz = w[2] * p[v0] + w[6] * p[v0 + 1] + w[10] * p[v0 + 2] + w[14];
        if (kind === 'lit' && nor) {
          const a = nor[v0], b = nor[v0 + 1], c = nor[v0 + 2];
          const nx = (w[0] * a + w[4] * b + w[8] * c) / len, ny = (w[1] * a + w[5] * b + w[9] * c) / len, nz = (w[2] * a + w[6] * b + w[10] * c) / len;
          const f = ny * 0.5 + 0.5, dl = Math.max(0, nx * dir.x + ny * dir.y + nz * dir.z) * pow;
          sr = (dn.r + (up.r - dn.r) * f) * amb; sg = (dn.g + (up.g - dn.g) * f) * amb; sb = (dn.b + (up.b - dn.b) * f) * amb;
          dr = sun.color.r * dl; dg = sun.color.g * dl; db = sun.color.b * dl;
          for (const q2 of lamps) {
            const lx = q2.x - wx, ly = q2.y - wy, lz = q2.z - wz, d2 = lx * lx + ly * ly + lz * lz, d = Math.sqrt(d2);
            if (d >= q2.d) continue;
            const nl = (nx * lx + ny * ly + nz * lz) / d;
            if (nl <= 0) continue;
            const k = (nl * (1 - (d / q2.d) ** 4) ** 2) / Math.max(0.05, d ** 1.6) / Math.PI;
            sr += q2.r * k; sg += q2.g * k; sb += q2.b * k;
          }
          if (col && !map) { fr *= col[v0]; fg *= col[v0 + 1]; fb *= col[v0 + 2]; }
          const gl = glow ? glow[id[0]] : 0;
          mix = Math.min(1, gl); over = 1 + Math.max(0, gl - 1);
        }
        const alpha = kind === 'tile' ? (u!.a.value as number) * (0.85 + 0.15 * Math.sin(t * 3 - (wx + wz) * 0.9)) : kind === 'water' ? 1 : m.transparent ? m.opacity : 1;
        const lz0 = l[2] * p[v0] + l[6] * p[v0 + 1] + l[10] * p[v0 + 2] + l[14], lx0 = l[0] * p[v0] + l[4] * p[v0 + 1] + l[8] * p[v0 + 2] + l[12], ly0 = l[1] * p[v0] + l[5] * p[v0 + 1] + l[9] * p[v0 + 2] + l[13];
        const L1 = [0, 1, 2].map((r) => l[r] * (p[v1] - p[v0]) + l[r + 4] * (p[v1 + 1] - p[v0 + 1]) + l[r + 8] * (p[v1 + 2] - p[v0 + 2])), L2 = [0, 1, 2].map((r) => l[r] * (p[v2] - p[v0]) + l[r + 4] * (p[v2 + 1] - p[v0 + 1]) + l[r + 8] * (p[v2 + 2] - p[v0 + 2]));
        const T = tuv?.array, ts = tuv?.itemSize ?? 0, E = at.edge?.array;

        for (let y = y0; y <= y1; y++) {
          const py = y + 0.5 - Y[0];
          for (let x = x0; x <= x1; x++) {
            const px = x + 0.5 - X[0];
            const b = (px * by - bx * py) / ar, c = (ax * py - px * ay) / ar;
            if (b < 0 || c < 0 || b + c > 1) continue;
            const zz = Z[0] + b * (Z[1] - Z[0]) + c * (Z[2] - Z[0]), j = y * W + x;
            if (kind === 'ghost') { if (zz <= zb[j] + 0.02 || zb[j] > 1e8 || ((x + y) & 1) === 0) continue; }
            else if (test && zz > zb[j]) continue;
            let r = fr, g = fg, bl = fb, al = alpha;
            if (kind === 'lit') {
              if (map && uv && col) {
                const a = 1 - b - c;
                let tu = uv[id[0] * 2] * a + uv[id[1] * 2] * b + uv[id[2] * 2] * c, tv = uv[id[0] * 2 + 1] * a + uv[id[1] * 2 + 1] * b + uv[id[2] * 2 + 1] * c;
                tu -= Math.floor(tu); tv -= Math.floor(tv);
                const k = (Math.min(map.h - 1, Math.floor((1 - tv) * map.h)) * map.w + Math.min(map.w - 1, Math.floor(tu * map.w))) * 4;
                if (map.d[k + 3] < 0.5) continue;
                const vc = col[v0] * a + col[v1] * b + col[v2] * c;
                r *= map.d[k] * vc; g *= map.d[k + 1] * vc; bl *= map.d[k + 2] * vc;
              }
              let lit = 0;
              if (dr + dg + db > 0) {
                const su = ((lx0 + b * L1[0] + c * L2[0] + 1) * SH) >> 1, sv = ((ly0 + b * L1[1] + c * L2[1] + 1) * SH) >> 1;
                lit = su < 0 || sv < 0 || su >= SH || sv >= SH || lz0 + b * L1[2] + c * L2[2] < shade[sv * SH + su] + 0.006 ? 1 : 0;
              }
              const R = r * 1.6, G = g * 1.6, B = bl * 1.6;
              r = (r * (sr + dr * lit) * (1 - mix) + R * mix) * over; g = (g * (sg + dg * lit) * (1 - mix) + G * mix) * over; bl = (bl * (sb + db * lit) * (1 - mix) + B * mix) * over;
              if (flash && flash.w > 0) { r += (flash.x - r) * flash.w; g += (flash.y - g) * flash.w; bl += (flash.z - bl) * flash.w; }
            } else if (T) {
              const a = 1 - b - c, tu = T[id[0] * ts] * a + T[id[1] * ts] * b + T[id[2] * ts] * c, tv = T[id[0] * ts + 1] * a + T[id[1] * ts + 1] * b + T[id[2] * ts + 1] * c;
              let d = 1;
              if (E) { const k = id[0] * 4; if (E[k] > 0.5) d = Math.min(d, 1 - tv); if (E[k + 1] > 0.5) d = Math.min(d, 1 - tu); if (E[k + 2] > 0.5) d = Math.min(d, tv); if (E[k + 3] > 0.5) d = Math.min(d, tu); }
              if (kind === 'tile') {
                const inner = Math.min(tu, 1 - tu, tv, 1 - tv);
                r *= 1.15; g *= 1.15; bl *= 1.15;
                if (inner < 0.045) al += 0.16;
                if (d < 0.085) { al = 0.95; r = flat.r * 1.7 + 0.12; g = flat.g * 1.7 + 0.12; bl = flat.b * 1.7 + 0.12; }
              } else {
                const gx = w[0] * (p[v0] * a + p[v1] * b + p[v2] * c), gz = p[v0 + 2] * a + p[v1 + 2] * b + p[v2 + 2] * c;
                if (kind === 'lava') {
                  const v = wob(gx * 9 + t * 0.5, gz * 9 + t * 0.3) * 0.6 + wob(gx * 20 - t * 0.4, gz * 20) * 0.4, k = v > 0.57 ? 1 : 0;
                  r = k ? 0.34 : 2.6; g = k ? 0.06 : 1; bl = k ? 0.03 : 0.16;
                } else {
                  const a2 = wob(gx * 6.4 + t * 1.4, gz * 13.6 + t * 0.7), wv = a2 * 0.6 + wob(gx * 11 - t * 1.1, gz * 21 + t * 0.5) * 0.4, deep = T[id[0] * ts + 2];
                  const sh = u!.shallow.value as THREE.Color, dp = u!.deep.value as THREE.Color, lt = u!.light.value as THREE.Color;
                  const f = wv > 0.5 ? 1.22 : 0.86, foam = d < 0.09 + 0.06 * Math.sin(t * 1.4 + (gx + gz) * 2) + (a2 - 0.5) * 0.12 ? 0.85 : wv > 0.83 ? 0.33 : 0;
                  r = (sh.r + (dp.r - sh.r) * deep) * f; g = (sh.g + (dp.g - sh.g) * deep) * f; bl = (sh.b + (dp.b - sh.b) * deep) * f;
                  r = (r + (0.81 - r) * foam) * lt.r; g = (g + (0.96 - g) * foam) * lt.g; bl = (bl + (1 - bl) * foam) * lt.b;
                  al = foam > 0.5 ? 0.93 : 0.72 + 0.21 * deep;
                }
              }
            }
            const k = j * 3;
            if (add) { rgb[k] += r * al; rgb[k + 1] += g * al; rgb[k + 2] += bl * al; }
            else if (al < 1 && zb[j] < 1e8) { rgb[k] += (r - rgb[k]) * al; rgb[k + 1] += (g - rgb[k + 1]) * al; rgb[k + 2] += (bl - rgb[k + 2]) * al; }
            else { rgb[k] = r; rgb[k + 1] = g; rgb[k + 2] = bl; }
            if (write) zb[j] = zz;
          }
        }
      }
    }
  }

  /** Sky, ink lines, glow and colour, as the graphics card version does them. Clears the picture for next time. */
  private finish(s: Stage): void {
    const { W, H, rgb, z, low, low2 } = this, out = this.img!.data, m = s.mood, t = s.time;
    // Glow at a quarter of the size
    const lw = W >> 2, lh = H >> 2;
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
      let r = 0, g = 0, b = 0;
      for (const [ox, oy] of [[1, 1], [3, 1], [1, 3], [3, 3]]) { const k = ((y * 4 + oy) * W + x * 4 + ox) * 3, v = Math.max(rgb[k], rgb[k + 1], rgb[k + 2]); if (v > 0.95) { const f = Math.min(1, (v - 0.85) / 0.75) * 0.25; r += Math.min(4, rgb[k]) * f; g += Math.min(4, rgb[k + 1]) * f; b += Math.min(4, rgb[k + 2]) * f; } }
      const j = (y * lw + x) * 3; low[j] = r; low[j + 1] = g; low[j + 2] = b;
    }
    for (const [from, to, step] of [[low, low2, 3], [low2, low, lw * 3]] as const) for (let i = 0; i < low.length; i++) { let v = from[i] * 0.3; for (const [d, f] of [[1, 0.22], [2, 0.13]]) v += ((from[i - d * step] ?? 0) + (from[i + d * step] ?? 0)) * f; to[i] = v; }

    const top = new THREE.Color(m.top), bot = new THREE.Color(m.low), hz = m.haze ? new THREE.Color(m.haze) : null, sc = s.yaw / (Math.PI * 2), vis = vista(s.sky), cloud = CLOUDS[s.sky] ?? 0, mist = MIST[s.sky] ?? 0, dim = s.dim;
    const I = new THREE.Matrix4().multiplyMatrices(s.camera.matrixWorld, s.camera.projectionMatrixInverse).elements, depth = s.camera.far, asp = W / H;
    const tone = [0, 1, 2].map((l) => { const a = 0.55 + l * 0.1, q = (0.98 - l * 0.17) * (m.stars ? 0.8 - l * 0.12 : 1); return [(bot.r + (top.r - bot.r) * a) * q, (bot.g + (top.g - bot.g) * a) * q, (bot.b + (top.b - bot.b) * a) * q]; });
    const [lr, lg, lb] = m.lift.map((v) => v * 0.35), [gr, gg, gb] = m.gain, dark = 1 - Math.max(s.fade, s.dark), fl = s.flash;
    for (let y = 0; y < H; y++) {
      const v = 1 - (y + 0.5) / H, qy = v - 0.5;
      for (let x = 0; x < W; x++) {
        const j = y * W + x, k = j * 3, u = (x + 0.5) / W, d = z[j];
        let r = rgb[k], g = rgb[k + 1], b = rgb[k + 2];
        if (d > 1e8) {
          let f = v + (wob((u * 3 + t * 0.02 + sc * 3.8) * 4, v * 28) - 0.5) * 0.22;
          f = Math.min(1, Math.max(0, (Math.floor(f * 14 + (((x * 7 + y * 13) % 16) / 16) * 0.9) / 14 - 0.05) / 0.9)); f = f * f * (3 - 2 * f);
          let br = bot.r + (top.r - bot.r) * f, bg = bot.g + (top.g - bot.g) * f, bb = bot.b + (top.b - bot.b) * f;
          const vy = Math.min(VH - 1, Math.floor((v * 0.94 + 0.03) * VH)) * VW;
          for (let l = 0; l < 3; l++) {
            const vx = sc * (1 + l * 0.35) + u * asp * (0.2 + l * 0.03) + 0.31 * l, k2 = (vy + Math.floor((vx - Math.floor(vx)) * VW)) * 4, on = vis[k2 + l] / 255;
            if (!on) continue;
            let e = Math.min(1, Math.max(0, (0.75 - l * 0.12 - v) / (0.65 - l * 0.12))); e = e * e * (3 - 2 * e) * (m.stars ? 0.5 : 0.75);
            const T = tone[l], q = on * 0.92, w = l ? ((l === 1 ? 1 - vis[k2 + 2] / 255 : 1) * vis[k2 + 3] / 255) * (m.stars ? 0.9 : 0.45) : 0;
            br += (T[0] + (bot.r - T[0]) * e - br) * q + w; bg += (T[1] + (bot.g - T[1]) * e - bg) * q + w * 0.68; bb += (T[2] + (bot.b - T[2]) * e - bb) * q + w * 0.3;
          }
          r += br; g += bg; b += bb;
          if (m.stars) { const h = Math.sin((x + Math.floor(sc * 760)) * 41.3 + y * 289.1) * 43758.5453; if (h - Math.floor(h) > 0.9985) { r += 0.5 * v; g += 0.52 * v; b += 0.6 * v; } }
        } else {
          const nx = u * 2 - 1, ny = v * 2 - 1, nz = (d / depth) * 2 - 1;
          const wx = I[0] * nx + I[4] * ny + I[8] * nz + I[12], wy = I[1] * nx + I[5] * ny + I[9] * nz + I[13], wz = I[2] * nx + I[6] * ny + I[10] * nz + I[14];
          if (cloud) { let q = Math.min(1, Math.max(0, (wob((wx * 0.2 + t * 0.11) * 4 + 640, (wz * 0.2 + t * 0.05) * 4 + 640) - 0.42) / 0.2)); q = 1 - cloud * q; r *= q; g *= q; b *= q; }
          if (wy < -0.12) { const f = Math.min(1, Math.max(0, (v - 0.05) / 0.9)), e = f * f * (3 - 2 * f), q = Math.min(1, (-0.12 - wy) / 1.05) * 0.8; r += (bot.r + (top.r - bot.r) * e - r) * q; g += (bot.g + (top.g - bot.g) * e - g) * q; b += (bot.b + (top.b - bot.b) * e - b) * q; }
          if (mist) { const k2 = wob((wx * 0.45 + t * 0.13) * 4 + 640, (wz * 0.45 + t * 0.06) * 4 + 640); const q = Math.min(0.55, Math.max(0, mist * Math.min(1, Math.max(0, (1.5 - wy + k2 * 0.9) / 1.7)) * (0.35 + k2))); r += (bot.r * 0.8 + top.r * 0.25 - r) * q; g += (bot.g * 0.8 + top.g * 0.25 - g) * q; b += (bot.b * 0.8 + top.b * 0.25 - b) * q; }
          const a = z[x ? j - 1 : j], c = z[x < W - 1 ? j + 1 : j], e = z[y ? j - W : j], f = z[y < H - 1 ? j + W : j];
          const far = Math.min(90, Math.max(a, c, e, f)) - d, con = Math.max(Math.min(180, a + c) - 2 * d, Math.min(180, e + f) - 2 * d);
          const ink = Math.min(1, Math.max(0, (far - 0.35) / 0.25)) * 0.85;
          if (far < 0.28 && con > 0.05) { r *= 1.25; g *= 1.25; b *= 1.25; }
          r *= 1 - ink * 0.8; g *= 1 - ink * 0.83; b *= 1 - ink * 0.74;
          if (hz) { const n = 0.07 + 0.24 * Math.min(1, Math.max(0, (wob((u * 3 + t * 0.05) * 4, v * 24) - 0.35) / 0.45)); r += (hz.r - r) * n; g += (hz.g - g) * n; b += (hz.b - b) * n; }
        }
        if (dim > 0.01) { const q = 1 - dim * 0.62 * (1 - Math.min(1, Math.max(0, (Math.max(r, g, b) - 0.75) / 0.6))); r *= q; g *= q; b *= q; }
        const gk = (Math.min(lh - 1, y >> 2) * lw + Math.min(lw - 1, x >> 2)) * 3;
        r = (r + low[gk] * m.bloom) * gr + lr; g = (g + low[gk + 1] * m.bloom) * gg + lg; b = (b + low[gk + 2] * m.bloom) * gb + lb;
        const lum = r * 0.3 + g * 0.59 + b * 0.11;
        r = lum + (r - lum) * m.sat; g = lum + (g - lum) * m.sat; b = lum + (b - lum) * m.sat;
        const q = (u - 0.5) ** 2 + qy * qy;
        let vg = Math.min(1, Math.max(0, (q * 1.9 - 0.18) / 0.67)); vg = 1.32 * (1 - m.vig * vg * vg * (3 - 2 * vg));
        r = ((r * (1 + r * 0.12)) / (1 + r * 0.42)) * vg; g = ((g * (1 + g * 0.12)) / (1 + g * 0.42)) * vg; b = ((b * (1 + b * 0.12)) / (1 + b * 0.42)) * vg;
        r = (r + (Math.min(1, r * 2.4 + 0.12) - r) * fl) * dark; g = (g + (Math.min(1, g * 2.4 + 0.12) * 0.98 - g) * fl) * dark; b = (b + (Math.min(1, b * 2.4 + 0.12) * 0.92 - b) * fl) * dark;
        const i = j * 4;
        out[i] = GAMMA[r <= 0 ? 0 : r >= 1 ? 4096 : (r * 4096) | 0]; out[i + 1] = GAMMA[g <= 0 ? 0 : g >= 1 ? 4096 : (g * 4096) | 0]; out[i + 2] = GAMMA[b <= 0 ? 0 : b >= 1 ? 4096 : (b * 4096) | 0]; out[i + 3] = 255;
      }
    }
    rgb.fill(0);
    this.g.putImageData(this.img!, 0, 0);
  }
}

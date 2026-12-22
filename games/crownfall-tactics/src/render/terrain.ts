import * as THREE from 'three';
import type { BattleMap, Terrain } from '../sim/types';
import { hash2, noise } from './canvas';
import { LIP, lipTexture, sideOfTerrain, sideTexture, topTexture, type SideKind } from './textures';

/** World height of one step. One tile is one unit across; tile (x, y) is centred on world (x, z = y). */
export const STEP = 0.4;
export const wet = (t: Terrain) => t === 'water' || t === 'deep';
/** Where feet go. */
export const floorY = (m: BattleMap, x: number, y: number) => { const i = y * m.w + x; return m.height[i] * STEP - (m.terr[i] === 'water' ? 0.16 : m.terr[i] === 'marsh' ? 0.05 : 0); };
const bed = (m: BattleMap, i: number) => m.height[i] * STEP - (m.terr[i] === 'water' ? 0.24 : m.terr[i] === 'deep' ? 0.55 : m.terr[i] === 'lava' ? 0.16 : 0);

interface Acc { pos: number[]; nor: number[]; uv: number[]; col: number[] }
const N4: [number, number][] = [[0, 1], [-1, 0], [0, -1], [1, 0]];

export class TerrainMesh {
  group = new THREE.Group();
  water: THREE.ShaderMaterial;
  lava: THREE.ShaderMaterial;
  private owned: THREE.BufferGeometry[] = [];

  constructor(private base = 3) {
    this.water = liquid(false);
    this.lava = liquid(true);
  }

  build(m: BattleMap): void {
    for (const g of this.owned) g.dispose();
    this.owned = [];
    this.group.clear();
    const acc = new Map<string, Acc>();
    const get = (k: string) => { let a = acc.get(k); if (!a) acc.set(k, (a = { pos: [], nor: [], uv: [], col: [] })); return a; };
    const quad = (a: Acc, p: number[][], n: number[], uv: number[][], c: number[][]) => {
      for (const i of [0, 1, 2, 0, 2, 3]) { a.pos.push(...p[i]); a.nor.push(...n); a.uv.push(...uv[i]); a.col.push(...c[i]); }
    };
    const liq = { w: { pos: [] as number[], uv: [] as number[], edge: [] as number[] }, l: { pos: [] as number[], uv: [] as number[], edge: [] as number[] } };
    const H = (x: number, y: number) => (x < 0 || y < 0 || x >= m.w || y >= m.h || m.terr[y * m.w + x] === 'void' ? -99 : bed(m, y * m.w + x));
    const floor = -this.base * STEP;

    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const i = y * m.w + x;
      const t = m.terr[i];
      if (t === 'void') continue;
      const top = bed(m, i);
      const tint = (px: number, pz: number) => 0.93 + noise(px / 2.7 + 40, pz / 2.7 + 40, 997, 3) * 0.16;
      // Corners darken where higher ground crowds them
      const corner = (cx: number, cy: number) => {
        let n = 0;
        for (const [ox, oy] of [[cx, 0], [0, cy], [cx, cy]]) { const h = H(x + ox, y + oy); if (h > top + 0.2) n += h > top + 1 ? 1.25 : 1; }
        return Math.max(0.5, 1 - n * 0.16) * tint(x + cx / 2, y + cy / 2);
      };
      const c = [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)].map((v) => [v, v, v * 0.98 + 0.02]);
      const x0 = x - 0.5, x1 = x + 0.5, z0 = y - 0.5, z1 = y + 0.5;
      quad(get(`t:${t}`), [[x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0]], [0, 1, 0], [[x0 / 4, -z1 / 4], [x1 / 4, -z1 / 4], [x1 / 4, -z0 / 4], [x0 / 4, -z0 / 4]], c);

      if (wet(t) || t === 'lava') {
        const L = t === 'lava' ? liq.l : liq.w;
        const sy = m.height[i] * STEP - 0.07;
        const e = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dx, dy]) => { const nx = x + dx, ny = y + dy; const nt = nx < 0 || ny < 0 || nx >= m.w || ny >= m.h ? null : m.terr[ny * m.w + nx]; return nt && nt !== 'void' && !wet(nt) && nt !== 'lava' ? 1 : 0; });
        const P = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], U = [[0, 1], [1, 1], [1, 0], [0, 0]];
        for (const k of [0, 1, 2, 0, 2, 3]) { L.pos.push(P[k][0], sy, P[k][1]); L.uv.push(...U[k], t === 'deep' ? 1 : 0); L.edge.push(...e); }
        // The cut edge of the water at the rim of the board
        N4.forEach(([dx, dy]) => {
          if (H(x + dx, y + dy) > -90) return;
          const [ax, az, bx, bz] = dy === 1 ? [x0, z1, x1, z1] : dy === -1 ? [x1, z0, x0, z0] : dx === 1 ? [x1, z1, x1, z0] : [x0, z0, x0, z1];
          const Q = [[ax, top, az], [bx, top, bz], [bx, sy, bz], [ax, sy, az]];
          for (const k of [0, 1, 2, 0, 2, 3]) { L.pos.push(...Q[k]); L.uv.push(0.5, 0.5, t === 'deep' ? 1 : 0.4); L.edge.push(0, 0, 0, 0); }
        });
      }

      const kind: SideKind = sideOfTerrain[t];
      N4.forEach(([dx, dy]) => {
        const nh = H(x + dx, y + dy);
        const low = nh < -90 ? floor : nh;
        if (low >= top - 0.001) return;
        const [ax, az, bx, bz] = dy === 1 ? [x0, z1, x1, z1] : dy === -1 ? [x1, z0, x0, z0] : dx === 1 ? [x1, z1, x1, z0] : [x0, z0, x0, z1];
        const n = [dx, 0, dy];
        const u = (px: number, pz: number) => (dx ? pz * -dx : px * dy) / 4;
        const rim = nh < -90;
        // Man-made sides sit on plain earth once they pass the ground line
        const cuts = [top];
        for (let h = Math.ceil(top / 0.5) * 0.5 - 0.5; h > low + 0.01; h -= 0.5) if (h < top - 0.01) cuts.push(h);
        cuts.push(low);
        for (let k = 0; k < cuts.length - 1; k++) {
          const a = cuts[k], b = cuts[k + 1];
          const built = kind === 'wall' || kind === 'darkwall' || kind === 'timber' || kind === 'posts';
          const key = built && rim && a <= 0.01 ? 'earth' : kind;
          const f = (h: number) => Math.max(0.55, 1 - (top - h) * 0.14) * (h <= low + 0.01 && !rim ? 0.74 : 1) * (rim ? Math.max(0.35, 1 + (h - 0.3) * 0.3) : 1);
          const fa = Math.min(1, f(a)), fb = Math.min(1, f(b));
          quad(get(`s:${key}`), [[ax, b, az], [bx, b, bz], [bx, a, bz], [ax, a, az]], n, [[u(ax, az), b / 4], [u(bx, bz), b / 4], [u(bx, bz), a / 4], [u(ax, az), a / 4]], [[fb, fb, fb], [fb, fb, fb], [fa, fa, fa], [fa, fa, fa]]);
        }
        if (LIP[t]) {
          const o = 0.012, hgt = Math.min(0.5, top - low);
          quad(get(`l:${t}`), [[ax + dx * o, top - hgt, az + dy * o], [bx + dx * o, top - hgt, bz + dy * o], [bx + dx * o, top + 0.002, bz + dy * o], [ax + dx * o, top + 0.002, az + dy * o]], n,
            [[u(ax, az), 1 - hgt / 0.5], [u(bx, bz), 1 - hgt / 0.5], [u(bx, bz), 1], [u(ax, az), 1]], [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]]);
        }
      });
    }

    for (const [k, a] of acc) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(a.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(a.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(a.col, 3));
      const [w, name] = k.split(':');
      const map = w === 't' ? topTexture(name as Terrain) : w === 's' ? sideTexture(name as SideKind) : lipTexture(name as Terrain);
      const mat = new THREE.MeshLambertMaterial({ map, vertexColors: true, ...(w === 'l' ? { alphaTest: 0.5 } : {}) });
      const mesh = new THREE.Mesh(g, mat);
      mesh.receiveShadow = true;
      mesh.castShadow = w !== 'l';
      this.group.add(mesh);
      this.owned.push(g);
    }
    for (const [k, mat] of [['w', this.water], ['l', this.lava]] as const) {
      const L = liq[k];
      if (!L.pos.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(L.pos, 3));
      g.setAttribute('tuv', new THREE.Float32BufferAttribute(L.uv, 3));
      g.setAttribute('edge', new THREE.Float32BufferAttribute(L.edge, 4));
      const mesh = new THREE.Mesh(g, mat);
      mesh.renderOrder = 1;
      this.group.add(mesh);
      this.owned.push(g);
    }
  }
}

function liquid(lava: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: !lava,
    depthWrite: true,
    uniforms: { t: { value: 0 }, light: { value: new THREE.Color(1, 1, 1) }, shallow: { value: new THREE.Color('#5fb0b8') }, deep: { value: new THREE.Color('#1d4a78') }, foam: { value: new THREE.Color('#e9fbff') }, rain: { value: 0 } },
    vertexShader: `attribute vec3 tuv; attribute vec4 edge; varying vec3 vT; varying vec4 vE; varying vec3 vW;
      void main() { vT = tuv; vE = edge; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vT; varying vec4 vE; varying vec3 vW; uniform float t, rain; uniform vec3 light, shallow, deep, foam;
      float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 p = floor(vW.xz * 20.0) / 20.0;
        ${lava ? `
        float v = n(p * 2.2 + vec2(t * 0.12, t * 0.07)) * 0.6 + n(p * 5.0 - vec2(t * 0.1, 0.0)) * 0.4;
        float crust = smoothstep(0.52, 0.62, v);
        vec3 c = mix(vec3(2.6, 1.0, 0.16), vec3(0.34, 0.06, 0.03), crust);
        c += vec3(1.6, 0.9, 0.2) * smoothstep(0.36, 0.28, v);
        gl_FragColor = vec4(c, 1.0);` : `
        float a = n(p * vec2(1.6, 3.4) + vec2(t * 0.35, t * 0.18)), b = n(p * vec2(2.8, 5.2) - vec2(t * 0.28, t * -0.12));
        float w = a * 0.6 + b * 0.4;
        vec3 c = mix(shallow, deep, vT.z);
        c = mix(c * 0.86, c * 1.22, step(0.5, w));
        float d = 1.0;
        vec2 q = floor(vT.xy * 20.0 + 0.5) / 20.0;
        if (vE.x > 0.5) d = min(d, 1.0 - q.y); if (vE.y > 0.5) d = min(d, 1.0 - q.x);
        if (vE.z > 0.5) d = min(d, q.y); if (vE.w > 0.5) d = min(d, q.x);
        float edge = 0.09 + 0.06 * sin(t * 1.4 + (vW.x + vW.z) * 2.0) + (a - 0.5) * 0.12;
        float f = step(d, edge);
        float glint = step(0.79, w) * 0.8;
        if (rain > 0.0) { vec2 g = floor(vW.xz * 3.0); float k = h(g + floor(t * 2.2 + h(g) * 7.0)); vec2 l = fract(vW.xz * 3.0) - 0.5; float r = fract(t * 2.2 + h(g) * 7.0); if (k > 0.72 && abs(length(l) - r * 0.45) < 0.07) glint = max(glint, 0.5 * (1.0 - r)); }
        c = mix(c, foam, max(f * 0.85, glint * 0.6));
        gl_FragColor = vec4(c * light, mix(0.72, 0.93, max(vT.z, f)));`}
      }`,
  });
}
export { hash2 };

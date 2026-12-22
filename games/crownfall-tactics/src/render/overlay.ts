import * as THREE from 'three';
import { DX, DY, type BattleMap, type Dir } from '../sim/types';
import { floorY } from './terrain';

export type Layer = 'danger' | 'move' | 'range' | 'aim' | 'goal';
const COLOR: Record<Layer, [string, number]> = { danger: ['#c23a5a', 0.16], move: ['#3f9cff', 0.44], range: ['#ffc04a', 0.22], aim: ['#ff5a3c', 0.46], goal: ['#ffe68a', 0.3] };

/** Tile highlights, the cursor, the path and the facing arrows. */
export class Overlay {
  group = new THREE.Group();
  private layers = new Map<Layer, THREE.Mesh>();
  private cursor: THREE.Group;
  private path: THREE.InstancedMesh;
  private arrows: THREE.Mesh[] = [];
  private t = 0;
  cursorAt: { x: number; y: number } | null = null;
  private map: BattleMap | null = null;

  constructor() {
    for (const k of Object.keys(COLOR) as Layer[]) {
      const [c, a] = COLOR[k];
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        uniforms: { c: { value: new THREE.Color(c) }, a: { value: a }, t: { value: 0 } },
        vertexShader: 'attribute vec2 tuv; attribute vec4 edge; varying vec2 vT; varying vec4 vE; varying vec3 vW; void main() { vT = tuv; vE = edge; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform vec3 c; uniform float a, t; varying vec2 vT; varying vec4 vE; varying vec3 vW;
          void main() {
            float d = 1.0;
            if (vE.x > 0.5) d = min(d, 1.0 - vT.y); if (vE.y > 0.5) d = min(d, 1.0 - vT.x); if (vE.z > 0.5) d = min(d, vT.y); if (vE.w > 0.5) d = min(d, vT.x);
            float inner = min(min(vT.x, 1.0 - vT.x), min(vT.y, 1.0 - vT.y));
            float k = a * (0.85 + 0.15 * sin(t * 3.0 - (vW.x + vW.z) * 0.9));
            vec3 col = c * 1.15;
            if (inner < 0.045) k += 0.16;
            if (d < 0.085) { k = 0.95; col = c * 1.7 + 0.12; }
            gl_FragColor = vec4(col, k);
          }`,
      });
      const m = new THREE.Mesh(new THREE.BufferGeometry(), mat);
      m.renderOrder = 3; m.visible = false; m.frustumCulled = false;
      this.layers.set(k, m);
      this.group.add(m);
    }
    const line = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.2), depthWrite: false, transparent: true });
    this.cursor = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.06), line), b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.28), line);
      a.position.set(0.36, 0, 0.47); b.position.set(0.47, 0, 0.36);
      g.add(a, b); g.rotation.y = (i * Math.PI) / 2;
      this.cursor.add(g);
    }
    this.cursor.visible = false;
    this.cursor.traverse((o) => { o.renderOrder = 4; });
    this.path = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.05, 0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.8, 2.2), transparent: true, depthWrite: false }), 40);
    this.path.count = 0; this.path.renderOrder = 4; this.path.frustumCulled = false;
    const shape = new THREE.Shape([new THREE.Vector2(-0.2, 0), new THREE.Vector2(0, 0.26), new THREE.Vector2(0.2, 0), new THREE.Vector2(0.075, 0), new THREE.Vector2(0.075, -0.16), new THREE.Vector2(-0.075, -0.16), new THREE.Vector2(-0.075, 0)]);
    for (let d = 0; d < 4; d++) {
      const g = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false });
      g.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true }));
      m.rotation.y = [0, -Math.PI / 2, Math.PI, Math.PI / 2][d];
      m.visible = false; m.renderOrder = 5;
      this.arrows.push(m);
      this.group.add(m);
    }
    this.group.add(this.cursor, this.path);
  }

  setMap(m: BattleMap): void { this.map = m; this.clear(); }
  clear(): void { this.cursorAt = null; for (const k of this.layers.keys()) this.set(k, null); this.setPath([]); this.facing(null); }

  set(k: Layer, tiles: { x: number; y: number }[] | null): void {
    const mesh = this.layers.get(k)!;
    const m = this.map;
    if (!tiles?.length || !m) { mesh.visible = false; return; }
    const on = new Set(tiles.map((t) => t.y * m.w + t.x));
    const pos: number[] = [], uv: number[] = [], edge: number[] = [];
    const lift = { danger: 0.02, goal: 0.024, move: 0.028, range: 0.032, aim: 0.04 }[k];
    for (const t of tiles) {
      const y = floorY(m, t.x, t.y) + lift + (m.terr[t.y * m.w + t.x] === 'water' ? 0.1 : 0);
      const same = (dx: number, dy: number) => { const nx = t.x + dx, ny = t.y + dy; return nx >= 0 && ny >= 0 && nx < m.w && ny < m.h && on.has(ny * m.w + nx) && m.height[ny * m.w + nx] === m.height[t.y * m.w + t.x]; };
      const e = [same(0, 1) ? 0 : 1, same(1, 0) ? 0 : 1, same(0, -1) ? 0 : 1, same(-1, 0) ? 0 : 1];
      const P = [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]], U = [[0, 1], [1, 1], [1, 0], [0, 0]];
      for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(t.x + P[i][0], y, t.y + P[i][1]); uv.push(...U[i]); edge.push(...e); }
    }
    mesh.geometry.dispose();
    const g = (mesh.geometry = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('tuv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 4));
    mesh.visible = true;
  }

  setPath(p: { x: number; y: number }[]): void {
    const m = this.map;
    this.path.count = 0;
    if (!m || p.length < 2) return;
    const mt = new THREE.Matrix4();
    let n = 0;
    for (let i = 0; i < p.length - 1 && n < 38; i++) for (const f of i === 0 ? [0.66, 1] : [0.33, 0.66, 1]) {
      const a = p[i], b = p[i + 1];
      const s = i === p.length - 2 && f === 1 ? 1.9 : 1;
      mt.makeScale(s, 1, s).setPosition(a.x + (b.x - a.x) * f, floorY(m, f > 0.5 ? b.x : a.x, f > 0.5 ? b.y : a.y) + 0.06, a.y + (b.y - a.y) * f);
      this.path.setMatrixAt(n++, mt);
    }
    this.path.count = n;
    this.path.instanceMatrix.needsUpdate = true;
  }

  facing(at: { x: number; y: number } | null, on: Dir = 0): void {
    this.arrows.forEach((a, d) => {
      a.visible = !!at;
      if (!at || !this.map) return;
      a.position.set(at.x + DX[d] * 0.78, floorY(this.map, at.x, at.y) + 0.35, at.y + DY[d] * 0.78);
      const m = a.material as THREE.MeshBasicMaterial;
      m.color.set(d === on ? '#ffd56a' : '#7d8aa8').multiplyScalar(d === on ? 1.8 : 0.9);
      a.scale.setScalar(d === on ? 1.25 : 0.95);
    });
  }

  update(dt: number): void {
    this.t += dt;
    for (const m of this.layers.values()) (m.material as THREE.ShaderMaterial).uniforms.t.value = this.t;
    this.cursor.visible = !!this.cursorAt && !!this.map;
    if (this.cursorAt && this.map) {
      this.cursor.position.set(this.cursorAt.x, floorY(this.map, this.cursorAt.x, this.cursorAt.y) + 0.07, this.cursorAt.y);
      this.cursor.scale.setScalar(1 + Math.sin(this.t * 5) * 0.035);
    }
  }
}

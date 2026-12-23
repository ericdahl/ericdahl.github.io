import * as THREE from 'three';
import type { Glow } from './props';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;

interface Emit { n: number; at: THREE.Vector3; box?: [number, number, number]; vel?: [number, number, number]; spray?: number; g?: number; life?: number; size?: number; colors: string[]; solid?: boolean; drag?: number; grow?: number; bright?: number }

class Bits {
  mesh: THREE.InstancedMesh;
  private p: Float32Array; private v: Float32Array; private s: Float32Array; private c: Float32Array;
  private head = 0;
  private m = new THREE.Matrix4();
  private col = new THREE.Color();
  constructor(private cap: number, add: boolean) {
    const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: !add, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, cap);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = add ? 6 : 2;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.p = new Float32Array(cap * 3); this.v = new Float32Array(cap * 3); this.s = new Float32Array(cap * 6); this.c = new Float32Array(cap * 3);
    const z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < cap; i++) this.mesh.setMatrixAt(i, z);
  }
  emit(e: Emit): void {
    const [bx, by, bz] = e.box ?? [0.1, 0.1, 0.1], [vx, vy, vz] = e.vel ?? [0, 0, 0], sp = e.spray ?? 0;
    for (let k = 0; k < e.n; k++) {
      const i = (this.head = (this.head + 1) % this.cap);
      this.p.set([e.at.x + rnd(bx), e.at.y + rnd(by), e.at.z + rnd(bz)], i * 3);
      this.v.set([vx + rnd(sp), vy + rnd(sp), vz + rnd(sp)], i * 3);
      const life = (e.life ?? 0.6) * (0.7 + Math.random() * 0.6);
      this.s.set([life, life, (e.size ?? 0.08) * (0.7 + Math.random() * 0.6), e.g ?? 0, e.drag ?? 0, e.grow ?? 0], i * 6);
      this.col.set(e.colors[Math.floor(Math.random() * e.colors.length)]).multiplyScalar(e.bright ?? 1);
      this.c.set([this.col.r, this.col.g, this.col.b], i * 3);
    }
  }
  update(dt: number): void {
    const { p, v, s, c } = this;
    for (let i = 0; i < this.cap; i++) {
      const k = i * 6;
      if (s[k] <= 0) continue;
      s[k] -= dt;
      const j = i * 3;
      if (s[k] <= 0) { this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); continue; }
      const d = Math.exp(-s[k + 4] * dt);
      v[j] *= d; v[j + 1] = v[j + 1] * d - s[k + 3] * dt; v[j + 2] *= d;
      p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
      const f = s[k] / s[k + 1];
      const z = s[k + 2] * (s[k + 5] ? 1 + (1 - f) * s[k + 5] : 1) * Math.min(1, f * 2.2);
      this.m.makeScale(z, z, z).setPosition(p[j], p[j + 1], p[j + 2]);
      this.mesh.setMatrixAt(i, this.m);
      this.col.setRGB(c[j], c[j + 1], c[j + 2]);
      this.mesh.setColorAt(i, this.col);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

interface Live { o: THREE.Object3D; t: number; len: number; step: (k: number, o: THREE.Object3D, dt: number) => void; end?: () => void }
export type Weather = 'none' | 'rain' | 'snow' | 'embers' | 'motes' | 'leaves' | 'flies' | 'ash';

const FIRE = ['#ffe27a', '#ffb03a', '#ff7a24', '#e2452a'], ICE = ['#ffffff', '#cfeeff', '#8fd0f5', '#5fa8e0'], BOLT = ['#ffffff', '#fff3a0', '#ffd84a'], LIGHT = ['#ffffff', '#fff2c4', '#ffd98a'];
const DARK = ['#3a1c55', '#6a2f8f', '#a35bd5', '#d59aff'], GREEN = ['#d9ffd0', '#9cf08a', '#5fd07a'], DUST = ['#a89a82', '#8a7a64', '#c4b698'], STONE = ['#8a8790', '#6f6c76', '#a5a2ab'];

/** Particles and short-lived shapes. Every ability names one of these. */
export class Fx {
  group = new THREE.Group();
  private add = new Bits(1100, true);
  private solid = new Bits(700, false);
  private live: Live[] = [];
  private timers: { t: number; f: () => void }[] = [];
  private light = new THREE.PointLight('#ffffff', 0, 9, 1.5);
  weather: Weather = 'none';
  glows: Glow[] = [];
  bounds = { w: 14, h: 14 };
  shake: (n: number) => void = () => {};
  flash: (n: number) => void = () => {};
  /** Bends the picture outward from a spot, like heat off a blow. */
  ripple: (at: THREE.Vector3, n: number) => void = () => {};
  /** How high the ground stands at a spot, for rain to land on. */
  ground: (x: number, y: number) => number | null = () => null;
  private acc = 0;

  constructor() { this.group.add(this.add.mesh, this.solid.mesh, this.light); }

  later(t: number, f: () => void): void { this.timers.push({ t, f }); }
  private emit(e: Emit): void { (e.solid ? this.solid : this.add).emit(e); }
  private glow(at: THREE.Vector3, color: string, power: number, len: number): void {
    this.light.color.set(color); this.light.position.copy(at).y += 0.8;
    this.run(new THREE.Object3D(), len, (k) => { this.light.intensity = power * (1 - k) * (1 - k); });
  }
  private run(o: THREE.Object3D, len: number, step: Live['step'], end?: () => void): void { this.group.add(o); this.live.push({ o, t: 0, len, step, end }); step(0, o, 0); }
  private basic(color: string, bright = 1.6, op = 1): THREE.MeshBasicMaterial { return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(bright), transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); }

  private ring(at: THREE.Vector3, color: string, r: number, len = 0.5, tube = 0.06): void {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, tube, 4, 28), this.basic(color));
    m.rotation.x = Math.PI / 2; m.position.copy(at).y += 0.12;
    this.run(m, len, (k) => { const s = 0.15 + r * (1 - (1 - k) * (1 - k)); m.scale.set(s, s, 1); m.material.opacity = 1 - k; });
  }
  private arc(at: THREE.Vector3, yaw: number, color: string, r = 0.75, tilt = 0.5, sweep = 2.4, len = 0.22): void {
    const g = new THREE.RingGeometry(r * 0.55, r, 18, 1, -sweep / 2, sweep);
    const m = new THREE.Mesh(g, this.basic(color, 2));
    const p = new THREE.Group();
    m.rotation.x = -Math.PI / 2 + tilt; m.rotation.z = Math.PI / 2;
    p.add(m); p.position.copy(at); p.position.y += 0.62; p.rotation.y = yaw + Math.PI;
    this.run(p, len, (k) => { p.rotation.y = yaw + Math.PI + 0.9 - k * 1.8; m.material.opacity = 1 - k * k; });
  }
  /** Something flies from a to b; resolves on arrival. */
  private fly(a: THREE.Vector3, b: THREE.Vector3, o: THREE.Object3D, speed: number, arc: number, trail: Partial<Emit> | null, end: () => void): number {
    const len = Math.max(0.12, a.distanceTo(b) / speed);
    const last = a.clone();
    this.run(o, len, (k) => {
      const p = a.clone().lerp(b, k); p.y += Math.sin(k * Math.PI) * arc;
      o.position.copy(p);
      if (p.distanceTo(last) > 0.001) o.lookAt(p.clone().add(p.clone().sub(last)));
      if (trail && k > 0) this.emit({ n: 1, at: p, box: [0.02, 0.02, 0.02], life: 0.3, size: 0.06, colors: ['#ffffff'], ...trail } as Emit);
      last.copy(p);
    }, end);
    return len;
  }
  private bolt(at: THREE.Vector3, big: number): void {
    const g = new THREE.Group();
    let p = V(at.x + rnd(0.5), at.y + 7, at.z + rnd(0.5));
    const n = 9;
    for (let i = 1; i <= n; i++) {
      const q = i === n ? at.clone() : V(at.x + rnd(0.45), at.y + 7 * (1 - i / n), at.z + rnd(0.45));
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.07 * big, 0.07 * big, p.distanceTo(q)), this.basic('#fff6b0', 2.6));
      seg.position.copy(p).lerp(q, 0.5); seg.lookAt(q); g.add(seg); p = q;
    }
    this.run(g, 0.26, (k) => g.children.forEach((c) => { ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = k < 0.15 || (k > 0.3 && k < 0.7) ? 1 - k : 0.12; }));
    this.emit({ n: 14 * big, at, box: [0.2, 0.05, 0.2], vel: [0, 1.6, 0], spray: 2.2, g: 7, life: 0.45, size: 0.07, colors: BOLT, bright: 1.5 });
  }
  private spikes(at: THREE.Vector3, h: number): void {
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.1 + Math.random() * 0.06, h * (0.6 + Math.random() * 0.5), 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(ICE[1 + (i % 3)]).multiplyScalar(1.1), transparent: true, opacity: 0.92 }));
      const x = at.x + rnd(0.3), z = at.z + rnd(0.3), hh = h * 0.4;
      m.rotation.set(rnd(0.3), 0, rnd(0.3));
      this.run(m, 0.8, (k) => { const u = k < 0.15 ? k / 0.15 : 1; m.position.set(x, at.y - hh + u * hh * 1.9, z); (m.material as THREE.MeshBasicMaterial).opacity = k > 0.7 ? (1 - k) / 0.3 : 0.92; });
    }
  }
  private sigil(at: THREE.Vector3, color: string, len: number): void {
    const g = new THREE.Group();
    for (const [r, s] of [[0.62, 4], [0.5, 3], [0.56, 32]] as const) { const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.93, r, s), this.basic(color, 1.3)); m.rotation.x = -Math.PI / 2; g.add(m); }
    g.position.copy(at); g.position.y += 0.06;
    this.run(g, len, (k) => { g.children[0].rotation.z = k * 3; g.children[1].rotation.z = -k * 3; const o = Math.min(1, k * 6) * Math.min(1, (1 - k) * 5); g.children.forEach((c) => { ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = o; }); });
  }
  /** Shown under someone while they charge. */
  chargeAura(at: THREE.Vector3, color: string): void { this.emit({ n: 1, at: at.clone().add(V(rnd(0.35), 0.05, rnd(0.35))), box: [0.05, 0.02, 0.05], vel: [0, 0.9, 0], life: 0.8, size: 0.05, colors: [color, '#ffffff'] }); }
  spell(at: THREE.Vector3, color: string, len: number): void { this.sigil(at, color, len); }

  hit(at: THREE.Vector3, crit = false): void {
    const p = at.clone().add(V(0, 0.65, 0));
    this.emit({ n: crit ? 22 : 11, at: p, spray: crit ? 3.4 : 2.4, vel: [0, 0.8, 0], g: 6, life: 0.32, size: crit ? 0.1 : 0.075, colors: ['#ffffff', '#ffe9a8', '#ffc04a'], bright: 1.6 });
    if (crit) { this.shake(0.7); this.ripple(p, 0.7); this.ring(at, '#ffe9a8', 0.9, 0.35); }
  }
  /** Whatever a foot throws up from the ground it lands on. */
  step(at: THREE.Vector3, kind: string): void {
    if (kind === '_wet') this.emit({ n: 7, at: at.clone().add(V(0, 0.06, 0)), box: [0.14, 0.02, 0.14], vel: [0, 1.5, 0], spray: 0.7, g: 8, life: 0.4, size: 0.055, colors: ['#ffffff', '#bfe4ff', '#7fc0e8'], solid: true });
    else if (kind === '_snow') this.emit({ n: 4, at: at.clone().add(V(0, 0.05, 0)), box: [0.12, 0.02, 0.12], vel: [0, 0.7, 0], spray: 0.5, g: 3, life: 0.45, size: 0.06, colors: ['#ffffff', '#dfe8f4'], solid: true });
    else if (!kind) this.emit({ n: 2, at: at.clone().add(V(0, 0.04, 0)), box: [0.1, 0.01, 0.1], vel: [0, 0.3, 0], spray: 0.25, life: 0.4, size: 0.06, colors: DUST, solid: true, drag: 2, grow: 0.6 });
  }
  puff(at: THREE.Vector3, n = 7): void { this.emit({ n, at: at.clone().add(V(0, 0.06, 0)), box: [0.2, 0.03, 0.2], vel: [0, 0.35, 0], spray: 0.5, life: 0.5, size: 0.1, colors: DUST, solid: true, drag: 2, grow: 0.7 }); }
  soul(at: THREE.Vector3): void { this.emit({ n: 26, at: at.clone().add(V(0, 0.2, 0)), box: [0.25, 0.1, 0.25], vel: [0, 1.4, 0], spray: 0.35, life: 1.4, size: 0.07, colors: LIGHT, drag: 0.4 }); }
  coins(at: THREE.Vector3): void { this.emit({ n: 12, at: at.clone().add(V(0, 0.7, 0)), vel: [0, 2.4, 0], spray: 1, g: 8, life: 0.7, size: 0.075, colors: ['#ffd56a', '#e8a93a', '#fff0b0'], solid: true }); }

  /** Play the effect for an ability. Returns seconds until it lands. */
  play(id: string, from: THREE.Vector3, to: THREE.Vector3, area: THREE.Vector3[]): number {
    const yaw = Math.atan2(to.x - from.x, to.z - from.z);
    const mid = to.clone().add(V(0, 0.6, 0)), hand = from.clone().add(V(Math.sin(yaw) * 0.25, 0.75, Math.cos(yaw) * 0.25));
    const all = area.length ? area : [to];
    const each = (f: (p: THREE.Vector3, i: number) => void, gap = 0.05) => all.forEach((p, i) => this.later(i * gap, () => f(p, i)));
    const box = (w: number, h: number, l: number, c: string, b = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(b) })); return m; };
    switch (id) {
      case 'slash': this.arc(to, yaw, '#fff4d8', 0.8, 0.6); return 0;
      case 'arc': this.arc(from, yaw, '#fff4d8', 1.65, 0.12, 2.9, 0.3); return 0.04;
      case 'moon': this.arc(from, yaw, '#cfe4ff', 2.4, 0.05, 6.2, 0.5); this.ring(from, '#cfe4ff', 2.6, 0.55); this.glow(from, '#cfe4ff', 22, 0.5); return 0.12;
      case 'pierce': { const m = box(0.05, 0.05, 1.7, '#ffffff', 2); m.position.copy(from).lerp(to, 0.8).y += 0.65; m.lookAt(mid); this.run(m, 0.2, (k) => { m.scale.set(1 - k, 1 - k, 1); }); return 0; }
      case 'bite': for (const s of [-1, 1]) this.arc(to.clone().add(V(0, s * 0.12, 0)), yaw, '#ffe0d0', 0.45, s * 0.9, 1.6, 0.2); return 0;
      case 'whip': { const m = box(0.09, 0.09, 1, '#d9704a'); const L = from.distanceTo(to); this.run(m, 0.3, (k) => { const q = Math.sin(k * Math.PI); m.scale.z = Math.max(0.01, L * q); m.position.copy(from).lerp(to, q / 2).y += 0.45; m.lookAt(mid); }); return 0.14; }
      case 'thud': this.later(0.02, () => { this.ring(to, '#fff0d0', 0.7, 0.28); this.puff(to, 8); this.shake(0.35); }); return 0;
      case 'flurry': for (let i = 0; i < 4; i++) this.later(i * 0.07, () => this.emit({ n: 5, at: mid.clone().add(V(rnd(0.2), rnd(0.2), rnd(0.2))), spray: 2, life: 0.2, size: 0.09, colors: LIGHT, bright: 1.5 })); return 0;
      case 'arrow': return this.fly(hand, mid, box(0.035, 0.035, 0.42, '#e9dcc0'), 15, from.distanceTo(to) * 0.13, { life: 0.18, size: 0.03, colors: ['#ffffff'] }, () => {});
      case 'volley': { let t = 0; each((p) => { for (let i = 0; i < 3; i++) this.later(i * 0.05, () => { const e = p.clone().add(V(rnd(0.3), 0.2, rnd(0.3))); this.fly(e.clone().add(V((from.x - p.x) * 0.2, 6, (from.z - p.z) * 0.2)), e, box(0.035, 0.035, 0.42, '#e9dcc0'), 16, 0, null, () => this.puff(e, 2)); }); }, 0.06); t = 0.45; return t; }
      case 'stone': return this.fly(hand, mid, box(0.13, 0.12, 0.13, '#8a8790'), 11, 0.5, null, () => this.emit({ n: 6, at: mid, spray: 1.4, g: 7, life: 0.4, size: 0.06, colors: STONE, solid: true }));
      case 'coin': return this.fly(hand, mid, box(0.12, 0.12, 0.03, '#ffd56a', 1.6), 12, 0.6, { life: 0.3, size: 0.045, colors: ['#ffd56a'] }, () => this.coins(to));
      case 'fire1': case 'fire2': case 'fire3': {
        const n = +id[4];
        this.glow(to, '#ff8a3a', 14 + n * 10, 0.6 + n * 0.15); this.shake(0.15 * n); if (n > 1) this.ripple(to, 0.35 * n);
        if (n === 3) for (let i = 0; i < 46; i++) this.later(i * 0.012, () => { const q = i * 0.55, r = 1.25 - i * 0.018; this.emit({ n: 2, at: to.clone().add(V(Math.cos(q) * r, 0.1 + i * 0.075, Math.sin(q) * r)), box: [0.06, 0.06, 0.06], vel: [-Math.sin(q) * 1.6, 1.5, Math.cos(q) * 1.6], life: 0.5, size: 0.2, colors: FIRE, bright: 1.4 }); });
        each((p) => { for (let i = 0; i < 3 + n * 2; i++) this.later(i * 0.045, () => this.emit({ n: 5 + n * 2, at: p.clone().add(V(0, 0.1, 0)), box: [0.32, 0.05, 0.32], vel: [0, 2.2 + n * 0.9, 0], spray: 0.6, life: 0.42 + n * 0.08, size: 0.13 + n * 0.02, colors: FIRE, bright: 1.25, drag: 1 })); if (n === 3) this.emit({ n: 5, at: p, vel: [0, 1.6, 0], spray: 0.6, life: 1.2, size: 0.2, colors: ['#3a3038', '#544850'], solid: true, grow: 1 }); });
        return 0.22;
      }
      case 'frost1': case 'frost2': case 'frost3': {
        const n = +id[5];
        this.glow(to, '#8fd0ff', 12 + n * 7, 0.7); if (n === 3) { this.ring(to, '#cfeeff', 2.6, 0.6); this.ripple(to, 0.8); this.later(0.62, () => { for (const p of all) this.emit({ n: 10, at: p.clone().add(V(0, 0.6, 0)), box: [0.25, 0.4, 0.25], vel: [0, 1.2, 0], spray: 2.2, g: 7, life: 0.6, size: 0.09, colors: ICE, solid: true }); }); }
        each((p) => { this.spikes(p, 0.45 + n * 0.32); this.emit({ n: 7 + n * 3, at: p.clone().add(V(0, 0.5, 0)), box: [0.35, 0.4, 0.35], vel: [0, -0.3, 0], spray: 0.6, life: 0.8, size: 0.06, colors: ICE }); });
        return 0.18;
      }
      case 'storm1': case 'storm2': case 'storm3': { const n = +id[5]; this.flash(0.12 * n); if (n > 1) this.ripple(to, 0.35 * n); this.shake(0.3 * n); this.glow(to, '#fff3a0', 24 + n * 10, 0.4); each((p) => { this.bolt(p, 0.8 + n * 0.45); if (n > 1) this.later(0.13, () => this.bolt(p, 0.9)); }, 0.07); return 0.05; }
      case 'light': this.glow(to, '#fff2c4', 30, 0.7); each((p) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 7, 10, 1, true), this.basic('#ffe9a8', 1.1)); m.position.copy(p).y += 3.5; this.run(m, 0.6, (k) => { m.scale.set(1 - k * 0.8, 1, 1 - k * 0.8); m.material.opacity = 0.7 * (1 - k); }); this.emit({ n: 14, at: p.clone().add(V(0, 0.3, 0)), box: [0.25, 0.3, 0.25], vel: [0, 1.6, 0], spray: 0.5, life: 0.7, size: 0.06, colors: LIGHT }); }); return 0.12;
      case 'beam': { const a = from.clone().add(V(0, 1.1, 0)), m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 1), this.basic('#fff2c4', 2)); const L = Math.max(1, a.distanceTo(mid)); this.glow(to, '#fff2c4', 40, 0.8); this.shake(0.8); this.ripple(mid, 1); this.run(m, 0.6, (k) => { const q = Math.min(1, k * 6); m.scale.set(1 - k * 0.7, 1 - k * 0.7, L * q); m.position.copy(a).lerp(mid, q / 2); m.lookAt(mid); m.material.opacity = 1 - k * k; }); each((p) => this.emit({ n: 10, at: p.clone().add(V(0, 0.4, 0)), box: [0.3, 0.3, 0.3], vel: [0, 1, 0], spray: 1.4, life: 0.6, size: 0.08, colors: LIGHT })); return 0.14; }
      case 'dark': case 'darkbig': { const big = id === 'darkbig'; this.glow(to, '#a35bd5', big ? 34 : 18, 0.8); if (big) { this.shake(0.8); this.ripple(to, -1); this.ring(to, '#a35bd5', 3, 0.8, 0.09); } each((p) => { for (let i = 0; i < 12; i++) { const q = Math.random() * 6.28, r = 0.7; this.emit({ n: 1, at: p.clone().add(V(Math.cos(q) * r, 0.2 + Math.random() * 0.8, Math.sin(q) * r)), box: [0, 0, 0], vel: [-Math.cos(q) * 1.4, 0.7, -Math.sin(q) * 1.4], life: 0.6, size: 0.1, colors: DARK, bright: 1.3 }); } }); return 0.24; }
      case 'drain': for (let i = 0; i < 16; i++) this.later(0.1 + i * 0.02, () => this.fly(mid.clone().add(V(rnd(0.2), rnd(0.2), rnd(0.2))), hand, box(0.07, 0.07, 0.07, DARK[2 + (i % 2)], 1.6), 6 + Math.random() * 3, 0.5, null, () => {})); return 0.05;
      case 'heal': case 'heal2': { const big = id === 'heal2'; if (big) this.glow(to, '#9cf08a', 18, 0.8); each((p) => { this.ring(p, '#9cf08a', 0.5, 0.7, 0.05); for (let i = 0; i < (big ? 5 : 3); i++) this.later(i * 0.07, () => this.emit({ n: 5, at: p.clone().add(V(0, 0.1, 0)), box: [0.3, 0.05, 0.3], vel: [0, 1.3, 0], life: 0.85, size: 0.065, colors: GREEN })); }); return 0.16; }
      case 'mp': each((p) => this.emit({ n: 14, at: p.clone().add(V(0, 0.2, 0)), box: [0.3, 0.1, 0.3], vel: [0, 1.2, 0], life: 0.8, size: 0.06, colors: ['#bfe0ff', '#7db6ff', '#5a8aff'] })); return 0.1;
      case 'cleanse': each((p) => { this.ring(p, '#dff7ff', 0.7, 0.5); this.emit({ n: 14, at: p.clone().add(V(0, 0.5, 0)), box: [0.3, 0.4, 0.3], spray: 0.8, life: 0.6, size: 0.05, colors: ['#ffffff', '#dff7ff'] }); }); return 0.1;
      case 'raise': each((p) => { this.glow(p, '#ffe9a8', 26, 1); this.soul(p); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 6, 10, 1, true), this.basic('#ffe9a8', 0.9)); m.position.copy(p).y += 3; this.run(m, 0.9, (k) => { m.material.opacity = 0.55 * Math.sin(k * Math.PI); }); }); return 0.3;
      case 'guard': case 'ward': { const c = id === 'guard' ? '#ffc27a' : '#8fd0ff'; each((p) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.4), wireframe: true, transparent: true })); m.position.copy(p).y += 0.6; this.run(m, 0.6, (k) => { m.scale.setScalar(0.6 + 0.5 * Math.min(1, k * 4)); m.rotation.y = k * 1.5; m.material.opacity = 1 - k; }); }); return 0.08; }
      case 'buff': case 'shout': { const bad = id === 'shout'; if (bad) { this.ring(from, '#ff9a5a', 1.4, 0.4); this.ring(from, '#ff9a5a', 2.1, 0.55); } each((p) => { for (let i = 0; i < 3; i++) this.later(i * 0.09, () => this.emit({ n: 4, at: p.clone().add(V(0, bad ? 1.1 : 0.1, 0)), box: [0.28, 0.02, 0.28], vel: [0, bad ? -1.5 : 1.7, 0], life: 0.5, size: 0.07, colors: bad ? ['#ff9a5a', '#e0503a'] : ['#ffe08a', '#ffc04a'] })); }); return 0.1; }
      case 'time': each((p) => { const g = new THREE.Group(); const r = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 4, 24), this.basic('#ffe08a')); const a = box(0.03, 0.42, 0.03, '#ffe08a', 1.8), b = box(0.03, 0.28, 0.03, '#ffe08a', 1.8); a.geometry.translate(0, 0.21, 0); b.geometry.translate(0, 0.14, 0); g.add(r, a, b); g.position.copy(p).y += 1.5; g.rotation.set(-0.5, Math.PI / 4, 0); this.run(g, 0.75, (k) => { a.rotation.z = -k * 14; b.rotation.z = -k * 5; g.scale.setScalar(0.7 + 0.4 * Math.sin(Math.min(1, k * 3) * 1.57)); r.material.opacity = 1 - k * k; }); }); return 0.18;
      case 'break': this.arc(to, yaw, '#ffb0a0', 0.8, 0.6); this.later(0.05, () => { this.emit({ n: 12, at: mid, vel: [0, 1.4, 0], spray: 1.8, g: 8, life: 0.7, size: 0.09, colors: ['#c3cad6', '#8a90a0', '#e8c35a'], solid: true }); }); return 0;
      case 'wave': { const m = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.07, 4, 16), this.basic('#dff0ff')); return this.fly(from.clone().add(V(0, 0.5, 0)), mid, m, 9, 0, { life: 0.35, size: 0.1, colors: ['#dff0ff', '#a8c8e8'], box: [0.15, 0.15, 0.15] }, () => this.ring(to, '#dff0ff', 0.8, 0.3)); }
      case 'quake': case 'ground': { this.shake(id === 'quake' ? 0.9 : 0.4); if (id === 'quake') this.ripple(to, 1); each((p) => { this.emit({ n: 9, at: p.clone().add(V(0, 0.1, 0)), box: [0.35, 0.02, 0.35], vel: [0, 2.8, 0], spray: 0.9, g: 9, life: 0.7, size: 0.13, colors: STONE, solid: true }); this.puff(p, 4); }); return 0.12; }
      case 'dust': { const f = () => each((p) => this.emit({ n: 14, at: p.clone().add(V(0, 0.4, 0)), box: [0.3, 0.3, 0.3], vel: [0, 0.3, 0], spray: 0.6, life: 0.8, size: 0.15, colors: DUST, solid: true, drag: 2, grow: 0.8 })); if (from.distanceTo(to) > 1.2) return this.fly(hand, mid, box(0.1, 0.1, 0.1, '#a89a82'), 10, 0.6, null, f); f(); return 0.05; }
      case 'land': this.shake(0.7); this.ripple(to, 0.6); this.ring(to, '#fff0d0', 1, 0.35); this.puff(to, 10); this.arc(to, yaw, '#ffffff', 0.7, 1.3, 2, 0.2); return 0;
      case 'song': for (let i = 0; i < 9; i++) this.later(i * 0.06, () => this.emit({ n: 2, at: from.clone().add(V(rnd(0.3), 1.1, rnd(0.3))), vel: [rnd(1.2), 1.2, rnd(1.2)], life: 1.1, size: 0.08, colors: ['#ffd56a', '#8fe0c0', '#ff9ab0', '#9ab8ff'], drag: 0.8 })); this.ring(from, '#ffe08a', 4.5, 0.9, 0.02); return 0.3;
      default: return 0;
    }
  }

  update(dt: number): void {
    for (const t of [...this.timers]) if ((t.t -= dt) <= 0) { this.timers.splice(this.timers.indexOf(t), 1); t.f(); }
    for (const l of [...this.live]) {
      l.t += dt;
      const k = Math.min(1, l.t / l.len);
      l.step(k, l.o, dt);
      if (k >= 1) {
        this.live.splice(this.live.indexOf(l), 1);
        this.group.remove(l.o);
        l.o.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
        l.end?.();
      }
    }
    this.acc += dt;
    while (this.acc > 0.05) { this.acc -= 0.05; this.ambient(); }
    this.add.update(dt); this.solid.update(dt);
  }
  clear(): void { for (const l of this.live) this.group.remove(l.o); this.live = []; this.timers = []; this.light.intensity = 0; }

  private ambient(): void {
    const { w, h } = this.bounds;
    for (const g of this.glows) if (g.flame) this.emit({ n: 1, at: V(g.x, g.y - 0.12, g.z), box: [0.06 * (1 + g.flame), 0.02, 0.06 * (1 + g.flame)], vel: [0, 0.8 + g.flame * 0.4, 0], spray: 0.14, life: 0.5, size: 0.07 + g.flame * 0.03, colors: FIRE, bright: 1.1 });
    const at = (y: number) => V(Math.random() * (w + 2) - 1.5, y, Math.random() * (h + 2) - 1.5);
    switch (this.weather) {
      case 'rain': for (let i = 0; i < 7; i++) { const p = at(8); this.solidLine(p); }
        for (let i = 0; i < 4; i++) { const p = at(0), y = this.ground(p.x, p.z); if (y !== null) { p.y = y + 0.04; this.emit({ n: 2, at: p, box: [0.02, 0, 0.02], vel: [0, 0.9, 0], spray: 0.35, g: 7, life: 0.22, size: 0.035, colors: ['#cfe0f5', '#9fb8dc'], bright: 0.8 }); } } break;
      case 'snow': if (Math.random() < 0.9) this.emit({ n: 2, at: at(7), vel: [0.4, -1.1, 0.2], spray: 0.25, life: 6, size: 0.05, colors: ['#ffffff', '#e4ecf6'], solid: true }); break;
      case 'embers': if (Math.random() < 0.6) this.emit({ n: 1, at: at(0.6), vel: [0.3, 0.9, 0.1], spray: 0.3, life: 4, size: 0.045, colors: ['#ff8a3a', '#ffc04a'], bright: 1.3 }); break;
      case 'ash': if (Math.random() < 0.6) this.emit({ n: 1, at: at(6), vel: [0.3, -0.6, 0.2], spray: 0.2, life: 7, size: 0.045, colors: ['#6d666c', '#948b90', '#ff8a3a'], solid: true }); break;
      case 'motes': if (Math.random() < 0.25) this.emit({ n: 1, at: at(1.5 + Math.random() * 3), vel: [0.15, 0.05, 0.1], spray: 0.12, life: 5, size: 0.03, colors: ['#fff2c4'], bright: 0.8 }); break;
      case 'leaves': if (Math.random() < 0.12) this.emit({ n: 1, at: at(5), vel: [0.9, -0.7, 0.4], spray: 0.3, life: 6, size: 0.075, colors: ['#8aad4f', '#c98a2e', '#d9b84a'], solid: true }); break;
      case 'flies': if (Math.random() < 0.3) this.emit({ n: 1, at: at(0.8 + Math.random() * 1.6), vel: [0, 0.05, 0], spray: 0.25, life: 2.6, size: 0.045, colors: ['#d9f07a', '#a8e06a'], bright: 1.5 }); break;
      default:
    }
  }
  private solidLine(p: THREE.Vector3): void { this.emit({ n: 1, at: p, box: [0, 0, 0], vel: [0.6, -13, 0.4], life: 0.62, size: 0.035, colors: ['#a8c0e0', '#8aa4cc'], bright: 0.9 }); }
}

import * as THREE from 'three';
import type { Game } from '../sim/game';
import { clamp, damp, ease, lerp } from '../sim/util';
import { House3D } from './house3d';
import { roomAt } from '../sim/house';
import { U, WINDOWS, initMats } from './mats';
import { Post } from './post';

export type Quality = 'low' | 'medium' | 'high';
const KEYS: { t: number; sun: number; pow: number; sky: number; gnd: number; amb: number; fog: number }[] = [
  { t: 0, sun: 0x6f86d8, pow: 0.75, sky: 0x4a5a9c, gnd: 0x2b2a4a, amb: 0.85, fog: 0x1c2040 }, { t: 5.4, sun: 0x7d8cd8, pow: 0.75, sky: 0x4f5f9f, gnd: 0x2e2c4c, amb: 0.85, fog: 0x20244a },
  { t: 6.6, sun: 0xffb27a, pow: 1.9, sky: 0xd6bccb, gnd: 0x9a7462, amb: 1.6, fog: 0xc99a8a }, { t: 9, sun: 0xffe2b0, pow: 2.7, sky: 0xf2f4f2, gnd: 0xd9bb98, amb: 2.15, fog: 0xe6d9c2 },
  { t: 14, sun: 0xffecc8, pow: 2.8, sky: 0xf4f6f4, gnd: 0xdcc09e, amb: 2.2, fog: 0xe8dfcc }, { t: 18, sun: 0xffbe7c, pow: 2.5, sky: 0xf0d6c4, gnd: 0xbd8a68, amb: 1.8, fog: 0xe0ac84 },
  { t: 20, sun: 0xf08a6a, pow: 1.5, sky: 0x9a83ad, gnd: 0x5f4652, amb: 1.1, fog: 0x8a6680 }, { t: 21.2, sun: 0x6f86d8, pow: 0.75, sky: 0x4a5a9c, gnd: 0x2b2a4a, amb: 0.85, fog: 0x1c2040 }, { t: 24, sun: 0x6f86d8, pow: 0.75, sky: 0x4a5a9c, gnd: 0x2b2a4a, amb: 0.85, fog: 0x1c2040 },
];
const A = new THREE.Color(), B = new THREE.Color(), A3 = new THREE.Vector3();

/** The picture as a whole: house, light, lens and camera. */
export class Stage {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(58, 1, 0.3, 520); house!: House3D;
  sun = new THREE.DirectionalLight(0xffffff, 2); hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); lamps: THREE.PointLight[] = [];
  post: Post; w = 1; h = 1; q: Quality = 'high'; shake = 0; time = 0; focus = 12;
  // where the camera sits around Alex
  yaw = 0.6; pitch = 0.42; far = 9; private seen = 9; look = new THREE.Vector3(); private drop = 0; private chat = new THREE.Vector3(); calm = false;
  constructor(public r: THREE.WebGLRenderer) {
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    initMats(); this.scene.add(this.sun, this.sun.target, this.hemi); this.sun.castShadow = true; const c = this.sun.shadow.camera; c.left = c.bottom = -46; c.right = c.top = 46; c.near = 10; c.far = 260; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.12; this.sun.shadow.mapSize.set(2048, 2048);
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffffff, 0, 60, 1.4); this.lamps.push(l); this.scene.add(l); }
    this.scene.fog = new THREE.Fog(0xe6d9c2, 90, 420); this.post = new Post(r);
  }
  enter(g: Game): void {
    if (this.house) return; this.house = new House3D(g.h); this.scene.add(this.house.group);
    g.h.windows.slice(0, WINDOWS).forEach((w, i) => { const r = roomAt(w.x + w.nx * 9, w.z + w.nz * 9); U.winA.value[i].set(w.x, w.z, w.w / 2, w.y); U.winB.value[i].set(w.nx, w.nz, w.h, 0); U.winR.value[i].set(r.x0, r.z0, r.x1, r.z1); });
  }
  quality(q: Quality): void { this.q = q; U.fine.value = q === 'high' ? 1 : 0; const s = q === 'high' ? 2048 : 1024; this.sun.castShadow = q !== 'low'; if (this.sun.shadow.mapSize.x !== s) { this.sun.shadow.mapSize.set(s, s); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } this.house?.group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && 'needsUpdate' in m) m.needsUpdate = true; }); }
  resize(w: number, h: number, dpr: number): void { this.w = w; this.h = h; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = w < h ? 72 : 58; this.camera.updateProjectionMatrix(); this.post.resize(Math.round(w * dpr), Math.round(h * dpr)); }

  light(g: Game, dt: number): void {
    const t = g.s.time; let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++; const a = KEYS[i], b = KEYS[i + 1], k = ease((t - a.t) / (b.t - a.t));
    const mix = (x: number, y: number) => A.setHex(x).lerp(B.setHex(y), k); this.sun.color.copy(mix(a.sun, b.sun)); this.sun.intensity = lerp(a.pow, b.pow, k); this.hemi.color.copy(mix(a.sky, b.sky)); this.hemi.groundColor.copy(mix(a.gnd, b.gnd)); this.hemi.intensity = lerp(a.amb, b.amb, k); (this.scene.fog as THREE.Fog).color.copy(mix(a.fog, b.fog)); this.scene.background = (this.scene.fog as THREE.Fog).color;
    const day = g.daylight; if (g.room.id === 'laundry') { this.sun.intensity *= 0.7; this.hemi.intensity *= 0.85; }
    // Most of the daylight comes in at the windows and lies where it falls; by night they let in a little moon
    U.sunny.value.copy(this.sun.color).multiplyScalar(day > 0.02 ? this.sun.intensity * 0.43 * (0.35 + 0.65 * day) : 0.32); U.lean.value = day > 0.02 ? clamp((12.5 - t) / 7, -1, 1) * 0.55 : 0.18; this.sun.intensity *= lerp(1, 0.62, day);
    U.rim.value.copy(this.sun.color).multiplyScalar(0.45 + 0.35 * day); U.glow.value = lerp(1.7, 0.95, day);
    const ang = ((t - 6) / 15) * Math.PI, dir = day > 0.02 ? new THREE.Vector3(Math.cos(ang) * 0.75, 0.95 + Math.sin(ang) * 0.35, 0.5) : new THREE.Vector3(-0.45, 1.1, 0.4); dir.normalize();
    const p = g.p, tx = Math.round(p.x / 2) * 2, tz = Math.round(p.z / 2) * 2; this.sun.target.position.set(tx, p.y * 0.5, tz); this.sun.position.copy(this.sun.target.position).addScaledVector(dir, 130);
    this.house.day.value = day; this.house.sun.value.copy(this.sun.color); (this.house.water.material as THREE.ShaderMaterial).uniforms.lit.value = lerp(0.42, 1, day);
    // The nearest lamps get the real lights
    const L: { x: number; y: number; z: number; c: number; r: number; p: number }[] = []; const dark = 1 - day;
    for (const l of g.h.lamps) if (dark > 0.05 || !l.night) L.push({ ...l, c: l.col, p: l.power * 260 * (l.night ? dark : 0.7) });
    for (const q of g.s.built) if (q.id === 'lamp') L.push({ x: q.x, y: q.y + 2.8, z: q.z, c: 0xffc062, r: 26, p: 40 * (0.35 + dark) }); else if (q.id === 'stand' && g.s.step >= 22) L.push({ x: q.x, y: q.y + 6, z: q.z, c: 0xfff0b0, r: 70, p: 30 + (g.hold ? g.hold.charge * 1.8 : g.s.step > 23 ? 150 * (0.3 + dark) : 20) });
    if (g.has('lantern')) L.push({ x: p.x + Math.sin(p.yaw) * 0.8, y: p.y + 2.2, z: p.z + Math.cos(p.yaw) * 0.8, c: 0xffcf7a, r: 24, p: 26 * dark });
    else if (dark > 0.1) L.push({ x: p.x, y: p.y + 4, z: p.z, c: 0xaab8ff, r: 16, p: 7 * dark });
    if (dark > 0.2 && g.gus.st !== 'off') L.push({ x: g.gus.x + Math.sin(g.gus.yaw) * 9, y: 2.4, z: g.gus.z + Math.cos(g.gus.yaw) * 9, c: 0xaef7dd, r: 24, p: 16 * dark });
    L.sort((x, y) => Math.hypot(x.x - p.x, x.z - p.z) - x.r - Math.hypot(y.x - p.x, y.z - p.z) + y.r);
    this.lamps.forEach((l, n) => { const q = L[n]; if (!q || (this.q === 'low' && n > 1)) { l.intensity = 0; return; } l.position.set(q.x, q.y, q.z); l.color.setHex(q.c); l.distance = q.r; l.intensity = q.p; }); void dt;
  }

  /** Follow Alex, and come closer when something is in the way. */
  follow(g: Game, dt: number, snap = false): void {
    const p = g.p; this.pitch = clamp(this.pitch, -0.12, 1.35); this.far = clamp(this.far, 5, 26); const ride = g.gus.ride || g.duck.on ? 1.7 : 1;
    this.drop = snap ? p.y : damp(this.drop, p.y, p.grounded ? 9 : 5, dt); if (Math.abs(this.drop - p.y) > 6) this.drop = p.y + Math.sign(this.drop - p.y) * 6;
    const f = g.talk ? g.friend(g.talk.who) : null, near = f && Math.hypot(f.x - p.x, f.z - p.z) < 16; A3.set(near ? (f.x - p.x) * 0.45 : 0, near ? Math.max(-2, Math.min(3, f.y - p.y)) * 0.4 : 0, near ? (f.z - p.z) * 0.45 : 0); this.chat.lerp(A3, snap ? 1 : 1 - Math.exp(-3.5 * dt)); // while somebody talks, both of them are in the picture
    const head = new THREE.Vector3(p.x + this.chat.x, this.drop + 1.7 + this.chat.y, p.z + this.chat.z), c = Math.cos(this.pitch), dir = new THREE.Vector3(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c);
    const want = this.far * ride * (near ? 0.86 : 1); let d = 0.8; for (; d < want; d += 0.35) { const x = head.x + dir.x * d, y = head.y + dir.y * d, z = head.z + dir.z * d; if (y < g.w.floor(x, z) + 0.4 || y > 60 || g.w.inside(x, y, z, 0.35) || x < 0.6 || z < 0.6 || x > 339.4 || z > 289.4) break; }
    d = Math.max(1.4, Math.min(d - 0.3, want)); this.seen = snap || d < this.seen ? d : damp(this.seen, d, 3.5, dt);
    this.look.copy(head); this.camera.position.copy(head).addScaledVector(dir, this.seen); if (this.calm) this.shake = 0; if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 1.6); const s = this.shake * this.shake * 0.7; this.camera.position.x += Math.sin(this.time * 61) * s; this.camera.position.y += Math.sin(this.time * 73) * s; }
    this.camera.lookAt(head.x, head.y + 0.5 + this.seen * 0.05, head.z); this.focus = this.seen; this.camera.updateMatrixWorld();
  }
  render(): void { U.time.value = this.time; if (this.q === 'high') this.post.render(this.scene, this.camera, this.focus); else { this.r.setRenderTarget(null); this.r.render(this.scene, this.camera); } }
  project(x: number, y: number, z: number): { x: number; y: number; behind: boolean } { const v = new THREE.Vector3(x, y, z).project(this.camera); return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h, behind: v.z > 1 }; }
}

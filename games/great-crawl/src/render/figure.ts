import * as THREE from 'three';
import { Geo } from './geo';
import { furry, plush } from './mats';
import { clamp, damp, lerp } from '../sim/util';
import type { Outfit } from '../sim/data';
import type { Pose } from '../sim/game';

export const mesh = (f: (g: Geo) => void, mat: THREE.Material, parent?: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Mesh => { const g = new Geo(); f(g); const m = new THREE.Mesh(g.make(), mat); m.castShadow = true; m.receiveShadow = true; m.position.set(x, y, z); parent?.add(m); return m; };
export const node = (parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const DARK = 0x2a1f1c;

/** hipY, lean, tilt, headX, headY, headZ, then arm L (swing, out, elbow), arm R, leg L (swing, out, knee), leg R */
type Joints = number[];
const STAND: Joints = [0.74, 0, 0, 0, 0, 0, 0, 0.25, -0.2, 0, 0.25, -0.2, 0, 0.08, 0.05, 0, 0.08, 0.05];
const SIT: Joints = [0.24, -0.06, 0, 0.05, 0, 0, -0.5, 0.35, -0.5, -0.5, 0.35, -0.5, -1.45, 0.42, 0.35, -1.45, 0.42, 0.35];

export class Baby {
  root = new THREE.Group(); private hip: THREE.Group; private head: THREE.Group; private arms: THREE.Group[] = []; private fore: THREE.Group[] = []; private legs: THREE.Group[] = []; private shin: THREE.Group[] = [];
  private j: Joints = [...STAND]; private open: THREE.Mesh; private shut: THREE.Mesh; private mouths: THREE.Mesh[] = []; private cape: THREE.Mesh; tools: Record<string, THREE.Mesh> = {}; private blink = 2; mat = plush(); private spin = 0; lantern: THREE.Mesh; private sq = 0; private sv = 0; private ly = 0; private lp = 0;
  constructor(o: Outfit, hair: number, skin: number, big = 1) {
    const m = this.mat, R = this.root, a = o.a, b = o.b; R.scale.setScalar(big);
    this.hip = node(R); const tail = o.ears;
    const stripes = o.id === 'stripe' || o.id === 'bee';
    mesh((g) => {
      const f0 = g.size; g.look({ col: a, mat: 'fabric', y: 0.04, z: -0.06 }).ball(0.82, 0.66, 0.82, 18); g.look({ col: a, mat: 'fabric', y: 0.36, z: 0.02 }).ball(0.72, 0.9, 0.62, 18);
      if (stripes) g.paint((_x, y, _z, c) => { if (Math.floor(y * 6.5 + 20) % 2) { const q = new THREE.Color(b); c[0] = q.r; c[1] = q.g; c[2] = q.b; } }, f0); else g.look({ col: b, mat: 'fabric', y: 0.32, z: 0.13 }).ball(0.5, 0.72, 0.5, 14);
      g.look({ col: b, mat: 'knit', y: 0.73, z: 0.02 }).ring(0.2, 0.07, 16, 6);
      for (let i = 0; i < 3; i++) g.look({ col: o.id === 'king' ? 0xf3c94b : b === 0xfdf6e6 ? a : 0xfdf6e6, y: 0.14 + i * 0.19, z: 0.36 - Math.abs(i - 1) * 0.02 }).ball(0.08, 0.08, 0.05, 8);
      if (tail === 'dino') for (let i = 0; i < 6; i++) g.look({ col: b, y: 0.72 - i * 0.18, z: -0.28 - Math.sin(i * 0.6) * 0.12, rx: -1.3 - i * 0.12 }).cone(0.1 + (i < 3 ? 0.03 : 0), 0.22, 0, 6); if (tail === 'dino') g.look({ col: a, mat: 'fabric' }).limb(0, -0.02, -0.35, 0, -0.12, -0.85, 0.2, 0.05);
      if (tail === 'fox') g.look({ col: a, mat: 'fabric' }).limb(0, 0, -0.35, 0, 0.24, -0.86, 0.12, 0.2).look({ col: b, mat: 'fabric', y: 0.32, z: -1 }).ball(0.32, 0.32, 0.34, 10); if (tail === 'bear') g.look({ col: b, mat: 'fabric', y: 0.02, z: -0.48 }).ball(0.24); if (tail === 'bee') { g.look({ col: DARK, y: -0.05, z: -0.42, rx: -2 }).cone(0.08, 0.24, 0, 8); for (const s of [-1, 1]) g.look({ col: 0xe9f6fb, x: s * 0.26, y: 0.6, z: -0.36, rz: s * -0.7, rx: 0.3 }).ball(0.26, 0.56, 0.06, 12); }
      if (tail === 'helmet') { g.look({ col: b, y: 0.42, z: -0.36 }).box(0.5, 0.5, 0.22, 0.08); g.look({ col: 0xbfc6cf, mat: 'metal', y: 0.2, z: 0.3 }).box(0.26, 0.16, 0.12, 0.03); } if (tail === 'crown') g.look({ col: b, mat: 'knit', y: 0.7 }).ring(0.27, 0.1, 18, 8);
    }, m, this.hip);
    this.head = node(this.hip, 0, 0.8, 0.02);
    const hood = tail === 'bear' || tail === 'dino' || tail === 'fox' || tail === 'bee';
    mesh((g) => {
      const sk = skin; g.look({ col: sk, y: 0.42 }).ball(1.06, 0.96, 1, 22); g.look({ col: sk, y: 0.26, z: 0.11 }).ball(1, 0.58, 0.82, 18); for (const s of [-1, 1]) { g.look({ col: sk, x: s * 0.52, y: 0.38, z: -0.02 }).ball(0.16, 0.24, 0.14, 10); g.look({ col: new THREE.Color(sk).lerp(new THREE.Color(0xf07f74), 0.42).getHex(), x: s * 0.33, y: 0.27, z: 0.375, ry: s * 0.6 }).ball(0.2, 0.14, 0.06, 10); }
      g.look({ col: new THREE.Color(sk).lerp(new THREE.Color(0xe08a72), 0.25).getHex(), y: 0.34, z: 0.515 }).ball(0.11, 0.08, 0.09, 8);
      if (hood) { g.look({ col: a, mat: 'fabric', y: 0.46, z: -0.09, rx: -0.12 }).ball(1.18, 1.08, 1.02, 22); g.look({ col: b, mat: 'fabric', y: 0.43, z: 0.22, rx: Math.PI / 2 - 0.12, sz: 0.95 }).ring(0.5, 0.06, 24, 6); }
      else { g.look({ col: hair, mat: 'fabric', y: 0.53, z: -0.13 }).ball(1.02, 0.86, 0.84, 20); for (let i = 0; i < 5; i++) g.look({ col: hair, mat: 'fabric' }).limb((i - 2) * 0.1, 0.9, 0.06, (i - 2) * 0.1 + 0.05, 0.83 + (i % 2) * 0.03, 0.3, 0.09, 0.03, 6); g.look({ col: hair, mat: 'fabric' }).limb(0, 0.9, 0, 0.06, 1.1, -0.04, 0.07, 0.015, 6).limb(0.02, 0.9, 0.02, -0.08, 1.05, 0.05, 0.06, 0.015, 6); }
      if (tail === 'bear') for (const s of [-1, 1]) g.look({ col: a, mat: 'fabric', x: s * 0.42, y: 0.93, z: -0.04 }).ball(0.34, 0.34, 0.2, 12).look({ col: b, mat: 'fabric', x: s * 0.42, y: 0.93, z: 0.05 }).ball(0.2, 0.2, 0.1, 10);
      if (tail === 'fox') for (const s of [-1, 1]) g.look({ col: a, mat: 'fabric', x: s * 0.36, y: 0.86, z: -0.04, rz: -s * 0.25 }).cone(0.19, 0.4, 0, 8).look({ col: b, mat: 'fabric', x: s * 0.36, y: 0.9, z: 0.05, rz: -s * 0.25 }).cone(0.11, 0.25, 0, 8);
      if (tail === 'dino') for (let i = 0; i < 4; i++) g.look({ col: b, y: 0.98 - i * i * 0.035, z: 0.14 - i * 0.24, rx: -i * 0.5 }).cone(0.13, 0.26, 0, 6);
      if (tail === 'bee') for (const s of [-1, 1]) g.look({ col: DARK }).limb(s * 0.18, 0.95, 0.05, s * 0.3, 1.25, 0.14, 0.03, 0.03, 6).look({ col: a, x: s * 0.3, y: 1.29, z: 0.15 }).ball(0.15);
      if (tail === 'crown') { g.look({ col: 0xf3c94b, mat: 'metal', y: 0.88 }).cone(0.36, 0.14, 0.38, 20); for (let i = 0; i < 6; i++) { const t = (i / 6) * 6.283; g.look({ col: 0xf3c94b, mat: 'metal', x: Math.cos(t) * 0.35, y: 0.98, z: Math.sin(t) * 0.35 }).cone(0.1, 0.22, 0, 6).look({ col: 0xe8745c, x: Math.cos(t) * 0.35, y: 1.21, z: Math.sin(t) * 0.35 }).ball(0.08, 0.08, 0.08, 6); } }
      if (tail === 'helmet') g.look({ col: 0xeceff3, y: 0.0 }).ring(0.42, 0.1, 22, 8);
    }, m, this.head);
    if (tail === 'helmet') { const gl = new THREE.Mesh(new THREE.SphereGeometry(0.74, 24, 16), new THREE.MeshLambertMaterial({ color: 0xcfe9f5, transparent: true, opacity: 0.24, depthWrite: false })); gl.position.y = 0.45; this.head.add(gl); }
    this.open = mesh((g) => { for (const s of [-1, 1]) { g.look({ col: DARK, x: s * 0.215, y: 0.42, z: 0.45, ry: s * 0.3 }).ball(0.17, 0.225, 0.09, 12); g.look({ col: 0xffffff, mat: 'glow', x: s * 0.215 + 0.035, y: 0.47, z: 0.5 }).ball(0.062, 0.07, 0.03, 8); g.look({ col: new THREE.Color(hair).lerp(new THREE.Color(skin), 0.3).getHex() }).limb(s * 0.17, 0.655, 0.442, s * 0.27, 0.652, 0.413, 0.018, 0.012, 5); } }, m, this.head);
    this.shut = mesh((g) => { for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const t = (i / 4 - 0.5) * 2; g.look({ col: DARK, x: s * 0.215 + t * 0.08, y: 0.4 - (1 - t * t) * 0.03, z: 0.488 - Math.abs(s * 0.215 + t * 0.08) * 0.12 }).ball(0.05, 0.04, 0.04, 6); } }, m, this.head);
    this.mouths = [mesh((g) => { for (let i = 0; i < 7; i++) { const t = (i / 6 - 0.5) * 2; g.look({ col: 0xa8483f, x: t * 0.1, y: 0.205 + t * t * 0.035, z: 0.505 - t * t * 0.012 }).ball(0.045, 0.04, 0.04, 6); } }, m, this.head), mesh((g) => { g.look({ col: 0x8f3630, y: 0.2, z: 0.48 }).ball(0.22, 0.2, 0.1, 12).look({ col: 0xf09a92, y: 0.15, z: 0.51 }).ball(0.13, 0.08, 0.06, 8).look({ col: 0xffffff, y: 0.27, z: 0.515 }).ball(0.07, 0.05, 0.03, 6); }, m, this.head)];
    for (const s of [-1, 1]) {
      const sh = node(this.hip, s * 0.3, 0.62, 0.02); mesh((g) => g.look({ col: stripes ? b : a, mat: 'fabric' }).limb(0, 0, 0, 0, -0.32, 0, 0.145, 0.125), m, sh); const el = node(sh, 0, -0.32, 0); mesh((g) => { g.look({ col: a, mat: 'fabric' }).limb(0, 0, 0, 0, -0.24, 0, 0.125, 0.115); g.look({ col: b, mat: 'knit', y: -0.27 }).ring(0.095, 0.035, 12, 6); g.look({ col: skin, y: -0.37, z: 0.02 }).ball(0.2, 0.2, 0.2, 10); g.look({ col: skin }).limb(-s * 0.05, -0.34, 0.06, -s * 0.1, -0.38, 0.14, 0.045, 0.04, 6); }, m, el); this.arms.push(sh); this.fore.push(el);
      const lg = node(this.hip, s * 0.2, -0.02, 0); mesh((g) => g.look({ col: a, mat: 'fabric' }).limb(0, 0, 0, 0, -0.34, 0, 0.2, 0.155), m, lg); const kn = node(lg, 0, -0.34, 0); mesh((g) => { g.look({ col: stripes ? b : a, mat: 'fabric' }).limb(0, 0, 0, 0, -0.26, 0, 0.155, 0.12); g.look({ col: b, mat: 'fabric', y: -0.36, z: 0.08 }).ball(0.24, 0.2, 0.4, 12); }, m, kn); this.legs.push(lg); this.shin.push(kn);
    }
    const hand = node(this.fore[1], 0, -0.4, 0.04); hand.rotation.x = 1.2;
    this.tools.rattle = mesh((g) => { g.look({ col: 0xf3b843, mat: 'wood' }).limb(0, -0.15, 0, 0, 0.35, 0, 0.06); g.look({ col: 0xe8745c, col2: 0xfdf6e6, y: 0.6 }).ball(0.52, 0.52, 0.52, 14); g.look({ col: 0x6fb1dc, y: 0.6 }).ring(0.27, 0.05, 16, 6); }, m, hand);
    this.tools.maraca = mesh((g) => { g.look({ col: 0x8a5a3a, mat: 'wood' }).limb(0, -0.15, 0, 0, 0.4, 0, 0.07); g.look({ col: 0x8b5b8f, y: 0.75 }).ball(0.66, 0.78, 0.66, 14); for (let i = 0; i < 6; i++) { const t = i * 1.05; g.look({ col: 0xf3c94b, mat: 'glow', x: Math.cos(t) * 0.31, y: 0.75, z: Math.sin(t) * 0.31 }).ball(0.13, 0.13, 0.13, 6); } }, m, hand);
    this.tools.flinger = mesh((g) => { g.look({ col: 0xcf9a5f, mat: 'wood' }).limb(0, -0.2, 0, 0, 0.25, 0, 0.06).limb(0, 0.25, 0, -0.24, 0.6, 0, 0.05).limb(0, 0.25, 0, 0.24, 0.6, 0, 0.05); g.look({ col: 0xe8745c }).limb(-0.24, 0.6, 0, 0, 0.52, -0.25, 0.025).limb(0.24, 0.6, 0, 0, 0.52, -0.25, 0.025); }, m, hand);
    this.lantern = mesh((g) => { g.look({ col: 0xffd98a, mat: 'glow', y: -0.36, z: 0.18 }).ball(0.24, 0.3, 0.24, 10); g.look({ col: 0x7a6040, mat: 'metal', y: -0.22, z: 0.18 }).cyl(0.1, 0.08, 0.02); }, m, this.arms[0]);
    this.cape = mesh((g) => { const W = 7, H = 6; g.look({ col: 0xe8745c, col2: 0xfdf6e6, mat: 'knit' }); const id: number[][] = []; for (let j = 0; j <= H; j++) { id.push([]); for (let i = 0; i <= W; i++) { const u = i / W - 0.5, v = j / H; id[j].push(g.v(u * (1 + v * 1.2) * 1.3, 0.72 - v * 1.5, -0.32 - v * 0.45 + u * u * 0.8, 0, 0.3, -1, u * 5, v * 5)); } } for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { g.quad(id[j][i], id[j][i + 1], id[j + 1][i + 1], id[j + 1][i]); g.quad(id[j][i], id[j + 1][i], id[j + 1][i + 1], id[j][i + 1]); } }, m, this.hip);
    this.shut.visible = false; this.mouths[1].visible = false; for (const t of Object.values(this.tools)) t.visible = false; this.lantern.visible = this.cape.visible = false;
  }
  /** Give the cloth a nap and the hair some hair. */
  fluff(): void { const not = new Set<THREE.Object3D>([...Object.values(this.tools), this.cape, this.lantern, this.open, this.shut, ...this.mouths]), L: THREE.Mesh[] = []; this.root.traverse((o) => { if ((o as THREE.Mesh).material === this.mat && !not.has(o)) L.push(o as THREE.Mesh); }); for (const m of L) furry(m, this.mat, 7, 0.05, 30); }
  /** A knock from above or below: he squashes, then settles. */
  bump(v: number): void { this.sv += v; }
  /** Drive the joints. `k` is distance crawled, which turns the limbs over. */
  pose(p: Pose | 'stand' | 'step' | 'sit' | 'wave' | 'lie', k: number, t: number, dt: number, o: { swing?: number; laugh?: number; speed?: number; vy?: number; cape?: boolean; tool?: string; lantern?: boolean; sad?: boolean; look?: { yaw: number; up: number } | null; wide?: boolean } = {}): void {
    const s = Math.sin(k * 2.1), c = Math.cos(k * 2.1), q = o.speed ?? 0, L = 1.16; let J: Joints = [...STAND], rate = 14;
    const crawl = (a: number): Joints => [0.53 + Math.abs(c) * 0.035 * a, L, s * 0.07 * a, -L + 0.12 + Math.abs(s) * 0.05, s * 0.09 * a, 0, -L - 0.1 + s * 0.6 * a, 0.14, -0.12 - Math.max(0, c) * 0.5 * a, -L - 0.1 - s * 0.6 * a, 0.14, -0.12 - Math.max(0, -c) * 0.5 * a, -L - 0.05 - s * 0.5 * a, 0.1, 1.52, -L - 0.05 + s * 0.5 * a, 0.1, 1.52];
    if (p === 'crawl') { J = crawl(Math.min(1, q / 4)); if (q < 0.4) { J[3] += Math.sin(t * 1.7) * 0.05; if (!o.look) J[4] = Math.sin(t * 0.6) * 0.45 * (Math.sin(t * 0.23) > 0 ? 1 : 0); J[0] += Math.sin(t * 2.4) * 0.008; } }
    if (p === 'air') J = [0.6, 0.95, 0, -0.95, 0, 0, -1.9, 0.5, -0.3, -1.9, 0.5, -0.3, -0.5 - (o.vy ?? 0) * 0.02, 0.35, 0.9, -0.5 - (o.vy ?? 0) * 0.02, 0.35, 0.9];
    if (p === 'glide') J = [0.6, 1.4, Math.sin(t * 2) * 0.08, -1.25, 0, 0, -1.7, 1.15, -0.1, -1.7, 1.15, -0.1, 0.05, 0.3, 0.15, 0.05, 0.3, 0.15];
    if (p === 'climb') J = [0.5, 0.05, s * 0.06, -0.45, 0, 0, -2.6 + s * 0.5, 0.2, -0.3, -2.6 - s * 0.5, 0.2, -0.3, -1.1 - s * 0.45, 0.4, 1.35, -1.1 + s * 0.45, 0.4, 1.35];
    if (p === 'roll') { J = [0.55, 0.6, 0, 0.6, 0, 0, -1.4, 0.3, -1.2, -1.4, 0.3, -1.2, -1.9, 0.2, 1.9, -1.9, 0.2, 1.9]; rate = 30; }
    if (p === 'peek') J = [0.24, 0.12, 0, 0.36, 0, Math.sin(t * 3) * 0.05, -1.95, -0.14, -0.34, -1.95, -0.14, -0.34, ...SIT.slice(12)]; for (const f of this.fore) f.scale.setScalar(damp(f.scale.x, p === 'peek' ? 1.28 : 1, 14, dt));
    if (p === 'sit') { J = [...SIT]; J[3] += Math.sin(t * 1.4) * 0.05; J[4] = Math.sin(t * 0.7) * 0.25; }
    if (p === 'ride') { J = [...SIT]; J[1] = 0.12; J[6] = J[9] = -0.95; J[5] = Math.sin(t * 3) * 0.04; }
    if (p === 'tug') J = [0.3, -0.25 + Math.sin(t * 9) * 0.07, 0, 0.2, 0, 0, -1.5, 0.05, -0.1, -1.5, 0.05, -0.1, -1.3, 0.3, 0.8, -1.3, 0.3, 0.8];
    if (p === 'cry') { J = [...SIT]; J[3] = -0.35 + Math.sin(t * 14) * 0.03; J[6] = J[9] = -0.9 + Math.sin(t * 12) * 0.2; J[7] = J[10] = 0.8; }
    if (p === 'nap' || p === 'lie') J = [0.34, 1.5, 0, 0.05, 0.9, 0, -2.6, 0.5, -0.8, -2.6, 0.5, -0.8, -0.75, 0.45, 1.3, -0.75, 0.45, 1.3];
    if (p === 'cheer') { J = [...SIT]; J[0] += Math.abs(Math.sin(t * 9)) * 0.1; J[6] = J[9] = -2.7 + Math.sin(t * 12) * 0.25; J[7] = J[10] = 0.5; J[3] = -0.2; }
    if (p === 'stand') { J = [...STAND]; J[2] = Math.sin(t * 2.2) * 0.07; J[1] = Math.sin(t * 1.7) * 0.05; J[7] = J[10] = 0.9 + Math.sin(t * 5) * 0.12; J[12] = -0.1; }
    if (p === 'step') { J = [...STAND]; J[0] -= Math.abs(s) * 0.04; J[2] = s * 0.12; J[7] = J[10] = 1.1; J[12] = s * 0.6; J[15] = -s * 0.6; J[14] = Math.max(0, c) * 0.7; J[17] = Math.max(0, -c) * 0.7; J[3] = -0.12; }
    if (p === 'wave') { J = [...SIT]; J[9] = -2.9; J[10] = 0.3 + Math.sin(t * 9) * 0.35; }
    if (o.swing && p !== 'climb') { const w = o.swing, u = w > 0.55 ? (1 - w) / 0.45 : w / 0.55; J[9] = lerp(J[9], w > 0.55 ? -L - 2.1 : -L - 0.2, Math.min(1, u * 1.6)); J[11] = -0.4; J[2] = w > 0.55 ? -0.2 : 0.2; rate = 34; }
    // Look at whatever is interesting, and feel the landing
    const can = o.look && !o.swing && (p === 'crawl' || p === 'sit' || p === 'ride' || p === 'stand' || p === 'climb'); this.ly = damp(this.ly, can ? clamp(o.look!.yaw, -0.95, 0.95) : 0, 5, dt); this.lp = damp(this.lp, can ? clamp(o.look!.up, -0.45, 0.6) : 0, 5, dt); if (p === 'crawl') { J[5] -= this.ly * 0.85; J[4] += this.ly * 0.45; J[3] -= this.lp * 0.8; } else { J[4] += this.ly * 0.8; J[3] -= this.lp; }
    this.sv += (-this.sq * 260 - this.sv * 15) * Math.min(dt, 0.033); this.sq = clamp(this.sq + this.sv * Math.min(dt, 0.033), -0.32, 0.25); const sy = 1 + this.sq + Math.sin(t * 2.6) * 0.008; this.hip.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy)); this.open.position.x = this.ly * 0.018; this.open.scale.y = o.wide ? 1.12 : 1;
    for (let i = 0; i < 18; i++) this.j[i] = dt ? damp(this.j[i], J[i], rate, dt) : J[i]; const j = this.j;
    this.spin = p === 'roll' ? this.spin + dt * 15 : 0; this.hip.position.set(0, j[0], p === 'crawl' || p === 'air' || p === 'glide' ? -0.42 : 0); this.hip.rotation.set(j[1], 0, j[2] + (p === 'roll' ? 0 : 0), 'YXZ'); if (p === 'roll') { this.hip.rotation.x = 0.6 + this.spin; this.hip.position.y = 0.72; }
    this.head.rotation.set(j[3], j[4], j[5], 'YXZ'); this.arms[0].rotation.set(j[6], 0, -j[7], 'YXZ'); this.fore[0].rotation.x = j[8]; this.arms[1].rotation.set(j[9], 0, j[10], 'YXZ'); this.fore[1].rotation.x = j[11]; this.legs[0].rotation.set(j[12], 0, -j[13], 'YXZ'); this.shin[0].rotation.x = j[14]; this.legs[1].rotation.set(j[15], 0, j[16], 'YXZ'); this.shin[1].rotation.x = j[17];
    // The face
    this.blink -= dt; if (this.blink < -0.12) this.blink = 1.6 + ((t * 7.3) % 2.6); const closed = p === 'nap' || p === 'lie' || p === 'cry' || (o.laugh ?? 0) > 0 || this.blink < 0; this.open.visible = !closed; this.shut.visible = closed; const wide = p === 'cry' || (o.laugh ?? 0) > 0 || p === 'glide' || p === 'cheer' || p === 'step' || p === 'roll'; this.mouths[1].visible = wide; this.mouths[0].visible = !wide; this.mouths[0].rotation.z = o.sad ? Math.PI : 0;
    this.cape.visible = !!o.cape; if (o.cape) { const f = p === 'glide' ? 1 : 0.25; this.cape.scale.set(0.7 + f * 0.6, 1, 0.5 + f * 0.8); this.cape.rotation.x = p === 'glide' ? 0.35 + Math.sin(t * 11) * 0.05 : -0.05 + Math.sin(t * 3) * 0.03; }
    for (const [n, w] of Object.entries(this.tools)) w.visible = n === o.tool; this.lantern.visible = !!o.lantern;
  }
}

import * as THREE from 'three';
import { ITEMS } from '../data/items';
import type { Dir, Equipment, Look } from '../sim/types';
import { lerp, mix, shade } from './canvas';
import { Shape, solidMaterial } from './shape';

export type Anim = 'idle' | 'walk' | 'swing' | 'thrust' | 'shoot' | 'throw' | 'cast' | 'charge' | 'punch' | 'point' | 'sing' | 'bite' | 'hurt' | 'dodge' | 'cheer' | 'fly' | 'land' | 'kneel' | 'raise';
/** Length of each one-off, and when it connects. */
export const ANIM: Partial<Record<Anim, [number, number]>> = {
  swing: [0.5, 0.24], thrust: [0.46, 0.2], shoot: [0.62, 0.36], throw: [0.5, 0.26], cast: [0.8, 0.45], punch: [0.4, 0.17], point: [0.6, 0.28], bite: [0.5, 0.24], hurt: [0.36, 0], dodge: [0.36, 0], raise: [0.7, 0.3], land: [0.35, 0],
};
export const angleOf = (d: Dir) => [0, -Math.PI / 2, Math.PI, Math.PI / 2][d];

interface Pose { y: number; lean: number; twist: number; roll: number; hx: number; hy: number; ax: number; az: number; bx: number; bz: number; lx: number; rx: number; wx: number; lie: number; sy: number }
const REST: Pose = { y: 0, lean: 0, twist: 0, roll: 0, hx: 0, hy: 0, ax: 0, az: 0.1, bx: 0, bz: -0.1, lx: 0, rx: 0, wx: 0, lie: 0, sy: 1 };

/** Stippled shape drawn where a figure is hidden behind something. */
const ghosts = new Map<string, THREE.ShaderMaterial>();
function ghost(color: string): THREE.ShaderMaterial {
  let m = ghosts.get(color);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(color) } }, depthFunc: THREE.GreaterDepth, depthWrite: false,
      vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 c; void main() { if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard; gl_FragColor = vec4(c, 1.0); }',
    });
    ghosts.set(color, m);
  }
  return m;
}

const METAL = '#a3a9b6', DARKMETAL = '#6c7080', LEATHER = '#6b4a33', GOLD = '#d9a441';

export class Figure {
  root = new THREE.Group();
  mat = solidMaterial();
  /** Where the head is, for bars and numbers. */
  tall = 1.3;
  anim: Anim = 'idle';
  private t = 0;
  private clock = Math.random() * 10;
  private pose: Pose = { ...REST };
  private yawNow = 0;
  private yawTo = 0;
  private body = new THREE.Group();
  private head = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private cape = new THREE.Group();
  private hand = new THREE.Group();
  private beast: ((dt: number, f: Figure) => void) | null = null;
  parts: Record<string, THREE.Object3D> = {};
  hold: Anim = 'idle';
  down = false;
  weak = false;
  floaty = false;
  scale: number;

  constructor(public look: Look, public job: string, eq: Equipment = {}, public tint = '#7fd0ff') {
    this.scale = (look.scale ?? 1) * (look.age === 'young' ? 0.84 : 1);
    if (look.body === 'human' || look.body === 'hollow' || look.body === 'ismene') this.human(eq);
    else this.animal();
    this.root.scale.setScalar(this.scale);
    this.tall *= this.scale;
    this.mat.color.setScalar(1.22);
    const col = ghost(this.tint);
    const add: [THREE.Object3D, THREE.Mesh][] = [];
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = true; o.receiveShadow = true; o.renderOrder = 2;
      const g = new THREE.Mesh(o.geometry, col);
      g.renderOrder = 1; g.position.copy(o.position); g.quaternion.copy(o.quaternion); g.scale.copy(o.scale);
      add.push([o.parent!, g]);
    });
    for (const [p, g] of add) p.add(g);
  }
  dispose(): void { this.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.mat.dispose(); }
  private mesh(s: Shape, into: THREE.Object3D): void { if (!s.empty) into.add(new THREE.Mesh(s.geometry(), this.mat)); }

  // ------------------------------------------------------------ people

  private human(eq: Equipment): void {
    const L = this.look, j = this.job;
    const hollow = L.body === 'hollow', keeper = L.body === 'ismene';
    const c1 = L.c1, c2 = L.c2, c3 = L.c3 ?? LEATHER;
    const skin = hollow ? '#8f9a86' : L.skin;
    const T = new Shape(), H = new Shape(), AL = new Shape(), AR = new Shape(), LL = new Shape(), LR = new Shape(), C = new Shape();
    const robe = keeper || ['kindler', 'lampwright', 'apostate', 'hourkeeper', 'hexer', 'invoker', 'lampchild'].includes(j);
    const plate = ['vanguard', 'lancer', 'blackblade', 'oldguard'].includes(j);
    const bare = j === 'pugilist';
    const metal = j === 'blackblade' ? '#4b4a5c' : j === 'oldguard' ? '#8d8f98' : METAL;
    const cloth = j === 'nightwarden' ? '#2b2a38' : c1;

    // legs
    for (const S of [LL, LR]) {
      const pants = plate ? DARKMETAL : robe ? shade(cloth, -0.35) : bare ? '#d9cfb8' : shade(c3, -0.1);
      S.taper(0.1, 0.11, 0.13, 0.14, 0.2, 0, -0.1, 0, pants);
      S.taper(0.13, 0.19, 0.11, 0.13, 0.13, 0, -0.235, 0.02, plate ? metal : bare ? '#c9bda0' : shade(c3, -0.3));
    }
    // body
    if (robe) {
      T.taper(0.44, 0.34, 0.27, 0.19, 0.42, 0, 0.0, 0, cloth);
      T.taper(0.45, 0.35, 0.42, 0.33, 0.06, 0, -0.2, 0, c2);
      T.taper(0.28, 0.19, 0.32, 0.2, 0.22, 0, 0.27, 0, cloth);
    } else {
      T.taper(0.36, 0.25, 0.28, 0.19, 0.17, 0, -0.01, 0, plate ? cloth : bare ? '#d9cfb8' : cloth);
      T.taper(0.27, 0.18, 0.33, 0.2, 0.32, 0, 0.21, 0, plate ? metal : bare ? skin : cloth);
      T.box(0.29, 0.05, 0.2, 0, 0.075, 0, bare ? cloth : LEATHER);
      T.box(0.06, 0.055, 0.02, 0, 0.075, 0.105, GOLD);
      if (plate) { T.box(0.15, 0.4, 0.02, 0, 0.13, 0.115, cloth); T.box(0.15, 0.4, 0.02, 0, 0.13, -0.115, cloth); T.box(0.07, 0.07, 0.022, 0, 0.25, 0.12, c2, [0, 0, Math.PI / 4]); } else if (!bare) T.box(0.07, 0.3, 0.012, 0, 0.23, 0.101, c2);
    }
    T.cyl(0.07, 0.06, 0.08, 0, 0.4, 0, skin, 6);

    // arms
    for (const [S, s] of [[AL, -1], [AR, 1]] as const) {
      const sleeve = bare ? skin : plate ? metal : cloth;
      S.taper(robe ? 0.13 : 0.085, robe ? 0.13 : 0.09, 0.1, 0.11, 0.17, 0, -0.08, 0, sleeve);
      S.taper(robe ? 0.1 : 0.075, 0.08, 0.075, 0.08, 0.1, 0, -0.2, 0, plate ? DARKMETAL : bare ? '#e4dcc8' : shade(c3, 0.05));
      S.ball(0.05, 0.05, 0.05, 0, -0.27, 0, bare ? '#e4dcc8' : skin, 1);
      if (plate) { S.ball(0.1, 0.08, 0.11, s * 0.02, 0.01, 0, metal, 1); S.cyl(0.1, 0.1, 0.02, s * 0.02, -0.03, 0, j === 'blackblade' ? c1 : c2, 8); }
    }
    this.visage(H, skin, hollow, keeper);
    this.hat(j, H, T, C, cloth, c1, c2, c3, metal, skin, keeper);
    if (L.cape || ['captain', 'envoy', 'blackblade', 'ranger', 'duelist'].includes(j) || keeper) {
      const cc = L.cape ?? (j === 'captain' ? shade(c1, -0.2) : j === 'envoy' ? c2 : j === 'ranger' ? shade(c1, -0.25) : keeper ? '#f3ead2' : shade(c1, -0.35));
      const len = j === 'envoy' || j === 'captain' ? 0.36 : 0.52;
      C.taper(0.4, 0.03, 0.27, 0.03, len, 0, -len / 2, 0, cc);
      C.taper(0.405, 0.032, 0.39, 0.032, 0.04, 0, -len + 0.02, 0, c2);
    }

    // weapon and shield
    const W = new Shape();
    const w = eq.weapon ? ITEMS[eq.weapon] : undefined;
    if (w) arm(W, w.kind as string, w.tier, w.element);
    else if (keeper) arm(W, 'staff', 4);
    this.mesh(W, this.hand);
    const o = eq.off ? ITEMS[eq.off] : undefined;
    if (o?.kind === 'shield') {
      const sh = o.tier;
      AL.cyl(0.15 + sh * 0.012, 0.15 + sh * 0.012, 0.03, -0.07, -0.17, 0.02, c1, sh >= 3 ? 6 : 10, [0, 0, Math.PI / 2]);
      AL.cyl(0.165 + sh * 0.012, 0.165 + sh * 0.012, 0.02, -0.062, -0.17, 0.02, METAL, sh >= 3 ? 6 : 10, [0, 0, Math.PI / 2]);
      AL.ball(0.035, 0.045, 0.045, -0.09, -0.17, 0.02, c2, 1);
    } else if (o) {
      const W2 = new Shape();
      arm(W2, o.kind as string, o.tier, o.element);
      const h2 = new THREE.Group();
      h2.position.set(0, -0.27, 0); h2.rotation.x = 0.9;
      this.mesh(W2, h2);
      this.armL.add(h2);
    }

    this.legL.position.set(-0.085, 0.3, 0); this.legR.position.set(0.085, 0.3, 0);
    this.body.position.set(0, 0.32, 0);
    this.head.position.set(0, 0.42, 0);
    this.armL.position.set(-0.2, 0.33, 0); this.armR.position.set(0.2, 0.33, 0);
    this.cape.position.set(0, 0.36, -0.12);
    this.hand.position.set(0, -0.27, 0.01);
    this.mesh(T, this.body); this.mesh(H, this.head); this.mesh(AL, this.armL); this.mesh(AR, this.armR); this.mesh(LL, this.legL); this.mesh(LR, this.legR); this.mesh(C, this.cape);
    this.armR.add(this.hand);
    this.body.add(this.head, this.armL, this.armR, this.cape);
    this.root.add(this.body, this.legL, this.legR);
    this.tall = 1.28;
    if (L.fem) { this.body.scale.x = 0.93; }
    this.parts = { body: this.body, head: this.head };
  }

  private visage(H: Shape, skin: string, hollow: boolean, keeper: boolean): void {
    const L = this.look;
    H.ball(0.175, 0.185, 0.17, 0, 0.17, 0, skin, 2, 0, 0.02);
    H.box(0.03, 0.03, 0.03, 0, 0.14, 0.172, shade(skin, -0.12));
    const eye = L.eyes ?? (hollow ? '#ffb050' : '#2b2028');
    for (const s of [-1, 1]) {
      if (L.patch && s === 1) { H.box(0.075, 0.075, 0.02, 0.068, 0.175, 0.16, '#241c22'); continue; }
      H.box(0.036, hollow ? 0.045 : 0.062, 0.02, s * 0.068, 0.172, 0.158, eye, [0, s * 0.25, 0], hollow || keeper ? 1.6 : 0);
      if (!hollow) H.box(0.055, 0.016, 0.02, s * 0.07, 0.228, 0.152, shade(L.hair, -0.2), [0, s * 0.25, s * -0.12]);
    }
    if (L.patch) H.box(0.36, 0.02, 0.36, 0, 0.215, 0, '#241c22', [0, 0, 0.12]);
    if (L.scar) H.box(0.014, 0.1, 0.02, -0.105, 0.13, 0.142, shade(skin, -0.35), [0, -0.5, 0.25]);
    const h = L.hair;
    if (L.beard === 'full') { H.taper(0.12, 0.06, 0.24, 0.12, 0.15, 0, 0.04, 0.1, h); H.box(0.13, 0.03, 0.04, 0, 0.105, 0.155, h); } else if (L.beard === 'moustache') H.box(0.14, 0.03, 0.03, 0, 0.108, 0.165, h); else if (L.beard === 'stubble') H.taper(0.12, 0.05, 0.22, 0.1, 0.07, 0, 0.045, 0.09, mix(skin, h, 0.45));
    if (hollow) { H.ball(0.18, 0.14, 0.17, 0, 0.225, -0.025, shade(h, -0.35), 1); return; }
    if (L.style === 'bald') return;
    // Cap of hair, then the style. Hats cover the cap.
    const covered = this.look.hood || ['vanguard', 'ranger', 'lancer', 'nightwarden', 'lampchild', 'hexer'].includes(this.job);
    const capped = covered || ['hourkeeper', 'envoy', 'duelist', 'skald'].includes(this.job);
    if (!covered) H.ball(0.192, capped ? 0.13 : 0.17, 0.182, 0, capped ? 0.2 : 0.222, -0.03, h, 2, 0, 0.07);
    if (covered && ['curly', 'spiky', 'bun', 'short'].includes(L.style)) return;
    if (capped && ['curly', 'spiky', 'bun'].includes(L.style)) return;
    if (!covered) for (let i = -2; i <= 2; i++) H.box(0.075, 0.07, 0.05, i * 0.062, 0.292 - Math.abs(i) * 0.012, 0.135 - Math.abs(i) * 0.022, shade(h, i % 2 ? 0.07 : 0), [0.45, i * 0.2, i * 0.12]);
    switch (L.style) {
      case 'long': H.taper(0.26, 0.09, 0.32, 0.14, 0.34, 0, 0.04, -0.12, h); for (const s of [-1, 1]) H.taper(0.05, 0.08, 0.06, 0.12, 0.24, s * 0.165, 0.1, 0.02, h); break;
      case 'bob': H.taper(0.34, 0.2, 0.34, 0.24, 0.2, 0, 0.12, -0.06, h); break;
      case 'tail': H.ball(0.07, 0.07, 0.07, 0, 0.25, -0.2, h, 1); H.taper(0.04, 0.04, 0.1, 0.09, 0.32, 0, 0.09, -0.24, h, [0.22, 0, 0]); H.box(0.075, 0.03, 0.075, 0, 0.235, -0.215, this.look.c2); break;
      case 'bun': H.ball(0.09, 0.08, 0.09, 0, 0.36, -0.1, h, 1); break;
      case 'curly': for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; H.lump(0.08, 0.075, 0.08, Math.cos(a) * 0.15, 0.27 + (i % 2) * 0.05, Math.sin(a) * 0.13 - 0.05, i % 2 ? h : shade(h, 0.08), i, 0.2); } H.lump(0.13, 0.08, 0.12, 0, 0.36, -0.03, h, 3, 0.2); break;
      case 'spiky': for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; H.cyl(0.055, 0.005, 0.17, Math.cos(a) * 0.11, 0.36, Math.sin(a) * 0.1 - 0.04, i % 2 ? h : shade(h, 0.1), 5, [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8]); } break;
      case 'braid': for (let i = 0; i < 5; i++) H.ball(0.05 - i * 0.004, 0.05, 0.05, 0.15 - i * 0.006, 0.09 - i * 0.075, 0.03 + i * 0.012, i % 2 ? h : shade(h, 0.1), 1); H.box(0.05, 0.03, 0.05, 0.125, -0.27, 0.08, this.look.c2); H.ball(0.15, 0.12, 0.1, 0, 0.16, -0.11, h, 1); break;
      default: H.taper(0.24, 0.08, 0.32, 0.12, 0.1, 0, 0.12, -0.12, h);
    }
  }

  private hat(j: string, H: Shape, T: Shape, C: Shape, cloth: string, c1: string, c2: string, c3: string, metal: string, skin: string, keeper: boolean): void {
    void C;
    const hood = (c: string, tip = 0.12) => { H.ball(0.222, 0.215, 0.205, 0, 0.21, -0.045, c, 2); H.cyl(0.13, 0.01, tip + 0.1, 0, 0.36, -0.13, c, 7, [-0.7, 0, 0]); T.taper(0.4, 0.28, 0.24, 0.2, 0.1, 0, 0.37, -0.01, shade(c, -0.08)); };
    const quiver = () => { T.cyl(0.05, 0.06, 0.32, 0.08, 0.26, -0.16, LEATHER, 7, [0.1, 0, -0.35]); for (let i = 0; i < 4; i++) T.box(0.02, 0.1, 0.02, 0.13 + i * 0.02, 0.45, -0.18 + (i % 2) * 0.03, '#e8dcc0', [0, 0, -0.35]); T.box(0.36, 0.035, 0.22, 0, 0.23, 0, LEATHER, [0, 0, 0.6]); };
    const halo = (c: string) => { H.ring(0.24, 0.016, 0, 0.24, -0.16, c, [0, 0, 0], 1.3, 18); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; H.box(0.02, 0.07, 0.02, Math.cos(a) * 0.28, 0.24 + Math.sin(a) * 0.28, -0.16, c, [0, 0, a - Math.PI / 2], 1); } };
    if (keeper) {
      halo('#ffd98a');
      H.cyl(0.17, 0.18, 0.07, 0, 0.33, -0.01, GOLD, 10, [0, 0, 0], 0.35);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; H.cyl(0.03, 0.002, i % 3 ? 0.13 : 0.24, Math.cos(a) * 0.17, 0.42 + (i % 3 ? 0 : 0.05), Math.sin(a) * 0.17 - 0.01, GOLD, 4, [0, 0, 0], 0.5); }
      T.taper(0.12, 0.02, 0.1, 0.02, 0.5, 0, 0.08, 0.17, '#e2813a', [-0.16, 0, 0]); T.taper(0.46, 0.3, 0.26, 0.22, 0.14, 0, 0.35, 0, '#f3ead2');
      return;
    }
    switch (j) {
      case 'recruit': H.cyl(0.192, 0.19, 0.05, 0, 0.255, -0.012, c2, 12); H.box(0.05, 0.14, 0.02, 0.05, 0.2, -0.2, c2, [0.2, 0, 0.3]); T.box(0.14, 0.12, 0.09, -0.15, 0.03, -0.09, LEATHER); break;
      case 'captain': T.taper(0.4, 0.27, 0.24, 0.18, 0.09, 0, 0.375, 0, c3); T.ball(0.09, 0.06, 0.1, -0.2, 0.36, 0, metal, 1); T.cyl(0.045, 0.045, 0.02, 0, 0.27, 0.115, '#e8b04a', 8, [Math.PI / 2, 0, 0.3], 0.35); T.box(0.36, 0.035, 0.22, 0, 0.2, 0, LEATHER, [0, 0, -0.6]); break;
      case 'oldguard': T.taper(0.42, 0.28, 0.26, 0.2, 0.1, 0, 0.375, 0, DARKMETAL); T.box(0.3, 0.03, 0.21, 0, 0.32, 0, LEATHER, [0, 0, 0.5]); break;
      case 'apothecary': T.taper(0.26, 0.02, 0.2, 0.02, 0.38, 0, 0.1, 0.115, '#e9e0c9', [-0.09, 0, 0]); T.box(0.16, 0.16, 0.1, 0.2, 0.0, 0, LEATHER); for (let i = 0; i < 3; i++) T.cyl(0.022, 0.018, 0.08, -0.1 + i * 0.07, 0.05, 0.14, ['#7fc6b8', '#e07a5a', '#e8c35a'][i], 6, [0, 0, 0], 0.3); H.cyl(0.192, 0.19, 0.035, 0, 0.275, -0.01, LEATHER, 12); for (const s of [-1, 1]) H.cyl(0.045, 0.045, 0.03, s * 0.055, 0.285, 0.165, '#bfe6ea', 8, [Math.PI / 2, 0, 0], 0.4); break;
      case 'vanguard': H.ball(0.205, 0.19, 0.2, 0, 0.235, -0.02, metal, 2, 0, 0.02); H.box(0.04, 0.17, 0.03, 0, 0.21, 0.185, metal); H.cyl(0.192, 0.19, 0.035, 0, 0.245, 0, shade(metal, -0.2), 12); for (let i = 0; i < 6; i++) H.box(0.045, 0.13 - i * 0.008, 0.075, 0, 0.45 - i * i * 0.008, 0.1 - i * 0.062, i % 2 ? c1 : shade(c1, 0.12), [-0.2 - i * 0.18, 0, 0]); break;
      case 'ranger': hood(c1, 0.1); quiver(); break;
      case 'poacher': quiver(); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; T.lump(0.07, 0.05, 0.07, Math.cos(a) * 0.16, 0.38, Math.sin(a) * 0.11, i % 2 ? '#8d7355' : '#a78c68', i, 0.3); } break;
      case 'kindler': T.taper(0.42, 0.3, 0.3, 0.24, 0.13, 0, 0.36, -0.02, c2); for (const s of [-1, 0, 1]) H.cyl(0.07, 0.004, s ? 0.24 : 0.34, s * 0.09, 0.4 + (s ? 0 : 0.05), -0.05, s ? '#e2662a' : '#ffb03a', 5, [-0.25, 0, -s * 0.4], s ? 0.45 : 0.9); H.cyl(0.192, 0.19, 0.05, 0, 0.285, -0.015, shade(cloth, -0.2), 12); T.ball(0.055, 0.055, 0.055, 0.32, 0.52, 0, '#ffb03a', 1, 1.8); T.ball(0.03, 0.03, 0.03, -0.32, 0.6, -0.08, '#ff7a2a', 1, 1.8); break;
      case 'lampwright': halo('#ffd27a'); T.box(0.07, 0.46, 0.02, -0.09, 0.07, 0.135, c2, [-0.12, 0, 0]); T.box(0.07, 0.46, 0.02, 0.09, 0.07, 0.135, c2, [-0.12, 0, 0]); T.taper(0.38, 0.27, 0.24, 0.19, 0.09, 0, 0.37, 0, '#f3ead2'); break;
      case 'apostate': T.box(0.07, 0.4, 0.02, -0.09, 0.1, 0.135, c2, [-0.12, 0, 0]); T.taper(0.4, 0.29, 0.26, 0.21, 0.11, 0, 0.37, -0.02, shade(c1, -0.25)); T.box(0.16, 0.12, 0.07, 0.19, 0.0, 0.04, '#6b3a2a'); T.box(0.13, 0.1, 0.075, 0.19, 0.0, 0.045, '#eadfc6'); break;
      case 'lampchild': hood(shade(c1, -0.04), 0.06); T.box(0.05, 0.4, 0.02, 0, 0.1, 0.14, c2, [-0.12, 0, 0]); break;
      case 'pugilist': H.cyl(0.192, 0.19, 0.05, 0, 0.255, -0.012, c1, 12); for (const s of [-1, 1]) H.taper(0.03, 0.02, 0.05, 0.02, 0.34, s * 0.04, 0.12, -0.24, c1, [0.45, 0, s * 0.2]); T.box(0.05, 0.36, 0.21, 0.04, 0.22, 0, c1, [0, 0, 0.5]); break;
      case 'cutpurse': H.box(0.27, 0.1, 0.2, 0, 0.085, 0.09, c1); T.taper(0.36, 0.26, 0.26, 0.22, 0.1, 0, 0.385, 0, c1); T.taper(0.05, 0.02, 0.09, 0.03, 0.36, -0.08, 0.2, -0.17, c1, [0.35, 0, -0.2]); T.box(0.05, 0.12, 0.04, 0.17, 0.05, 0.08, LEATHER); break;
      case 'nightwarden': hood('#24232f', 0.08); H.box(0.28, 0.12, 0.2, 0, 0.08, 0.085, '#1d1c27'); T.taper(0.36, 0.26, 0.26, 0.22, 0.09, 0, 0.385, 0, '#e6dfcf'); T.taper(0.05, 0.02, 0.09, 0.03, 0.42, 0.09, 0.18, -0.17, '#e6dfcf', [0.35, 0, 0.2]); break;
      case 'envoy': H.cyl(0.235, 0.2, 0.08, -0.03, 0.375, -0.03, c1, 10, [0.05, 0, 0.2]); H.taper(0.02, 0.01, 0.07, 0.02, 0.3, 0.16, 0.47, -0.1, c2, [-0.7, 0, -0.5]); T.taper(0.3, 0.22, 0.22, 0.18, 0.07, 0, 0.39, 0.01, '#f3ead2'); break;
      case 'hourkeeper': H.cyl(0.2, 0.17, 0.11, 0, 0.35, -0.02, cloth, 10); H.cyl(0.205, 0.205, 0.03, 0, 0.3, -0.02, c2, 10); T.cyl(0.24, 0.24, 0.03, 0, 0.32, -0.19, '#eadfc6', 14, [Math.PI / 2, 0, 0], 0.15); T.ring(0.24, 0.025, 0, 0.32, -0.19, GOLD); T.box(0.02, 0.17, 0.02, 0, 0.4, -0.215, '#3a2b2a'); T.box(0.13, 0.02, 0.02, 0.06, 0.32, -0.215, '#3a2b2a'); break;
      case 'hexer': H.taper(0.4, 0.34, 0.34, 0.3, 0.36, 0, 0.14, -0.08, shade(c1, -0.45)); for (const s of [-1, 1]) { H.cyl(0.05, 0.03, 0.18, s * 0.13, 0.4, -0.04, '#d9cfb8', 6, [0, 0, -s * 0.6]); H.cyl(0.03, 0.002, 0.16, s * 0.21, 0.52, -0.04, '#d9cfb8', 6, [0, 0, s * 0.15]); } H.box(0.38, 0.05, 0.3, 0, 0.3, 0, c2); break;
      case 'lancer': H.ball(0.205, 0.19, 0.2, 0, 0.235, -0.02, metal, 2, 0, 0.02); H.cyl(0.12, 0.002, 0.3, 0, 0.25, 0.2, metal, 4, [1.35, Math.PI / 4, 0]); H.taper(0.03, 0.03, 0.09, 0.03, 0.44, 0.03, 0.38, -0.25, c1, [0.95, 0, 0.1]); H.taper(0.03, 0.03, 0.08, 0.03, 0.36, -0.04, 0.32, -0.26, c2, [0.7, 0, -0.15]); break;
      case 'waywarden': for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.28; T.lump(0.09, 0.075, 0.08, Math.cos(a) * 0.19, 0.36, Math.sin(a) * 0.12, i % 2 ? '#6d5a43' : '#857054', i, 0.3); } for (const s of [-1, 1]) { H.cyl(0.028, 0.02, 0.26, s * 0.15, 0.43, -0.04, '#a08a63', 5, [0, 0, -s * 0.55]); H.cyl(0.02, 0.006, 0.18, s * 0.26, 0.56, -0.02, '#a08a63', 5, [0.3, 0, s * 0.1]); H.cyl(0.018, 0.005, 0.13, s * 0.18, 0.52, 0.03, '#a08a63', 5, [0.6, 0, -s * 0.2]); } H.cyl(0.192, 0.19, 0.05, 0, 0.27, -0.012, '#5d7c46', 12); break;
      case 'skald': H.ball(0.2, 0.12, 0.19, 0, 0.31, -0.03, c1, 1); for (const q of [-1, 1]) { H.cyl(0.11, 0.03, 0.26, q * 0.15, 0.4, -0.05, q < 0 ? c1 : c2, 6, [0, 0, -q * 0.95]); H.cyl(0.035, 0.02, 0.12, q * 0.275, 0.4, -0.05, q < 0 ? c1 : c2, 5, [0, 0, q * 0.5]); H.ball(0.035, 0.035, 0.035, q * 0.3, 0.33, -0.05, GOLD, 1, 0.3); } T.ball(0.13, 0.17, 0.06, 0.02, 0.16, -0.17, '#a8692f', 1); T.box(0.045, 0.34, 0.035, 0.12, 0.42, -0.17, '#5a3d26', [0, 0, -0.4]); T.box(0.36, 0.035, 0.22, 0, 0.23, 0, LEATHER, [0, 0, 0.6]); break;
      case 'invoker': T.taper(0.5, 0.32, 0.26, 0.21, 0.15, 0, 0.35, -0.01, shade(c1, -0.3)); for (let i = 0; i < 6; i++) T.box(0.03, 0.03, 0.02, -0.17 + i * 0.07, 0.335 + (i % 2) * 0.03, 0.145 - Math.abs(i - 2.5) * 0.008, '#bfe6ff', [0, 0, 0.7], 1.4); H.cyl(0.19, 0.16, 0.08, 0, 0.32, -0.01, c2, 8); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI - Math.PI / 2; H.cyl(0.035, 0.004, 0.2 + 0.12 * Math.cos(a), Math.sin(a) * 0.17, 0.44 + 0.05 * Math.cos(a), -0.06, c2, 5, [0, 0, -Math.sin(a) * 0.5]); } H.ball(0.05, 0.05, 0.05, 0, 0.72, -0.05, '#bfe6ff', 1, 1.7); break;
      case 'duelist': H.cyl(0.36, 0.34, 0.03, 0, 0.305, -0.02, shade(c1, -0.2), 12, [0.06, 0, 0]); H.cyl(0.2, 0.13, 0.15, 0, 0.385, -0.03, shade(c1, -0.2), 9); H.cyl(0.205, 0.195, 0.035, 0, 0.335, -0.025, c2, 9); T.taper(0.44, 0.3, 0.3, 0.21, 0.24, 0, -0.06, -0.01, c1); break;
      case 'blackblade': T.taper(0.4, 0.27, 0.25, 0.19, 0.1, 0, 0.38, 0, '#3a3948'); T.box(0.05, 0.05, 0.02, 0, 0.36, 0.12, c2, [0, 0, 0.78]); break;
      default:
    }
    if (this.look.hood) hood(shade(c1, -0.15));
    if (this.look.crown && !keeper) { H.cyl(0.185, 0.19, 0.06, 0, 0.32, -0.015, GOLD, 10, [0, 0, 0], 0.2); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; H.cyl(0.026, 0.002, 0.1, Math.cos(a) * 0.18, 0.39, Math.sin(a) * 0.18 - 0.015, GOLD, 4, [0, 0, 0], 0.2); } }
    void skin; void c3;
  }

  // ------------------------------------------------------------ beasts

  private animal(): void {
    const L = this.look, a = L.c1, b = L.c2, c = L.c3 ?? '#222222';
    const mk = (f: (s: Shape) => void, x = 0, y = 0, z = 0, into: THREE.Object3D = this.root) => { const s = new Shape(); f(s); const g = new THREE.Group(); g.position.set(x, y, z); this.mesh(s, g); into.add(g); return g; };
    const P = this.parts;
    const four = (legY: number, xs: number, zf: number, zb: number, leg: (s: Shape) => void) => { P.fl = mk(leg, -xs, legY, zf); P.fr = mk(leg, xs, legY, zf); P.bl = mk(leg, -xs, legY, zb); P.br = mk(leg, xs, legY, zb); };
    if (L.body === 'wolf') {
      four(0.34, 0.12, 0.24, -0.26, (s) => { s.taper(0.06, 0.07, 0.1, 0.12, 0.3, 0, -0.14, 0, a); s.box(0.08, 0.06, 0.12, 0, -0.31, 0.02, c); });
      P.body = mk((s) => { s.lump(0.2, 0.2, 0.26, 0, 0.08, 0.16, a, 2, 0.12, 2); s.lump(0.17, 0.17, 0.3, 0, 0.05, -0.14, shade(a, -0.05), 3, 0.12, 2); s.lump(0.1, 0.07, 0.24, 0, 0.21, 0.06, shade(a, -0.18), 5, 0.25, 1); s.lump(0.12, 0.12, 0.12, 0, 0.0, 0.32, b, 6, 0.2, 1); s.cyl(0.02, 0.075, 0.34, 0, 0.02, -0.5, a, 6, [1.15, 0, 0]); s.ball(0.045, 0.045, 0.05, 0, -0.06, -0.65, b, 1); }, 0, 0.38, 0);
      P.head = mk((s) => { s.ball(0.14, 0.13, 0.15, 0, 0, 0, a, 2); s.taper(0.07, 0.07, 0.12, 0.12, 0.2, 0, -0.03, 0.18, b, [Math.PI / 2, 0, 0]); s.box(0.05, 0.04, 0.03, 0, 0.0, 0.28, c); for (const q of [-1, 1]) { s.cyl(0.05, 0.004, 0.15, q * 0.08, 0.15, -0.02, a, 4, [-0.1, 0.7, -q * 0.15]); s.box(0.035, 0.025, 0.02, q * 0.07, 0.045, 0.125, '#ffd45a', [0, 0, -q * 0.4], 1.1); } s.box(0.06, 0.02, 0.1, 0, -0.075, 0.2, '#efe8d8'); }, 0, 0.2, 0.42, P.body);
      this.tall = 0.95;
    } else if (L.body === 'boar' || L.body === 'bear') {
      const bear = L.body === 'bear', k = bear ? 1.35 : 1;
      four(0.28 * k, 0.15 * k, 0.24 * k, -0.24 * k, (s) => { s.taper(0.09 * k, 0.1 * k, 0.13 * k, 0.15 * k, 0.26 * k, 0, -0.12 * k, 0, shade(a, -0.15)); s.box(0.1 * k, 0.05, 0.13 * k, 0, -0.25 * k, 0.02, c); });
      P.body = mk((s) => {
        s.lump(0.27 * k, 0.26 * k, 0.32 * k, 0, 0.1, 0.1, a, 4, 0.1, 2); s.lump(0.24 * k, 0.23 * k, 0.3 * k, 0, 0.06, -0.18 * k, shade(a, -0.06), 6, 0.1, 2);
        if (!bear) for (let i = 0; i < 9; i++) s.cyl(0.035, 0.002, 0.2, ((i % 3) - 1) * 0.08, 0.36, 0.22 - Math.floor(i / 3) * 0.2, b, 4, [-0.5, 0, ((i % 3) - 1) * -0.4]);
        else s.lump(0.22, 0.12, 0.24, 0, 0.42, 0.14, b, 5, 0.2, 1);
      }, 0, 0.36 * k, 0);
      P.head = mk((s) => {
        s.ball(0.18 * k, 0.17 * k, 0.18 * k, 0, 0, 0, a, 2); s.taper(0.11 * k, 0.1 * k, 0.15 * k, 0.14 * k, 0.18 * k, 0, -0.05, 0.18 * k, b, [Math.PI / 2, 0, 0]); s.box(0.09 * k, 0.06, 0.03, 0, -0.03, 0.27 * k, bear ? '#1c1512' : '#c98a7a');
        for (const q of [-1, 1]) { s.box(0.035, 0.04, 0.02, q * 0.09, 0.05, 0.155 * k, bear ? '#1c1512' : '#ff7a4a', [0, 0, 0], bear ? 0 : 0.8); s.ball(0.06, 0.06, 0.03, q * 0.13 * k, 0.15 * k, -0.02, shade(a, -0.1), 1); if (!bear) s.cyl(0.03, 0.004, 0.18, q * 0.09, -0.02, 0.27, c, 5, [0.4, 0, q * 0.4]); }
      }, 0, 0.12, 0.42 * k, P.body);
      this.tall = bear ? 1.25 : 0.95;
    } else if (L.body === 'bogmaw') {
      P.body = mk((s) => {
        s.lump(0.42, 0.34, 0.4, 0, 0.3, 0, a, 7, 0.1, 2); s.lump(0.36, 0.16, 0.34, 0, 0.12, 0.05, b, 9, 0.08, 2);
        s.box(0.5, 0.05, 0.06, 0, 0.26, 0.37, '#2a1a1a'); for (let i = 0; i < 7; i++) s.cyl(0.025, 0.002, 0.07, -0.2 + i * 0.066, 0.24, 0.4, '#efe8d8', 4, [Math.PI, 0, 0]);
        for (let i = 0; i < 6; i++) s.lump(0.05, 0.04, 0.05, Math.cos(i * 2.1) * 0.26, 0.54, Math.sin(i * 2.1) * 0.22 - 0.05, c, i, 0.2);
        for (const q of [-1, 1]) { s.cyl(0.04, 0.03, 0.22, q * 0.18, 0.66, 0.16, a, 6, [0.2, 0, -q * 0.2]); s.ball(0.075, 0.075, 0.075, q * 0.2, 0.79, 0.19, '#f3e6a0', 1, 0.5); s.box(0.03, 0.07, 0.02, q * 0.2, 0.79, 0.265, '#1c1512'); s.lump(0.13, 0.08, 0.18, q * 0.36, 0.08, 0.16, a, 3, 0.15); }
      }, 0, 0, 0);
      P.head = P.body; this.tall = 1.1;
    } else if (L.body === 'wisp') {
      this.floaty = true;
      P.body = mk((s) => {
        s.lump(0.15, 0.2, 0.15, 0, 0, 0, a, 3, 0.2, 2); s.ball(0.08, 0.12, 0.08, 0, 0.0, 0.05, '#fff6d8', 1, 2.2);
        for (let i = 0; i < 6; i++) { const q = (i / 6) * 6.28; s.box(0.025, 0.5, 0.025, Math.cos(q) * 0.21, 0, Math.sin(q) * 0.21, '#4b4452'); }
        s.cyl(0.24, 0.22, 0.05, 0, -0.26, 0, '#5b5464', 6); s.cyl(0.24, 0.05, 0.16, 0, 0.32, 0, '#5b5464', 6); s.ring(0.06, 0.015, 0, 0.45, 0, '#5b5464');
        for (const q of [-1, 1]) s.box(0.045, 0.07, 0.02, q * 0.055, 0.02, 0.145, '#5a2410');
      }, 0, 0.75, 0);
      P.tail = mk((s) => { for (let i = 0; i < 3; i++) s.lump(0.07 - i * 0.018, 0.08, 0.07 - i * 0.018, 0, -0.1 - i * 0.12, 0, b, i, 0.3, 1); }, 0, -0.26, 0, P.body);
      P.body.traverse((o) => { if (o instanceof THREE.Mesh) { const g = o.geometry.getAttribute('glow') as THREE.BufferAttribute; for (let i = 0; i < g.count; i++) if (g.getX(i) === 0) g.setX(i, 0.35); } });
      P.head = P.body; this.tall = 1.35;
    } else if (L.body === 'harpy') {
      this.floaty = true;
      P.body = mk((s) => { s.lump(0.17, 0.2, 0.2, 0, 0, 0, a, 5, 0.12, 2); s.lump(0.14, 0.14, 0.12, 0, 0.03, 0.12, b, 2, 0.1, 2); s.taper(0.2, 0.03, 0.08, 0.04, 0.34, 0, -0.08, -0.3, c, [1.2, 0, 0]); for (const q of [-1, 1]) { s.cyl(0.02, 0.02, 0.2, q * 0.07, -0.24, 0.02, '#d7a24a', 4); s.box(0.08, 0.03, 0.12, q * 0.07, -0.34, 0.05, '#d7a24a'); } }, 0, 0.72, 0);
      P.head = mk((s) => { s.ball(0.12, 0.12, 0.12, 0, 0, 0, a, 2); s.cyl(0.05, 0.004, 0.17, 0, -0.02, 0.17, '#e0a840', 5, [Math.PI / 2 + 0.25, 0, 0]); for (const q of [-1, 1]) s.box(0.04, 0.035, 0.02, q * 0.06, 0.04, 0.1, '#ff5a3a', [0, 0, -q * 0.4], 1.1); for (let i = 0; i < 3; i++) s.taper(0.01, 0.01, 0.04, 0.02, 0.18, 0, 0.13 - i * 0.03, -0.08 - i * 0.03, b, [-0.7 - i * 0.3, 0, 0]); }, 0, 0.24, 0.12, P.body);
      for (const [k, q] of [['wl', -1], ['wr', 1]] as const) P[k] = mk((s) => { s.taper(0.26, 0.03, 0.34, 0.04, 0.26, q * 0.2, 0, 0, a, [Math.PI / 2, 0, 0]); for (let i = 0; i < 4; i++) s.taper(0.05, 0.015, 0.09, 0.02, 0.3, q * (0.24 + i * 0.09), 0, -0.2 + i * 0.03, i % 2 ? c : shade(a, -0.15), [Math.PI / 2, 0, 0]); }, q * 0.12, 0.08, 0, P.body);
      this.tall = 1.3;
    } else { // saint: a walking reliquary
      const gold = '#c99a3a';
      P.body = mk((s) => {
        s.taper(0.66, 0.5, 0.42, 0.3, 0.62, 0, 0.31, 0, '#5a4a52'); s.taper(0.68, 0.52, 0.65, 0.5, 0.07, 0, 0.04, 0, gold); s.taper(0.4, 0.28, 0.5, 0.32, 0.36, 0, 0.78, 0, a);
        for (let i = 0; i < 4; i++) s.box(0.3 - i * 0.02, 0.025, 0.02, 0, 0.68 + i * 0.075, 0.165, '#3a2f30'); s.ball(0.09, 0.12, 0.06, 0, 0.78, 0.14, '#ff9a3c', 1, 1.8);
        for (const q of [-1, 1]) { s.ball(0.15, 0.11, 0.15, q * 0.27, 0.95, 0, gold, 1); s.box(0.07, 0.6, 0.02, q * 0.14, 0.35, 0.235, '#e6dfcf', [-0.14, 0, 0]); }
      }, 0, 0, 0);
      P.head = mk((s) => { s.ball(0.13, 0.15, 0.13, 0, 0.1, 0, '#d9d2bd', 2); for (const q of [-1, 1]) s.box(0.05, 0.055, 0.02, q * 0.055, 0.11, 0.115, '#ff9a3c', [0, 0, 0], 2); s.box(0.1, 0.05, 0.04, 0, 0.0, 0.09, '#c9c0a6'); s.ring(0.3, 0.022, 0, 0.14, -0.1, '#ffd27a', [0, 0, 0], 1.5, 20); for (let i = 0; i < 12; i++) { const q = (i / 12) * 6.28; s.box(0.025, i % 3 ? 0.08 : 0.16, 0.025, Math.cos(q) * 0.36, 0.14 + Math.sin(q) * 0.36, -0.1, gold, [0, 0, q - Math.PI / 2], 0.6); } }, 0, 1.02, 0.02, P.body);
      for (const [k, q] of [['wl', -1], ['wr', 1]] as const) P[k] = mk((s) => { s.taper(0.1, 0.1, 0.13, 0.13, 0.34, 0, -0.16, 0, '#5a4a52'); s.cyl(0.03, 0.03, 0.26, 0, -0.42, 0, '#d9d2bd', 5); for (let i = 0; i < 4; i++) s.cyl(0.015, 0.004, 0.16, -0.045 + i * 0.03, -0.62, 0.02, '#d9d2bd', 4, [Math.PI, 0, 0]); }, q * 0.32, 0.92, 0, P.body);
      this.tall = 1.55;
    }
    this.beast = beastMotion;
  }

  // ------------------------------------------------------------ motion

  face(d: Dir, snap = false): void { this.turnTo(angleOf(d), snap); }
  turnTo(a: number, snap = false): void {
    let d = (a - this.yawNow) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    this.yawTo = this.yawNow + d;
    if (snap) this.yawNow = this.yawTo;
  }
  play(a: Anim): [number, number] { this.anim = a; this.t = 0; return ANIM[a] ?? [0, 0]; }
  flash(color: string, k = 0.8): void { const c = new THREE.Color(color); this.mat.u.flash.value.set(c.r * 1.4, c.g * 1.4, c.b * 1.4, k); }
  get busy() { return !!ANIM[this.anim]; }
  get age() { return this.t; }
  get now() { return this.clock; }

  update(dt: number): void {
    this.t += dt; this.clock += dt;
    this.mat.u.time.value = this.clock;
    this.mat.u.flash.value.w = Math.max(0, this.mat.u.flash.value.w - dt * 4.5);
    this.yawNow = lerp(this.yawNow, this.yawTo, 1 - Math.exp(-dt * 16));
    this.root.rotation.y = this.yawNow;
    const len = ANIM[this.anim];
    if (len && this.t >= len[0]) { this.anim = this.hold; this.t = 0; }
    if (this.beast) { this.beast(dt, this); return; }
    const p = this.aim();
    const k = 1 - Math.exp(-dt * (this.busy ? 26 : 13));
    for (const q of Object.keys(p) as (keyof Pose)[]) this.pose[q] = lerp(this.pose[q], p[q], k);
    this.apply(this.pose);
  }

  private aim(): Pose {
    const c = this.clock, t = this.t;
    const p: Pose = { ...REST };
    if (this.down) { p.lie = 1; p.az = 0.9; p.bz = -1.1; p.hx = 0.2; p.hy = 0.5; return p; }
    const br = Math.sin(c * 2.3);
    p.y = br * 0.006; p.sy = 1 + br * 0.012; p.ax = 0.06 + br * 0.03; p.bx = -0.18 - br * 0.03; p.hx = br * 0.02; p.wx = 0.25;
    if (this.weak) { p.y -= 0.1; p.lean = 0.38; p.hx = 0.18; p.lx = -0.9; p.rx = 0.75; p.ax = -0.5; }
    const u = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
    switch (this.anim) {
      case 'walk': { const s = Math.sin(t * 15); p.lx = s * 0.85; p.rx = -s * 0.85; p.ax = -s * 0.7; p.bx = s * 0.5 - 0.1; p.y = Math.abs(Math.cos(t * 15)) * 0.05; p.lean = 0.12; p.twist = s * 0.1; break; }
      case 'swing': { const a = u(0, 0.17), b = u(0.17, 0.27); p.bx = -2.6 * a + 3.5 * b; p.bz = -0.5 * a + 0.9 * b; p.twist = 0.7 * a - 1.35 * b; p.lean = -0.12 * a + 0.42 * b; p.lx = -0.5 * b; p.rx = 0.45 * b; p.wx = -0.7 * a + 1.5 * b; p.ax = 0.5 * b; break; }
      case 'thrust': { const a = u(0, 0.14), b = u(0.14, 0.22); p.bx = 0.5 * a - 2.0 * b; p.twist = 0.8 * a - 1.4 * b; p.lean = -0.05 * a + 0.4 * b; p.lx = -0.7 * b; p.rx = 0.6 * b; p.wx = 1.2 * a + 0.4 * b; break; }
      case 'shoot': { const a = u(0, 0.22), b = u(0.34, 0.4); p.twist = 1.1; p.hy = -1.0; p.ax = -1.5; p.az = 0.9; p.bx = -1.5; p.bz = -0.3 - 0.5 * a + 0.6 * b; p.wx = 1.5; p.lean = -0.05; p.lx = -0.25; p.rx = 0.3; break; }
      case 'throw': { const a = u(0, 0.18), b = u(0.18, 0.28); p.bx = -2.9 * a + 2.2 * b; p.twist = 0.6 * a - 1.1 * b; p.lean = -0.15 * a + 0.4 * b; p.lx = -0.4 * b; break; }
      case 'punch': { const a = u(0, 0.1), b = u(0.1, 0.18); p.bx = 0.7 * a - 2.3 * b; p.twist = 0.7 * a - 1.5 * b; p.lean = 0.35 * b; p.ax = -1.1 * a + 1.2 * b; p.lx = -0.7 * b; p.rx = 0.6 * b; break; }
      case 'cast': { const a = u(0, 0.3), b = u(0.38, 0.5); p.ax = -2.7 * a + 1.3 * b; p.bx = -2.7 * a + 1.3 * b; p.az = 0.5 * a; p.bz = -0.5 * a; p.hx = -0.35 * a + 0.4 * b; p.lean = -0.18 * a + 0.35 * b; p.y = 0.05 * a; break; }
      case 'charge': p.ax = -0.9 + Math.sin(c * 5) * 0.06; p.bx = -1.2 + Math.sin(c * 5) * 0.06; p.az = 0.35; p.bz = -0.35; p.hx = 0.22; p.y = Math.sin(c * 4) * 0.012; break;
      case 'sing': p.ax = -1.1 + Math.sin(c * 6) * 0.35; p.bx = -1.1 - Math.sin(c * 6) * 0.35; p.hx = -0.2 + Math.sin(c * 6) * 0.08; p.roll = Math.sin(c * 3) * 0.09; p.y = Math.abs(Math.sin(c * 6)) * 0.03; break;
      case 'point': { const a = u(0, 0.2); p.bx = -1.75 * a; p.bz = 0.1; p.twist = -0.35 * a; p.lean = 0.1 * a; p.ax = 0.3 * a; p.wx = -0.4; p.hx = -0.12 * a; break; }
      case 'hurt': { const a = 1 - u(0.05, 0.36); p.lean = -0.55 * a; p.hx = 0.45 * a; p.ax = -0.8 * a; p.bx = -0.9 * a; p.az = 0.7 * a; p.bz = -0.7 * a; break; }
      case 'dodge': { const a = Math.sin(u(0, 0.36) * Math.PI); p.roll = 0.5 * a; p.lean = -0.25 * a; p.lx = 0.4 * a; break; }
      case 'cheer': { const s = Math.abs(Math.sin(t * 6)); p.y = s * 0.12; p.bx = -2.9; p.bz = -0.2; p.ax = -0.4; p.hx = -0.2; p.wx = -0.2; break; }
      case 'fly': p.ax = -2.6; p.bx = -2.8; p.lx = 0.5; p.rx = 0.8; p.lean = 0.3; break;
      case 'land': { const a = 1 - u(0, 0.35); p.y = -0.14 * a; p.lx = -0.9 * a; p.rx = 0.9 * a; p.lean = 0.5 * a; p.bx = -0.4 - 0.6 * a; break; }
      case 'kneel': p.y = -0.13; p.lx = -1.35; p.rx = 0.5; p.lean = 0.2; p.hx = 0.35; p.ax = -0.4; p.bx = -0.5; break;
      case 'raise': { const a = 1 - u(0, 0.7); p.lie = a; break; }
      default:
    }
    return p;
  }

  private apply(p: Pose): void {
    this.body.position.y = 0.32 + p.y; this.body.rotation.set(p.lean, p.twist, p.roll); this.body.scale.y = p.sy;
    this.head.rotation.set(p.hx - p.lean * 0.5, p.hy - p.twist * 0.6, 0);
    this.armL.rotation.set(p.ax, 0, -p.az); this.armR.rotation.set(p.bx, 0, -p.bz);
    this.legL.rotation.x = p.lx; this.legR.rotation.x = p.rx;
    this.legL.position.y = this.legR.position.y = 0.3 + Math.min(0, p.y);
    this.hand.rotation.x = p.wx + 0.35;
    this.cape.rotation.x = 0.14 + p.lean * 0.5 + (this.anim === 'walk' ? 0.55 : 0) + Math.sin(this.clock * 2.1) * 0.05;
    this.root.rotation.x = 0;
    this.root.rotation.order = 'YXZ';
    this.root.rotation.x = -p.lie * Math.PI * 0.48;
    this.lift = 0.02 + p.lie * 0.13;
  }
  /** Extra height the board should add, so someone lying down is not sunk in the ground. */
  lift = 0.02;
}

function beastMotion(dt: number, f: Figure): void {
  void dt;
  const P = f.parts, c = f.now, t = f.age;
  const u = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const w = f.anim === 'walk' ? Math.sin(t * 17) : 0;
  const base = (P.body.userData.y ??= P.body.position.y) as number;
  let y = Math.sin(c * 2.2) * 0.008, z = 0, rx = 0, hx = Math.sin(c * 1.7) * 0.05, rz = 0;
  if (f.floaty) y = Math.sin(c * 2.6) * 0.07;
  if (f.anim === 'bite' || f.anim === 'punch' || f.anim === 'swing') { const a = u(0, 0.18), b = u(0.18, 0.28), d = u(0.32, 0.5); z = (-0.14 * a + 0.5 * b) * (1 - d); rx = (-0.25 * a + 0.4 * b) * (1 - d); hx += (-0.5 * a + 0.8 * b) * (1 - d); y += 0.12 * Math.sin(u(0.1, 0.4) * Math.PI); }
  if (f.anim === 'point' || f.anim === 'cast' || f.anim === 'charge') { hx -= f.anim === 'charge' ? 0.5 : 0.8 * Math.sin(u(0, 0.6) * Math.PI); rx -= 0.12; }
  if (f.anim === 'hurt') { const a = 1 - u(0, 0.36); z = -0.16 * a; rx = -0.3 * a; }
  if (f.anim === 'dodge') rz = 0.4 * Math.sin(u(0, 0.36) * Math.PI);
  if (f.anim === 'walk' && !f.floaty) y += Math.abs(Math.cos(t * 17)) * 0.05;
  if (f.weak) { y -= 0.05; hx += 0.25; }
  const lie = f.down ? 1 : 0;
  P.body.position.y = lerp(P.body.position.y, base + y - lie * base * 0.55, 0.35); P.body.position.z = lerp(P.body.position.z, z, 0.5);
  P.body.rotation.x = lerp(P.body.rotation.x, rx, 0.45); P.body.rotation.z = lerp(P.body.rotation.z, rz + lie * 1.35, 0.3);
  if (P.head !== P.body) P.head.rotation.x = lerp(P.head.rotation.x, hx, 0.45);
  if (P.fl) { P.fl.rotation.x = w * 0.8; P.br.rotation.x = w * 0.8; P.fr.rotation.x = -w * 0.8; P.bl.rotation.x = -w * 0.8; for (const k of ['fl', 'fr', 'bl', 'br']) P[k].visible = !lie; }
  if (P.tail) P.tail.rotation.z = Math.sin(c * 4) * 0.25;
  if (P.wl) {
    if (f.look.body === 'harpy') { const s = Math.sin(c * (f.anim === 'walk' ? 16 : 9)) * 0.7; P.wl.rotation.z = -s; P.wr.rotation.z = s; } else {
      const up = f.anim === 'cast' || f.anim === 'charge' ? -2.4 : f.anim === 'bite' ? -1.8 + 2.4 * u(0.15, 0.28) : -0.15 + Math.sin(c * 1.6) * 0.06;
      P.wl.rotation.x = lerp(P.wl.rotation.x, up, 0.3); P.wr.rotation.x = lerp(P.wr.rotation.x, up, 0.3); P.wl.rotation.z = -0.15; P.wr.rotation.z = 0.15;
    }
  }
}

/** Weapon models, held at the grip and pointing up. */
function arm(s: Shape, kind: string, tier: number, el?: string): void {
  const steel = tier >= 4 ? '#dfe6f2' : tier === 3 ? '#c3cad6' : tier === 2 ? '#aab0bc' : '#959aa6';
  const trim = tier >= 4 ? '#e8b04a' : tier === 3 ? '#b98a3a' : '#5d5a66';
  const glow = el === 'fire' ? '#ff8a3a' : el === 'frost' ? '#9fe0ff' : el === 'storm' ? '#ffe86a' : el === 'dark' ? '#a35bd5' : el === 'light' ? '#fff0b0' : '';
  const blade = glow || steel, g = glow ? 0.7 : 0;
  switch (kind) {
    case 'knife': s.box(0.035, 0.09, 0.035, 0, 0, 0, LEATHER); s.box(0.1, 0.025, 0.04, 0, 0.055, 0, trim); s.taper(0.055, 0.018, 0.012, 0.01, 0.22, 0, 0.17, 0, blade); break;
    case 'sword': s.box(0.035, 0.13, 0.035, 0, -0.02, 0, LEATHER); s.ball(0.03, 0.03, 0.03, 0, -0.1, 0, trim, 0); s.box(0.19, 0.035, 0.045, 0, 0.055, 0, trim); s.box(0.06, 0.42, 0.018, 0, 0.28, 0, blade, [0, 0, 0], g); s.taper(0.06, 0.018, 0.004, 0.006, 0.09, 0, 0.535, 0, blade); break;
    case 'great': s.box(0.04, 0.22, 0.04, 0, -0.05, 0, LEATHER); s.box(0.26, 0.045, 0.06, 0, 0.08, 0, trim); s.box(0.1, 0.62, 0.022, 0, 0.41, 0, blade, [0, 0, 0], g); s.taper(0.1, 0.022, 0.005, 0.006, 0.13, 0, 0.785, 0, blade); break;
    case 'axe': s.cyl(0.022, 0.022, 0.56, 0, 0.16, 0, '#7a5738', 6); s.taper(0.05, 0.03, 0.05, 0.03, 0.12, 0, 0.36, 0, trim); s.tris([0.02, 0.44, 0.012, 0.02, 0.28, 0.012, 0.2, 0.24, 0, 0.02, 0.44, 0.012, 0.2, 0.24, 0, 0.21, 0.48, 0, 0.02, 0.28, -0.012, 0.02, 0.44, -0.012, 0.2, 0.24, 0, 0.02, 0.44, -0.012, 0.21, 0.48, 0, 0.2, 0.24, 0], blade, g); break;
    case 'spear': s.cyl(0.02, 0.02, 1.25, 0, 0.18, 0, '#7a5738', 6); s.taper(0.075, 0.02, 0.004, 0.004, 0.22, 0, 0.9, 0, blade); s.box(0.12, 0.025, 0.03, 0, 0.78, 0, trim); break;
    case 'bow': { const n = 9; for (let i = 0; i < n; i++) { const a = -1.15 + (i / (n - 1)) * 2.3, q = -1.15 + ((i + 1) / (n - 1)) * 2.3; if (i === n - 1) break; const y0 = Math.sin(a) * 0.36, z0 = Math.cos(a) * 0.26 - 0.2, y1 = Math.sin(q) * 0.36, z1 = Math.cos(q) * 0.26 - 0.2; s.box(0.03, Math.hypot(y1 - y0, z1 - z0) + 0.02, 0.035, 0, (y0 + y1) / 2, (z0 + z1) / 2, glow || (tier >= 3 ? '#c98a3a' : '#8a5c35'), [Math.atan2(z1 - z0, y1 - y0), 0, 0], g * 0.6); } s.box(0.008, 0.66, 0.008, 0, 0, -0.09, '#efe8d8'); break; }
    case 'crossbow': s.box(0.05, 0.05, 0.42, 0, 0.02, 0.12, '#7a5738'); s.box(0.4, 0.03, 0.03, 0, 0.04, 0.3, steel); s.box(0.36, 0.008, 0.008, 0, 0.05, 0.2, '#efe8d8'); s.box(0.015, 0.015, 0.26, 0, 0.06, 0.22, trim); break;
    case 'staff': s.cyl(0.02, 0.026, 1.0, 0, 0.2, 0, '#8a6038', 6); if (tier >= 2) { s.ring(0.09, 0.016, 0, 0.78, 0, trim); s.ball(0.045, 0.055, 0.045, 0, 0.78, 0, '#ffd27a', 1, 1.7); } else s.lump(0.05, 0.05, 0.05, 0, 0.72, 0, '#8a6038', 2, 0.2); break;
    case 'rod': s.cyl(0.018, 0.024, 0.46, 0, 0.14, 0, '#5d4152', 6); s.cyl(0.035, 0.035, 0.03, 0, 0.36, 0, trim, 6); s.add(new THREE.OctahedronGeometry(0.065), glow || '#bfe6ff', new THREE.Matrix4().makeTranslation(0, 0.45, 0), 0.05, 1.3); break;
    default:
  }
}

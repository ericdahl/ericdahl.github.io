import * as THREE from 'three';
import type { Sky } from '../data/maps';
import type { BattleMap } from '../sim/types';
import { clamp, lerp } from './canvas';
import { placeProps, type Glow, type PropOut } from './props';
import { Shape, solidMaterial } from './shape';
import type { Soft } from './soft';
import { STEP, TerrainMesh, floorY } from './terrain';
import { CLOUDS, MIST, VH, VW, vista } from './vista';

interface Mood {
  sun: string; sunPow: number; dir: [number, number, number]; up: string; down: string; amb: number;
  top: string; low: string; // backdrop
  lift: [number, number, number]; gain: [number, number, number]; sat: number; vig: number; bloom: number; lamps: number;
  water: string; haze?: string; stars?: boolean;
}
export const MOODS: Record<Sky, Mood> = {
  day: { sun: '#fff0cf', sunPow: 2.9, dir: [-0.55, 1, 0.42], up: '#bcd9f2', down: '#7f8a5c', amb: 1.35, top: '#7fb4cc', low: '#e8dcb4', lift: [0.01, 0.01, 0.03], gain: [1.03, 1.0, 0.95], sat: 1.08, vig: 0.28, bloom: 0.35, lamps: 0.25, water: '#ffffff' },
  dawn: { sun: '#ffd3a8', sunPow: 2.6, dir: [0.8, 0.7, 0.4], up: '#b7c4ea', down: '#8a7a68', amb: 1.25, top: '#7d8fc0', low: '#f4c9a0', lift: [0.02, 0.01, 0.04], gain: [1.05, 0.98, 0.96], sat: 1.05, vig: 0.3, bloom: 0.5, lamps: 0.5, water: '#ffe6d0' },
  dusk: { sun: '#ffbd86', sunPow: 2.8, dir: [-0.9, 0.7, 0.3], up: '#9c9cd4', down: '#6d5a58', amb: 1.4, top: '#3d3566', low: '#e58a5a', lift: [0.03, 0.0, 0.05], gain: [1.04, 0.98, 0.96], sat: 1.0, vig: 0.34, bloom: 0.6, lamps: 0.9, water: '#f0b8a0' },
  night: { sun: '#8fb0ff', sunPow: 1.25, dir: [0.5, 1, 0.35], up: '#5a6cac', down: '#37344f', amb: 1.4, top: '#0c1230', low: '#2a3566', lift: [0.0, 0.01, 0.045], gain: [0.96, 0.98, 1.1], sat: 1.0, vig: 0.45, bloom: 0.8, lamps: 1.15, water: '#6d88c8', stars: true },
  fog: { sun: '#dfe6d8', sunPow: 1.5, dir: [-0.3, 1, 0.5], up: '#c2d2cc', down: '#5c6a58', amb: 1.6, top: '#5f7a78', low: '#b4c2ae', lift: [0.03, 0.05, 0.05], gain: [0.95, 1.0, 0.96], sat: 0.82, vig: 0.35, bloom: 0.5, lamps: 0.9, water: '#a8c0b0', haze: '#a9bcae' },
  snow: { sun: '#fff4e4', sunPow: 2.3, dir: [-0.6, 0.9, 0.5], up: '#c4d8f6', down: '#8a94ae', amb: 1.35, top: '#8aa6c8', low: '#e6ecf4', lift: [0.01, 0.02, 0.05], gain: [0.98, 1.0, 1.05], sat: 0.95, vig: 0.28, bloom: 0.4, lamps: 0.5, water: '#dbe8f6' },
  storm: { sun: '#a9b8dc', sunPow: 1.5, dir: [0.4, 1, 0.55], up: '#6a7ca6', down: '#3a3f55', amb: 1.25, top: '#1b2338', low: '#4d5c7a', lift: [0.0, 0.015, 0.04], gain: [0.94, 0.99, 1.08], sat: 0.88, vig: 0.42, bloom: 0.6, lamps: 1, water: '#7f98c0' },
  indoor: { sun: '#ffe3b8', sunPow: 1.9, dir: [-0.5, 1, 0.6], up: '#8f8aa8', down: '#5a4644', amb: 1.15, top: '#120d18', low: '#2b2030', lift: [0.02, 0.01, 0.03], gain: [1.04, 0.98, 0.94], sat: 1.02, vig: 0.42, bloom: 0.65, lamps: 1.0, water: '#c0b0d0' },
  forge: { sun: '#ffb98a', sunPow: 1.2, dir: [0.3, 1, 0.6], up: '#6d5a78', down: '#7a3a22', amb: 1.1, top: '#140a10', low: '#3d1a14', lift: [0.03, 0.005, 0.02], gain: [1.1, 0.95, 0.86], sat: 1.08, vig: 0.45, bloom: 0.9, lamps: 1.1, water: '#c08060' },
  crypt: { sun: '#a8c4d8', sunPow: 1.0, dir: [0.2, 1, 0.5], up: '#5a6c86', down: '#3a3440', amb: 1.1, top: '#07090f', low: '#1b2230', lift: [0.0, 0.015, 0.03], gain: [0.95, 1.0, 1.06], sat: 0.88, vig: 0.5, bloom: 0.85, lamps: 1.25, water: '#6d90a0' },
  ember: { sun: '#ffb894', sunPow: 1.9, dir: [-0.7, 0.8, 0.4], up: '#7a6890', down: '#5a3c38', amb: 1.3, top: '#1c1024', low: '#8a3f2a', lift: [0.03, 0.0, 0.04], gain: [1.06, 0.97, 0.93], sat: 0.96, vig: 0.42, bloom: 0.8, lamps: 1.1, water: '#d08060' },
  lamp: { sun: '#ffe0a4', sunPow: 1.9, dir: [0.15, 1, 0.5], up: '#7a80b8', down: '#7a5c34', amb: 1.15, top: '#0a0c24', low: '#4a3a5c', lift: [0.02, 0.01, 0.05], gain: [1.08, 1.0, 0.94], sat: 1.05, vig: 0.42, bloom: 0.95, lamps: 1.0, water: '#c0b0d0', stars: true },
};

const FAR = 90;
const quadVert = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** The 3D scene, its camera and the picture-making after it. */
const ease = (k: number) => k * k * (3 - 2 * k);
export class Stage {
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, FAR);
  /** Quarter turns, eased. 0 looks north-west to south-east. */
  yaw = Math.PI / 4;
  yawTo = Math.PI / 4;
  pitch = 0.66;
  target = new THREE.Vector3();
  targetTo = new THREE.Vector3();
  zoom = 10.5; // world units shown top to bottom
  zoomTo = 10.5;
  shake = 0;
  map: BattleMap | null = null;
  terrain = new TerrainMesh();
  mood: Mood = MOODS.day;
  sky: Sky = 'day';
  time = 0;
  /** A shove of the camera towards the board that eases off, for heavy blows. */
  kick = 0;
  /** How far the world is darkened behind a spell, and where that is heading. */
  dim = 0; dimTo = 0;
  /** A blow that bends the picture: where on screen, how strong, how long ago. */
  private bend = { x: 0.5, y: 0.5, n: 0, t: 9 };
  ripple(at: THREE.Vector3, n: number): void { const p = at.clone().project(this.camera); this.bend = { x: p.x * 0.5 + 0.5, y: p.y * 0.5 + 0.5, n, t: 0 }; }
  /** The battle opens from further off and swings round into place. */
  rise = 0;
  /** 2 is everything, 1 drops the costly shadows, 0 also draws fewer, bigger pixels. */
  quality = 2;
  width = 1; height = 1; // css pixels
  private rows = 1;
  pixel = 2; // css pixels per drawn pixel
  flash = 0;
  fade = 0; // to black
  dark = 0; // the same, but asked for by a scene
  /** Slides the picture sideways and up, as a share of the view, to leave room for panels. */
  shift = { x: 0, y: 0 };
  private shiftNow = { x: 0, y: 0 };
  setShift(x: number, y: number): void { this.shift = { x, y }; this.shiftNow = { x, y }; }
  sails: THREE.Mesh[] = [];
  lights: THREE.PointLight[] = [];
  glows: Glow[] = [];

  scenery = new THREE.Group();
  private solid = solidMaterial();
  private sway = solidMaterial({ sway: true });
  sun = new THREE.DirectionalLight();
  hemi = new THREE.HemisphereLight();
  private rt!: THREE.WebGLRenderTarget;
  private bloomA!: THREE.WebGLRenderTarget;
  private bloomB!: THREE.WebGLRenderTarget;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private bright: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;
  private comp: THREE.ShaderMaterial;

  /** Draws with the graphics card, or on the processor where there is none to be had. */
  constructor(private renderer: THREE.WebGLRenderer | Soft) {
    if (renderer instanceof THREE.WebGLRenderer) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.autoClear = true;
    }
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target, this.hemi, this.terrain.group, this.scenery);
    for (let i = 0; i < 8; i++) { const l = new THREE.PointLight('#ffb861', 0, 5, 1.6); this.lights.push(l); this.scene.add(l); }
    const mk = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    this.bright = mk('varying vec2 vUv; uniform sampler2D a; void main() { vec3 c = texture2D(a, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(min(c, vec3(4.0)) * smoothstep(0.85, 1.6, l), 1.0); }', { a: { value: null } });
    this.blur = mk('varying vec2 vUv; uniform sampler2D a; uniform vec2 d; void main() { vec3 c = texture2D(a, vUv).rgb * 0.227; c += (texture2D(a, vUv + d * 1.38).rgb + texture2D(a, vUv - d * 1.38).rgb) * 0.316; c += (texture2D(a, vUv + d * 3.23).rgb + texture2D(a, vUv - d * 3.23).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }', { a: { value: null }, d: { value: new THREE.Vector2() } });
    this.comp = mk(COMPOSITE, {
      a: { value: null }, z: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, top: { value: new THREE.Color() }, low: { value: new THREE.Color() },
      lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3() }, sat: { value: 1 }, vig: { value: 0.3 }, bloom: { value: 0.5 }, far: { value: FAR }, t: { value: 0 }, haze: { value: new THREE.Vector4() },
      stars: { value: 0 }, vista: { value: null }, inv: { value: new THREE.Matrix4() }, cloud: { value: 0 }, mist: { value: 0 }, dim: { value: 0 }, bend: { value: new THREE.Vector4() }, flash: { value: 0 }, fade: { value: 0 }, scroll: { value: new THREE.Vector2() },
    });
    this.resize(1280, 720, 1);
  }

  private dpr = 1;
  resize(w: number, h: number, dpr: number): void {
    this.width = w; this.height = h; this.dpr = dpr;
    // Aim for about 400 drawn rows, in whole device pixels
    const rows = h * dpr, r = this.renderer, card = r instanceof THREE.WebGLRenderer;
    this.pixel = Math.max(1, Math.round(rows / (card && this.quality > 0 ? 420 : 300))) / dpr;
    const lw = Math.ceil(w / this.pixel), lh = Math.ceil(h / this.pixel);
    this.rows = lh;
    if (!card) { r.resize(lw, lh); return; }
    r.setPixelRatio(1);
    r.setSize(Math.round(w * dpr), Math.round(h * dpr), false);
    this.rt?.dispose(); this.bloomA?.dispose(); this.bloomB?.dispose();
    this.rt = new THREE.WebGLRenderTarget(lw, lh, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.rt.depthTexture = new THREE.DepthTexture(lw, lh, THREE.FloatType);
    this.rt.depthTexture.minFilter = this.rt.depthTexture.magFilter = THREE.NearestFilter;
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.bloomA = new THREE.WebGLRenderTarget(lw >> 1, lh >> 1, o);
    this.bloomB = new THREE.WebGLRenderTarget(lw >> 1, lh >> 1, o);
  }

  setQuality(q: number): void {
    if (q === this.quality) return;
    this.quality = q;
    const n = q > 1 ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== n) { this.sun.shadow.mapSize.set(n, n); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.resize(this.width, this.height, this.dpr);
  }

  private back: THREE.DataTexture | null = null;
  setMood(k: Sky): void {
    this.sky = k;
    const m = (this.mood = MOODS[k]);
    this.sun.color.set(m.sun); this.sun.intensity = m.sunPow;
    this.hemi.color.set(m.up); this.hemi.groundColor.set(m.down); this.hemi.intensity = m.amb;
    const u = this.comp.uniforms;
    u.top.value.set(m.top); u.low.value.set(m.low);
    u.lift.value.set(...m.lift); u.gain.value.set(...m.gain); u.sat.value = m.sat; u.vig.value = m.vig; u.bloom.value = m.bloom;
    u.stars.value = m.stars ? 1 : 0;
    u.cloud.value = CLOUDS[k] ?? 0; u.mist.value = MIST[k] ?? 0;
    this.back?.dispose();
    this.back = new THREE.DataTexture(vista(k), VW, VH, THREE.RGBAFormat);
    this.back.wrapS = THREE.RepeatWrapping; this.back.magFilter = this.back.minFilter = THREE.NearestFilter; this.back.needsUpdate = true;
    u.vista.value = this.back;
    const hz = new THREE.Color(m.haze ?? '#000000');
    u.haze.value.set(hz.r, hz.g, hz.b, m.haze ? 1 : 0);
    this.terrain.water.uniforms.light.value.set(m.water);
  }

  setMap(m: BattleMap, sky: Sky, banner = { c1: '#3f6f8f', c2: '#d9a441' }): void {
    this.map = m;
    this.setMood(sky);
    this.terrain.build(m);
    this.terrain.water.uniforms.rain.value = m.rain ? 1 : 0;
    this.scenery.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.scenery.clear();
    this.sails = [];
    const out: PropOut = { solid: new Shape(), sway: new Shape(), glows: [], spins: [], banner };
    placeProps(m, out);
    for (const [s, mat] of [[out.solid, this.solid], [out.sway, this.sway]] as const) {
      if (s.empty) continue;
      const mesh = new THREE.Mesh(s.geometry(), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      this.scenery.add(mesh);
    }
    for (const sp of out.spins) {
      const s = new Shape();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2, c = Math.cos(a), q = Math.sin(a);
        s.box(0.07, 1.7, 0.05, c * 0.9, q * 0.9, 0, '#5f4229', [0, 0, a - Math.PI / 2]);
        s.box(0.36, 1.25, 0.03, c * 1.05 - q * 0.2, q * 1.05 + c * 0.2, 0.01, '#e6dabf', [0, 0, a - Math.PI / 2]);
      }
      s.cyl(0.12, 0.12, 0.14, 0, 0, 0, '#4a3526', 8, [Math.PI / 2, 0, 0]);
      const mesh = new THREE.Mesh(s.geometry(), this.solid);
      mesh.position.set(sp.x, sp.y, sp.z);
      mesh.castShadow = true;
      this.sails.push(mesh);
      this.scenery.add(mesh);
    }
    // The strongest lamps get real lights
    this.glows = out.glows;
    const best = [...out.glows].sort((a, b) => b.power - a.power).slice(0, 6);
    this.lights.forEach((l, i) => {
      const g = best[i];
      l.intensity = 0; l.userData = {};
      if (!g) return;
      l.position.set(g.x, g.y + 0.1, g.z); l.color.set(g.color); l.distance = g.range; l.userData = { p: g.power * this.mood.lamps * 1.6, s: i };
    });
    const cx = (m.w - 1) / 2, cz = (m.h - 1) / 2, r = Math.hypot(m.w, m.h) / 2 + 2;
    const d = new THREE.Vector3(...this.mood.dir).normalize();
    this.sun.position.set(cx, 2, cz).addScaledVector(d, 30);
    this.sun.target.position.set(cx, 2, cz);
    const c = this.sun.shadow.camera;
    c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 5; c.far = 60;
    c.updateProjectionMatrix();
    this.target.set(cx, 1.4, cz);
    this.targetTo.copy(this.target);
  }

  rebuildTerrain(): void { if (this.map) this.terrain.build(this.map); }

  look(x: number, y: number, snap = false): void {
    if (!this.map) return;
    const xi = clamp(Math.round(x), 0, this.map.w - 1), yi = clamp(Math.round(y), 0, this.map.h - 1);
    this.targetTo.set(x, this.map.height[yi * this.map.w + xi] * STEP * 0.8 + 0.5, y);
    if (snap) this.target.copy(this.targetTo);
  }
  turn(d: number): void { this.yawTo += (d * Math.PI) / 2; }

  private place(): void {
    const c = this.camera;
    const a = this.width / this.height;
    // Lock the view height to whole drawn pixels so textures sit still
    const h = this.zoom * (1 - this.kick * 0.1) * (1 + ease(this.rise) * 0.45), yaw = this.yaw - ease(this.rise) * 0.7, pitch = this.pitch - ease(this.rise) * 0.16;
    const ox = -this.shiftNow.x * h * a, oy = this.shiftNow.y * h;
    c.top = h / 2 + oy; c.bottom = -h / 2 + oy; c.left = (-h * a) / 2 + ox; c.right = (h * a) / 2 + ox;
    c.updateProjectionMatrix();
    const off = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    c.position.copy(this.target).addScaledVector(off, 40);
    c.up.set(0, 1, 0);
    c.lookAt(this.target);
    c.updateMatrixWorld();
    // Snap to the drawn-pixel grid
    const px = h / this.rows;
    const right = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1);
    const sx = c.position.dot(right), sy = c.position.dot(up);
    const j = this.shake * 0.12;
    c.position.addScaledVector(right, Math.round(sx / px) * px - sx + Math.sin(this.time * 71) * j).addScaledVector(up, Math.round(sy / px) * px - sy + Math.cos(this.time * 83) * j);
    c.updateMatrixWorld();
  }

  update(dt: number): void {
    this.time += dt;
    const k = 1 - Math.exp(-dt * 7);
    this.yaw = lerp(this.yaw, this.yawTo, 1 - Math.exp(-dt * 8));
    if (Math.abs(this.yaw - this.yawTo) < 0.0015) this.yaw = this.yawTo;
    this.target.lerp(this.targetTo, k);
    this.zoom = lerp(this.zoom, this.zoomTo, k);
    this.shiftNow.x = lerp(this.shiftNow.x, this.shift.x, k); this.shiftNow.y = lerp(this.shiftNow.y, this.shift.y, k);
    this.shake = Math.max(0, this.shake - dt * 3.2);
    this.flash = Math.max(0, this.flash - dt * 3);
    this.kick = Math.max(0, this.kick - dt * (0.6 + this.kick * 2.4));
    this.rise = Math.max(0, this.rise - dt / 2.4); this.bend.t += dt;
    this.dim = lerp(this.dim, this.dimTo, 1 - Math.exp(-dt * 6));
    this.solid.u.time.value = this.sway.u.time.value = this.time;
    this.terrain.water.uniforms.t.value = this.terrain.lava.uniforms.t.value = this.time;
    for (const s of this.sails) s.rotation.z = this.time * 0.55;
    for (const l of this.lights) if (l.userData.p) l.intensity = l.userData.p * (0.88 + 0.12 * Math.sin(this.time * 9 + l.userData.s * 2.3) * Math.sin(this.time * 5.3 + l.userData.s));
    this.place();
  }

  render(): void {
    const r = this.renderer;
    if (!(r instanceof THREE.WebGLRenderer)) { r.render(this); return; }
    r.setRenderTarget(this.rt);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(this.scene, this.camera);
    const pass = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { this.quad.material = m; r.setRenderTarget(to); r.render(this.quad, this.quadCam); };
    this.bright.uniforms.a.value = this.rt.texture;
    pass(this.bright, this.bloomA);
    for (let i = 0; i < 2; i++) {
      this.blur.uniforms.a.value = this.bloomA.texture; this.blur.uniforms.d.value.set((1 + i) / this.bloomA.width, 0); pass(this.blur, this.bloomB);
      this.blur.uniforms.a.value = this.bloomB.texture; this.blur.uniforms.d.value.set(0, (1 + i) / this.bloomA.height); pass(this.blur, this.bloomA);
    }
    const u = this.comp.uniforms;
    u.a.value = this.rt.texture; u.z.value = this.rt.depthTexture; u.b.value = this.bloomA.texture;
    u.px.value.set(1 / this.rt.width, 1 / this.rt.height); u.t.value = this.time; u.flash.value = this.flash; u.fade.value = Math.max(this.fade, this.dark);
    const q = this.bend, bk = q.t / 0.55; u.bend.value.set(q.x, q.y, bk * 0.75, bk < 1 ? q.n * (1 - bk) * (1 - bk) * 0.03 : 0);
    u.dim.value = this.dim; u.inv.value.multiplyMatrices(this.camera.matrixWorld, this.camera.projectionMatrixInverse);
    // The scenery slides as the board turns, and a little as the view moves
    u.scroll.value.set(this.yaw / (Math.PI * 2), 0);
    pass(this.comp, null);
  }

  /** World point to CSS pixels. */
  project(x: number, y: number, z: number): { x: number; y: number } {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height };
  }

  /** The tile under a point on screen, taking height into account. */
  pick(px: number, py: number): { x: number; y: number } | null {
    const m = this.map;
    if (!m) return null;
    const ndc = new THREE.Vector3((px / this.width) * 2 - 1, 1 - (py / this.height) * 2, -1).unproject(this.camera);
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    let best: { x: number; y: number } | null = null, bt = Infinity;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (m.terr[y * m.w + x] === 'void') continue;
      const lo = [x - 0.5, -1.5, y - 0.5], hi = [x + 0.5, floorY(m, x, y), y + 0.5];
      let t0 = -Infinity, t1 = Infinity;
      const o = [ndc.x, ndc.y, ndc.z], d = [dir.x, dir.y, dir.z];
      for (let k = 0; k < 3; k++) {
        const a = (lo[k] - o[k]) / d[k], b = (hi[k] - o[k]) / d[k];
        t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      }
      if (t0 <= t1 && t0 < bt) { bt = t0; best = { x, y }; }
    }
    return best;
  }
}

const COMPOSITE = `
varying vec2 vUv;
uniform sampler2D a, z, b, vista; uniform mat4 inv; uniform float cloud, mist, dim; uniform vec4 bend; uniform vec2 px, scroll; uniform vec3 top, low, lift, gain; uniform float sat, vig, bloom, far, t, stars, flash, fade; uniform vec4 haze;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
vec2 at; // where this pixel looks, once any blow has bent the picture
float D(vec2 o) { return texture2D(z, (floor(at / px) + 0.5 + o) * px).r * far; }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() {
  at = vUv;
  if (bend.w != 0.0) { vec2 v = (vUv - bend.xy) * vec2(px.y / px.x, 1.0); float m = length(v); at -= v / max(m, 0.001) * vec2(px.x / px.y, 1.0) * bend.w * smoothstep(0.11, 0.0, abs(m - bend.z)); }
  vec2 uv = (floor(at / px) + 0.5) * px;
  vec3 c = texture2D(a, uv).rgb;
  float d = D(vec2(0.0));
  bool sky = d > far * 0.995;
  float l = D(vec2(-1, 0)), r = D(vec2(1, 0)), u = D(vec2(0, 1)), w = D(vec2(0, -1));
  // Backdrop: two colours, drifting bands of mist, a few stars
  float g = uv.y + (n(uv * vec2(3.0, 7.0) + vec2(t * 0.02 + scroll.x * 3.8, 0.0)) - 0.5) * 0.22;
  vec3 back = mix(low, top, smoothstep(0.05, 0.95, floor(g * 14.0 + h(floor(uv / px)) * 0.9) / 14.0));
  back += low * 0.16 * smoothstep(0.55, 0.8, n(uv * vec2(2.4, 9.0) + vec2(t * 0.03 + scroll.x * 3.8, 3.0)));
  if (stars > 0.5) { vec2 s = floor(uv / px) + floor(scroll * 200.0); back += vec3(0.8, 0.85, 1.0) * step(0.9985, h(s)) * (0.5 + 0.5 * sin(t * 2.0 + h(s.yx) * 40.0)) * uv.y; }
  vec3 air = back;
  // Three cut-out layers, each hazier the further off it stands
  float asp = px.y / px.x;
  for (int i = 0; i < 3; i++) {
    float q = float(i);
    vec4 v = texture2D(vista, vec2(scroll.x * (1.0 + q * 0.35) + uv.x * asp * (0.2 + q * 0.03) + 0.31 * q, uv.y * 0.94 + 0.03));
    float on = i == 0 ? v.r : i == 1 ? v.g : v.b;
    vec3 tone = mix(low, top, 0.55 + q * 0.1) * (0.98 - q * 0.17);
    if (stars > 0.5) tone *= 0.8 - q * 0.12;
    tone = mix(tone, low, smoothstep(0.75 - q * 0.12, 0.1, uv.y) * (stars > 0.5 ? 0.5 : 0.75));
    back = mix(back, tone, on * 0.92);
    if (i > 0) back += (i == 1 ? 1.0 - v.b : v.b) * v.a * vec3(1.0, 0.68, 0.3) * (stars > 0.5 ? 0.9 : 0.45) * on;
  }
  if (sky) c = mix(back, c, clamp(texture2D(a, uv).a, 0.0, 1.0)) + 0.0;
  else {
    vec3 wp = (inv * vec4(uv * 2.0 - 1.0, d / far * 2.0 - 1.0, 1.0)).xyz;
    if (cloud > 0.0) { float k = n(wp.xz * 0.2 + vec2(t * 0.11, t * 0.05)) * 0.65 + n(wp.xz * 0.47 + vec2(t * 0.16, -t * 0.03)) * 0.35; c *= 1.0 - cloud * smoothstep(0.42, 0.62, k); }
    float far1 = max(max(l, r), max(u, w)) - d;       // something behind us: we are an edge
    float lx = l + r - 2.0 * d, ly = u + w - 2.0 * d; // creases
    float convex = max(lx, ly);
    float ink = smoothstep(0.35, 0.6, far1);
    float lit = smoothstep(0.035, 0.09, convex) * (1.0 - smoothstep(0.22, 0.34, far1));
    float cave = smoothstep(0.05, 0.16, -min(lx, ly)) * (1.0 - step(0.35, -min(l, min(r, min(u, w))) + d));
    c *= 1.0 + 0.3 * lit;
    c *= 1.0 - 0.22 * cave;
    c = mix(c, c * vec3(0.2, 0.17, 0.26), ink * 0.85);
    if (haze.a > 0.5) c = mix(c, haze.rgb, 0.07 + 0.24 * smoothstep(0.35, 0.8, n(uv * vec2(3.0, 6.0) + vec2(t * 0.05, t * 0.01))));
  }
  // The cut edge of the land sinks into the air below it
  if (!sky) { vec3 wp = (inv * vec4(uv * 2.0 - 1.0, d / far * 2.0 - 1.0, 1.0)).xyz; c = mix(c, air, clamp((-0.12 - wp.y) / 1.05, 0.0, 1.0) * 0.8); }
  if (!sky && mist > 0.0) { vec3 wp = (inv * vec4(uv * 2.0 - 1.0, d / far * 2.0 - 1.0, 1.0)).xyz; float k = n(wp.xz * 0.45 + vec2(t * 0.13, t * 0.06)) * 0.6 + n(wp.xz * 1.1 - vec2(t * 0.09, 0.0)) * 0.4; c = mix(c, mix(low, top, 0.25) * 1.05, clamp(mist * smoothstep(1.5, -0.2, wp.y - k * 0.9) * (0.35 + k), 0.0, 0.55)); }
  // A spell draws the light out of everything that is not burning
  c *= 1.0 - dim * 0.62 * (1.0 - smoothstep(0.75, 1.35, max(c.r, max(c.g, c.b))));
  c += texture2D(b, uv).rgb * bloom * (1.0 + dim * 0.6);
  c = c * gain + lift * 0.35;
  float lum = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(vec3(lum), c, sat);
  c = c * (1.0 + c * 0.12) / (1.0 + c * 0.42);        // soft shoulder
  c *= 1.32;
  vec2 q = uv - 0.5;
  c *= 1.0 - vig * smoothstep(0.18, 0.85, dot(q, q) * 1.9);
  c = mix(c, min(vec3(1.0), c * 2.4 + 0.12) * vec3(1.0, 0.98, 0.92), flash);
  c *= 1.0 - fade;
  gl_FragColor = vec4(srgb(clamp(c, 0.0, 1.0)), 1.0);
}`;

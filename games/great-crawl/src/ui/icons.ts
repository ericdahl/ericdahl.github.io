import * as THREE from 'three';
import { HAIR, OUTFITS, PIECES, RECIPES, RES, SKIN } from '../sim/data';
import { Baby } from '../render/figure';
import { looseGeo, pieceGeo, shotGeo, cookieGeo } from '../render/things';
import { plush, U } from '../render/mats';
import { Geo } from '../render/geo';
import { canvas } from '../render/textures';
import { Bunny, Gus3D, duck, flop, moss, six, starGeo } from '../render/beasts3d';
import type { Who } from '../sim/story';

/** Pictures of every item, taken of the real shapes at start-up. */
export class Icons {
  private at = new Map<string, [number, number]>(); private sheet: HTMLCanvasElement; private C = 112; private N = 8;
  constructor(r: THREE.WebGLRenderer) {
    const L: [string, THREE.BufferGeometry][] = []; for (const q of RES) L.push([q.id, looseGeo(q.id)]); for (const p of PIECES) L.push([p.id === 'nest' ? 'nest' : `p-${p.id}`, pieceGeo(p.id, 0)]); L.push(['sock', looseGeo('sock')], ['yarn', shotGeo('yarn')], ['pom', shotGeo('pom')], ['cookie', cookieGeo()]);
    { const g = new Geo(); starGeo(g, 1.2, 0.34); L.push(['star', g.make()]); } for (const q of RECIPES) if (q.id !== 'yarn' && q.id !== 'snack') L.push([q.id, tool(q.id)]); L.push(['snack', looseGeo('loop')]);
    const C = this.C, n = this.N, rows = Math.ceil(L.length / n), [cv, g2] = canvas(n * C, rows * C, false); this.sheet = cv; const t = new THREE.WebGLRenderTarget(C, C, { samples: 4 }), s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 100), sun = new THREE.DirectionalLight(0xfff0d8, 2.6), m = plush(), mesh = new THREE.Mesh(L[0][1], m); sun.position.set(-3, 6, 5); s.add(sun, new THREE.HemisphereLight(0xffffff, 0xd9bfa0, 2), mesh);
    const px = new Uint8Array(C * C * 4), rim = U.rim.value.clone(), glow = U.glow.value; const sunny = U.sunny.value.clone(); U.sunny.value.setRGB(0, 0, 0); U.rim.value.setRGB(0.6, 0.55, 0.5); U.glow.value = 1; const tm = r.toneMapping, bg = r.getClearAlpha(); r.toneMapping = THREE.NoToneMapping; r.setClearColor(0, 0);
    L.forEach(([id, geo], i) => {
      geo.computeBoundingBox(); const b = geo.boundingBox!, c = b.getCenter(new THREE.Vector3()), q = b.getSize(new THREE.Vector3()), R = Math.max(q.x, q.y, q.z) * 0.62 + q.length() * 0.12; mesh.geometry = geo; mesh.position.copy(c).negate().add(new THREE.Vector3(0, 40, 0)); const back = id === 'p-picture' ? Math.PI : 0, a = 0.55 + back, D = R / Math.sin((14 * Math.PI) / 180); cam.position.set(Math.sin(a) * D * 0.87, 40 + D * 0.42, Math.cos(a) * D * 0.87); cam.lookAt(0, 40, 0); r.setRenderTarget(t); r.clear(); r.render(s, cam); r.readRenderTargetPixels(t, 0, 0, C, C, px);
      g2.putImageData(this.flip(g2, px, C), (i % n) * C, Math.floor(i / n) * C); this.at.set(id, [(i % n) * C, Math.floor(i / n) * C]);
    });
    r.setRenderTarget(null); r.toneMapping = tm; r.setClearAlpha(bg); U.rim.value.copy(rim); U.sunny.value.copy(sunny); U.glow.value = glow; t.dispose(); m.dispose(); for (const [, geo] of L) geo.dispose();
  }
  private who = ''; private crowd: HTMLCanvasElement | null = null;
  /** Alex in each outfit, with the hair and skin picked in the game. */
  people(r: THREE.WebGLRenderer, hair: number, skin: number): void {
    const k = `${hair},${skin}`; if (k === this.who) return; this.who = k; const C = 160, n = OUTFITS.length, [cv, g2] = canvas(n * C, C, false), t = new THREE.WebGLRenderTarget(C, C, { samples: 4 }), s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 100), sun = new THREE.DirectionalLight(0xfff0d8, 2.4), px = new Uint8Array(C * C * 4); sun.position.set(-3, 6, 6); s.add(sun, new THREE.HemisphereLight(0xffffff, 0xe6cdb0, 2.2)); cam.position.set(1.2, 41.5, 5.2); cam.lookAt(0, 40.85, 0); const sunny = U.sunny.value.clone(); U.sunny.value.setRGB(0, 0, 0); const tm = r.toneMapping, a = r.getClearAlpha(), sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.setClearColor(0, 0);
    OUTFITS.forEach((o, i) => { const b = new Baby(o, HAIR[hair], SKIN[skin]); b.root.position.y = 40; b.pose('sit', 0, 0.2, 0); s.add(b.root); r.setRenderTarget(t); r.clear(); r.render(s, cam); r.readRenderTargetPixels(t, 0, 0, C, C, px); s.remove(b.root); g2.putImageData(this.flip(g2, px, C), i * C, 0); b.root.traverse((q) => (q as THREE.Mesh).geometry?.dispose()); }); r.setRenderTarget(null); r.toneMapping = tm; r.setClearAlpha(a); r.shadowMap.autoUpdate = sh; U.sunny.value.copy(sunny); t.dispose(); this.crowd = cv;
  }
  private mugs = new Map<string, HTMLCanvasElement>();
  /** Everyone's face, for when they talk. Drawn once, the first time it is wanted. */
  faces(r: THREE.WebGLRenderer): void {
    if (this.mugs.size) return; const C = 184, t = new THREE.WebGLRenderTarget(C, C, { samples: 4 }), s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 100), sun = new THREE.DirectionalLight(0xfff0d8, 2.4), px = new Uint8Array(C * C * 4), sunny = U.sunny.value.clone(); U.sunny.value.setRGB(0, 0, 0); sun.position.set(-3, 6, 6); s.add(sun, new THREE.HemisphereLight(0xffffff, 0xe6cdb0, 2.2)); const tm = r.toneMapping, a = r.getClearAlpha(), sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.setClearColor(0, 0);
    const gus = new Gus3D(), old = new Bunny('dust', false, plush()), L: [string, THREE.Object3D, number, number, number, number][] = [['moss', moss(), 1.75, 2.1, 0.45, 5.4], ['flop', flop(), 2.4, 0.1, 0.3, 5.6], ['six', six(), 1.45, 0.8, 0.45, 5.2], ['squeak', duck(), 4.7, 1.8, 0.45, 13], ['dust', old.root, 0.95, 0.2, 0.3, 5.2], ['gus', gus.root, 1.7, 5, 0.25, 11]];
    for (const [id, o, y, z, side, far] of L) { o.position.set(0, 40, 0); s.add(o); cam.position.set(Math.sin(side) * far, 40 + y + far * 0.13, z + Math.cos(side) * far); cam.lookAt(0, 40 + y, z); r.setRenderTarget(t); r.clear(); r.render(s, cam); r.readRenderTargetPixels(t, 0, 0, C, C, px); s.remove(o); const [cv, g2] = canvas(C, C, false); g2.putImageData(this.flip(g2, px, C), 0, 0); this.mugs.set(id, cv); }
    r.setRenderTarget(null); r.toneMapping = tm; r.setClearAlpha(a); r.shadowMap.autoUpdate = sh; U.sunny.value.copy(sunny); t.dispose();
  }
  face(g: CanvasRenderingContext2D, who: Who | string, outfit: string, x: number, y: number, s: number): void { if (who === 'alex') { this.person(g, Math.max(0, OUTFITS.findIndex((o) => o.id === outfit)), x, y + s * 0.2, s * 1.5); return; } const m = this.mugs.get(who); if (m) g.drawImage(m, x - s / 2, y - s / 2, s, s); }
  person(g: CanvasRenderingContext2D, i: number, x: number, y: number, s: number): void { if (this.crowd) g.drawImage(this.crowd, i * 160, 0, 160, 160, x - s / 2, y - s / 2, s, s); }
  private flip(g: CanvasRenderingContext2D, px: Uint8Array, C: number): ImageData { const im = g.createImageData(C, C); for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const f = ((C - 1 - y) * C + x) * 4, o = (y * C + x) * 4, al = px[f + 3] / 255; for (let k = 0; k < 3; k++) { const v = al ? Math.min(1, px[f + k] / 255 / al) : 0; im.data[o + k] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); } im.data[o + 3] = px[f + 3]; } return im; }
  draw(g: CanvasRenderingContext2D, id: string, x: number, y: number, s: number): void { const a = this.at.get(id); if (a) g.drawImage(this.sheet, a[0], a[1], this.C, this.C, x - s / 2, y - s / 2, s, s); }
}
function tool(id: string): THREE.BufferGeometry {
  const g = new Geo(), oak = 0xcf9a5f, red = 0xe8745c, sun = 0xf3b843, cream = 0xfdf6e6;
  if (id === 'rattle') g.look({ col: sun, mat: 'wood', rz: -0.5 }).limb(0, -0.6, 0, 0, 0.35, 0, 0.12).ball(0.4).look({ col: red, x: 0.36, y: 0.66, rz: -0.5 }).ball(1.05, 1.05, 1.05, 16).look({ col: 0x6fb1dc, x: 0.36, y: 0.66, rz: -0.5 }).ring(0.54, 0.1, 20, 6);
  if (id === 'maraca') { g.look({ col: 0x8a5a3a, mat: 'wood', rz: -0.5 }).limb(0, -0.8, 0, 0, 0.35, 0, 0.12).look({ col: 0x8b5b8f, x: 0.4, y: 0.78, rz: -0.5 }).ball(1.1, 1.35, 1.1, 16); for (let i = 0; i < 6; i++) { const t = i * 1.05; g.look({ col: 0xf3c94b, mat: 'glow', x: 0.4 + Math.cos(t) * 0.5, y: 0.78, z: Math.sin(t) * 0.52 }).ball(0.2, 0.2, 0.2, 8); } }
  if (id === 'snips') { for (const s of [-1, 1]) { g.look({ col: s < 0 ? 0x3f9c97 : 0x4db3ad, x: s * 0.42, y: -0.6, rx: Math.PI / 2 }).ring(0.36, 0.13, 20, 8).look({ col: 0xc9d2d8, mat: 'metal' }).limb(s * 0.2, -0.25, s * 0.05, -s * 0.28, 1.1, s * 0.05, 0.13, 0.1); } g.look({ col: sun, y: 0.16 }).ball(0.24, 0.24, 0.4, 8); }
  if (id === 'scoop') g.look({ col: 0x6fb1dc, rz: -0.6 }).limb(0, -1, 0, 0, 0.3, 0, 0.12, 0.09).look({ col: 0x6fb1dc, x: 0.42, y: 0.65, rz: -0.6 }).ball(0.8, 1.1, 0.3, 16).look({ col: 0x558fb5, x: 0.42, y: 0.65, z: 0.1, rz: -0.6 }).ball(0.6, 0.85, 0.24, 14);
  if (id === 'flinger') g.look({ col: oak, mat: 'wood' }).limb(0, -0.9, 0, 0, 0.1, 0, 0.14).limb(0, 0.1, 0, -0.55, 0.9, 0, 0.12).limb(0, 0.1, 0, 0.55, 0.9, 0, 0.12).look({ col: red }).limb(-0.55, 0.85, 0, 0, 0.6, 0.4, 0.05).limb(0.55, 0.85, 0, 0, 0.6, 0.4, 0.05).look({ col: 0xeee9f5, mat: 'fabric', y: 0.62, z: 0.45 }).ball(0.42);
  if (id === 'lantern') g.look({ col: 0xffd98a, mat: 'glow' }).ball(1, 1.25, 1, 14).look({ col: 0x7a6040, mat: 'metal', y: 0.5 }).cyl(0.4, 0.25, 0.06).look({ col: 0x7a6040, mat: 'metal', y: 0.75, rx: Math.PI / 2 }).ring(0.32, 0.05, 18, 6);
  if (id === 'booties') for (const s of [-1, 1]) g.look({ col: 0x8b5b8f, col2: cream, mat: 'knit', x: s * 0.5 }).limb(0, 0.8, -0.2, 0, 0.3, -0.2, 0.36).limb(0, 0.28, -0.1, 0, 0.26, 0.5, 0.36, 0.33).look({ col: cream, mat: 'fabric', x: s * 0.5, y: 1.05, z: -0.2 }).ring(0.32, 0.14, 16, 6).look({ col: sun, x: s * 0.5, y: 0.3, z: 0.9 }).ball(0.24);
  if (id === 'cape') { g.look({ col: red, col2: cream, mat: 'knit' }); const n = 6, id2: number[][] = []; for (let j = 0; j <= n; j++) { id2.push([]); for (let i = 0; i <= n; i++) { const u = i / n - 0.5, v = j / n; id2[j].push(g.v(u * (0.7 + v * 1.3), 1 - v * 1.9, Math.sin(u * 9) * 0.1 * v + v * 0.3, 0, 0.2, 1, u * 5, v * 5)); } } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g.quad(id2[j][i], id2[j + 1][i], id2[j + 1][i + 1], id2[j][i + 1]); g.look({ col: cream, mat: 'fabric', y: 1.05 }).ring(0.34, 0.09, 18, 6); }
  return g.make();
}

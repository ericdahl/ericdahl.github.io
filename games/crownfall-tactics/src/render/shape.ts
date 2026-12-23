import * as THREE from 'three';
import { hash2 } from './canvas';

/** Collects coloured solids into one flat-shaded mesh. */
export class Shape {
  private pos: number[] = [];
  private col: number[] = [];
  private nor: number[] = [];
  private glow: number[] = [];
  private m = new THREE.Matrix4();
  private c = new THREE.Color();

  add(g: THREE.BufferGeometry, color: string, at: THREE.Matrix4, vary = 0.05, glow = 0): this {
    const s = g.index ? g.toNonIndexed() : g;
    const p = s.getAttribute('position');
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const n = new THREE.Vector3(), e = new THREE.Vector3();
    this.c.set(color);
    for (let i = 0; i < p.count; i += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, i + k).applyMatrix4(at);
      n.copy(v[1]).sub(v[0]).cross(e.copy(v[2]).sub(v[0]));
      if (n.lengthSq() < 1e-14) continue;
      n.normalize();
      const f = 1 + (hash2(Math.round(n.x * 9) + this.pos.length, Math.round(n.z * 9), 3) - 0.5) * 2 * vary;
      for (let k = 0; k < 3; k++) {
        this.pos.push(v[k].x, v[k].y, v[k].z);
        this.nor.push(n.x, n.y, n.z);
        this.col.push(this.c.r * f, this.c.g * f, this.c.b * f);
        this.glow.push(glow);
      }
    }
    return this;
  }
  private at(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    return this.m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)).clone();
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: string, r: [number, number, number] = [0, 0, 0], glow = 0, vary = 0.04) {
    return this.add(BOX, color, this.at(x, y, z, ...r, w, h, d), vary, glow);
  }
  /** A box whose top is a different size from its foot. */
  taper(w0: number, d0: number, w1: number, d1: number, h: number, x: number, y: number, z: number, color: string, r: [number, number, number] = [0, 0, 0]) {
    const g = new THREE.BoxGeometry(1, 1, 1);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) > 0; p.setX(i, p.getX(i) * (t ? w1 : w0)); p.setZ(i, p.getZ(i) * (t ? d1 : d0)); }
    return this.add(g, color, this.at(x, y, z, ...r, 1, h, 1), 0.04);
  }
  ball(rx: number, ry: number, rz: number, x: number, y: number, z: number, color: string, detail = 1, glow = 0, vary = 0.04) {
    return this.add(detail >= 2 ? ICO2 : detail === 1 ? ICO1 : ICO0, color, this.at(x, y, z, 0, 0, 0, rx, ry, rz), vary, glow);
  }
  cyl(r0: number, r1: number, h: number, x: number, y: number, z: number, color: string, sides = 8, r: [number, number, number] = [0, 0, 0], glow = 0, vary = 0.04) {
    return this.add(new THREE.CylinderGeometry(r1, r0, h, sides, 1), color, this.at(x, y, z, ...r), vary, glow);
  }
  ring(rad: number, tube: number, x: number, y: number, z: number, color: string, r: [number, number, number] = [0, 0, 0], glow = 0, seg = 16) {
    return this.add(new THREE.TorusGeometry(rad, tube, 5, seg), color, this.at(x, y, z, ...r), 0.04, glow);
  }
  /** Rough rock or foliage: a ball with its points pushed about. */
  lump(rx: number, ry: number, rz: number, x: number, y: number, z: number, color: string, seed: number, rough = 0.25, detail = 1, vary = 0.09) {
    const g = (detail >= 2 ? ICO2 : ICO1).clone();
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const k = Math.round(p.getX(i) * 50) * 7 + Math.round(p.getY(i) * 50) * 13 + Math.round(p.getZ(i) * 50) * 29;
      const f = 1 + (hash2(k, seed, 5) - 0.5) * 2 * rough;
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
    }
    return this.add(g, color, this.at(x, y, z, 0, seed, 0, rx, ry, rz), vary);
  }
  /** Any triangles: a flat list of points. */
  tris(points: number[], color: string, glow = 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    return this.add(g, color, new THREE.Matrix4(), 0.02, glow);
  }
  get empty() { return !this.pos.length; }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.glow, 1));
    return g;
  }
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ICO0 = new THREE.IcosahedronGeometry(1, 0);
const ICO1 = new THREE.IcosahedronGeometry(1, 1);
const ICO2 = new THREE.IcosahedronGeometry(1, 2);

/** The one lit material everything solid uses: vertex colours, a glow channel, and a flash for hits. */
export function solidMaterial(opts: { sway?: boolean } = {}): THREE.MeshLambertMaterial & { u: { flash: { value: THREE.Vector4 }; time: { value: number } } } {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }) as THREE.MeshLambertMaterial & { u: { flash: { value: THREE.Vector4 }; time: { value: number } } };
  m.u = { flash: { value: new THREE.Vector4(1, 1, 1, 0) }, time: { value: 0 } };
  m.onBeforeCompile = (s) => {
    s.uniforms.uFlash = m.u.flash;
    s.uniforms.uTime = m.u.time;
    s.vertexShader = `attribute float glow;\nvarying float vGlow;\nuniform float uTime;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlow = glow;${opts.sway ? `
      vec4 wp0 = modelMatrix * vec4(position, 1.0);
      float gust = smoothstep(0.55, 1.0, sin(wp0.x * 0.42 + wp0.z * 0.2 - uTime * 1.1) * 0.6 + sin(uTime * 0.37) * 0.4);
      float sw = max(0.0, position.y - 0.1) * (0.045 + gust * 0.1);
      transformed.x += sin(uTime * 1.7 + wp0.x * 1.3 + wp0.z) * sw;
      transformed.z += cos(uTime * 1.3 + wp0.z * 1.1) * sw * 0.7;` : ''}`);
    s.fragmentShader = `varying float vGlow;\nuniform vec4 uFlash;\n${s.fragmentShader}`.replace('#include <opaque_fragment>', `
      outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.6, clamp(vGlow, 0.0, 1.0));
      outgoingLight *= 1.0 + max(0.0, vGlow - 1.0);
      outgoingLight = mix(outgoingLight, uFlash.rgb, uFlash.a);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `solid${opts.sway ? 's' : ''}`;
  return m;
}

import * as THREE from 'three';

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; s: number; grow: number; g: number; drag: number; r: number; gg: number; b: number; k: number; a: number }
const MAX = 900;
/** Every puff, spark and drop. One cloud of points. */
export class Fx {
  private l: P[] = []; private pos = new Float32Array(MAX * 3); private col = new Float32Array(MAX * 4); private mis = new Float32Array(MAX * 2); private geo = new THREE.BufferGeometry(); private mat: THREE.ShaderMaterial; pts: THREE.Points; scale = 1;
  constructor(scene: THREE.Scene) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('tint', new THREE.BufferAttribute(this.col, 4)); this.geo.setAttribute('mis', new THREE.BufferAttribute(this.mis, 2));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 }, amb: { value: 1 } }, vertexShader: 'attribute vec4 tint; attribute vec2 mis; varying vec4 c; varying float k; uniform float h; void main(){ c = tint; k = mis.y; vec4 q = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*q; gl_PointSize = clamp(mis.x*h/max(.5,-q.z), 0., 160.); }',
      fragmentShader: `varying vec4 c; varying float k; uniform float amb; void main(){ vec2 p = gl_PointCoord*2.-1.; float d = length(p), a; vec3 col = c.rgb;
        if (k < .5) { a = smoothstep(1., .25, d)*.85; col *= amb*(1.-.25*p.y); }
        else if (k < 1.5) { a = pow(max(0., 1.-d), 2.2) + smoothstep(.12,.0,abs(p.x))*smoothstep(1.,.0,abs(p.y))*.8 + smoothstep(.12,.0,abs(p.y))*smoothstep(1.,.0,abs(p.x))*.8; }
        else if (k < 2.5) { a = smoothstep(1.,.85,d)*(d > .62 ? .9 : .25); }
        else if (k < 3.5) { vec2 q = vec2(p.x*1.15, -p.y*1.1+.25); float h2 = q.x*q.x + pow(q.y - .62*sqrt(abs(q.x)), 2.); a = smoothstep(.72,.62,h2); }
        else { float t = atan(p.y,p.x); a = smoothstep(.0,.06, (.62+.32*cos(t*5.+1.57)) - d); }
        if (a*c.a < .01) discard; gl_FragColor = vec4(col, a*c.a);
        #include <colorspace_fragment>
      }` });
    this.pts = new THREE.Points(this.geo, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 8; scene.add(this.pts);
  }
  add(k: 'puff' | 'spark' | 'ring' | 'heart' | 'star', n: number, x: number, y: number, z: number, col: number, o: { v?: number; up?: number; s?: number; life?: number; g?: number; drag?: number; grow?: number; box?: number; a?: number } = {}): void {
    const c = new THREE.Color(col); for (let i = 0; i < Math.ceil(n * this.scale); i++) { if (this.l.length >= MAX) this.l.shift(); const a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), v = (o.v ?? 3) * (0.4 + Math.random() * 0.8), b = o.box ?? 0.4; this.l.push({ x: x + (Math.random() - 0.5) * 2 * b, y: y + (Math.random() - 0.5) * b, z: z + (Math.random() - 0.5) * 2 * b, vx: Math.cos(a) * q * v, vy: u * v * 0.6 + (o.up ?? 1), vz: Math.sin(a) * q * v, t: 0, life: (o.life ?? 0.9) * (0.7 + Math.random() * 0.6), s: (o.s ?? 0.6) * (0.7 + Math.random() * 0.6), grow: o.grow ?? 0, g: o.g ?? 4, drag: o.drag ?? 2, r: c.r, gg: c.g, b: c.b, k: ['puff', 'spark', 'ring', 'heart', 'star'].indexOf(k), a: o.a ?? 1 }); }
  }
  update(dt: number, h: number, amb: number): void {
    this.mat.uniforms.h.value = h; this.mat.uniforms.amb.value = amb; let n = 0; const keep: P[] = [];
    for (const p of this.l) { p.t += dt; if (p.t > p.life) continue; keep.push(p); const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d - p.g * dt; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const q = p.t / p.life; this.pos.set([p.x, p.y, p.z], n * 3); this.col.set([p.r, p.gg, p.b, p.a * Math.min(1, (1 - q) * 2.2)], n * 4); this.mis.set([p.s * (1 + p.grow * q), p.k], n * 2); n++; }
    this.l = keep; this.geo.setDrawRange(0, n); for (const a of ['position', 'tint', 'mis']) (this.geo.attributes[a] as THREE.BufferAttribute).needsUpdate = true;
  }
}

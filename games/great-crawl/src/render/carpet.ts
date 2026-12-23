import * as THREE from 'three';
import { rng } from '../sim/util';
import { LIT, POOL, U, poolUniforms } from './mats';

/** Rug pile: one patch of tufts that travels with Alex and takes its colour and depth from the painted floor. */
export class Carpet {
  mesh: THREE.Mesh | null = null; private at = { value: new THREE.Vector2() };
  constructor(private scene: THREE.Scene) {}
  build(n: number, size: number): void {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; } if (!n) return;
    const r = rng(9), g = new THREE.InstancedBufferGeometry(), pos: number[] = [], nor: number[] = [], ix: number[] = [], B = 4;
    for (let i = 0; i < B; i++) { const a = (i / B) * Math.PI + r(), c = Math.cos(a), s = Math.sin(a), ox = (r() - 0.5) * 0.36, oz = (r() - 0.5) * 0.36, lx = (r() - 0.5) * 0.5, lz = (r() - 0.5) * 0.5, w = 0.12, b = pos.length / 3; pos.push(ox - c * w, 0, oz - s * w, ox + c * w, 0, oz + s * w, ox - c * w * 0.95 + lx * 0.5, 0.7, oz - s * w * 0.95 + lz * 0.5, ox + c * w * 0.95 + lx * 0.5, 0.7, oz + s * w * 0.95 + lz * 0.5, ox + lx * 0.8, 1, oz + lz * 0.8); for (let k = 0; k < 5; k++) nor.push(lx * 0.5, 1, lz * 0.5); ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix);
    const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = r() * size; o[i * 4 + 1] = r() * size; o[i * 4 + 2] = r() * 6.28; o[i * 4 + 3] = r(); } g.setAttribute('off', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), at = this.at;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { rugs: U.rugs, shade: U.shade, at, push: U.push, time: U.time, ...poolUniforms() });
      s.vertexShader = `attribute vec4 off; uniform sampler2D rugs, shade; uniform vec2 at; uniform vec4 push[8]; uniform float time; varying vec3 vRug; varying float vPool;\n${POOL}` + s.vertexShader.replace('#include <begin_vertex>', `
        const float SZ = ${size.toFixed(1)}; vec2 root = mod(off.xy - at, SZ) + at - SZ*.5; vec4 rg = texture2D(rugs, root / vec2(340., 290.));
        float deep = max(0., rg.a*255. - 90.) / 100., e = length(root - at) / (SZ*.5), tall = deep * (.34 + off.w*.34) * smoothstep(1., .72, e) * step(.2, rg.a);
        float cs = cos(off.z), sn = sin(off.z); vec3 transformed = vec3(position.x*cs - position.z*sn, 0., position.x*sn + position.z*cs); transformed *= smoothstep(0., .12, tall);
        vec2 bend = vec2(0.); float flat_ = 1.; for (int i = 0; i < 8; i++) { vec2 d = root - push[i].xz; float l = length(d), q = smoothstep(push[i].w, push[i].w*.35, l) * step(push[i].y, .8); bend += d / max(l, .01) * q; flat_ = min(flat_, 1. - q*.62); }
        transformed.xz += root + bend * position.y * tall * 1.1 + position.y*tall*.07*vec2(sin(time*1.3 + root.x*.4), cos(time*1.1 + root.y*.5)); transformed.y = position.y * tall * flat_;
        vPool = pool(vec3(root.x, transformed.y, root.y), vec3(0., 1., 0.));
        vRug = rg.rgb * mix(.55, 1.22, position.y) * (.9 + off.w*.2) * (1. - .8*texture2D(shade, root / vec2(340., 290.)).r);`);
      s.fragmentShader = 'uniform vec3 sunny; varying float vPool; varying vec3 vRug;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vRug;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <opaque_fragment>', `${LIT} outgoingLight += diffuseColor.rgb * sunny * vPool * lit;\n#include <opaque_fragment>`);
    };
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.scene.add(this.mesh);
  }
  update(x: number, z: number): void { this.at.value.set(x, z); }
}

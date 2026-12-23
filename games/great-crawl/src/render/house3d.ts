import * as THREE from 'three';
import { CEIL, ROOMS, type Decal, type House, type Part } from '../sim/house';
import { Geo } from './geo';
import { DROP, plush, U } from './mats';
import { canvas, floorMap, picture } from './textures';

export function addPart(g: Geo, p: Part): void {
  g.look({ col: p.col, col2: p.col2, mat: p.mat, x: p.x, y: p.y, z: p.z, rx: p.tx, ry: p.yaw, rz: p.tz });
  if (p.sh === 'box') g.box(p.w, p.h, p.d, p.bev);
  else if (p.sh === 'cyl') g.cyl(p.w / 2, p.h, p.bev);
  else if (p.sh === 'cone') g.cone(p.w / 2, p.h, p.mat === 'glow' ? p.w * 0.32 : 0, 18);
  else {
    g.look({ col: p.col, col2: p.col2, mat: p.mat, x: p.x, y: p.y + p.h / 2, z: p.z, rx: p.tx, ry: p.yaw, rz: p.tz, ...(p.sh === 'ring' ? { rx: p.d < p.w * 0.5 ? Math.PI / 2 : 0, sz: p.d < p.w * 0.5 ? 1 : p.d / p.w } : {}) });
    if (p.sh === 'ball') g.ball(p.w, p.h, p.d, p.w > 9 ? 22 : p.w > 2.5 ? 14 : 8);
    else if (p.sh === 'cushion') g.ball(p.w * 1.03, p.h * 1.08, p.d * 1.03, 24, 0.42);
    else g.ring(p.w / 2 - Math.min(p.w * 0.08, 1.2), Math.min(p.w * 0.08, 1.2, p.d < p.w * 0.5 ? 9 : p.h / 2 + 0.4), 28, 8);
  }
}

export class House3D {
  group = new THREE.Group(); lint = new THREE.Group(); water: THREE.Mesh; beams = new THREE.Group(); tv: THREE.Mesh | null = null; bubble: THREE.Mesh;
  private patches: { m: THREE.Mesh; nx: number; nz: number }[] = [];
  constructor(h: House) {
    const maps = floorMap(h); U.rugs.value = maps.rugs; U.shade.value = maps.shade;
    // Furniture: one mesh for each room, split by whether it throws a shadow
    const by = new Map<string, Geo>();
    for (const p of h.parts) { const k = `${p.room}${p.cast && p.h > 0.5 ? 1 : 0}`; if (!by.has(k)) by.set(k, new Geo()); addPart(by.get(k)!, p); }
    const mat = plush(); for (const [k, g] of by) { const m = new THREE.Mesh(g.make(), mat); m.castShadow = k.endsWith('1'); m.receiveShadow = true; m.name = k; this.group.add(m); }
    this.shell(h);
    this.words(h.decals);
    // Lint
    const lg = new Geo(); for (let i = 0; i < 90; i++) { const a = (i * 0.618) % 1, b = ((i * 7) % 26) / 26; lg.look({ col: [0x9b94a8, 0x857e94, 0xb0a9bb][i % 3], mat: 'fabric', x: 259 + a * 26, y: b * 26, z: 108.6 + ((i * 13) % 7) * 0.7 }).ball(6 + (i % 4) * 1.6, 5 + (i % 3) * 1.6, 5, 8); }
    const lm = new THREE.Mesh(lg.make(), plush()); lm.castShadow = lm.receiveShadow = true; this.lint.add(lm); this.group.add(this.lint);
    // The flood
    const w = h.world.water[0], wg = new THREE.PlaneGeometry(w.x1 - w.x0, w.z1 - w.z0, 60, 60).rotateX(-Math.PI / 2).translate((w.x0 + w.x1) / 2, w.y, (w.z0 + w.z1) / 2);
    this.water = new THREE.Mesh(wg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: U.time, me: U.me, sky: { value: new THREE.Color(0.8, 0.95, 1) }, lit: { value: 1 }, shade: U.shade },
      vertexShader: `uniform float time; varying vec3 vW; varying float vH; void main(){ vec3 p = position; float h = sin(p.x*.23+time*1.1)*.10 + sin(p.z*.31-time*.9)*.10 + sin((p.x+p.z)*.13+time*.6)*.12; p.y += h; vH = h; vW = p; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float time, lit; uniform vec3 me, sky; varying vec3 vW; varying float vH;
        float w(vec2 p){ vec2 q = p; float v = 0.; for(int i=0;i<3;i++){ q += vec2(sin(q.y*1.3+time*.7), cos(q.x*1.1-time*.6))*.7; v += sin(q.x)*sin(q.y); q *= 1.55; } return v/3.; }
        void main(){ float c = w(vW.xz*.42); float ca = pow(clamp(1.-abs(c)*2.2,0.,1.),5.); vec3 v = normalize(cameraPosition - vW); float f = pow(1.-clamp(v.y,0.,1.),3.);
        vec3 deep = vec3(.12,.44,.58), sh = vec3(.36,.74,.80); vec3 col = mix(deep, sh, .45+vH*1.5+c*.14); col += ca*.30; col = mix(col, sky, f*.65); float d = length(vW.xz-me.xz); col += .25*smoothstep(.06,0.,abs(fract(d*.35-time*.7)-.5)-.44)*smoothstep(14.,3.,d)*step(me.y,3.5);
        float sp = pow(clamp(w(vW.xz*1.7+4.)*1.3,0.,1.),12.); col += sp*1.1; gl_FragColor = vec4(col*lit, .80 + f*.2);
#include <tonemapping_fragment>

        #include <colorspace_fragment>
        }` }));
    this.water.renderOrder = 2; this.group.add(this.water);
    const b = h.spots.bubble; this.bubble = new THREE.Mesh(new THREE.SphereGeometry(3, 28, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: U.time }, vertexShader: `uniform float time; varying vec3 n, v; void main(){ vec3 p = position*(1.+.03*sin(time*2.+position.y*2.)); n = normalize(normalMatrix*normal); vec4 q = modelViewMatrix*vec4(p,1.); v = normalize(-q.xyz); gl_Position = projectionMatrix*q; }`, fragmentShader: `uniform float time; varying vec3 n, v; void main(){ float f = pow(1.-abs(dot(n,v)),2.); vec3 c = .55+.45*cos(6.28*(f*1.4+n.y*.3+time*.1+vec3(0.,.33,.67))); float s = pow(max(0.,dot(n,normalize(vec3(.4,.8,.4)))),40.); gl_FragColor = vec4(mix(vec3(1.),c,.7)+s, .12+f*.7+s);
#include <colorspace_fragment>

      }` })); this.bubble.position.set(b.x, b.y, b.z); this.bubble.renderOrder = 4; this.group.add(this.bubble);
  }

  private shell(h: House): void {
    const g = new Geo(), W = (x: number, y: number, z: number, w: number, hh: number, d: number, col: number, mat: 'wall' | 'wood' | 'plain' = 'wall', col2 = 0xffffff, bev = 0.02) => { g.look({ col, col2, mat, x, y, z }).box(w, hh, d, bev); };
    // Walls: each room's side as thin slabs so every room has its own paper
    const holes: Record<string, [number, number][]> = { 'nursery+z': [[80, 104]], 'bath+z': [[160, 184]], 'laundry+z': [[260, 284]], 'hall-z': [[80, 104], [160, 184], [260, 284]], 'hall+z': [[40, 80], [290, 314]], 'living-z': [[40, 80]], 'living+x': [[200, 240]], 'kitchen-z': [[290, 314]], 'kitchen-x': [[200, 240]] };
    const DOOR = 50, T = 1.5, SK = 5;
    for (const r of ROOMS) {
      const two = new THREE.Color(r.wall).lerp(new THREE.Color(1, 1, 1), 0.35).getHex();
      for (const side of ['-z', '+z', '-x', '+x']) {
        const alongX = side[1] === 'z', a0 = alongX ? r.x0 : r.z0, a1 = alongX ? r.x1 : r.z1, at = (side[0] === '-' ? (alongX ? r.z0 : r.x0) - T / 2 : (alongX ? r.z1 : r.x1) + T / 2), into = side[0] === '-' ? 1 : -1;
        const put = (a: number, b: number, y0: number, y1: number, col: number, m: 'wall' | 'wood' | 'plain', off = 0, th = T) => { const c = (a + b) / 2, l = b - a; if (l <= 0) return; alongX ? W(c, y0, at + into * off, l, y1 - y0, th, col, m, two, m === 'wood' ? 0.25 : 0.01) : W(at + into * off, y0, c, th, y1 - y0, l, col, m, two, m === 'wood' ? 0.25 : 0.01); };
        const win = h.windows.filter((w) => (alongX ? Math.abs(w.z - (side[0] === '-' ? r.z0 : r.z1)) < 1 && w.x > r.x0 && w.x < r.x1 : Math.abs(w.x - (side[0] === '-' ? r.x0 : r.x1)) < 1 && w.z > r.z0 && w.z < r.z1));
        const cuts: [number, number, number, number][] = [...(holes[r.id + side] ?? []).map(([a, b]) => [a, b, 0, DOOR] as [number, number, number, number]), ...win.map((w) => { const c = alongX ? w.x : w.z; return [c - w.w / 2, c + w.w / 2, w.y, w.y + w.h] as [number, number, number, number]; })].sort((p, q) => p[0] - q[0]);
        let a = a0; for (const [p, q, y0, y1] of cuts) {
          put(a, p, 0, CEIL, r.wall, 'wall'); if (y0 > 0) put(p, q, 0, y0, r.wall, 'wall'); put(p, q, y1, CEIL, r.wall, 'wall');
          put(a, p, 0, SK, r.trim, 'wood', 0.7, 1.2); if (y0 > 0) put(p, q, 0, SK, r.trim, 'wood', 0.7, 1.2);
          // Frames
          put(p - 2.4, p + 0.4, y0 ? y0 - 1.6 : 0, y1 + 2.4, r.trim, 'wood', 0.6, 2); put(q - 0.4, q + 2.4, y0 ? y0 - 1.6 : 0, y1 + 2.4, r.trim, 'wood', 0.6, 2); put(p, q, y1 - 0.2, y1 + 2.4, r.trim, 'wood', 0.6, 2);
          if (y0) { put(p - 3, q + 3, y0 - 2, y0, r.trim, 'wood', 1.2, 4); const m = (p + q) / 2; put(m - 0.5, m + 0.5, y0, y1, r.trim, 'wood', 0, 0.8); put(p, q, (y0 + y1) / 2 - 0.5, (y0 + y1) / 2 + 0.5, r.trim, 'wood', 0, 0.8); }
          a = q;
        }
        put(a, a1, 0, CEIL, r.wall, 'wall'); put(a, a1, 0, SK, r.trim, 'wood', 0.7, 1.2); put(a0, a1, CEIL - 3, CEIL, r.trim, 'wood', 0.7, 1.4);
      }
    }
    const walls = new THREE.Mesh(g.make(), plush()); walls.receiveShadow = true; this.group.add(walls);
    // Floors and ceiling
    const f = new Geo(), wtr = h.world.water[0], slab = (x0: number, z0: number, x1: number, z1: number, y: number, col: number, col2: number, mat: Part['mat'], up = 1) => { const n = 12; f.look({ col, col2, mat }); const id: number[][] = []; for (let j = 0; j <= n; j++) { id.push([]); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * j) / n; id[j].push(f.v(x, y, z, 0, up, 0, x, z)); } } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) up > 0 ? f.quad(id[j][i], id[j + 1][i], id[j + 1][i + 1], id[j][i + 1]) : f.quad(id[j][i], id[j][i + 1], id[j + 1][i + 1], id[j + 1][i]); };
    for (const r of ROOMS) { const c2 = r.id === 'kitchen' ? 0x9cc0b0 : 0xffffff; if (r.id === 'bath') { slab(r.x0, wtr.z1, r.x1, r.z1, 0, r.floor, c2, r.mat); slab(r.x0, r.z0, r.x1, wtr.z1, wtr.bed, 0xa8d4dc, c2, r.mat); } else slab(r.x0, r.z0, r.x1, r.z1, 0, r.floor, c2, r.mat); }
    for (const [a, b, c, d] of [[80, 110, 104, 113], [160, 110, 184, 113], [260, 110, 284, 113], [40, 147, 80, 150], [290, 147, 314, 150], [185, 200, 188, 240]]) slab(a, b, c, d, 0, 0x8a5a3a, 0xffffff, 'wood');
    f.look({ col: 0xd9ecee, mat: 'tile', x: 169, y: wtr.bed, z: wtr.z1 + 0.01 }).box(92, -wtr.bed, 0.6, 0.1);
    const fl = new THREE.Mesh(f.make(), plush({ floor: true })); fl.receiveShadow = true; this.group.add(fl);
    const ce = new Geo(); ce.look({ col: 0xfaf3e4, mat: 'plain' }); const q = [ce.v(-2, CEIL, -2, 0, -1, 0, 0, 0), ce.v(342, CEIL, -2, 0, -1, 0, 1, 0), ce.v(342, CEIL, 292, 0, -1, 0, 1, 1), ce.v(-2, CEIL, 292, 0, -1, 0, 0, 1)]; ce.quad(q[0], q[1], q[2], q[3]); this.group.add(new THREE.Mesh(ce.make(), plush()));
    // Windows: the sky outside, and light coming in
    for (const w of h.windows) {
      const sky = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.h), new THREE.ShaderMaterial({ uniforms: { day: this.day, time: U.time, snow: { value: h.festive ? 1 : 0 }, wide: { value: w.w / w.h } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float day, time, snow, wide; varying vec2 u; void main(){ vec3 d = mix(vec3(1.,.96,.82), vec3(.62,.84,1.), u.y), n = mix(vec3(.10,.13,.30), vec3(.03,.05,.16), u.y), k = mix(vec3(1.,.62,.36), vec3(.55,.42,.62), u.y); vec3 c = day > .5 ? mix(k,d,(day-.5)*2.) : mix(n,k,day*2.); c *= mix(1., 1.9, day); vec2 g = fract(u*9.)-.5; float s = step(.965, fract(sin(dot(floor(u*9.),vec2(12.9,78.2)))*43758.5)); c += s*smoothstep(.10,.0,length(g))*(1.-day)*(.7+.3*sin(time*2.+u.x*40.));
          // A garden a long way off, and snow in December
          float hill = .16 + .05*sin(u.x*7.) + .03*sin(u.x*17.+2.), tree = .05*abs(sin(u.x*31.))*step(.5, fract(u.x*2.3+.2)); vec3 land = mix(mix(vec3(.05,.08,.13), vec3(.30,.22,.24), min(1.,day*2.)), mix(vec3(.55,.70,.42), vec3(.86,.90,.96), snow), max(0.,day*2.-1.)); c = mix(c, land*mix(1.,1.5,day), smoothstep(.012,-.012,u.y-hill-tree));
          if (snow > .5) for (int i = 0; i < 4; i++) { float k = float(i), z = 9. + k*6.; vec2 p = vec2(u.x*wide, u.y)*z + vec2(sin(time*.4+k)*.8 + k*3.1, time*(1.1+k*.35)); vec2 cell = floor(p); float r = fract(sin(dot(cell, vec2(41.3,289.1)))*43758.5); vec2 o = fract(p)-.5-(vec2(r, fract(r*57.))-.5)*.6; c += (1.-c*.35)*step(.45,r)*smoothstep(.13,.03,length(o))*mix(.35,.9,day); c = mix(c, vec3(.92,.95,1.)*mix(.3,1.5,day), smoothstep(.05,.0,u.y-.02-.015*sin(u.x*20.))*.8); }
          gl_FragColor = vec4(c,1.);
#include <colorspace_fragment>

        }` }));
      sky.position.set(w.x - w.nx * 0.9, w.y + w.h / 2, w.z - w.nz * 0.9); sky.rotation.y = Math.atan2(w.nx, w.nz); this.group.add(sky);
      const L = 90, bg = new THREE.BufferGeometry(), sd: [number, number, number] = [w.nz, 0, -w.nx], pos: number[] = [], uv: number[] = [], ix: number[] = [], ln: number[] = [], drop = -DROP; // a slanting box of light, which swings with the hour
      for (let i = 0; i < 6; i++) { const t = (i / 5 - 0.5) * w.w, b = pos.length / 3; for (const [far, up] of [[0, 0], [0, 1], [1, 1], [1, 0]]) { pos.push(w.x + sd[0] * t + w.nx * far * L, w.y + up * w.h + far * L * drop, w.z + sd[2] * t + w.nz * far * L); ln.push(sd[0] * far * L, 0, sd[2] * far * L); uv.push(far, up); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.setAttribute('sway', new THREE.Float32BufferAttribute(ln, 3)); bg.setIndex(ix);
      const bm = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { day: this.day, sun: this.sun, lean: U.lean, time: U.time }, vertexShader: 'attribute vec3 sway; uniform float lean; varying vec2 u; varying vec3 w; void main(){ u = uv; w = position + sway*lean; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: `uniform float day, time; uniform vec3 sun; varying vec2 u; varying vec3 w; void main(){ float a = (.8+.2*sin(w.x*.21+w.z*.17+w.y*.3+time*.25))* (1.-u.x)*smoothstep(0.,.12,u.x)*smoothstep(0.,.15,u.y)*smoothstep(1.,.85,u.y); a *= smoothstep(0.,6.,w.y); gl_FragColor = vec4(mix(vec3(.25,.35,.7), sun, day)*a*mix(.035,.055,day), 1.); }` })); bm.renderOrder = 6; bm.frustumCulled = false; this.beams.add(bm);
    }
    this.group.add(this.beams); void this.patches;
  }
  day = { value: 1 }; sun = { value: new THREE.Color(1, 0.9, 0.7) };

  private words(list: Decal[]): void {
    const C = 256, n = Math.ceil(Math.sqrt(list.length)), [cv, g] = canvas(n * C, n * C), pos: number[] = [], uv: number[] = [], nor: number[] = [], ix: number[] = [];
    list.forEach((d, i) => {
      const cx = (i % n) * C, cy = Math.floor(i / n) * C, as = d.w / d.h, w = as > 1 ? C : C * as, h = as > 1 ? C / as : C; g.save(); g.beginPath(); g.rect(cx, cy, w, h); g.clip(); g.translate(cx, cy);
      if (d.pic) picture(g, d.pic, w, h); else { if (d.bg) { g.fillStyle = d.bg; const r = w * 0.14; g.beginPath(); g.roundRect(0, 0, w, h, r); g.fill(); g.lineWidth = w * 0.05; g.strokeStyle = d.col; g.stroke(); } g.fillStyle = d.col; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = h * (d.bg ? 0.8 : 0.95); g.font = `800 ${fs}px "Baloo 2", sans-serif`; const m = g.measureText(d.text).width; if (m > w * 0.92) { fs *= (w * 0.92) / m; g.font = `800 ${fs}px "Baloo 2", sans-serif`; } g.fillText(d.text, w / 2, h * 0.56); }
      g.restore(); const b = pos.length / 3, c = Math.cos(d.yaw), s = Math.sin(d.yaw), T = n * C;
      for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(d.x + (a * d.w * c) / 2, d.y + (e * d.h) / 2, d.z - (a * d.w * s) / 2); nor.push(s, 0, c); uv.push((cx + (a > 0 ? w : 0)) / T, 1 - (cy + (e > 0 ? 0 : h)) / T); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.setIndex(ix);
    const m = new THREE.Mesh(bg, new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; this.group.add(m);
  }
}

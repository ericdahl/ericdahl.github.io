import * as THREE from 'three';
import { layers } from './textures';

export const WINDOWS = 5;
const v4 = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
/** Uniforms every material shares. */
export const U = {
  pats: { value: null as THREE.DataArrayTexture | null }, rugs: { value: null as THREE.Texture | null }, shade: { value: null as THREE.Texture | null },
  rim: { value: new THREE.Color(0.5, 0.45, 0.4) }, time: { value: 0 }, glow: { value: 1 }, push: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -99, 0, 1)) }, me: { value: new THREE.Vector3() },
  /** The windows, for the light they throw: where (x, z, half width, sill), which way (nx, nz, height), and the room they light. */
  winA: { value: v4(WINDOWS) }, winB: { value: v4(WINDOWS) }, winR: { value: v4(WINDOWS) }, sunny: { value: new THREE.Color(0, 0, 0) }, lean: { value: 0 },
  /** 1 on High: glossy floors and other small luxuries. */
  fine: { value: 1 },
};
export function initMats(): void { U.pats.value = layers(); }

/** How far down the light falls for each step into the room. The visible beams use the same slope. */
export const DROP = 0.62;
export const POOL = `
  uniform vec4 winA[${WINDOWS}], winB[${WINDOWS}], winR[${WINDOWS}]; uniform vec3 sunny; uniform float lean;
  float pane(float u, float v, float hw, float h, float e){
    return smoothstep(-e, e, u+hw) * smoothstep(-e, e, hw-u) * smoothstep(-e, e, v) * smoothstep(-e, e, h-v) * smoothstep(.1, .7+e*1.4, abs(u)) * smoothstep(.1, .7+e*1.4, abs(v-h*.5));
  }
  /* Window light lying on a surface at p that faces n. */
  float pool(vec3 p, vec3 n){
    float s = 0.;
    for (int i = 0; i < ${WINDOWS}; i++) {
      vec4 a = winA[i], b = winB[i], r = winR[i]; if (p.x < r.x-2. || p.z < r.y-2. || p.x > r.z+2. || p.z > r.w+2.) continue;
      vec2 q = p.xz - a.xy; float t = dot(q, b.xy); if (t < .5) continue;
      float u = dot(q, vec2(b.y, -b.x)) - lean*t, m = pane(u, p.y + t*${DROP} - a.w, a.z, b.z, .16 + t*.011);
      vec3 l = normalize(vec3(-b.x - b.y*lean, ${DROP}, -b.y + b.x*lean)); s += m * clamp(dot(n, l)*1.55, 0., 1.) * smoothstep(150., 70., t);
    }
    return s;
  }
  /* What a shiny surface sees of the windows. */
  float glint(vec3 p, vec3 d, float blur){
    float s = 0.;
    for (int i = 0; i < ${WINDOWS}; i++) {
      vec4 a = winA[i], b = winB[i], r = winR[i]; if (p.x < r.x || p.z < r.y || p.x > r.z || p.z > r.w) continue;
      float k = -dot(d.xz, b.xy); if (k < .02) continue; float t = dot(p.xz - a.xy, b.xy) / k; vec3 h = p + d*t;
      s += pane(dot(h.xz - a.xy, vec2(b.y, -b.x)), h.y - a.w, a.z, b.z, .5 + t*blur);
    }
    return s;
  }
`;
export const poolUniforms = () => ({ winA: U.winA, winB: U.winB, winR: U.winR, sunny: U.sunny, lean: U.lean });
/** How much of the sun gets here past whatever is in the way: 1 in the open, 0 in shadow. */
export const LIT = `
  float lit = 1.;
  #if NUM_DIR_LIGHTS > 0
    { float nl = dot(normal, directionalLights[0].direction); vec3 full = diffuseColor.rgb * directionalLights[0].color * max(nl, 0.) * RECIPROCAL_PI;
      lit = mix(1., clamp(dot(reflectedLight.directDiffuse, vec3(1.)) / max(dot(full, vec3(1.)), .0005), 0., 1.), smoothstep(.08, .3, nl)); }
  #endif
`;

const VERT_HEAD = `attribute vec3 tone; attribute vec3 pat; varying vec3 vTone; varying vec3 vPat; varying vec3 vW;\n`;
const FRAG_HEAD = `precision highp sampler2DArray; uniform sampler2DArray pats; uniform sampler2D rugs, shade; uniform vec3 rim; uniform float glowK, fine; varying vec3 vTone; varying vec3 vPat; varying vec3 vW;
  // How shiny each pattern is, in the order of LAYER
  const float GLOSS[12] = float[12](.42, .2, 0., 0., .85, .7, .42, .04, 1., 0., .1, 0.);\n${POOL}`;

export interface Kind { floor?: boolean; fur?: { len: number; dens: number } }
export type Plush = THREE.MeshLambertMaterial & { u: { flash: { value: THREE.Color }; wear: { value: THREE.Color }; amt: { value: number } } };
/** The one material nearly everything uses: a pattern layer, two colours, a soft bright edge like felt, window light, and a shine that depends on what it is made of. */
export function plush(k: Kind = {}, o: THREE.MeshLambertMaterialParameters = {}, share?: Plush): Plush {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...o }) as Plush, fur = k.fur;
  m.u = share?.u ?? { flash: { value: new THREE.Color(0, 0, 0) }, wear: { value: new THREE.Color(1, 1, 1) }, amt: { value: 1 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { pats: U.pats, rugs: U.rugs, shade: U.shade, rim: U.rim, glowK: U.glow, fine: U.fine, flash: m.u.flash, wear: m.u.wear, ...poolUniforms() }); if (fur) Object.assign(s.uniforms, { fur: { value: new THREE.Vector2(fur.len, fur.dens) } });
    s.vertexShader = VERT_HEAD + (fur ? 'attribute float shell; uniform vec2 fur; varying vec4 vFur;\n' : '') + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${fur ? 'vFur = vec4(position * fur.y, shell); transformed += normal * fur.x * shell; transformed.y -= fur.x * shell * shell * .35;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
      vTone = tone; vPat = pat; vec4 wq = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vTone *= instanceColor.rgb;
      #endif
      vW = (modelMatrix * wq).xyz;`);
    s.fragmentShader = FRAG_HEAD + (fur ? 'varying vec4 vFur;\n' : '') + 'uniform vec3 flash, wear;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      int layer = int(floor(vPat.z + .5));
      ${fur ? `if (layer != 2) discard; vec3 fc = floor(vFur.xyz), ff = fract(vFur.xyz) - .5; float fh = fract(sin(dot(fc, vec3(12.9898, 78.233, 37.719))) * 43758.5453); fh = .35 + fh*.65;
        if (vFur.w > fh || length(ff) > .78 * (1. - vFur.w/fh)) discard;` : ''}
      vec2 pt = texture(pats, vec3(vPat.xy, float(layer))).rg;
      vec3 base = mix(vColor.rgb, vTone, pt.r) * (0.22 + pt.g * 1.56); float gloss = GLOSS[layer];
      ${fur ? 'base *= .72 + .5*vFur.w + (fh-.6)*.25;' : ''}
      ${k.floor ? `vec2 muv = vW.xz / vec2(340.0, 290.0); vec4 rg4 = texture2D(rugs, muv); float onRug = smoothstep(0.1, 0.3, rg4.a) * step(vW.y, 0.2);
        base = mix(base, rg4.rgb * (0.7 + 0.5 * texture(pats, vec3(vW.xz * 0.5, 2.0)).g), onRug); gloss *= 1. - onRug;
        base *= 1.0 - 0.8 * texture2D(shade, muv).r;` : `if (vW.y < 6.0) base *= mix(1.0, mix(0.66, 1.0, smoothstep(-0.3, 3.2, vW.y)), 0.75);`}
      diffuseColor.rgb = base * wear;
      float isGlow = layer == 9 ? 1. : 0.;`)
      .replace('#include <opaque_fragment>', `
      vec3 vd = normalize(vViewPosition); float ed = 1.0 - clamp(dot(normalize(vNormal), vd), 0.0, 1.0); ${LIT}
      vec3 wn = inverseTransformDirection(normal, viewMatrix); outgoingLight += diffuseColor.rgb * sunny * pool(vW, wn) * lit;
      if (gloss > .02) {
        #if NUM_DIR_LIGHTS > 0
          vec3 hv = normalize(directionalLights[0].direction + vd); outgoingLight += directionalLights[0].color * pow(max(dot(normal, hv), 0.), 14. + gloss*70.) * gloss * lit * .11;
        #endif
        float fr = .045 + .6*pow(1. - clamp(dot(normal, vd), 0., 1.), 4.);
        #if NUM_HEMI_LIGHTS > 0
          vec3 rv = inverseTransformDirection(reflect(-vd, normal), viewMatrix); vec3 air = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, rv.y*.5 + .5) * RECIPROCAL_PI;
          outgoingLight = mix(outgoingLight, air * (layer == 8 ? diffuseColor.rgb*1.6 : vec3(1.)), gloss * (layer == 8 ? .45 : fr) * .8);
          if (fine > .5) outgoingLight += sunny * glint(vW, rv, .02 + (1. - gloss)*.06) * gloss * (fr + .02) * 1.6;
        #endif
      }
      outgoingLight += ${k.floor ? '0.0' : '1.0'} * rim * (diffuseColor.rgb * 0.7 + 0.3) * pow(ed, 2.6) * (0.55 - gloss*.3);
      outgoingLight = mix(outgoingLight, diffuseColor.rgb * glowK, isGlow) + flash;
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `plush2${k.floor ? 'F' : ''}${fur ? 'H' : ''}`;
  return m;
}

const shells = new WeakMap<THREE.BufferGeometry, Map<number, THREE.InstancedBufferGeometry>>();
/** Real fur for the fabric parts of a shape: the same shape drawn again a few times, a little further out each time, with holes in it. */
export function furry(on: THREE.Mesh, mat: Plush, n: number, len: number, dens: number): THREE.Mesh {
  const src = on.geometry; if (!shells.has(src)) shells.set(src, new Map()); const by = shells.get(src)!; let g = by.get(n);
  if (!g) { g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'color', 'tone', 'pat']) g.setAttribute(k, src.getAttribute(k)); g.setIndex(src.index); const s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = (i + 1) / (n + 0.4); g.setAttribute('shell', new THREE.InstancedBufferAttribute(s, 1)); g.instanceCount = n; src.computeBoundingSphere(); g.boundingSphere = src.boundingSphere!.clone(); g.boundingSphere.radius += len; by.set(n, g); }
  const id = `${len},${dens}`, bag = ((mat.userData.fur as Map<string, Plush>) ??= new Map()); if (!bag.has(id)) bag.set(id, plush({ fur: { len, dens } }, {}, mat)); const m = new THREE.Mesh(g, bag.get(id)!); m.receiveShadow = true; m.name = 'fur'; on.add(m); return m;
}
/** Show or hide the fur on something. */
export const setFur = (o: THREE.Object3D, on: boolean): void => o.traverse((q) => { if (q.name === 'fur') q.visible = on; });

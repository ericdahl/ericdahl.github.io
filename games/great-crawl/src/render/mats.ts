import * as THREE from 'three';
import { layers } from './textures';

/** Uniforms every material shares. */
export const U = {
  pats: { value: null as THREE.DataArrayTexture | null }, rugs: { value: null as THREE.Texture | null }, shade: { value: null as THREE.Texture | null },
  rim: { value: new THREE.Color(0.5, 0.45, 0.4) }, time: { value: 0 }, glow: { value: 1 }, push: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -99, 0, 1)) }, me: { value: new THREE.Vector3() },
};
export function initMats(): void { U.pats.value = layers(); }

const VERT_HEAD = `attribute vec3 tone; attribute vec3 pat; varying vec3 vTone; varying vec3 vPat; varying vec3 vW;\n`;
const FRAG_HEAD = `precision highp sampler2DArray; uniform sampler2DArray pats; uniform sampler2D rugs, shade; uniform vec3 rim; uniform float glowK; varying vec3 vTone; varying vec3 vPat; varying vec3 vW;\n`;

export interface Kind { floor?: boolean; fade?: boolean; flash?: boolean }
/** The one material nearly everything uses: a pattern layer, two colours, and a soft bright edge like felt. */
export function plush(k: Kind = {}, o: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial & { u: { flash: { value: THREE.Color }; wear: { value: THREE.Color }; amt: { value: number } } } {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...o }) as ReturnType<typeof plush>;
  m.u = { flash: { value: new THREE.Color(0, 0, 0) }, wear: { value: new THREE.Color(1, 1, 1) }, amt: { value: 1 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { pats: U.pats, rugs: U.rugs, shade: U.shade, rim: U.rim, glowK: U.glow, flash: m.u.flash, wear: m.u.wear });
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vTone = tone; vPat = pat; vec4 wq = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vTone *= instanceColor.rgb;
      #endif
      vW = (modelMatrix * wq).xyz;`);
    s.fragmentShader = FRAG_HEAD + 'uniform vec3 flash, wear;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      vec2 pt = texture(pats, vec3(vPat.xy, floor(vPat.z + 0.5))).rg;
      vec3 base = mix(vColor.rgb, vTone, pt.r) * (0.22 + pt.g * 1.56);
      ${k.floor ? `vec2 muv = vW.xz / vec2(340.0, 290.0); vec4 rg4 = texture2D(rugs, muv); float onRug = smoothstep(0.1, 0.3, rg4.a) * step(vW.y, 0.2);
        base = mix(base, rg4.rgb * (0.7 + 0.5 * texture(pats, vec3(vW.xz * 0.5, 2.0)).g), onRug);
        base *= 1.0 - 0.8 * texture2D(shade, muv).r;` : `if (vW.y < 6.0) base *= mix(1.0, mix(0.66, 1.0, smoothstep(-0.3, 3.2, vW.y)), 0.75);`}
      diffuseColor.rgb = base * wear;
      float isGlow = step(8.5, vPat.z) * step(vPat.z, 9.5);`)
      .replace('#include <opaque_fragment>', `
      vec3 vd = normalize(vViewPosition); float ed = 1.0 - clamp(dot(normalize(vNormal), vd), 0.0, 1.0);
      outgoingLight += ${k.floor ? '0.0' : '1.0'} * rim * (diffuseColor.rgb * 0.7 + 0.3) * pow(ed, 2.6) * 0.55;
      outgoingLight = mix(outgoingLight, diffuseColor.rgb * glowK, isGlow) + flash;
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `plush${k.floor ? 'F' : ''}`;
  return m;
}

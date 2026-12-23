import * as THREE from 'three';

const VERT = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const DEPTH = 'uniform sampler2D dep; uniform float near, far; float dz(vec2 p){ float z = texture2D(dep, p).r*2.-1.; return 2.*near*far/(far+near-z*(far-near)); }';
const COC = 'uniform float foc; float coc(float d){ return clamp((d-foc*2.2-14.)/(foc*8.+90.), 0., 1.)*.75 + clamp((foc*.36-d)/(foc*.36), 0., 1.)*.8; }';
const N = 4;

/** The macro lens. Corners and gaps get a little darker, far and very near things go soft, bright things bleed, and the edges of the picture fall off. The heavy parts are done at half size. */
export class Post {
  private t: THREE.WebGLRenderTarget; private half: THREE.WebGLRenderTarget; private soft: THREE.WebGLRenderTarget; private ao: THREE.WebGLRenderTarget; private ao2: THREE.WebGLRenderTarget; private mips: THREE.WebGLRenderTarget[] = [];
  private s = new THREE.Scene(); private c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private q: THREE.Mesh; private near = { value: 0.3 }; private far = { value: 520 }; private foc = { value: 10 }; private dep: { value: THREE.Texture | null } = { value: null };
  private m: Record<'pre' | 'gather' | 'ao' | 'aoBlur' | 'bright' | 'down' | 'up' | 'out', THREE.ShaderMaterial>;
  constructor(private r: THREE.WebGLRenderer) {
    const rt = (o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.t = rt({ samples: 4, depthBuffer: true }); this.t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.dep.value = this.t.depthTexture; this.half = rt(); this.soft = rt(); this.ao = rt(); this.ao2 = rt(); for (let i = 0; i < N; i++) this.mips.push(rt());
    const lens = { dep: this.dep, near: this.near, far: this.far }, v2 = () => ({ value: new THREE.Vector2() }), tex = (t: THREE.WebGLRenderTarget) => ({ value: t.texture as THREE.Texture | null });
    const mk = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string, o: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms, vertexShader: VERT, fragmentShader, ...o });
    this.m = {
      // Half size, with how blurred each point should be kept in alpha
      pre: mk({ ...lens, foc: this.foc, pic: tex(this.t), px: v2() }, `uniform sampler2D pic; uniform vec2 px; varying vec2 u; ${DEPTH}${COC} void main(){ vec3 c = vec3(0.); float a = 0.; for (int i = 0; i < 4; i++) { vec2 q = u + (vec2(i&1, i>>1) - .5)*px; c += min(texture2D(pic, q).rgb, vec3(6.)); a = max(a, coc(dz(q))); } gl_FragColor = vec4(c*.25, a); }`),
      // A round blur, gathered from points that are themselves out of focus
      gather: mk({ pic: tex(this.half), px: v2(), size: { value: 9 } }, `uniform sampler2D pic; uniform vec2 px; uniform float size; varying vec2 u; void main(){ vec4 o = texture2D(pic, u); vec3 s = o.rgb; float w = 1., mx = o.a; float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))*6.283;
        for (int i = 0; i < 26; i++) { float a = float(i)*2.39996 + j, r = sqrt((float(i)+.5)/26.); vec4 t = texture2D(pic, u + vec2(cos(a), sin(a))*r*px*size); float g = smoothstep(r - .12, r + .12, max(t.a, .001)*1.15) * (t.a > o.a + .25 ? .8 : 1.); s += t.rgb*g; w += g; mx = max(mx, t.a*g); } gl_FragColor = vec4(s/w, mix(o.a, mx, .6)); }`),
      // Corners: how much of the space just above each point is filled
      ao: mk({ ...lens, px: v2(), tan2: v2() }, `uniform vec2 px, tan2; varying vec2 u; ${DEPTH} vec3 at(vec2 p){ float d = dz(p); return vec3((p*2.-1.)*tan2*d, -d); }
        void main(){ vec3 p = at(u); if (-p.z > 150.) { gl_FragColor = vec4(1., -p.z, 0., 1.); return; } vec3 ax = at(u+vec2(px.x,0.))-p, bx = p-at(u-vec2(px.x,0.)), ay = at(u+vec2(0.,px.y))-p, by = p-at(u-vec2(0.,px.y)); vec3 n = normalize(cross(abs(ax.z) < abs(bx.z) ? ax : bx, abs(ay.z) < abs(by.z) ? ay : by));
        float R = 1.3 + -p.z*.045, sr = min(R/(-p.z*tan2.y)*.5, .16), o = 0., j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))*6.283;
        for (int i = 0; i < 12; i++) { float a = float(i)*2.39996 + j, r = (float(i)+.6)/12.; vec3 v = at(u + vec2(cos(a)*tan2.y/tan2.x, sin(a))*r*sr) - p; float d = dot(v, v); o += max(0., dot(v, n) - .02 - .0025*-p.z) / (d + .06) * max(0., 1. - d/(R*R)); }
        gl_FragColor = vec4(clamp(1. - o*R*.15, 0., 1.), -p.z, 0., 1.); }`),
      aoBlur: mk({ pic: tex(this.ao), px: v2() }, `uniform sampler2D pic; uniform vec2 px; varying vec2 u; void main(){ vec2 o = texture2D(pic, u).rg; float s = 0., w = 0.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 t = texture2D(pic, u + vec2(x, y)*px).rg; float g = max(0., 1. - abs(t.g-o.g)/(.25 + o.g*.03)) + .0001; s += t.r*g; w += g; } gl_FragColor = vec4(s/w, o.g, 0., 1.); }`),
      bright: mk({ pic: tex(this.half) }, 'uniform sampler2D pic; varying vec2 u; void main(){ vec3 c = texture2D(pic, u).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.95, 1.9, l), 1.); }'),
      down: mk({ pic: { value: null }, px: v2() }, 'uniform sampler2D pic; uniform vec2 px; varying vec2 u; void main(){ vec3 c = texture2D(pic, u).rgb*4.; for (int i = 0; i < 4; i++) c += texture2D(pic, u + (vec2(i&1, i>>1)*2.-1.)*px).rgb; gl_FragColor = vec4(c/8., 1.); }'),
      up: mk({ pic: { value: null }, px: v2() }, 'uniform sampler2D pic; uniform vec2 px; varying vec2 u; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { c += texture2D(pic, u + (vec2(i&1, i>>1)*2.-1.)*px).rgb*2.; } c += texture2D(pic, u+vec2(px.x*2.,0.)).rgb + texture2D(pic, u-vec2(px.x*2.,0.)).rgb + texture2D(pic, u+vec2(0.,px.y*2.)).rgb + texture2D(pic, u-vec2(0.,px.y*2.)).rgb; gl_FragColor = vec4(c/12., 1.); }', { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true }),
      out: mk({ ...lens, foc: this.foc, pic: tex(this.t), soft: tex(this.soft), ao: tex(this.ao2), glow: tex(this.mips[0]) }, `uniform sampler2D pic, soft, ao, glow; varying vec2 u; ${DEPTH}${COC}
        void main(){ vec3 c = texture2D(pic, u).rgb; vec4 b = texture2D(soft, u); float k = max(coc(dz(u)), b.a*.85); c = mix(c, b.rgb, smoothstep(.02, .16, k));
          float o = texture2D(ao, u).r; c *= mix(vec3(.30, .22, .24), vec3(1.), mix(o, 1., k*.6)); c += texture2D(glow, u).rgb*.16;
          float l = dot(c, vec3(.2126, .7152, .0722)); c = max(vec3(0.), mix(vec3(l), c, 1.07)); vec2 v = u-.5; c *= 1. - dot(v, v)*.55; c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453) - .5)/255.; gl_FragColor = vec4(max(c, 0.), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`, { toneMapped: true }),
    };
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m.out); this.q.frustumCulled = false; this.s.add(this.q);
  }
  resize(w: number, h: number): void {
    const hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1); this.t.setSize(w, h); for (const t of [this.half, this.soft, this.ao, this.ao2]) t.setSize(hw, hh); this.mips.forEach((t, i) => t.setSize(Math.max(2, hw >> (i + 1)), Math.max(2, hh >> (i + 1))));
    const u = (k: keyof Post['m']) => this.m[k].uniforms; u('pre').px.value.set(1 / w, 1 / h); u('gather').px.value.set(1 / hw, 1 / hh); u('gather').size.value = Math.max(3, hh * 0.017); u('ao').px.value.set(1 / hw, 1 / hh); u('aoBlur').px.value.set(1 / hw, 1 / hh);
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.s, this.c); }
  render(s: THREE.Scene, c: THREE.PerspectiveCamera, focus: number): void {
    const r = this.r, m = this.m, y = Math.tan((c.fov * Math.PI) / 360), auto = r.autoClear; this.foc.value = focus; this.near.value = c.near; this.far.value = c.far; m.ao.uniforms.tan2.value.set(y * c.aspect, y); r.setRenderTarget(this.t); r.render(s, c); const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.autoClear = false;
    this.pass(m.pre, this.half); this.pass(m.gather, this.soft); this.pass(m.ao, this.ao); this.pass(m.aoBlur, this.ao2);
    this.pass(m.bright, this.mips[0]); const step = (k: 'down' | 'up', from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget) => { m[k].uniforms.pic.value = from.texture; m[k].uniforms.px.value.set(0.5 / from.width, 0.5 / from.height); if (k === 'up') m[k].uniforms.px.value.multiplyScalar(1.4); this.pass(m[k], to); };
    for (let i = 1; i < N; i++) step('down', this.mips[i - 1], this.mips[i]); for (let i = N - 1; i > 0; i--) step('up', this.mips[i], this.mips[i - 1]);
    this.pass(m.out, null); r.autoClear = auto; r.shadowMap.autoUpdate = sh;
  }
}

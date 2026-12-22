import * as THREE from 'three';

/** The macro lens: far and very near things go soft, bright things bleed a little, corners darken. */
export class Post {
  private t: THREE.WebGLRenderTarget; private s = new THREE.Scene(); private c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private m: THREE.ShaderMaterial;
  constructor(private r: THREE.WebGLRenderer) {
    this.t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { pic: { value: this.t.texture }, dep: { value: this.t.depthTexture }, px: { value: new THREE.Vector2() }, foc: { value: 10 }, near: { value: 0.3 }, far: { value: 520 }, str: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D pic, dep; uniform vec2 px; uniform float foc, near, far, str; varying vec2 u;
        float dz(vec2 p){ float z = texture2D(dep, p).r*2.-1.; return 2.*near*far/(far+near-z*(far-near)); }
        float coc(float d){ return clamp((d-foc*2.2-14.)/(foc*8.+90.), 0., 1.)*.75 + clamp((foc*.36-d)/(foc*.36), 0., 1.)*.8; }
        void main(){ float d = dz(u), c = coc(d); vec3 sum = texture2D(pic, u).rgb; float w = 1.; vec3 bl = vec3(0.); float R = px.y * 1080.; float jit = fract(sin(dot(u, vec2(12.9898, 78.233)))*43758.5453)*6.283*min(1., c*2.); vec2 k = vec2(px.x/px.y, 1.);
          for (int i = 0; i < 20; i++) { float a = float(i)*2.39996 + jit, r = sqrt((float(i)+.5)/20.); vec2 o = vec2(cos(a), sin(a))*r; vec2 q = u + o*px*(.6 + c*5.5*str)*R; float qd = dz(q), qc = coc(qd); vec3 t = texture2D(pic, q).rgb; float g = qd > d - .5 ? max(c, .02) : qc; g = smoothstep(.0, .25, g*step(.001,c+qc))*(c > .02 ? 1. : qc); sum += t*g; w += g; vec3 b = texture2D(pic, u + o*px*26.*R).rgb; bl += max(vec3(0.), b-1.05); }
          vec3 col = sum/w + bl/20.*.55; vec2 v = u-.5; col *= 1. - dot(v,v)*.62; gl_FragColor = vec4(max(col,0.), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.s.add(q);
  }
  resize(w: number, h: number): void { this.t.setSize(w, h); this.m.uniforms.px.value.set(1 / w, 1 / h); }
  render(s: THREE.Scene, c: THREE.Camera, focus: number): void { this.m.uniforms.foc.value = focus; this.r.setRenderTarget(this.t); this.r.render(s, c); this.r.setRenderTarget(null); this.r.render(this.s, this.c); }
}

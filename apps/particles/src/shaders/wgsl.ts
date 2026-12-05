// WGSL for the WebGPU renderer. shaders/glsl.ts is the same simulation for WebGL2: keep the two in step.

const SIM = /* wgsl */ `
struct Sim {
  view: vec4f,     // aspect, time, dt, simCount
  viewport: vec4f, // widthPx, heightPx, pxScale, resetMode
  flow: vec4f,     // speed, noiseScale, timeScale, grip
  motion: vec4f,   // damping, orbit, pull, wrap
  field: vec4f,    // wind.xy, aniso.xy
  spawn: vec4f,    // lifeMin, lifeMax, spawnMode, frame
  look: vec4f,     // sizePx, intensity, stretch, flicker
  color: vec4f,    // bySeed, bySpeed, byAge, cycle
  cam: vec4f,      // gain, ghost, invert, exposure
  camMap: vec4f,   // screen uv -> camera uv: scale.xy, offset.xy
  misc: vec4f,     // pointerCount, attractGain, wakeGain, spare
  pal0: vec4f, pal1: vec4f, pal2: vec4f, pal3: vec4f,
  ptr: array<vec4f, 16>, // per pointer: (x, y, vx, vy), (attract, wake, radius, 0)
}

struct Particle { pos: vec2f, vel: vec2f, age: f32, life: f32, seed: f32, spare: f32 }

@group(0) @binding(0) var<uniform> sim: Sim;
`;

const NOISE = /* wgsl */ `
fn pcg(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn rand(s: ptr<function, u32>) -> f32 {
  *s = pcg(*s);
  return f32(*s >> 8u) / 16777216.0;
}
fn gauss2(s: ptr<function, u32>) -> vec2f {
  let r = sqrt(-2.0 * log(max(rand(s), 1e-7)));
  let a = 6.2831853 * rand(s);
  return vec2f(cos(a), sin(a)) * r;
}

fn mod289v3(x: vec3f) -> vec3f { return x - floor(x * (1.0 / 289.0)) * 289.0; }
fn mod289v4(x: vec4f) -> vec4f { return x - floor(x * (1.0 / 289.0)) * 289.0; }
fn permute(x: vec4f) -> vec4f { return mod289v4(((x * 34.0) + 10.0) * x); }

// 3D simplex noise (after Ashima Arts / Stefan Gustavson, MIT) with its analytic gradient.
// Returns (dn/dx, dn/dy, dn/dz, n).
fn snoiseGrad(v: vec3f) -> vec4f {
  let C = vec2f(1.0 / 6.0, 1.0 / 3.0);
  var i = floor(v + dot(v, vec3f(C.y)));
  let x0 = v - i + dot(i, vec3f(C.x));
  let g = step(x0.yzx, x0.xyz);
  let l = 1.0 - g;
  let i1 = min(g.xyz, l.zxy);
  let i2 = max(g.xyz, l.zxy);
  let x1 = x0 - i1 + C.x;
  let x2 = x0 - i2 + C.y;
  let x3 = x0 - 0.5;
  i = mod289v3(i);
  let p = permute(permute(permute(i.z + vec4f(0.0, i1.z, i2.z, 1.0)) + i.y + vec4f(0.0, i1.y, i2.y, 1.0)) + i.x + vec4f(0.0, i1.x, i2.x, 1.0));
  let ns = vec3f(0.285714285714, -0.928571428571, 0.142857142857);
  let j = p - 49.0 * floor(p * ns.z * ns.z);
  let x_ = floor(j * ns.z);
  let y_ = floor(j - 7.0 * x_);
  let x = x_ * ns.x + ns.yyyy;
  let y = y_ * ns.x + ns.yyyy;
  let h = 1.0 - abs(x) - abs(y);
  let b0 = vec4f(x.xy, y.xy);
  let b1 = vec4f(x.zw, y.zw);
  let s0 = floor(b0) * 2.0 + 1.0;
  let s1 = floor(b1) * 2.0 + 1.0;
  let sh = -step(h, vec4f(0.0));
  let a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  let a1 = b1.xzyw + s1.xzyw * sh.zzww;
  var p0 = vec3f(a0.xy, h.x);
  var p1 = vec3f(a0.zw, h.y);
  var p2 = vec3f(a1.xy, h.z);
  var p3 = vec3f(a1.zw, h.w);
  let norm = inverseSqrt(vec4f(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  let m = max(0.5 - vec4f(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), vec4f(0.0));
  let m2 = m * m;
  let m4 = m2 * m2;
  let pdotx = vec4f(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3));
  let t = m2 * m * pdotx;
  var grad = -8.0 * (t.x * x0 + t.y * x1 + t.z * x2 + t.w * x3);
  grad += m4.x * p0 + m4.y * p1 + m4.z * p2 + m4.w * p3;
  return vec4f(grad, dot(m4, pdotx)) * 105.0;
}

// Divergence-free flow: the 2D curl of two octaves of noise used as a stream function.
fn curlFlow(pos: vec2f, t: f32) -> vec2f {
  let an = sim.field.zw;
  let q = pos * an * sim.flow.y * 0.5;
  let g1 = snoiseGrad(vec3f(q, t));
  let g2 = snoiseGrad(vec3f(q * 2.03 + 17.0, t * 1.37));
  let d = (g1.xy + 1.015 * g2.xy) * an;
  return vec2f(d.y, -d.x) * 0.5;
}

fn palette(t: f32) -> vec3f {
  var stops = array<vec3f, 4>(sim.pal0.xyz, sim.pal1.xyz, sim.pal2.xyz, sim.pal3.xyz);
  let x = fract(t) * 4.0;
  let i = u32(x) % 4u;
  let f = smoothstep(0.0, 1.0, fract(x));
  return mix(stops[i], stops[(i + 1u) % 4u], f);
}
`;

export const COMPUTE = /* wgsl */ `
${SIM}
@group(0) @binding(1) var<storage, read_write> parts: array<Particle>;
@group(0) @binding(2) var motionTex: texture_2d<f32>;
@group(0) @binding(3) var linSamp: sampler;
${NOISE}

// Angular speed around the centre: nearly solid-body, so spiral arms last a while, with the
// inside turning a little faster so they slowly wind up.
fn orbitRate(r: f32, R: f32) -> f32 {
  return sim.motion.y / R * pow(R / (r + 0.15 * R), 0.15);
}

fn respawn(p: ptr<function, Particle>, rng: ptr<function, u32>) {
  let aspect = sim.view.x;
  let t = sim.view.y;
  let mode = u32(sim.spawn.z);
  (*p).seed = rand(rng);
  (*p).age = 0.0;
  (*p).life = mix(sim.spawn.x, sim.spawn.y, rand(rng));
  (*p).vel = vec2f(0.0);
  var pos = vec2f(0.0);
  switch mode {
    case 1u: { // galaxy: a bulge and two logarithmic spiral arms
      let R = min(aspect, 1.0) * 0.92;
      if (rand(rng) < 0.16) {
        pos = gauss2(rng) * 0.07 * R;
      } else {
        let r = R * (0.06 + 0.94 * pow(rand(rng), 0.85));
        let arm = floor(rand(rng) * 2.0);
        let a = arm * 3.14159265 - 2.4 * log(r / R) + t * sim.motion.y / R + gauss2(rng).x * 0.28;
        pos = vec2f(cos(a), sin(a)) * r + gauss2(rng) * 0.018 * R;
      }
      let r = length(pos) + 1e-4;
      (*p).vel = vec2f(-pos.y, pos.x) * orbitRate(r, R);
    }
    case 2u: { // ink: a few drops that land somewhere new every few seconds
      let k = u32(rand(rng) * 5.0);
      let epoch = u32(max(floor((t + f32(k) * 1.7) / 8.5), 0.0));
      var h = pcg(k * 7919u + epoch * 104729u + 17u);
      let cx = (f32(h & 0xffffu) / 65535.0 * 2.0 - 1.0) * aspect * 0.7;
      h = pcg(h);
      let cy = (f32(h & 0xffffu) / 65535.0 * 2.0 - 1.0) * 0.7;
      pos = vec2f(cx, cy) + gauss2(rng) * 0.05 * min(aspect, 1.0);
    }
    case 3u: { // aurora: a wavering band low on the screen
      let x = (rand(rng) * 2.0 - 1.0) * aspect * 1.1;
      let base = -0.35 + 0.16 * sin(x * 1.7 + t * 0.13) + 0.07 * sin(x * 4.3 - t * 0.21);
      pos = vec2f(x, base + gauss2(rng).x * 0.02);
    }
    default: {
      pos = (vec2f(rand(rng), rand(rng)) * 2.0 - 1.0) * vec2f(aspect, 1.0) * 1.02;
    }
  }
  (*p).pos = pos;
}

@compute @workgroup_size(256)
fn simulate(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= u32(sim.view.w)) { return; }
  var p = parts[i];
  var rng = pcg(i * 1973u + u32(sim.spawn.w) * 9277u + 26699u);
  let aspect = sim.view.x;
  let dt = sim.view.z;
  let t = sim.view.y;
  let reset = sim.viewport.w;

  if (p.life <= 0.0 || (reset > 0.5 && reset < 1.5)) {
    respawn(&p, &rng);
    p.age = rand(&rng) * p.life; // stagger lifetimes
  } else if (reset > 1.5) {
    p.age = max(p.age, p.life - rand(&rng) * 1.2); // dissolve into the new preset
  }

  // Where the field wants the particle to go
  var goal = curlFlow(p.pos, t * sim.flow.z) * sim.flow.x + sim.field.xy;
  if (sim.motion.y != 0.0 || sim.motion.z != 0.0) {
    let R = min(aspect, 1.0) * 0.92;
    let r = length(p.pos) + 1e-4;
    let dir = p.pos / r;
    goal += vec2f(-p.pos.y, p.pos.x) * orbitRate(r, R) - dir * sim.motion.z * r;
  }

  // Fingers: attract or repel, drag along, swirl in the wake
  var acc = vec2f(0.0);
  let np = u32(sim.misc.x);
  for (var k = 0u; k < np; k++) {
    let a = sim.ptr[k * 2u];
    let b = sim.ptr[k * 2u + 1u];
    let d = p.pos - a.xy;
    let r2 = dot(d, d);
    let fall = exp(-r2 / (b.z * b.z));
    if (b.x > 0.0) {
      acc += (-d + vec2f(-d.y, d.x) * 0.35) * (0.3 * sim.misc.y / (r2 + 0.003));
    } else if (b.x < 0.0) {
      acc += d * (2.5 * sim.misc.y * exp(-r2 / (b.z * b.z * 2.0)) / (r2 + 0.004));
    }
    let v = a.zw;
    let speed = length(v);
    if (speed > 1e-4 && b.y > 0.0) {
      let dn = d / (sqrt(r2) + 1e-4);
      let side = sign(v.x * d.y - v.y * d.x);
      acc += (v * 3.0 + vec2f(-dn.y, dn.x) * side * speed * 2.0) * (fall * b.y * sim.misc.z * 3.0);
    }
  }

  // Webcam stir: motion measured on the camera image pushes particles along with it
  if (sim.cam.x > 0.0) {
    let uv = vec2f(p.pos.x / aspect * 0.5 + 0.5, 0.5 - p.pos.y * 0.5);
    let m = textureSampleLevel(motionTex, linSamp, uv * sim.camMap.xy + sim.camMap.zw, 0.0).xy;
    let vw = vec2f(m.x / sim.camMap.x * 2.0 * aspect, -m.y / sim.camMap.y * 2.0) * 30.0;
    acc += vw * sim.cam.x;
  }

  p.vel += (goal - p.vel) * (1.0 - exp(-sim.flow.w * dt)) + acc * dt;
  p.vel *= exp(-sim.motion.x * dt);
  let sp = length(p.vel);
  if (sp > 6.0) { p.vel *= 6.0 / sp; }
  p.pos += p.vel * dt;
  p.age += dt;

  let lim = vec2f(aspect, 1.0);
  if (sim.motion.w > 0.5) {
    let m = lim * 1.04;
    p.pos = select(p.pos, p.pos - sign(p.pos) * 2.0 * m, abs(p.pos) > m);
  } else if (any(abs(p.pos) > lim * 1.3)) {
    p.age = p.life;
  }
  if (p.age >= p.life || !all(p.pos == p.pos)) {
    respawn(&p, &rng);
  }
  parts[i] = p;
}
`;

const FULLSCREEN = /* wgsl */ `
struct FOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn vsFull(@builtin(vertex_index) vi: u32) -> FOut {
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  var o: FOut;
  o.pos = vec4f(p * 2.0 - 1.0, 0.0, 1.0);
  o.uv = vec2f(p.x, 1.0 - p.y); // y down
  return o;
}
`;

export const DRAW = /* wgsl */ `
${SIM}
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
${NOISE}

struct VOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) color: vec3f,
  @location(2) soft: f32,
}

@vertex fn vsParticle(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VOut {
  let p = parts[ii];
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  let speed = length(p.vel);
  let dir = select(vec2f(1.0, 0.0), p.vel / max(speed, 1e-6), speed > 1e-5);
  let radiusPx = max(sim.look.x * 0.5, 0.75);
  let halfLenPx = radiusPx + speed * sim.look.z * sim.viewport.y * 0.25;
  let local = dir * (corner.x * halfLenPx) + vec2f(-dir.y, dir.x) * (corner.y * radiusPx);
  var o: VOut;
  o.pos = vec4f(vec2f(p.pos.x / sim.view.x, p.pos.y) + local * 2.0 / sim.viewport.xy, 0.0, 1.0);
  o.uv = corner;
  o.soft = clamp((radiusPx - 0.75) / 1.5, 0.0, 1.0);

  let lf = p.age / max(p.life, 1e-3);
  var fade = smoothstep(0.0, 0.08, lf) * (1.0 - smoothstep(0.75, 1.0, lf));
  if (sim.look.w > 0.0) {
    let ph = sin(sim.view.y * (0.9 + p.seed * 1.7) + p.seed * 43.98);
    fade *= mix(1.0, 0.03 + pow(max(ph, 0.0), 8.0) * 1.8, sim.look.w);
  }
  let ct = p.seed * sim.color.x + min(speed, 2.0) * sim.color.y + lf * sim.color.z + sim.view.y * sim.color.w;
  var c = palette(ct);
  if (sim.cam.z > 0.5) { c = 1.0 - c; } // ink absorbs the complement of its colour
  o.color = c * (sim.look.y * fade * radiusPx / halfLenPx);
  return o;
}

@fragment fn fsParticle(i: VOut) -> @location(0) vec4f {
  let r2 = dot(i.uv, i.uv);
  let k = max(1.0 - r2, 0.0);
  return vec4f(i.color * mix(1.0, k * k, i.soft), 0.0);
}
`;

export const FADE = /* wgsl */ `
${FULLSCREEN}
@fragment fn fsFade() -> @location(0) vec4f { return vec4f(0.0); }
`;

export const PRESENT = /* wgsl */ `
${SIM}
@group(0) @binding(1) var accumTex: texture_2d<f32>;
@group(0) @binding(2) var lumaTex: texture_2d<f32>;
@group(0) @binding(3) var linSamp: sampler;
${FULLSCREEN}

@fragment fn fsPresent(i: FOut) -> @location(0) vec4f {
  let acc = max(textureLoad(accumTex, vec2i(i.pos.xy), 0).rgb, vec3f(0.0));
  let g = textureSampleLevel(lumaTex, linSamp, i.uv * sim.camMap.xy + sim.camMap.zw, 0.0).r * sim.cam.y;
  var c: vec3f;
  if (sim.cam.z > 0.5) {
    c = vec3f(0.94, 0.92, 0.87) * exp(-acc * sim.cam.w) * (1.0 - g * 0.9);
  } else {
    c = 1.0 - exp(-acc * sim.cam.w);
    c += vec3f(0.55, 0.68, 0.85) * g * (1.0 - c);
  }
  let n = fract(sin(dot(i.pos.xy, vec2f(12.9898, 78.233))) * 43758.5453);
  return vec4f(c + (n - 0.5) / 255.0, 1.0);
}
`;

/** Camera frame → small mirrored luminance image. From an external (zero-copy) video texture, or a copied one. */
export function lumaShader(external: boolean): string {
  const tex = external ? 'texture_external' : 'texture_2d<f32>';
  const sample = external ? 'textureSampleBaseClampToEdge(video, linSamp, ' : 'textureSampleLevel(video, linSamp, ';
  const end = external ? ')' : ', 0.0)';
  const at = (o: string) => `${sample}uv + ${o}${end}.rgb`;
  return /* wgsl */ `
@group(0) @binding(0) var video: ${tex};
@group(0) @binding(1) var linSamp: sampler;
${FULLSCREEN}

@fragment fn fsLuma(i: FOut) -> @location(0) vec4f {
  let uv = vec2f(1.0 - i.uv.x, i.uv.y); // mirrored, like a mirror
  let o = fwidth(i.uv) * 0.3;
  let rgb = ${at('vec2f(-o.x, -o.y)')} + ${at('vec2f(o.x, -o.y)')} + ${at('vec2f(-o.x, o.y)')} + ${at('vec2f(o.x, o.y)')};
  let l = dot(rgb * 0.25, vec3f(0.299, 0.587, 0.114));
  return vec4f(l, l, l, 1.0);
}
`;
}

// Lucas–Kanade optical flow over a 5×5 window, in camera uv per camera frame,
// blended with the previous field so a wave keeps pushing for a moment.
export const MOTION = /* wgsl */ `
@group(0) @binding(0) var cur: texture_2d<f32>;
@group(0) @binding(1) var prev: texture_2d<f32>;
@group(0) @binding(2) var motionPrev: texture_2d<f32>;
@group(0) @binding(3) var motionOut: texture_storage_2d<rgba16float, write>;

fn L(t: texture_2d<f32>, q: vec2i, size: vec2i) -> f32 {
  return textureLoad(t, clamp(q, vec2i(0), size - 1), 0).r;
}

@compute @workgroup_size(8, 8)
fn motion(@builtin(global_invocation_id) gid: vec3u) {
  let size = vec2i(textureDimensions(cur));
  let c = vec2i(gid.xy);
  if (any(c >= size)) { return; }
  var a = 0.0; var b = 0.0; var d = 0.0; var ex = 0.0; var ey = 0.0; var energy = 0.0;
  for (var j = -2; j <= 2; j++) {
    for (var i = -2; i <= 2; i++) {
      let q = c + vec2i(i, j);
      let ix = 0.25 * (L(cur, q + vec2i(1, 0), size) - L(cur, q - vec2i(1, 0), size) + L(prev, q + vec2i(1, 0), size) - L(prev, q - vec2i(1, 0), size));
      let iy = 0.25 * (L(cur, q + vec2i(0, 1), size) - L(cur, q - vec2i(0, 1), size) + L(prev, q + vec2i(0, 1), size) - L(prev, q - vec2i(0, 1), size));
      let it = L(cur, q, size) - L(prev, q, size);
      a += ix * ix; b += ix * iy; d += iy * iy; ex += ix * it; ey += iy * it; energy += abs(it);
    }
  }
  let lam = 0.01;
  let det = (a + lam) * (d + lam) - b * b;
  var v = -vec2f((d + lam) * ex - b * ey, (a + lam) * ey - b * ex) / max(det, 1e-9);
  v *= smoothstep(0.012, 0.04, energy / 25.0);
  let len = length(v);
  if (len > 4.0) { v *= 4.0 / len; }
  let old = textureLoad(motionPrev, c, 0).xy;
  let outv = old * 0.55 + (v / vec2f(size)) * 0.6;
  textureStore(motionOut, c, vec4f(outv, energy / 25.0, 1.0));
}
`;

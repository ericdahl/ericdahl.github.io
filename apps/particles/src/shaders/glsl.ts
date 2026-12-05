// GLSL ES 3.00 for the WebGL2 fallback: the same simulation as shaders/wgsl.ts, run with
// transform feedback instead of a compute shader. Keep the two in step.

const HEAD = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

const SIM = /* glsl */ `
layout(std140) uniform Sim {
  vec4 view;     // aspect, time, dt, simCount
  vec4 viewport; // widthPx, heightPx, pxScale, resetMode
  vec4 flow;     // speed, noiseScale, timeScale, grip
  vec4 motion;   // damping, orbit, pull, wrap
  vec4 field;    // wind.xy, aniso.xy
  vec4 spawn;    // lifeMin, lifeMax, spawnMode, frame
  vec4 look;     // sizePx, intensity, stretch, flicker
  vec4 color;    // bySeed, bySpeed, byAge, cycle
  vec4 cam;      // gain, ghost, invert, exposure
  vec4 camMap;   // screen uv -> camera uv: scale.xy, offset.xy
  vec4 misc;     // pointerCount, attractGain, wakeGain, spare
  vec4 pal0; vec4 pal1; vec4 pal2; vec4 pal3;
  vec4 ptr[16];
} sim;
`;

const NOISE = /* glsl */ `
uint pcg(uint v) {
  uint s = v * 747796405u + 2891336453u;
  uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
float rand(inout uint s) {
  s = pcg(s);
  return float(s >> 8u) / 16777216.0;
}
vec2 gauss2(inout uint s) {
  float r = sqrt(-2.0 * log(max(rand(s), 1e-7)));
  float a = 6.2831853 * rand(s);
  return vec2(cos(a), sin(a)) * r;
}

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }

// 3D simplex noise (after Ashima Arts / Stefan Gustavson, MIT) with its analytic gradient.
vec4 snoiseGrad(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - 0.5;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  const vec3 ns = vec3(0.285714285714, -0.928571428571, 0.142857142857);
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = inversesqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  vec4 m2 = m * m;
  vec4 m4 = m2 * m2;
  vec4 pdotx = vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3));
  vec4 t = m2 * m * pdotx;
  vec3 grad = -8.0 * (t.x * x0 + t.y * x1 + t.z * x2 + t.w * x3);
  grad += m4.x * p0 + m4.y * p1 + m4.z * p2 + m4.w * p3;
  return vec4(grad, dot(m4, pdotx)) * 105.0;
}

vec2 curlFlow(vec2 pos, float t) {
  vec2 an = sim.field.zw;
  vec2 q = pos * an * sim.flow.y * 0.5;
  vec4 g1 = snoiseGrad(vec3(q, t));
  vec4 g2 = snoiseGrad(vec3(q * 2.03 + 17.0, t * 1.37));
  vec2 d = (g1.xy + 1.015 * g2.xy) * an;
  return vec2(d.y, -d.x) * 0.5;
}

vec3 palette(float t) {
  float x = fract(t) * 4.0;
  int i = int(x) % 4;
  float f = smoothstep(0.0, 1.0, fract(x));
  vec3 a = i == 0 ? sim.pal0.xyz : i == 1 ? sim.pal1.xyz : i == 2 ? sim.pal2.xyz : sim.pal3.xyz;
  vec3 b = i == 0 ? sim.pal1.xyz : i == 1 ? sim.pal2.xyz : i == 2 ? sim.pal3.xyz : sim.pal0.xyz;
  return mix(a, b, f);
}
`;

/** Transform feedback: reads one particle, writes its next state. */
export const UPDATE_VS = /* glsl */ `${HEAD}${SIM}
in vec4 a_pv;   // pos.xy, vel.xy
in vec4 a_meta; // age, life, seed, spare
out vec4 o_pv;
out vec4 o_meta;
uniform sampler2D u_motion;
uniform float u_motionDeadzone;
${NOISE}

float orbitRate(float r, float R) {
  return sim.motion.y / R * pow(R / (r + 0.15 * R), 0.15);
}

void respawn(inout vec2 pos, inout vec2 vel, inout vec4 meta, inout uint rng) {
  float aspect = sim.view.x;
  float t = sim.view.y;
  int mode = int(sim.spawn.z + 0.5);
  meta.z = rand(rng);
  meta.x = 0.0;
  meta.y = mix(sim.spawn.x, sim.spawn.y, rand(rng));
  vel = vec2(0.0);
  if (mode == 1) {
    float R = min(aspect, 1.0) * 0.92;
    if (rand(rng) < 0.16) {
      pos = gauss2(rng) * 0.07 * R;
    } else {
      float r = R * (0.06 + 0.94 * pow(rand(rng), 0.85));
      float arm = floor(rand(rng) * 2.0);
      float a = arm * 3.14159265 - 2.4 * log(r / R) + t * sim.motion.y / R + gauss2(rng).x * 0.28;
      pos = vec2(cos(a), sin(a)) * r + gauss2(rng) * 0.018 * R;
    }
    float r = length(pos) + 1e-4;
    vel = vec2(-pos.y, pos.x) * orbitRate(r, R);
  } else if (mode == 2) {
    uint k = uint(rand(rng) * 5.0);
    uint epoch = uint(max(floor((t + float(k) * 1.7) / 8.5), 0.0));
    uint h = pcg(k * 7919u + epoch * 104729u + 17u);
    float cx = (float(h & 0xffffu) / 65535.0 * 2.0 - 1.0) * aspect * 0.7;
    h = pcg(h);
    float cy = (float(h & 0xffffu) / 65535.0 * 2.0 - 1.0) * 0.7;
    pos = vec2(cx, cy) + gauss2(rng) * 0.05 * min(aspect, 1.0);
  } else if (mode == 3) {
    float x = (rand(rng) * 2.0 - 1.0) * aspect * 1.1;
    float base = -0.35 + 0.16 * sin(x * 1.7 + t * 0.13) + 0.07 * sin(x * 4.3 - t * 0.21);
    pos = vec2(x, base + gauss2(rng).x * 0.02);
  } else {
    pos = (vec2(rand(rng), rand(rng)) * 2.0 - 1.0) * vec2(aspect, 1.0) * 1.02;
  }
}

void main() {
  vec2 pos = a_pv.xy;
  vec2 vel = a_pv.zw;
  vec4 meta = a_meta;
  uint rng = pcg(uint(gl_VertexID) * 1973u + uint(sim.spawn.w) * 9277u + 26699u);
  float aspect = sim.view.x;
  float dt = sim.view.z;
  float t = sim.view.y;
  float reset = sim.viewport.w;

  if (meta.y <= 0.0 || (reset > 0.5 && reset < 1.5)) {
    respawn(pos, vel, meta, rng);
    meta.x = rand(rng) * meta.y;
  } else if (reset > 1.5) {
    meta.x = max(meta.x, meta.y - rand(rng) * 1.2);
  }

  vec2 goal = curlFlow(pos, t * sim.flow.z) * sim.flow.x + sim.field.xy;
  if (sim.motion.y != 0.0 || sim.motion.z != 0.0) {
    float R = min(aspect, 1.0) * 0.92;
    float r = length(pos) + 1e-4;
    vec2 dir = pos / r;
    goal += vec2(-pos.y, pos.x) * orbitRate(r, R) - dir * sim.motion.z * r;
  }

  vec2 acc = vec2(0.0);
  int np = int(sim.misc.x + 0.5);
  for (int k = 0; k < 8; k++) {
    if (k >= np) break;
    vec4 a = sim.ptr[k * 2];
    vec4 b = sim.ptr[k * 2 + 1];
    vec2 d = pos - a.xy;
    float r2 = dot(d, d);
    float fall = exp(-r2 / (b.z * b.z));
    if (b.x > 0.0) {
      acc += (-d + vec2(-d.y, d.x) * 0.35) * (0.3 * sim.misc.y / (r2 + 0.003));
    } else if (b.x < 0.0) {
      acc += d * (2.5 * sim.misc.y * exp(-r2 / (b.z * b.z * 2.0)) / (r2 + 0.004));
    }
    vec2 v = a.zw;
    float speed = length(v);
    if (speed > 1e-4 && b.y > 0.0) {
      vec2 dn = d / (sqrt(r2) + 1e-4);
      float side = sign(v.x * d.y - v.y * d.x);
      acc += (v * 3.0 + vec2(-dn.y, dn.x) * side * speed * 2.0) * (fall * b.y * sim.misc.z * 3.0);
    }
  }

  if (sim.cam.x > 0.0) {
    vec2 uv = vec2(pos.x / aspect * 0.5 + 0.5, 0.5 - pos.y * 0.5);
    vec2 m = (texture(u_motion, uv * sim.camMap.xy + sim.camMap.zw).xy - 0.5) / 6.0;
    m = sign(m) * max(abs(m) - u_motionDeadzone, 0.0);
    vec2 vw = vec2(m.x / sim.camMap.x * 2.0 * aspect, -m.y / sim.camMap.y * 2.0) * 30.0;
    acc += vw * sim.cam.x;
  }

  vel += (goal - vel) * (1.0 - exp(-sim.flow.w * dt)) + acc * dt;
  vel *= exp(-sim.motion.x * dt);
  float sp = length(vel);
  if (sp > 6.0) vel *= 6.0 / sp;
  pos += vel * dt;
  meta.x += dt;

  vec2 lim = vec2(aspect, 1.0);
  if (sim.motion.w > 0.5) {
    vec2 m = lim * 1.04;
    if (abs(pos.x) > m.x) pos.x -= sign(pos.x) * 2.0 * m.x;
    if (abs(pos.y) > m.y) pos.y -= sign(pos.y) * 2.0 * m.y;
  } else if (any(greaterThan(abs(pos), lim * 1.3))) {
    meta.x = meta.y;
  }
  if (meta.x >= meta.y || pos != pos) {
    respawn(pos, vel, meta, rng);
  }
  o_pv = vec4(pos, vel);
  o_meta = meta;
}
`;

export const UPDATE_FS = /* glsl */ `${HEAD}
out vec4 o;
void main() { o = vec4(0.0); }
`;

export const DRAW_VS = /* glsl */ `${HEAD}${SIM}
in vec4 a_pv;
in vec4 a_meta;
out vec2 v_uv;
out vec3 v_color;
out float v_soft;
${NOISE}
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vec2 vel = a_pv.zw;
  float speed = length(vel);
  vec2 dir = speed > 1e-5 ? vel / speed : vec2(1.0, 0.0);
  float radiusPx = max(sim.look.x * 0.5, 0.75);
  float halfLenPx = radiusPx + speed * sim.look.z * sim.viewport.y * 0.25;
  vec2 local = dir * (corner.x * halfLenPx) + vec2(-dir.y, dir.x) * (corner.y * radiusPx);
  gl_Position = vec4(vec2(a_pv.x / sim.view.x, a_pv.y) + local * 2.0 / sim.viewport.xy, 0.0, 1.0);
  v_uv = corner;
  v_soft = clamp((radiusPx - 0.75) / 1.5, 0.0, 1.0);

  float seed = a_meta.z;
  float lf = a_meta.x / max(a_meta.y, 1e-3);
  float fade = smoothstep(0.0, 0.08, lf) * (1.0 - smoothstep(0.75, 1.0, lf));
  if (sim.look.w > 0.0) {
    float ph = sin(sim.view.y * (0.9 + seed * 1.7) + seed * 43.98);
    fade *= mix(1.0, 0.03 + pow(max(ph, 0.0), 8.0) * 1.8, sim.look.w);
  }
  float ct = seed * sim.color.x + min(speed, 2.0) * sim.color.y + lf * sim.color.z + sim.view.y * sim.color.w;
  vec3 c = palette(ct);
  if (sim.cam.z > 0.5) c = 1.0 - c;
  v_color = c * (sim.look.y * fade * radiusPx / halfLenPx);
}
`;

export const DRAW_FS = /* glsl */ `${HEAD}
in vec2 v_uv;
in vec3 v_color;
in float v_soft;
out vec4 o;
void main() {
  float k = max(1.0 - dot(v_uv, v_uv), 0.0);
  o = vec4(v_color * mix(1.0, k * k, v_soft), 0.0);
}
`;

export const FULL_VS = /* glsl */ `${HEAD}
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const FADE_FS = /* glsl */ `${HEAD}
uniform float u_floor;
out vec4 o;
void main() { o = vec4(u_floor); }
`;

export const PRESENT_FS = /* glsl */ `${HEAD}${SIM}
uniform sampler2D u_accum;
uniform sampler2D u_luma;
out vec4 o;
void main() {
  vec2 uv = vec2(gl_FragCoord.x / sim.viewport.x, 1.0 - gl_FragCoord.y / sim.viewport.y); // y down
  vec3 acc = max(texelFetch(u_accum, ivec2(gl_FragCoord.xy), 0).rgb, 0.0);
  float g = texture(u_luma, uv * sim.camMap.xy + sim.camMap.zw).r * sim.cam.y;
  vec3 c;
  if (sim.cam.z > 0.5) {
    c = vec3(0.94, 0.92, 0.87) * exp(-acc * sim.cam.w) * (1.0 - g * 0.9);
  } else {
    c = 1.0 - exp(-acc * sim.cam.w);
    c += vec3(0.55, 0.68, 0.85) * g * (1.0 - c);
  }
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  o = vec4(c + (n - 0.5) / 255.0, 1.0);
}
`;

/** Camera frame → small mirrored luminance image. Row 0 is the top of the picture. */
export const LUMA_FS = /* glsl */ `${HEAD}
uniform sampler2D u_video;
uniform vec2 u_size;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / u_size;
  uv.x = 1.0 - uv.x;
  vec2 d = 0.3 / u_size;
  vec3 rgb = texture(u_video, uv + vec2(-d.x, -d.y)).rgb + texture(u_video, uv + vec2(d.x, -d.y)).rgb
    + texture(u_video, uv + vec2(-d.x, d.y)).rgb + texture(u_video, uv + vec2(d.x, d.y)).rgb;
  float l = dot(rgb * 0.25, vec3(0.299, 0.587, 0.114));
  o = vec4(l, l, l, 1.0);
}
`;

/** Lucas–Kanade flow, as in wgsl.ts, stored as 0.5 + v * 6 in an 8-bit texture. */
export const MOTION_FS = /* glsl */ `${HEAD}
uniform sampler2D u_cur;
uniform sampler2D u_prev;
uniform sampler2D u_motionPrev;
out vec4 o;
float L(sampler2D t, ivec2 q, ivec2 size) { return texelFetch(t, clamp(q, ivec2(0), size - 1), 0).r; }
void main() {
  ivec2 size = textureSize(u_cur, 0);
  ivec2 c = ivec2(gl_FragCoord.xy);
  float a = 0.0, b = 0.0, d = 0.0, ex = 0.0, ey = 0.0, energy = 0.0;
  for (int j = -2; j <= 2; j++) {
    for (int i = -2; i <= 2; i++) {
      ivec2 q = c + ivec2(i, j);
      float ix = 0.25 * (L(u_cur, q + ivec2(1, 0), size) - L(u_cur, q - ivec2(1, 0), size) + L(u_prev, q + ivec2(1, 0), size) - L(u_prev, q - ivec2(1, 0), size));
      float iy = 0.25 * (L(u_cur, q + ivec2(0, 1), size) - L(u_cur, q - ivec2(0, 1), size) + L(u_prev, q + ivec2(0, 1), size) - L(u_prev, q - ivec2(0, 1), size));
      float it = L(u_cur, q, size) - L(u_prev, q, size);
      a += ix * ix; b += ix * iy; d += iy * iy; ex += ix * it; ey += iy * it; energy += abs(it);
    }
  }
  float lam = 0.01;
  float det = (a + lam) * (d + lam) - b * b;
  vec2 v = -vec2((d + lam) * ex - b * ey, (a + lam) * ey - b * ex) / max(det, 1e-9);
  v *= smoothstep(0.012, 0.04, energy / 25.0);
  float len = length(v);
  if (len > 4.0) v *= 4.0 / len;
  vec2 old = (texelFetch(u_motionPrev, c, 0).xy - 0.5) / 6.0;
  vec2 outv = old * 0.55 + (v / vec2(size)) * 0.6;
  o = vec4(clamp(0.5 + outv * 6.0, 0.0, 1.0), clamp(energy / 25.0, 0.0, 1.0), 1.0);
}
`;

// GLSL ES 3.00 sources. Every pass draws one full-screen triangle (VERT); effects get
// PRELUDE (uniforms and helpers) prepended to their own fragment source.
//
// Coordinates: vUV is 0..1 with (0,0) at the bottom left of the output. uSrc is the
// camera frame already cropped to the output's aspect and mirrored for the front
// camera, so effects can sample it at vUV directly.

export const VERT = `#version 300 es
out vec2 vUV;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUV = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Camera video → uSrc: cover-crop, mirror, and flip rows (video rows run top-down). */
export const CAPTURE = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uVideo;
uniform vec4 uCrop;   // xy scale, zw offset
uniform float uMirror;
void main() {
  vec2 uv = vUV;
  if (uMirror > 0.5) uv.x = 1.0 - uv.x;
  uv.y = 1.0 - uv.y;
  uv = uCrop.zw + uv * uCrop.xy;
  outColor = vec4(texture(uVideo, uv).rgb, 1.0);
}`;

export const PRELUDE = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uSrc;        // this frame
uniform sampler2D uPrev;       // last output (feedback effects)
uniform sampler2DArray uHistory; // recent frames, a ring
uniform sampler2D uGlyphs;     // glyph atlas, one row, darkest glyph first
uniform vec2 uRes;             // output size in pixels
uniform float uTime;           // seconds
uniform vec2 uParam;           // the effect's two sliders
uniform int uHead;             // layer of the newest frame
uniform int uFilled;           // layers holding frames; 0 = no history
uniform int uDepth;            // layers in the ring
uniform float uGlyphCount;

const float TAU = 6.28318530718;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 src(vec2 uv) { return texture(uSrc, uv).rgb; }
vec2 mirrorUV(vec2 uv) { return 1.0 - abs(1.0 - mod(uv, 2.0)); }
vec3 hsv2rgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
// short side of the output in "reference pixels", so sizes look alike at any resolution
float unit() { return min(uRes.x, uRes.y) / 720.0; }
int ringLayer(int ago) {
  int a = clamp(ago, 0, max(uFilled - 1, 0));
  return (uHead - a + uDepth) % uDepth;
}
// The camera \`ago\` frames back; fractions blend neighbouring frames. Without history
// (thumbnails, the first frame) it fakes motion with a sideways shift.
vec3 past(vec2 uv, float ago) {
  if (uFilled == 0) return src(uv + vec2(ago * 0.004, 0.0));
  float a0 = floor(ago);
  vec3 c0 = texture(uHistory, vec3(uv, float(ringLayer(int(a0))))).rgb;
  vec3 c1 = texture(uHistory, vec3(uv, float(ringLayer(int(a0) + 1)))).rgb;
  return mix(c0, c1, ago - a0);
}
// a small blur (4 bilinear taps ≈ 4×4 texels), to keep camera noise out of edge filters
vec3 soft(vec2 uv, vec2 px) {
  return 0.25 * (src(uv + px * vec2(-0.75, -0.75)) + src(uv + px * vec2(0.75, -0.75)) +
                 src(uv + px * vec2(-0.75, 0.75)) + src(uv + px * vec2(0.75, 0.75)));
}
float sobel(vec2 uv, vec2 px) {
  float tl = luma(src(uv + px * vec2(-1.0, 1.0)));
  float t = luma(src(uv + px * vec2(0.0, 1.0)));
  float tr = luma(src(uv + px * vec2(1.0, 1.0)));
  float l = luma(src(uv + px * vec2(-1.0, 0.0)));
  float r = luma(src(uv + px * vec2(1.0, 0.0)));
  float bl = luma(src(uv + px * vec2(-1.0, -1.0)));
  float b = luma(src(uv + px * vec2(0.0, -1.0)));
  float br = luma(src(uv + px * vec2(1.0, -1.0)));
  float gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
  float gy = (tl + 2.0 * t + tr) - (bl + 2.0 * b + br);
  return length(vec2(gx, gy));
}
`;

// ---- effects -------------------------------------------------------------------

export const FUNHOUSE = `
// x: bulge (-1 pinch … 1 bulge), y: wobble
void main() {
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  if (asp.x < 1.0) asp = vec2(1.0, uRes.y / uRes.x);
  vec2 p = (vUV - 0.5) * asp;
  float r = length(p) / 0.55;
  // r' = r^(1+a): a > 0 magnifies the middle, a < 0 squeezes it
  p *= pow(max(r, 1e-4), uParam.x * 0.85);
  float w = uParam.y;
  p.x += w * 0.045 * sin(p.y * 9.0 + uTime * 1.9);
  p.y += w * 0.035 * sin(p.x * 7.0 - uTime * 1.4);
  vec2 uv = mirrorUV(p / asp + 0.5);
  vec3 c = src(uv);
  // a faint glass sheen across the mirror
  float sheen = smoothstep(0.35, 0.0, abs(vUV.x + vUV.y * 0.6 - 0.55 - 0.08 * sin(uTime * 0.3)));
  c += sheen * 0.06;
  float v = smoothstep(1.25, 0.35, length((vUV - 0.5) * 2.0));
  outColor = vec4(c * mix(0.75, 1.0, v), 1.0);
}`;

export const ASCII = `
// x: columns across the short side, y: colour (0 green phosphor … 1 camera colour)
void main() {
  float cw = min(uRes.x, uRes.y) / uParam.x;
  vec2 cell = vec2(cw, cw * 1.6);
  vec2 px = vUV * uRes;
  vec2 id = floor(px / cell);
  vec2 q = cell / uRes;
  vec2 c0 = (id + 0.5) * q;
  vec3 c = (src(c0 + q * vec2(-0.25, -0.25)) + src(c0 + q * vec2(0.25, -0.25)) +
            src(c0 + q * vec2(-0.25, 0.25)) + src(c0 + q * vec2(0.25, 0.25))) * 0.25;
  float l = smoothstep(0.04, 0.9, luma(c));
  float g = floor(l * (uGlyphCount - 1.0) + 0.5);
  vec2 f = fract(px / cell);
  // the atlas cell is 40×64 texels; choose the mip that matches the screen cell
  float lod = max(0.0, log2(64.0 / cell.y));
  float a = textureLod(uGlyphs, vec2((g + f.x) / uGlyphCount, 1.0 - f.y), lod).r;
  vec3 green = vec3(0.32, 1.0, 0.55) * (0.45 + 0.75 * l);
  vec3 tint = clamp(c * 1.35 + 0.08, 0.0, 1.0);
  vec3 ink = mix(green, tint, uParam.y);
  vec3 bg = mix(vec3(0.0, 0.035, 0.015), vec3(0.03), uParam.y);
  outColor = vec4(mix(bg, ink, a), 1.0);
}`;

export const KALEIDOSCOPE = `
// x: mirror segments, y: spin
void main() {
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  vec2 p = (vUV - 0.5) * asp;
  float n = floor(uParam.x + 0.5);
  float seg = TAU / n;
  float t = uTime * uParam.y;
  float a = atan(p.y, p.x) + t * 0.4;
  a = mod(a, seg);
  a = min(a, seg - a);
  float r = length(p);
  vec2 q = r * vec2(cos(a), sin(a));
  // the wedge of camera it samples drifts slowly around the middle of the frame
  vec2 drift = 0.12 * vec2(sin(t * 0.23), cos(t * 0.31));
  vec2 uv = mirrorUV(0.5 + drift + q * vec2(1.0 / asp.x, 1.0) * 0.9 - vec2(0.08, 0.0));
  vec3 c = src(uv);
  c *= 1.0 - 0.25 * smoothstep(0.45, 0.9, r);
  outColor = vec4(c, 1.0);
}`;

export const SLITSCAN = `
// x: frames back at the far end, y: shape (0 rows, 1 columns, 2 rings)
void main() {
  float shape = floor(uParam.y + 0.5);
  float d;
  if (shape < 0.5) d = 1.0 - vUV.y;            // top is now, bottom is the past
  else if (shape < 1.5) d = vUV.x;             // left is now
  else {
    vec2 p = (vUV - 0.5) * vec2(uRes.x / uRes.y, 1.0);
    d = clamp(length(p) / 0.7, 0.0, 1.0);      // the middle is now, edges the past
  }
  float ago = d * min(uParam.x, float(uDepth - 2));
  outColor = vec4(past(vUV, ago), 1.0);
}`;

export const THERMAL = `
// x: contrast, y: sensor resolution (cells across the short side)
vec3 ironbow(float t) {
  vec3 s0 = vec3(0.0, 0.0, 0.06), s1 = vec3(0.13, 0.0, 0.55), s2 = vec3(0.6, 0.05, 0.62),
       s3 = vec3(0.92, 0.27, 0.16), s4 = vec3(0.99, 0.64, 0.1), s5 = vec3(1.0, 0.9, 0.38), s6 = vec3(1.0);
  t = clamp(t, 0.0, 1.0) * 6.0;
  if (t < 1.0) return mix(s0, s1, t);
  if (t < 2.0) return mix(s1, s2, t - 1.0);
  if (t < 3.0) return mix(s2, s3, t - 2.0);
  if (t < 4.0) return mix(s3, s4, t - 3.0);
  if (t < 5.0) return mix(s4, s5, t - 4.0);
  return mix(s5, s6, t - 5.0);
}
// warm-looking: bright and red-leaning (skin) reads hot, blue and dark read cold
float heat(vec2 uv) {
  vec3 c = src(uv);
  return luma(c) * 0.4 + (c.r - 0.5 * (c.g + c.b)) * 1.5 - 0.02;
}
void main() {
  vec2 cells = uParam.y * uRes / min(uRes.x, uRes.y);
  vec2 g = vUV * cells - 0.5;
  vec2 i = floor(g);
  vec2 f = smoothstep(0.0, 1.0, fract(g));
  // a coarse sensor, smoothly upscaled
  float h00 = heat((i + vec2(0.5, 0.5)) / cells);
  float h10 = heat((i + vec2(1.5, 0.5)) / cells);
  float h01 = heat((i + vec2(0.5, 1.5)) / cells);
  float h11 = heat((i + vec2(1.5, 1.5)) / cells);
  float h = mix(mix(h00, h10, f.x), mix(h01, h11, f.x), f.y);
  h = (h - 0.45) * uParam.x + 0.5;
  h += (hash(floor(vUV * uRes / 2.0) + floor(uTime * 15.0)) - 0.5) * 0.025;
  vec3 c = ironbow(h);
  // crosshair
  vec2 d = abs(vUV - 0.5) * uRes / unit();
  float xh = (step(d.x, 1.5) * step(d.y, 22.0) * step(7.0, d.y)) + (step(d.y, 1.5) * step(d.x, 22.0) * step(7.0, d.x));
  c = mix(c, vec3(1.0), clamp(xh, 0.0, 1.0) * 0.85);
  outColor = vec4(c, 1.0);
}`;

export const COMIC = `
// x: halftone dot pitch, y: ink (edge outlines)
void main() {
  vec2 px = max(1.0, unit() * 1.5) / uRes;
  vec3 c = soft(vUV, px);
  // punchier colour, then 4 flat levels per channel
  float l0 = luma(c);
  c = clamp(mix(vec3(l0), c, 1.7), 0.0, 1.0);
  vec3 flat_ = floor(c * 3.0 + 0.5) / 3.0;
  float l = luma(c);
  // halftone on a 45° grid: darker areas get bigger dots, highlights none
  float pitch = uParam.x * unit() * 1.6;
  vec2 p = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / pitch;
  vec2 f = fract(p) - 0.5;
  float r = sqrt(clamp(0.85 - l, 0.0, 1.0)) * 0.6;
  float aa = 1.5 / pitch;
  float dotm = smoothstep(r + aa, r - aa, length(f));
  vec3 paper = vec3(1.0, 0.97, 0.9);
  vec3 col = mix(paper, flat_, 0.9) * mix(1.0, 0.6, dotm);
  // ink lines: Sobel on a blurred copy, so texture and noise don't ink
  float e = sobel(vUV, px * 2.0);
  float thr = mix(1.1, 0.3, uParam.y);
  float ink = smoothstep(thr, thr + 0.15, e);
  col = mix(col, vec3(0.06, 0.04, 0.08), ink);
  outColor = vec4(col, 1.0);
}`;

export const GHOST = `
// x: trail length, y: drift (trails stream outwards)
vec3 hueRotate(vec3 c, float a) {
  // rotate around the grey axis
  const vec3 k = vec3(0.57735);
  float ca = cos(a);
  return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
}
void main() {
  vec3 cur = src(vUV);
  vec2 d = vUV - 0.5;
  vec2 uvp = 0.5 + d * (1.0 - 0.02 * uParam.y) + vec2(0.0, -0.003 * uParam.y);
  vec3 prev = texture(uPrev, uvp).rgb;
  // only where last frame's picture differs from this one (something moved) does the
  // old picture linger, turning a little more rainbow each frame; still parts stay live
  float moved = smoothstep(0.06, 0.3, length(prev - cur));
  float keep = mix(0.8, 0.985, uParam.x);
  vec3 trail = clamp(hueRotate(prev, 0.16) * 1.02, 0.0, 1.0);
  outColor = vec4(mix(cur, trail, keep * moved), 1.0);
}`;

export const GLITCH = `
// x: amount, y: scanlines
void main() {
  float amt = uParam.x;
  vec2 uv = vUV;
  float t = floor(uTime * 12.0);
  // torn horizontal bands
  float band = floor(uv.y * 28.0 + hash(vec2(t, 1.0)) * 4.0);
  float h = hash(vec2(band, t));
  uv.x += step(1.0 - 0.28 * amt, h) * (hash(vec2(band, t + 7.0)) - 0.5) * 0.22 * amt;
  // now and then the whole frame jumps
  uv.y += step(0.94, hash(vec2(t, 3.0))) * 0.04 * amt * (hash(vec2(t, 5.0)) - 0.5);
  float off = (0.004 + 0.022 * amt) * (1.0 + 2.5 * step(0.85, hash(vec2(t, 9.0))));
  vec3 c;
  c.r = src(mirrorUV(uv + vec2(off, 0.0))).r;
  c.g = src(mirrorUV(uv)).g;
  c.b = src(mirrorUV(uv - vec2(off, off * 0.3))).b;
  // a few blocks with their channels swapped or inverted
  vec2 blk = floor(vUV * vec2(10.0, 18.0));
  float hb = hash(blk + t * 0.37);
  if (hb > 1.0 - 0.05 * amt) c = c.brg;
  else if (hb < 0.02 * amt) c = 1.0 - c;
  // scanlines and a slow rolling bar
  float lines = min(uRes.y / 3.0, 420.0);
  float sl = 0.5 + 0.5 * sin(vUV.y * lines * TAU);
  c *= 1.0 - uParam.y * 0.5 * sl;
  c += uParam.y * 0.07 * smoothstep(0.9, 1.0, sin((vUV.y - uTime * 0.15) * TAU));
  c += (hash(gl_FragCoord.xy + t) - 0.5) * 0.1 * amt;
  float v = smoothstep(1.3, 0.45, length((vUV - 0.5) * 2.0));
  outColor = vec4(c * mix(0.7, 1.0, v), 1.0);
}`;

export const TUNNEL = `
// x: depth (size of each reflection), y: twist per reflection
void main() {
  vec2 p = vUV - 0.5;              // the frame is the ring shape
  float s = uParam.x;
  float z = fract(uTime * 0.12);   // slow, endless fly-in
  vec2 p0 = p * pow(s, z);
  float r = max(abs(p0.x), abs(p0.y)) * 2.0;
  float n = min(floor(log(max(r, 1e-5)) / log(s)), 40.0);
  vec2 q = p0 / pow(s, n);
  float rr = max(abs(q.x), abs(q.y)) * 2.0;  // s..1 across this reflection
  float lvl = n - z;
  float a = lvl * uParam.y * 0.6;
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  q = (mat2(cos(a), sin(a), -sin(a), cos(a)) * (q * asp)) / asp;
  // the picture sits inside a frame that takes the outer 7% of each reflection
  vec2 uv = q / 0.93 + 0.5;
  vec3 c = src(mirrorUV(uv));
  float fw = 0.07;
  float inFrame = smoothstep(1.0 - fw - 0.006, 1.0 - fw, rr);
  float bevel = (rr - (1.0 - fw)) / fw;      // 0 inner edge … 1 outer edge
  vec3 frame = mix(vec3(0.55, 0.42, 0.22), vec3(0.95, 0.85, 0.6), 0.5 + 0.5 * cos(bevel * 3.3));
  c *= 1.0 - 0.35 * smoothstep(1.0 - fw - 0.05, 1.0 - fw, rr); // shadow cast by the frame
  c = mix(c, frame, inFrame);
  c *= pow(0.88, lvl);
  outColor = vec4(c, 1.0);
}`;

export const ECHO = `
// x: frames between the red, green and blue copies
void main() {
  float g = uParam.x;
  vec3 c = vec3(past(vUV, 0.0).r, past(vUV, g).g, past(vUV, g * 2.0).b);
  outColor = vec4(c, 1.0);
}`;

export const NEON = `
// x: glow, y: backdrop (how much of the camera shows through)
float lum(vec2 uv, vec2 px) { return luma(soft(uv, px)); }
void main() {
  vec2 px = max(1.5, unit() * 2.0) / uRes;
  float tl = lum(vUV + px * vec2(-1.0, 1.0), px);
  float t = lum(vUV + px * vec2(0.0, 1.0), px);
  float tr = lum(vUV + px * vec2(1.0, 1.0), px);
  float l = lum(vUV + px * vec2(-1.0, 0.0), px);
  float r = lum(vUV + px * vec2(1.0, 0.0), px);
  float bl = lum(vUV + px * vec2(-1.0, -1.0), px);
  float b = lum(vUV + px * vec2(0.0, -1.0), px);
  float br = lum(vUV + px * vec2(1.0, -1.0), px);
  vec2 g = vec2((tr + 2.0 * r + br) - (tl + 2.0 * l + bl), (tl + 2.0 * t + tr) - (bl + 2.0 * b + br));
  float m = length(g);
  float wide = sobel(vUV, px * 3.0);
  float hue = atan(g.y, g.x) / TAU + uTime * 0.06 + vUV.y * 0.35;
  vec3 tube = hsv2rgb(vec3(hue, 0.8, 1.0));
  float line = smoothstep(0.35, 0.8, m * uParam.x * 0.5);
  float halo = smoothstep(0.3, 1.2, wide * uParam.x * 0.3);
  vec3 c = src(vUV) * uParam.y * 0.45;
  c += tube * (line * 1.1 + halo * 0.5) + vec3(line * line * 0.3);
  outColor = vec4(c, 1.0);
}`;

/** For the e2e check and as a fallback if an effect fails to compile. */
export const PLAIN = `
void main() { outColor = vec4(src(vUV), 1.0); }`;

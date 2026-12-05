// GPU memory layouts shared by the WebGPU and WebGL2 renderers.
//
// The simulation uniforms are all vec4s, so the same bytes are valid as a WGSL uniform struct
// and as a GLSL std140 uniform block. Keep SIM_FIELDS in the same order as `struct Sim` in
// shaders/wgsl.ts and `uniform Sim` in shaders/glsl.ts.

import { hexToRgb, PALETTES, particleIntensity, SPAWN, trailKeep, type Preset, type Settings } from './presets';

/** One particle: pos.xy vel.xy | age life seed spare. 32 bytes, 16-byte aligned for WGSL. */
export const PARTICLE = {
  floats: 8,
  bytes: 32,
  pos: 0,
  vel: 2,
  age: 4,
  life: 5,
  seed: 6,
} as const;

export const MAX_POINTERS = 8;

export const SIM_FIELDS = [
  'view', // aspect, time, dt, simCount
  'viewport', // widthPx, heightPx, pxScale, resetMode
  'flow', // speed, noiseScale, timeScale, grip
  'motion', // damping, orbit, pull, wrap
  'field', // wind.xy, aniso.xy
  'spawn', // lifeMin, lifeMax, spawnMode, frame
  'look', // sizePx, intensity, stretch, flicker
  'color', // bySeed, bySpeed, byAge, cycle
  'cam', // gain, ghost, invert, exposure
  'camMap', // scale.xy, offset.xy (screen uv → camera uv)
  'misc', // pointerCount, attractGain, wakeGain, spare
  'pal0', 'pal1', 'pal2', 'pal3', // palette stops (rgb)
] as const;

export type SimField = (typeof SIM_FIELDS)[number];
/** Float offset of each vec4 field. */
export const SIM_OFFSET = Object.fromEntries(SIM_FIELDS.map((f, i) => [f, i * 4])) as Record<SimField, number>;
export const PTR_OFFSET = SIM_FIELDS.length * 4; // then 2 vec4 per pointer
export const SIM_FLOATS = PTR_OFFSET + MAX_POINTERS * 2 * 4;
export const SIM_BYTES = SIM_FLOATS * 4;

/** resetMode values */
export const RESET = { none: 0, all: 1, dissolve: 2 } as const;

export interface FrameState {
  time: number;
  dt: number;
  frame: number;
  widthPx: number;
  heightPx: number;
  pxScale: number; // device pixels per CSS pixel actually rendered
  count: number; // particle budget (before the preset's active fraction)
  reset: number;
  camGain: number; // 0 unless stir mode has a live camera
  camAspect: number; // video width / height
}

/** Device pixels per CSS pixel to render at: up to 2×, and no more than about 4 megapixels. */
export function renderScale(cssW: number, cssH: number, dpr: number, maxPixels = 4.2e6): number {
  const s = Math.min(Math.max(dpr || 1, 1), 2);
  const px = cssW * cssH * s * s;
  return px > maxPixels ? Math.max(0.5, Math.sqrt(maxPixels / Math.max(1, cssW * cssH))) : s;
}

/** How many particles a preset simulates and draws out of the budget. */
export function activeCount(count: number, preset: Preset): number {
  return Math.max(1, Math.round(count * preset.active));
}

/**
 * Maps screen uv (0..1, y down) to camera uv so the camera image covers the screen
 * like CSS object-fit: cover. Returns scale.xy and offset.xy: cam = uv * scale + offset.
 */
export function coverTransform(screenAspect: number, camAspect: number): [number, number, number, number] {
  if (!(camAspect > 0) || !(screenAspect > 0)) return [1, 1, 0, 0];
  if (screenAspect > camAspect) {
    // screen is wider: use the camera's full width, crop top and bottom
    const sy = camAspect / screenAspect;
    return [1, sy, 0, (1 - sy) / 2];
  }
  const sx = screenAspect / camAspect;
  return [sx, 1, (1 - sx) / 2, 0];
}

export function packSim(out: Float32Array, s: Settings, p: Preset, f: FrameState, pointers: Float32Array, pointerCount: number): void {
  const set = (field: SimField, a: number, b: number, c: number, d: number) => {
    const o = SIM_OFFSET[field];
    out[o] = a;
    out[o + 1] = b;
    out[o + 2] = c;
    out[o + 3] = d;
  };
  const aspect = f.widthPx / Math.max(1, f.heightPx);
  const n = activeCount(f.count, p);
  const sizePx = s.size * f.pxScale;
  const keep = trailKeep(s.trail, Math.max(f.dt, 1 / 240));
  const intensity = particleIntensity({ count: n, pixels: f.widthPx * f.heightPx, sizePx, keep, brightness: p.brightness, maxIntensity: p.maxIntensity });
  set('view', aspect, f.time, f.dt, n);
  set('viewport', f.widthPx, f.heightPx, f.pxScale, f.reset);
  set('flow', s.flow, s.noise, p.timeScale, p.grip);
  set('motion', p.damping, p.orbit, p.pull, p.wrap ? 1 : 0);
  set('field', p.wind[0], p.wind[1], p.aniso[0], p.aniso[1]);
  set('spawn', p.life[0], p.life[1], SPAWN[p.spawn], f.frame);
  set('look', sizePx, intensity, p.stretch, p.flicker);
  set('color', p.bySeed, p.bySpeed, p.byAge, p.cycle);
  set('cam', f.camGain, s.ghost && f.camGain > 0 ? 0.16 : 0, p.invert ? 1 : 0, p.invert ? 1.6 : 1.4);
  const [sx, sy, ox, oy] = coverTransform(aspect, f.camAspect);
  set('camMap', sx, sy, ox, oy);
  set('misc', Math.min(pointerCount, MAX_POINTERS), 1.1, 1, 0);
  const stops = PALETTES[s.palette].stops;
  for (let i = 0; i < 4; i++) {
    const [r, g, b] = hexToRgb(stops[i]);
    set(`pal${i}` as SimField, r, g, b, 1);
  }
  out.set(pointers.subarray(0, MAX_POINTERS * 8), PTR_OFFSET);
}

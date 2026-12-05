// Presets, palettes and the user's settings. Pure data and maths, shared by both renderers.

export type PresetId = 'galaxy' | 'ink' | 'fireflies' | 'aurora' | 'sandstorm';
export type PaletteId = 'nebula' | 'ink' | 'firefly' | 'aurora' | 'sand' | 'ember' | 'ice' | 'mono';

/** Where a particle is (re)born. Numbers match the shaders. */
export const SPAWN = { screen: 0, galaxy: 1, drops: 2, aurora: 3 } as const;
export type SpawnMode = keyof typeof SPAWN;

export interface Preset {
  id: PresetId;
  name: string;
  palette: PaletteId;
  // Defaults for the four sliders.
  flow: number; // flow speed, world units per second (the screen is 2 units tall)
  noise: number; // noise scale, cycles per 2 units
  trail: number; // 0 = no trail … 1 = very long
  size: number; // particle diameter in CSS pixels
  // The feel; not exposed as sliders.
  timeScale: number; // how fast the noise field evolves
  grip: number; // how quickly velocity follows the flow (1/s)
  damping: number; // extra velocity decay (1/s)
  wind: [number, number]; // constant drift added to the flow
  aniso: [number, number]; // stretches the noise per axis
  orbit: number; // tangential speed around the centre
  pull: number; // radial pull toward the centre
  wrap: boolean; // leave one edge, enter the opposite one
  spawn: SpawnMode;
  life: [number, number]; // seconds
  stretch: number; // sprite elongation along velocity
  flicker: number; // 0 steady … 1 blinking
  active: number; // fraction of the particle budget that is used
  brightness: number;
  maxIntensity: number; // per-particle brightness cap (matters for sparse presets)
  bySeed: number; // colour from each particle's own seed
  bySpeed: number; // … from its speed
  byAge: number; // … from how far through its life it is
  cycle: number; // … drifting over time
  invert: boolean; // dark ink on paper instead of light on black
}

export const PRESETS: readonly Preset[] = [
  {
    id: 'galaxy', name: 'Galaxy', palette: 'nebula',
    flow: 0.035, noise: 2.4, trail: 0.4, size: 1.4,
    timeScale: 0.08, grip: 1.6, damping: 0, wind: [0, 0], aniso: [1, 1],
    orbit: 0.32, pull: 0, wrap: false, spawn: 'galaxy', life: [8, 16],
    stretch: 0.04, flicker: 0, active: 1, brightness: 0.1, maxIntensity: 1.2,
    bySeed: 0.55, bySpeed: 0.6, byAge: 0, cycle: 0.01, invert: false,
  },
  {
    id: 'ink', name: 'Ink in water', palette: 'ink',
    flow: 0.1, noise: 1.8, trail: 0.82, size: 1.2,
    timeScale: 0.05, grip: 0.45, damping: 0.15, wind: [0, -0.01], aniso: [1, 1],
    orbit: 0, pull: 0, wrap: false, spawn: 'drops', life: [8, 18],
    stretch: 0.02, flicker: 0, active: 1, brightness: 0.12, maxIntensity: 1.5,
    bySeed: 0.25, bySpeed: 0.3, byAge: 0.25, cycle: 0, invert: true,
  },
  {
    id: 'fireflies', name: 'Fireflies', palette: 'firefly',
    flow: 0.04, noise: 1.3, trail: 0.3, size: 6,
    timeScale: 0.12, grip: 0.7, damping: 0.1, wind: [0, 0.01], aniso: [1, 1],
    orbit: 0, pull: 0, wrap: true, spawn: 'screen', life: [6, 14],
    stretch: 0, flicker: 1, active: 0.025, brightness: 0.05, maxIntensity: 1.6,
    bySeed: 0.4, bySpeed: 0, byAge: 0, cycle: 0.005, invert: false,
  },
  {
    id: 'aurora', name: 'Aurora', palette: 'aurora',
    flow: 0.09, noise: 2.2, trail: 0.7, size: 1.3,
    timeScale: 0.1, grip: 1.2, damping: 0, wind: [0.02, 0.2], aniso: [1, 0.18],
    orbit: 0, pull: 0, wrap: false, spawn: 'aurora', life: [1.8, 4.2],
    stretch: 0.12, flicker: 0, active: 1, brightness: 0.15, maxIntensity: 1.2,
    bySeed: 0.12, bySpeed: 0, byAge: 0.7, cycle: 0.004, invert: false,
  },
  {
    id: 'sandstorm', name: 'Sandstorm', palette: 'sand',
    flow: 0.35, noise: 3.2, trail: 0.35, size: 1.1,
    timeScale: 0.35, grip: 2.2, damping: 0, wind: [0.55, -0.04], aniso: [0.6, 1.2],
    orbit: 0, pull: 0, wrap: true, spawn: 'screen', life: [4, 10],
    stretch: 0.1, flicker: 0, active: 1, brightness: 0.3, maxIntensity: 1.2,
    bySeed: 0.5, bySpeed: 0.4, byAge: 0, cycle: 0, invert: false,
  },
];

/** Four colour stops, cycled through as the colour parameter goes from 0 to 1. */
export const PALETTES: Readonly<Record<PaletteId, { name: string; stops: [string, string, string, string] }>> = {
  nebula: { name: 'Nebula', stops: ['#7a5cff', '#ff5fa2', '#ffd9b0', '#46c8f5'] },
  ink: { name: 'Ink', stops: ['#1f3f9e', '#0e7277', '#4a2280', '#173a6e'] },
  firefly: { name: 'Firefly', stops: ['#ffe66d', '#b9f55c', '#ffb347', '#f4ff9a'] },
  aurora: { name: 'Aurora', stops: ['#38ff9c', '#2be0e8', '#7d5cff', '#ff4fd6'] },
  sand: { name: 'Sand', stops: ['#e9c46a', '#f4a261', '#c98f5a', '#fff0cc'] },
  ember: { name: 'Ember', stops: ['#ff4d00', '#ffae00', '#ff2e63', '#ffd27a'] },
  ice: { name: 'Ice', stops: ['#a0e9ff', '#5fa8ff', '#effaff', '#8a86ff'] },
  mono: { name: 'Moonlight', stops: ['#ffffff', '#cdd7ff', '#f4f4f4', '#ffe8cc'] },
};

export const PALETTE_IDS = Object.keys(PALETTES) as PaletteId[];

export function getPreset(id: string): Preset {
  return PRESETS.find((p) => p.id === id) ?? PRESETS[0];
}

/** "#rrggbb" → [r, g, b] in 0..1 */
export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Same lookup the shaders do: cyclic, smooth between the four stops. */
export function paletteAt(stops: readonly [number, number, number][], t: number): [number, number, number] {
  const x = (t - Math.floor(t)) * 4;
  const i = Math.floor(x) % 4;
  const f = x - Math.floor(x);
  const s = f * f * (3 - 2 * f);
  const a = stops[i];
  const b = stops[(i + 1) % 4];
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
}

// ---- Settings the user controls ----

export interface Settings {
  preset: PresetId;
  palette: PaletteId;
  flow: number;
  noise: number;
  trail: number;
  size: number;
  ghost: boolean; // faint camera image under the particles in stir mode
  stats: boolean; // FPS and count readout
}

export type SliderKey = 'flow' | 'noise' | 'trail' | 'size';

export const SLIDERS: readonly { key: SliderKey; label: string; min: number; max: number; step: number }[] = [
  { key: 'flow', label: 'Flow speed', min: 0, max: 1, step: 0.01 },
  { key: 'noise', label: 'Noise scale', min: 0.3, max: 6, step: 0.05 },
  { key: 'trail', label: 'Trail length', min: 0, max: 0.98, step: 0.01 },
  { key: 'size', label: 'Particle size', min: 0.5, max: 8, step: 0.1 },
];

export function settingsFor(presetId: PresetId, keep?: Pick<Settings, 'ghost' | 'stats'>): Settings {
  const p = getPreset(presetId);
  return { preset: p.id, palette: p.palette, flow: p.flow, noise: p.noise, trail: p.trail, size: p.size, ghost: keep?.ghost ?? true, stats: keep?.stats ?? false };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Accepts anything (e.g. parsed localStorage) and returns valid settings. */
export function sanitizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const base = settingsFor(getPreset(String(r.preset)).id);
  const out: Settings = { ...base };
  if (typeof r.palette === 'string' && r.palette in PALETTES) out.palette = r.palette as PaletteId;
  for (const s of SLIDERS) {
    const v = r[s.key];
    if (typeof v === 'number' && Number.isFinite(v)) out[s.key] = clamp(v, s.min, s.max);
  }
  if (typeof r.ghost === 'boolean') out.ghost = r.ghost;
  if (typeof r.stats === 'boolean') out.stats = r.stats;
  return out;
}

/** The "random" button: any preset, any palette, sliders jittered around the preset's own values. */
export function randomSettings(rand: () => number, keep: Pick<Settings, 'ghost' | 'stats'>): Settings {
  const p = PRESETS[Math.floor(rand() * PRESETS.length) % PRESETS.length];
  const s = settingsFor(p.id, keep);
  s.palette = PALETTE_IDS[Math.floor(rand() * PALETTE_IDS.length) % PALETTE_IDS.length];
  for (const sl of SLIDERS) {
    const jitter = 0.6 + rand() * 0.8; // ×0.6 … ×1.4
    const v = sl.key === 'trail' ? s.trail + (rand() - 0.5) * 0.4 : s[sl.key] * jitter;
    s[sl.key] = Math.round(clamp(v, sl.min, sl.max) / sl.step) * sl.step;
    s[sl.key] = Number(s[sl.key].toFixed(4));
  }
  return s;
}

/** Fraction of the accumulation buffer kept per frame for a trail setting, frame-rate independent. */
export function trailKeep(trail: number, dt: number): number {
  if (trail <= 0) return 0;
  const halfLife = 0.004 + Math.pow(clamp(trail, 0, 1), 2.2) * 2.5; // seconds
  return Math.pow(0.5, dt / halfLife);
}

/** 0 for tiny sprites drawn as flat squares, 1 for soft round ones. Same as the shaders. */
export function spriteSoftness(sizePx: number): number {
  return clamp((Math.max(0.75, sizePx / 2) - 0.75) / 1.5, 0, 1);
}

/**
 * Brightness of one particle so the picture keeps roughly the same exposure whatever the
 * count, sprite size, screen size and trail length. Light deposited per frame is
 * count × intensity × sprite area, and the trail buffer loses (1 - keep) of it per frame, so
 * the mean pixel settles at that ratio over the screen. `brightness` is that target mean.
 */
export function particleIntensity(o: { count: number; pixels: number; sizePx: number; keep: number; brightness: number; maxIntensity: number }): number {
  const r = Math.max(0.75, o.sizePx / 2);
  const soft = spriteSoftness(o.sizePx);
  const area = 4 * r * r * (1 - soft) + ((Math.PI * r * r) / 3) * soft; // integral of the sprite's weight
  const persistence = Math.max(0.005, 1 - o.keep);
  const i = (o.brightness * Math.max(1, o.pixels) * persistence) / Math.max(1, o.count * area);
  return Math.min(o.maxIntensity, i);
}

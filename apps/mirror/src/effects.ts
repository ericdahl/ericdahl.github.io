// The carousel. Each effect is a fragment shader plus up to two sliders, which reach
// the shader as uParam.x and uParam.y. Flags say what extra inputs the renderer must
// keep for it: a ring of past frames, last frame's output, or the glyph atlas.
import * as S from './shaders';

export interface Param {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  /** names for whole-number settings, by value - min */
  options?: string[];
}

export interface Effect {
  id: string;
  name: string;
  frag: string;
  params: Param[];
  history?: boolean;
  feedback?: boolean;
  glyphs?: boolean;
}

export const EFFECTS: Effect[] = [
  {
    id: 'funhouse',
    name: 'Funhouse',
    frag: S.FUNHOUSE,
    params: [
      { id: 'bulge', label: 'Bulge', min: -1, max: 1, step: 0.01, value: 0.55 },
      { id: 'wobble', label: 'Wobble', min: 0, max: 1, step: 0.01, value: 0.35 },
    ],
  },
  {
    id: 'ascii',
    name: 'ASCII',
    frag: S.ASCII,
    glyphs: true,
    params: [
      { id: 'columns', label: 'Columns', min: 24, max: 140, step: 1, value: 48 },
      { id: 'colour', label: 'Colour', min: 0, max: 1, step: 0.01, value: 0 },
    ],
  },
  {
    id: 'kaleidoscope',
    name: 'Kaleidoscope',
    frag: S.KALEIDOSCOPE,
    params: [
      { id: 'segments', label: 'Segments', min: 3, max: 16, step: 1, value: 8 },
      { id: 'spin', label: 'Spin', min: -1, max: 1, step: 0.01, value: 0.3 },
    ],
  },
  {
    id: 'slitscan',
    name: 'Slit-scan',
    frag: S.SLITSCAN,
    history: true,
    params: [
      { id: 'delay', label: 'Delay', min: 4, max: 46, step: 1, value: 30 },
      { id: 'shape', label: 'Shape', min: 0, max: 2, step: 1, value: 0, options: ['Rows', 'Columns', 'Rings'] },
    ],
  },
  {
    id: 'thermal',
    name: 'Thermal',
    frag: S.THERMAL,
    params: [
      { id: 'contrast', label: 'Contrast', min: 0.6, max: 3, step: 0.05, value: 1.5 },
      { id: 'sensor', label: 'Sensor', min: 16, max: 200, step: 1, value: 80 },
    ],
  },
  {
    id: 'comic',
    name: 'Comic book',
    frag: S.COMIC,
    params: [
      { id: 'dots', label: 'Dots', min: 3, max: 16, step: 0.5, value: 6 },
      { id: 'ink', label: 'Ink', min: 0, max: 1, step: 0.01, value: 0.5 },
    ],
  },
  {
    id: 'ghost',
    name: 'Ghost trails',
    frag: S.GHOST,
    feedback: true,
    params: [
      { id: 'trail', label: 'Trail', min: 0, max: 1, step: 0.01, value: 0.7 },
      { id: 'drift', label: 'Drift', min: 0, max: 1, step: 0.01, value: 0.25 },
    ],
  },
  {
    id: 'glitch',
    name: 'Glitch',
    frag: S.GLITCH,
    params: [
      { id: 'amount', label: 'Amount', min: 0, max: 1, step: 0.01, value: 0.5 },
      { id: 'scanlines', label: 'Scanlines', min: 0, max: 1, step: 0.01, value: 0.5 },
    ],
  },
  {
    id: 'tunnel',
    name: 'Mirror tunnel',
    frag: S.TUNNEL,
    params: [
      { id: 'depth', label: 'Depth', min: 0.55, max: 0.9, step: 0.01, value: 0.78 },
      { id: 'twist', label: 'Twist', min: -1, max: 1, step: 0.01, value: 0.25 },
    ],
  },
  {
    id: 'echo',
    name: 'Time echo',
    frag: S.ECHO,
    history: true,
    params: [{ id: 'gap', label: 'Gap', min: 1, max: 15, step: 1, value: 6 }],
  },
  {
    id: 'neon',
    name: 'Neon',
    frag: S.NEON,
    params: [
      { id: 'glow', label: 'Glow', min: 0.5, max: 4, step: 0.05, value: 2 },
      { id: 'backdrop', label: 'Backdrop', min: 0, max: 1, step: 0.01, value: 0.25 },
    ],
  },
];

export function wrapIndex(i: number, n: number): number {
  return ((i % n) + n) % n;
}

export function effectIndex(id: string | null | undefined, list: Effect[] = EFFECTS): number {
  const i = list.findIndex((e) => e.id === id);
  return i < 0 ? 0 : i;
}

/** Clamp to the slider's range and snap to its step. */
export function clampParam(p: Param, v: number): number {
  if (!Number.isFinite(v)) return p.value;
  const snapped = p.min + Math.round((v - p.min) / p.step) * p.step;
  const c = Math.max(p.min, Math.min(p.max, snapped));
  return Math.round(c * 1e6) / 1e6;
}

export function formatParam(p: Param, v: number): string {
  if (p.options) return p.options[Math.round(v - p.min)] ?? String(v);
  if (p.step >= 1) return String(Math.round(v));
  if (p.min >= 0 && p.max <= 1) return `${Math.round(v * 100)}%`;
  return v.toFixed(2);
}

/** The effect's current slider values (saved ones, else defaults) as uParam. */
export function paramVector(e: Effect, saved: Record<string, number> | undefined): [number, number] {
  const v = e.params.map((p) => clampParam(p, saved?.[p.id] ?? p.value));
  return [v[0] ?? 0, v[1] ?? 0];
}

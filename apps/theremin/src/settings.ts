// Settings, kept in localStorage so the instrument is set up the same way next time.
import type { InstrumentId, PinchMode } from './audio';
import { INSTRUMENTS } from './audio';
import type { ScaleId } from './music';
import { SCALES } from './music';

export interface Settings {
  instrument: InstrumentId;
  scale: ScaleId;
  /** 0 = C … 11 = B */
  key: number;
  /** Octave of the lowest note (C4 = middle C). */
  octave: number;
  /** How many octaves the range spans. */
  octaves: number;
  pinch: PinchMode;
  leftHanded: boolean;
  /** Glide time, milliseconds. */
  glide: number;
  /** 0..1 */
  echo: number;
  reverb: number;
  volume: number;
}

export const DEFAULTS: Settings = {
  instrument: 'theremin',
  scale: 'minorPent',
  key: 9,
  octave: 3,
  octaves: 2,
  pinch: 'vibrato',
  leftHanded: false,
  glide: 90,
  echo: 0.25,
  reverb: 0.35,
  volume: 0.8,
};

const KEY = 'theremin.settings.v1';

function num(v: unknown, min: number, max: number, fallback: number, int = false): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  const n = Math.min(max, Math.max(min, v));
  return int ? Math.round(n) : n;
}

/** Fills in and clamps whatever was stored, so old or hand-edited values can't break anything. */
export function sanitize(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULTS;
  return {
    instrument: INSTRUMENTS.some((i) => i.id === r.instrument) ? (r.instrument as InstrumentId) : d.instrument,
    scale: SCALES.some((s) => s.id === r.scale) ? (r.scale as ScaleId) : d.scale,
    key: num(r.key, 0, 11, d.key, true),
    octave: num(r.octave, 1, 5, d.octave, true),
    octaves: num(r.octaves, 1, 3, d.octaves, true),
    pinch: r.pinch === 'filter' || r.pinch === 'vibrato' ? r.pinch : d.pinch,
    leftHanded: typeof r.leftHanded === 'boolean' ? r.leftHanded : d.leftHanded,
    glide: num(r.glide, 0, 400, d.glide, true),
    echo: num(r.echo, 0, 1, d.echo),
    reverb: num(r.reverb, 0, 1, d.reverb),
    volume: num(r.volume, 0, 1, d.volume),
  };
}

export function load(): Settings {
  try {
    return sanitize(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return { ...DEFAULTS };
  }
}

export function save(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // private browsing or full storage: settings just won't persist
  }
}

// Pitch maths: note names, scales, and mapping a 0..1 position onto a pitch range.

export type ScaleId = 'continuous' | 'chromatic' | 'major' | 'minorPent' | 'blues';

export const SCALES: { id: ScaleId; label: string; steps: number[] }[] = [
  { id: 'continuous', label: 'Continuous', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  { id: 'chromatic', label: 'Chromatic', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  { id: 'major', label: 'Major', steps: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'minorPent', label: 'Minor pentatonic', steps: [0, 3, 5, 7, 10] },
  { id: 'blues', label: 'Blues', steps: [0, 3, 5, 6, 7, 10] },
];

const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

/** The key picker's names, the way keys are usually written. */
export const KEY_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

/** Keys whose major scale is written with flats. */
const FLAT_MAJOR = new Set([1, 3, 5, 8, 10]);
/** Keys whose minor scale is written with flats (C, D, F, G minor and the flat keys). */
const FLAT_MINOR = new Set([0, 1, 2, 3, 5, 7, 8, 10]);

export function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function freqToMidi(freq: number): number {
  return 69 + 12 * Math.log2(freq / 440);
}

export function mod12(n: number): number {
  return ((n % 12) + 12) % 12;
}

/** Whether notes in this key and scale are spelled with flats rather than sharps. */
export function prefersFlats(key: number, scale: ScaleId): boolean {
  const k = mod12(key);
  return scale === 'minorPent' || scale === 'blues' ? FLAT_MINOR.has(k) : FLAT_MAJOR.has(k);
}

/** "A4", "C♯3", "B♭2": scientific pitch notation, middle C = C4 = MIDI 60. */
export function noteName(midi: number, flats = false): string {
  const m = Math.round(midi);
  return (flats ? FLATS : SHARPS)[mod12(m)] + (Math.floor(m / 12) - 1);
}

/** Just the letter and accidental, no octave. */
export function pitchClassName(midi: number, flats = false): string {
  return (flats ? FLATS : SHARPS)[mod12(Math.round(midi))];
}

export interface Range {
  low: number;
  high: number;
}

/** The playable range: from the key's note in `octave` up `octaves` octaves. */
export function pitchRange(key: number, octave: number, octaves: number): Range {
  const low = 12 * (octave + 1) + mod12(key);
  return { low, high: low + 12 * octaves };
}

export function scaleSteps(scale: ScaleId): number[] {
  return (SCALES.find((s) => s.id === scale) ?? SCALES[0]).steps;
}

/** Every note of the scale within the range, low to high, ends included. */
export function scaleNotes(key: number, scale: ScaleId, range: Range): number[] {
  const steps = new Set(scaleSteps(scale));
  const out: number[] = [];
  for (let m = Math.ceil(range.low); m <= range.high; m++) if (steps.has(mod12(m - key))) out.push(m);
  return out;
}

/** The note nearest to `midi` (ties go to the lower one). `notes` is sorted and non-empty. */
export function nearestNote(midi: number, notes: number[]): number {
  let lo = 0;
  let hi = notes.length - 1;
  if (midi <= notes[lo]) return notes[lo];
  if (midi >= notes[hi]) return notes[hi];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (notes[mid] <= midi) lo = mid;
    else hi = mid;
  }
  return midi - notes[lo] <= notes[hi] - midi ? notes[lo] : notes[hi];
}

/**
 * Snap to the scale, but keep holding `current` until the hand is clearly past the halfway
 * point to the next note (by `hysteresis` semitones). Stops a hand that rests on a boundary
 * from flickering between two notes.
 */
export function snapNote(midi: number, notes: number[], current: number | null, hysteresis = 0.3): number {
  const nearest = nearestNote(midi, notes);
  if (current === null || nearest === current) return nearest;
  const i = notes.indexOf(current);
  if (i < 0) return nearest;
  const below = i > 0 ? notes[i - 1] : -Infinity;
  const above = i < notes.length - 1 ? notes[i + 1] : Infinity;
  const lowEdge = (current + below) / 2 - hysteresis;
  const highEdge = (current + above) / 2 + hysteresis;
  return midi > lowEdge && midi < highEdge ? current : nearest;
}

/** Position 0..1 (bottom/left to top/right) to a fractional MIDI note in the range. */
export function unitToMidi(u: number, range: Range): number {
  return range.low + clamp01(u) * (range.high - range.low);
}

export function midiToUnit(midi: number, range: Range): number {
  return (midi - range.low) / (range.high - range.low);
}

/** Cents from the nearest equal-tempered note, -50..50. */
export function centsOff(midi: number): number {
  return Math.round((midi - Math.round(midi)) * 100);
}

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

/**
 * A screen coordinate (0 = top, 1 = bottom) to a height 0..1, leaving a margin at each edge
 * so the ends of the range can be reached without the hand leaving the frame.
 */
export function heightFromY(y: number, margin = 0.1): number {
  return clamp01((1 - margin - y) / (1 - 2 * margin));
}

/** Hand height 0..1 to an amplitude. Squared, so it feels even to the ear. */
export function volumeCurve(u: number): number {
  const v = clamp01(u);
  return v * v;
}

/**
 * Where the notes sit along the playing axis. Continuous mode is linear in pitch, like a real
 * theremin. Snapped scales give every note an equal-sized zone instead, so the wide gaps of a
 * pentatonic scale aren't harder to hit than the narrow ones.
 */
export interface Layout {
  key: number;
  scale: ScaleId;
  range: Range;
  notes: number[];
  continuous: boolean;
  flats: boolean;
}

export function makeLayout(key: number, scale: ScaleId, octave: number, octaves: number): Layout {
  const range = pitchRange(key, octave, octaves);
  return { key: mod12(key), scale, range, notes: scaleNotes(key, scale, range), continuous: scale === 'continuous', flats: prefersFlats(key, scale) };
}

/** Position 0..1 along the axis of note `i` of the layout. */
export function notePosition(layout: Layout, i: number): number {
  if (layout.continuous) return midiToUnit(layout.notes[i], layout.range);
  return layout.notes.length > 1 ? i / (layout.notes.length - 1) : 0.5;
}

/**
 * The note to play at position `u` (0..1). Fractional in continuous mode; otherwise a scale
 * note, holding on to `current` near the edges of its zone.
 */
export function pickNote(layout: Layout, u: number, current: number | null): number {
  if (layout.continuous) return unitToMidi(u, layout.range);
  const n = layout.notes.length;
  const f = clamp01(u) * (n - 1);
  const ci = current === null ? -1 : layout.notes.indexOf(current);
  const idx = snapNote(f, layout.notes.map((_, i) => i), ci < 0 ? null : ci, 0.18);
  return layout.notes[idx];
}

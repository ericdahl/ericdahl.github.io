// The speaker's pitch range, learned from their own recordings. Pitches are in MIDI semitones
// (69 = A4 = 440 Hz), so the maths is the same for low and high voices.

export interface Range {
  /** bottom of the range: Chao level 1 */
  lo: number;
  /** top of the range: Chao level 5 */
  hi: number;
}

export interface VoiceData {
  /** a sample of voiced pitches (MIDI) from recent recordings, oldest first */
  samples: number[];
  recordings: number;
}

export const PER_RECORDING = 40;
export const MAX_SAMPLES = 600;
/** recordings needed before the range is trusted */
export const CALIBRATION_RECORDINGS = 3;
const MIN_SPAN = 7;
const MAX_SPAN = 20;

export function midi(hz: number): number {
  return 69 + 12 * Math.log2(hz / 440);
}

export function hz(m: number): number {
  return 440 * 2 ** ((m - 69) / 12);
}

const NOTES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

export function noteName(m: number): string {
  const r = Math.round(m);
  return NOTES[((r % 12) + 12) % 12] + (Math.floor(r / 12) - 1);
}

export function percentile(values: number[], p: number): number {
  if (!values.length) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const i = (s.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}

/** Widens or narrows a range around its centre so it spans MIN_SPAN..MAX_SPAN semitones. */
function clampSpan(lo: number, hi: number): Range {
  const mid = (lo + hi) / 2;
  const span = Math.min(MAX_SPAN, Math.max(MIN_SPAN, hi - lo));
  return { lo: mid - span / 2, hi: mid + span / 2 };
}

/** Range from the rolling sample: 5th to 95th percentile. Null until there's enough to go on. */
export function learnedRange(data: VoiceData): Range | null {
  if (data.recordings < CALIBRATION_RECORDINGS || data.samples.length < 60) return null;
  return clampSpan(percentile(data.samples, 0.05), percentile(data.samples, 0.95));
}

/**
 * Stand-in range before calibration, from one recording: its own 10th-90th percentile,
 * widened to at least MIN_SPAN + 1. Shapes still compare fairly; absolute levels don't mean much.
 */
export function provisionalRange(pitches: number[]): Range {
  if (!pitches.length) return { lo: 50, hi: 62 };
  const lo = percentile(pitches, 0.1);
  const hi = percentile(pitches, 0.9);
  const mid = (lo + hi) / 2;
  const span = Math.max(MIN_SPAN + 1, hi - lo);
  return { lo: mid - span / 2, hi: mid + span / 2 };
}

/** Adds an evenly spaced sample of one recording's voiced pitches. */
export function addRecording(data: VoiceData, pitches: number[]): VoiceData {
  if (pitches.length < 5) return data;
  const step = Math.max(1, pitches.length / PER_RECORDING);
  const picked: number[] = [];
  for (let i = 0; i < pitches.length && picked.length < PER_RECORDING; i += step) picked.push(Math.round(pitches[Math.floor(i)] * 100) / 100);
  const samples = [...data.samples, ...picked].slice(-MAX_SAMPLES);
  return { samples, recordings: data.recordings + 1 };
}

/** Chao level (0 = 1, 1 = 5) of a pitch within a range. */
export function toLevel(m: number, r: Range): number {
  return (m - r.lo) / (r.hi - r.lo);
}

export function fromLevel(level: number, r: Range): number {
  return r.lo + level * (r.hi - r.lo);
}

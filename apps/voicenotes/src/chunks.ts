import { frameRms, MODEL_RATE } from './audio';

/**
 * Long-form transcription. Whisper sees at most 30 seconds at a time, so a recording is cut into
 * windows of up to 29 s, each cut placed at the quietest moment between 20 and 29 s so it rarely
 * splits a word. Each window is transcribed on its own (with timestamps), and its segments are
 * shifted by the window's start and appended. Text therefore appears window by window.
 */

export interface Segment {
  /** seconds from the start of the recording */
  start: number;
  end: number;
  text: string;
}

/** A window of the 16 kHz audio, in samples. */
export interface Window {
  start: number;
  end: number;
}

/** What the transformers.js pipeline returns per timestamped chunk. */
export interface RawChunk {
  text: string;
  timestamp: [number | null, number | null];
}

export interface PlanOptions {
  rate?: number;
  maxS?: number;
  minS?: number;
}

export function planWindows(samples: Float32Array, opts: PlanOptions = {}): Window[] {
  const rate = opts.rate ?? MODEL_RATE;
  const max = Math.round((opts.maxS ?? 29) * rate);
  const min = Math.round((opts.minS ?? 20) * rate);
  const frame = Math.round(rate / 10);
  const out: Window[] = [];
  let pos = 0;
  while (samples.length - pos > max) {
    const a = pos + min;
    const rms = frameRms(samples, frame, a, pos + max);
    let best = 0;
    for (let f = 1; f < rms.length; f++) if (rms[f] < rms[best]) best = f;
    // Cut in the middle of the pause, not at its edge.
    let end = best;
    while (end + 1 < rms.length && rms[end + 1] <= rms[best] + 1e-4) end++;
    const cut = Math.min(pos + max, a + Math.round(((best + end + 1) / 2) * frame));
    out.push({ start: pos, end: cut });
    pos = cut;
  }
  if (samples.length > pos || out.length === 0) out.push({ start: pos, end: samples.length });
  return out;
}

/** True when nothing in the window is louder than about -50 dBFS: Whisper tends to invent text for silence. */
export function isSilent(samples: Float32Array, w: Window, rate = MODEL_RATE, threshold = 0.003): boolean {
  const rms = frameRms(samples, Math.round(rate / 20), w.start, w.end);
  for (const r of rms) if (r >= threshold) return false;
  return true;
}

const NOISE_ONLY = /^\s*[[(*♪][^\])]*[\])*♪]?\s*$/;

export function cleanText(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (!t || NOISE_ONLY.test(t)) return '';
  return t;
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * Turns one window's pipeline output into segments on the recording's timeline: offsets the
 * timestamps, fills a missing end with the window's end, keeps every time inside the window,
 * drops empty and noise-only lines ("[BLANK_AUDIO]", "(music)") and collapses repeats.
 */
export function windowSegments(raw: RawChunk[], offset: number, duration: number): Segment[] {
  const out: Segment[] = [];
  for (const r of raw) {
    const text = cleanText(r.text);
    if (!text) continue;
    const [s, e] = r.timestamp;
    const start = clamp(s ?? 0, 0, duration);
    const end = clamp(e ?? duration, start, duration);
    const seg = { start: round2(offset + start), end: round2(offset + end), text };
    const prev = out.at(-1);
    if (prev && norm(prev.text) === norm(text)) {
      prev.end = Math.max(prev.end, seg.end);
      continue;
    }
    out.push(seg);
  }
  return out;
}

/** Appends a window's segments, so times keep going forward and a line repeated across the cut appears once. */
export function appendSegments(existing: Segment[], next: Segment[]): Segment[] {
  const out = existing.map((s) => ({ ...s }));
  for (const seg of next) {
    const prev = out.at(-1);
    const s = { ...seg };
    if (prev) {
      if (norm(prev.text) === norm(s.text)) {
        prev.end = Math.max(prev.end, s.end);
        continue;
      }
      if (s.start < prev.end) s.start = prev.end;
      if (s.end < s.start) s.end = s.start;
    }
    out.push(s);
  }
  return out;
}

/** Index of the segment playing at time t: the last one that has started. -1 before the first. */
export function segmentAt(segments: Segment[], t: number): number {
  let lo = 0;
  let hi = segments.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (segments[mid].start <= t + 1e-3) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

export function joinText(segments: Segment[]): string {
  return segments.map((s) => s.text.trim()).filter(Boolean).join(' ');
}

function clamp(x: number, a: number, b: number): number {
  return Math.min(b, Math.max(a, x));
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

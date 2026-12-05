// Test helpers: a voice-like signal with a given pitch contour, and pitch frames made directly.
import type { PitchFrame } from '../src/yin';
import { chaoCurve } from '../src/score';

/** A buzzy harmonic tone (roughly a voice through a vowel) following f0(t) Hz for `dur` seconds. */
export function voice(f0: (t: number) => number, dur: number, rate = 48000, amp = 0.3): Float32Array {
  const n = Math.round(dur * rate);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const f = f0(t);
    phase += (2 * Math.PI * f) / rate;
    let s = 0;
    for (let h = 1; h * f < 4000; h++) {
      // A gentle vowel-ish tilt with a bump near 700 Hz.
      const fh = h * f;
      const g = (1 / h) * (1 + 1.5 * Math.exp(-(((fh - 700) / 300) ** 2)));
      s += g * Math.sin(h * phase);
    }
    const env = Math.min(1, t / 0.03, (dur - t) / 0.05);
    out[i] = amp * 0.4 * s * Math.max(0, env);
  }
  return out;
}

export function silence(dur: number, rate = 48000, noise = 0.0005): Float32Array {
  const out = new Float32Array(Math.round(dur * rate));
  let seed = 1;
  for (let i = 0; i < out.length; i++) {
    seed = (seed * 16807) % 2147483647;
    out[i] = noise * ((seed / 2147483647) * 2 - 1);
  }
  return out;
}

export function concat(...parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function hzAt(level: number, loHz = 110, hiHz = 220): number {
  return loHz * (hiHz / loHz) ** level;
}

/** f0(t) following Chao digits across `dur` seconds, in a voice spanning loHz..hiHz. */
export function chaoF0(chao: string, dur: number, loHz = 110, hiHz = 220): (t: number) => number {
  const curve = chaoCurve(chao, 101);
  return (t) => hzAt(curve[Math.max(0, Math.min(100, Math.round((t / dur) * 100)))], loHz, hiHz);
}

/** Pitch frames at 100/s for a sequence of syllables (Chao strings) with gaps between them. */
export function frames(syllables: { chao: string; dur: number; gap?: number; dip?: boolean }[], loHz = 110, hiHz = 220): PitchFrame[] {
  const out: PitchFrame[] = [];
  let t = 0;
  const pad = (secs: number) => {
    for (let k = 0; k < Math.round(secs * 100); k++, t += 0.01) out.push({ t, f0: 0, conf: 0.2, db: -65 });
  };
  pad(0.2);
  syllables.forEach((s, i) => {
    const f0 = chaoF0(s.chao, s.dur, loHz, hiHz);
    const n = Math.round(s.dur * 100);
    for (let k = 0; k < n; k++, t += 0.01) {
      const edge = Math.min(k, n - 1 - k);
      const db = -20 - (edge < 4 && s.dip ? (4 - edge) * 3 : 0);
      out.push({ t, f0: f0(k / 100), conf: 0.95, db });
    }
    if (i < syllables.length - 1) pad(s.gap ?? 0);
  });
  pad(0.2);
  return out;
}

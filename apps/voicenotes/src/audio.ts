/** Pure audio maths: downmix, resample to 16 kHz, loudness. No DOM, so it runs in the worker and in tests. */

export const MODEL_RATE = 16_000;

/** Averages the channels into one. */
export function downmix(channels: Float32Array[]): Float32Array {
  if (channels.length === 1) return channels[0];
  const n = Math.min(...channels.map((c) => c.length));
  const out = new Float32Array(n);
  for (const c of channels) for (let i = 0; i < n; i++) out[i] += c[i];
  const k = 1 / channels.length;
  for (let i = 0; i < n; i++) out[i] *= k;
  return out;
}

// Windowed-sinc kernel, tabulated: ZEROS zero crossings each side, RES steps per crossing.
const ZEROS = 8;
const RES = 512;
let table: Float32Array | null = null;

function kernelTable(): Float32Array {
  if (table) return table;
  table = new Float32Array(ZEROS * RES + 2);
  for (let i = 0; i < table.length; i++) {
    const x = i / RES;
    if (x >= ZEROS) break;
    const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
    // Blackman window over [-ZEROS, ZEROS]
    const w = 0.42 + 0.5 * Math.cos((Math.PI * x) / ZEROS) + 0.08 * Math.cos((2 * Math.PI * x) / ZEROS);
    table[i] = sinc * w;
  }
  return table;
}

/**
 * Band-limited resampling with a windowed-sinc filter. When downsampling, the filter's cutoff
 * drops to the new Nyquist frequency, so content above it is removed instead of aliasing.
 */
export function resample(input: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return input.slice();
  const t = kernelTable();
  const ratio = from / to; // input samples per output sample
  const cutoff = Math.min(1, to / from); // in units of the input Nyquist
  const width = ZEROS / cutoff; // kernel half-width in input samples
  const outLen = Math.floor((input.length * to) / from);
  const out = new Float32Array(outLen);
  const n = input.length;
  const scale = cutoff * RES;
  for (let i = 0; i < outLen; i++) {
    const center = i * ratio;
    const lo = Math.max(0, Math.ceil(center - width));
    const hi = Math.min(n - 1, Math.floor(center + width));
    let acc = 0;
    let wsum = 0;
    for (let j = lo; j <= hi; j++) {
      const p = Math.abs(j - center) * scale;
      const k = p | 0;
      const f = p - k;
      const w = t[k] + (t[k + 1] - t[k]) * f;
      acc += input[j] * w;
      wsum += w;
    }
    out[i] = wsum ? acc / wsum : 0;
  }
  return out;
}

/** Root-mean-square loudness of each frame of `frame` samples. */
export function frameRms(samples: Float32Array, frame: number, start = 0, end = samples.length): Float32Array {
  const count = Math.max(0, Math.ceil((end - start) / frame));
  const out = new Float32Array(count);
  for (let f = 0; f < count; f++) {
    const a = start + f * frame;
    const b = Math.min(end, a + frame);
    let s = 0;
    for (let i = a; i < b; i++) s += samples[i] * samples[i];
    out[f] = Math.sqrt(s / Math.max(1, b - a));
  }
  return out;
}

/** "1:05", "12:00", "1:02:03". */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds + 1e-6));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

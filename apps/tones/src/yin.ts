// YIN pitch detection (de Cheveigné & Kawahara, 2002), sized for speech.
// Shared by the AudioWorklet and the ScriptProcessor fallback, and unit-tested on its own.

export interface PitchFrame {
  /** seconds since the tracker started */
  t: number;
  /** fundamental frequency in Hz, or 0 when no periodicity was found */
  f0: number;
  /** 1 − the normalised difference at the chosen lag: near 1 for a clean voice */
  conf: number;
  /** loudness of the analysis window in dBFS */
  db: number;
}

export const MIN_F0 = 65;
export const MAX_F0 = 600;

/** Finds the pitch of one window of samples. Returns [f0, confidence]; f0 is 0 when unvoiced. */
export class Yin {
  readonly window: number;
  private readonly minLag: number;
  private readonly maxLag: number;
  private readonly diff: Float32Array;
  private readonly cmnd: Float32Array;

  constructor(
    readonly sampleRate: number,
    readonly threshold = 0.15,
  ) {
    this.minLag = Math.max(2, Math.floor(sampleRate / MAX_F0));
    this.maxLag = Math.ceil(sampleRate / MIN_F0);
    // Integration window: about 25 ms, which covers 1.6 periods of the lowest voice.
    this.window = Math.round(sampleRate * 0.025);
    this.diff = new Float32Array(this.maxLag + 2);
    this.cmnd = new Float32Array(this.maxLag + 2);
  }

  /** Samples needed per analysis: window + longest lag. */
  get size(): number {
    return this.window + this.maxLag + 2;
  }

  detect(x: Float32Array, offset = 0): [number, number] {
    const { window: W, maxLag, minLag, diff, cmnd } = this;
    // Step 2: difference function.
    for (let tau = 1; tau <= maxLag + 1; tau++) {
      let s = 0;
      for (let j = 0; j < W; j++) {
        const d = x[offset + j] - x[offset + j + tau];
        s += d * d;
      }
      diff[tau] = s;
    }
    // Step 3: cumulative mean normalised difference.
    cmnd[0] = 1;
    let running = 0;
    for (let tau = 1; tau <= maxLag + 1; tau++) {
      running += diff[tau];
      cmnd[tau] = running > 0 ? (diff[tau] * tau) / running : 1;
    }
    // Step 4: first dip under the threshold, then down to its local minimum.
    let tau = -1;
    for (let t = minLag; t <= maxLag; t++) {
      if (cmnd[t] < this.threshold) {
        while (t + 1 <= maxLag && cmnd[t + 1] < cmnd[t]) t++;
        tau = t;
        break;
      }
    }
    if (tau < 0) {
      // No dip under the threshold: take the global minimum, flagged by its low confidence.
      let best = minLag;
      for (let t = minLag + 1; t <= maxLag; t++) if (cmnd[t] < cmnd[best]) best = t;
      tau = best;
    }
    const conf = Math.max(0, Math.min(1, 1 - cmnd[tau]));
    if (conf < 0.5) return [0, conf];
    // Step 5: parabolic interpolation on the raw difference function.
    let better = tau;
    if (tau > 1 && tau < maxLag + 1) {
      const a = diff[tau - 1];
      const b = diff[tau];
      const c = diff[tau + 1];
      const den = a - 2 * b + c;
      if (den > 0) better = tau + (0.5 * (a - c)) / den;
    }
    return [this.sampleRate / better, conf];
  }
}

/** Decimating, overlapping frame tracker: push audio blocks in, get ~100 pitch frames/s out. */
export class PitchTracker {
  readonly rate: number;
  private readonly factor: number;
  private readonly yin: Yin;
  private readonly ring: Float32Array;
  private readonly frame: Float32Array;
  private pos = 0;
  private filled = 0;
  private sinceHop = 0;
  private readonly hop: number;
  private acc = 0;
  private accN = 0;
  private samples = 0;

  constructor(inputRate: number, hopSeconds = 0.01) {
    // Speech pitch needs nothing above ~4 kHz, and YIN's cost grows with the rate squared,
    // so analyse at 12-16 kHz. The audio graph low-passes the mic before it gets here.
    this.factor = Math.max(1, Math.round(inputRate / 16000));
    this.rate = inputRate / this.factor;
    this.yin = new Yin(this.rate);
    this.ring = new Float32Array(this.yin.size);
    this.frame = new Float32Array(this.yin.size);
    this.hop = Math.round(this.rate * hopSeconds);
  }

  reset(): void {
    this.pos = 0;
    this.filled = 0;
    this.sinceHop = 0;
    this.acc = 0;
    this.accN = 0;
  }

  /** Feeds input-rate samples; returns any frames that completed. */
  push(input: Float32Array): PitchFrame[] {
    const out: PitchFrame[] = [];
    const { ring, factor } = this;
    const n = ring.length;
    for (let i = 0; i < input.length; i++) {
      this.acc += input[i];
      if (++this.accN < factor) continue;
      ring[this.pos] = this.acc / factor;
      this.pos = (this.pos + 1) % n;
      this.acc = 0;
      this.accN = 0;
      this.samples++;
      if (this.filled < n) this.filled++;
      if (++this.sinceHop >= this.hop && this.filled === n) {
        this.sinceHop = 0;
        out.push(this.analyse());
      }
    }
    return out;
  }

  private analyse(): PitchFrame {
    const { ring, frame } = this;
    const n = ring.length;
    // Unroll the ring (oldest first), remove DC and measure loudness.
    let mean = 0;
    for (let i = 0; i < n; i++) {
      const v = ring[(this.pos + i) % n];
      frame[i] = v;
      mean += v;
    }
    mean /= n;
    let ss = 0;
    for (let i = 0; i < n; i++) {
      frame[i] -= mean;
      ss += frame[i] * frame[i];
    }
    const rms = Math.sqrt(ss / n);
    const db = rms > 0 ? 20 * Math.log10(rms) : -120;
    const t = (this.samples - n / 2) / this.rate;
    if (db < -70) return { t, f0: 0, conf: 0, db };
    const [f0, conf] = this.yin.detect(frame);
    return { t, f0, conf, db };
  }
}

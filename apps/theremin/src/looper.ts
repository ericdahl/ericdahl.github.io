// The looper records what the voices were doing, frame by frame, not audio. Playing it back
// drives its own voices, so it costs almost nothing and never drifts out of time.

export interface VoiceFrame {
  freq: number;
  gain: number;
  mod: number;
}

export interface LoopFrame {
  /** Seconds from the start of the loop. */
  t: number;
  /** One entry per voice slot; null when that slot is silent. */
  voices: (VoiceFrame | null)[];
}

export const MAX_LOOP_SECONDS = 30;
export const MIN_LOOP_SECONDS = 0.5;

export class Loop {
  readonly frames: LoopFrame[] = [];
  length = 0;

  /** Add a frame while recording. Returns false once the loop is full. */
  record(t: number, voices: (VoiceFrame | null)[]): boolean {
    if (t > MAX_LOOP_SECONDS) return false;
    const last = this.frames[this.frames.length - 1];
    if (last && t <= last.t) return true;
    this.frames.push({ t, voices: voices.map((v) => (v ? { ...v } : null)) });
    return true;
  }

  /** Close the loop at `t` seconds. Returns false if it's too short or has no sound in it. */
  finish(t: number): boolean {
    this.length = Math.min(t, MAX_LOOP_SECONDS);
    return this.length >= MIN_LOOP_SECONDS && this.frames.some((f) => f.voices.some((v) => v && v.gain > 0.001));
  }

  /** How many voice slots the loop uses. */
  get slots(): number {
    return this.frames.reduce((n, f) => Math.max(n, f.voices.length), 0);
  }

  /** The frame in effect at `elapsed` seconds into playback (wrapping around). */
  at(elapsed: number): LoopFrame | null {
    if (!this.frames.length || this.length <= 0) return null;
    const t = ((elapsed % this.length) + this.length) % this.length;
    let lo = 0;
    let hi = this.frames.length - 1;
    if (t < this.frames[0].t) return this.frames[hi];
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.frames[mid].t <= t) lo = mid;
      else hi = mid - 1;
    }
    return this.frames[lo];
  }
}

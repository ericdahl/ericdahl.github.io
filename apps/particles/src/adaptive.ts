// Picks a starting particle count for the device and steps it down while frames are slow.
//
// requestAnimationFrame is capped at the display's refresh rate, so a fast frame says nothing
// about spare headroom: the controller only ever steps down, never back up.

export interface DeviceHints {
  renderer: 'webgpu' | 'webgl';
  coarsePointer: boolean; // phones and tablets
  software: boolean; // a CPU rasteriser such as SwiftShader or llvmpipe
  maxParticles: number; // what the GPU's buffer limits allow
}

export const GRANULE = 4096; // counts are multiples of this (and of the compute workgroup size)

export function initialCount(h: DeviceHints): number {
  let n: number;
  if (h.software) n = h.renderer === 'webgpu' ? 1 << 13 : 1 << 14;
  else if (h.renderer === 'webgpu') n = h.coarsePointer ? 1 << 18 : 1 << 20;
  else n = h.coarsePointer ? 1 << 16 : 1 << 18;
  return Math.max(GRANULE, Math.min(n, roundDown(h.maxParticles)));
}

export function roundDown(n: number): number {
  return Math.max(GRANULE, Math.floor(n / GRANULE) * GRANULE);
}

export interface AdaptiveOptions {
  budgetMs?: number; // frames slower than this (on average) are "poor"
  minCount?: number;
  warmupMs?: number; // ignore frames this long after a start, resume or change
  smoothing?: number; // EMA weight of each new frame
}

export class AdaptiveCount {
  count: number;
  readonly budgetMs: number;
  readonly minCount: number;
  private readonly warmupMs: number;
  private readonly smoothing: number;
  private settleMs = 0;
  private ema = 0;
  private samples = 0;
  private sampledMs = 0;

  constructor(initial: number, o: AdaptiveOptions = {}) {
    this.budgetMs = o.budgetMs ?? 1000 / 45;
    this.minCount = Math.min(o.minCount ?? 8192, initial);
    this.warmupMs = o.warmupMs ?? 1500;
    this.smoothing = o.smoothing ?? 0.08;
    this.count = initial;
    this.reset();
  }

  /** Call after a pause, a tab switch or a renderer change: old timings don't count. */
  reset(): void {
    this.settleMs = this.warmupMs;
    this.ema = 0;
    this.samples = 0;
    this.sampledMs = 0;
  }

  /** Smoothed frame time, ms (0 until measured). */
  get frameMs(): number {
    return this.ema;
  }

  /** Feed one frame's duration. Returns true when the count changed. */
  sample(frameMs: number): boolean {
    if (!(frameMs > 0) || frameMs > 1000) return false; // a stall (tab switch, debugger), not a frame
    if (this.settleMs > 0) {
      this.settleMs -= frameMs;
      return false;
    }
    this.ema = this.samples === 0 ? frameMs : this.ema + (frameMs - this.ema) * this.smoothing;
    this.samples++;
    this.sampledMs += frameMs;
    // Judge after 30 frames, or after 2 s when frames are very slow.
    if ((this.samples < 30 && this.sampledMs < 2000) || this.ema <= this.budgetMs || this.count <= this.minCount) return false;
    // Too slow: cut in proportion to how far over budget, by between 20% and 50%.
    const factor = Math.min(0.8, Math.max(0.5, this.budgetMs / this.ema));
    const next = Math.max(this.minCount, roundDown(this.count * factor));
    if (next >= this.count) return false;
    this.count = next;
    this.reset();
    return true;
  }
}

/** "1.05M", "262k", "8192" */
export function formatCount(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e4) return `${Math.round(n / 1e3)}k`;
  return String(n);
}

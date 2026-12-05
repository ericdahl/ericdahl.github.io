// Smoothing for noisy hand positions and for glides between notes.

/** One step of exponential smoothing with time constant `tau` seconds. Frame-rate independent. */
export function approach(current: number, target: number, dt: number, tau: number): number {
  if (tau <= 0 || dt <= 0) return dt <= 0 && tau > 0 ? current : target;
  return current + (target - current) * (1 - Math.exp(-dt / tau));
}

/** Exponential glide toward a moving target. */
export class Glide {
  value: number | null = null;
  constructor(public tau: number) {}

  update(target: number, dt: number): number {
    this.value = this.value === null ? target : approach(this.value, target, dt, this.tau);
    return this.value;
  }

  reset(value: number | null = null): void {
    this.value = value;
  }
}

/**
 * The One Euro filter (Casiez, Roussel & Vogel, 2012): heavy smoothing while the hand is
 * still, so it doesn't jitter, and light smoothing while it moves, so it doesn't lag.
 */
export class OneEuro {
  private x: number | null = null;
  private dx = 0;

  constructor(
    public minCutoff = 1.2,
    public beta = 0.02,
    public dCutoff = 1,
  ) {}

  private static alpha(cutoff: number, dt: number): number {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  filter(value: number, dt: number): number {
    if (this.x === null || dt <= 0) {
      this.x ??= value;
      return this.x;
    }
    const rawDx = (value - this.x) / dt;
    this.dx += OneEuro.alpha(this.dCutoff, dt) * (rawDx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += OneEuro.alpha(cutoff, dt) * (value - this.x);
    return this.x;
  }

  reset(): void {
    this.x = null;
    this.dx = 0;
  }
}

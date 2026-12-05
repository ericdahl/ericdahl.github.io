// Keeps the frame rate steady by changing the render scale. The signal is the time
// between rendered frames against what the camera (or the display) delivers: if it
// stays well over for a second the scale drops, and if it stays on time for a few
// seconds it creeps back up. Scale steps are coarse so buffers aren't reallocated often.

export interface QualityOptions {
  min: number;
  max: number;
  down: number;
  up: number;
}

export class Quality {
  scale: number;
  private ema = 0;
  private slowMs = 0;
  private fastMs = 0;
  private opts: QualityOptions;

  constructor(opts: Partial<QualityOptions> = {}, start = 1) {
    this.opts = { min: 0.4, max: 1, down: 0.8, up: 1.12, ...opts };
    this.scale = clamp(start, this.opts.min, this.opts.max);
  }

  /** Forget the running average, e.g. after the tab was hidden. */
  reset(): void {
    this.ema = 0;
    this.slowMs = 0;
    this.fastMs = 0;
  }

  /**
   * dt: ms since the previous rendered frame; budget: ms per frame the source delivers.
   * Returns true when the scale changed.
   */
  update(dt: number, budget: number): boolean {
    if (!(dt > 0) || dt > 1000) return false; // a stall (tab switch, debugger), not slowness
    this.ema = this.ema === 0 ? dt : this.ema * 0.9 + dt * 0.1;
    if (this.ema > budget * 1.3) {
      this.slowMs += dt;
      this.fastMs = 0;
    } else if (this.ema < budget * 1.1) {
      this.fastMs += dt;
      this.slowMs = 0;
    } else {
      this.slowMs = 0;
      this.fastMs = 0;
    }
    const { min, max, down, up } = this.opts;
    if (this.slowMs > 1000 && this.scale > min) {
      this.scale = clamp(round2(this.scale * down), min, max);
      this.ema = budget;
      this.slowMs = 0;
      return true;
    }
    if (this.fastMs > 4000 && this.scale < max) {
      this.scale = clamp(round2(this.scale * up), min, max);
      this.fastMs = 0;
      return true;
    }
    return false;
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

/** Canvas backing size for a CSS size: device pixels (DPR capped at 2) times the scale,
 *  with the long side capped so phones with 3x screens don't render 3000px frames. */
export function renderSize(cssW: number, cssH: number, dpr: number, scale: number, maxSide = 1600): [number, number] {
  const k = Math.min(dpr, 2) * scale;
  let w = cssW * k;
  let h = cssH * k;
  const over = Math.max(w, h) / maxSide;
  if (over > 1) {
    w /= over;
    h /= over;
  }
  return [Math.max(16, Math.round(w)), Math.max(16, Math.round(h))];
}

/** Maps a video of vw×vh onto a w×h frame the way CSS object-fit: cover does: the
 *  returned scale and offset select the centred part of the video, in 0..1 coordinates. */
export function coverCrop(vw: number, vh: number, w: number, h: number): { sx: number; sy: number; ox: number; oy: number } {
  if (!(vw > 0 && vh > 0 && w > 0 && h > 0)) return { sx: 1, sy: 1, ox: 0, oy: 0 };
  const va = vw / vh;
  const ta = w / h;
  if (va > ta) {
    const sx = ta / va;
    return { sx, sy: 1, ox: (1 - sx) / 2, oy: 0 };
  }
  const sy = va / ta;
  return { sx: 1, sy, ox: 0, oy: (1 - sy) / 2 };
}

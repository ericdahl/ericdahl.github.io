// The bow. Hold to draw: it takes about a second to reach full draw. Let go to loose;
// the harder it was drawn, the faster the arrow. Held at full draw too long, your arm
// tires and the aim starts to wander. After each shot it takes a moment to nock again.

export const BOW = {
  drawTime: 1.0,
  /** Below this much draw, letting go just lowers the bow. */
  minDraw: 0.22,
  minSpeed: 22,
  maxSpeed: 60,
  nockTime: 0.45,
  /** Seconds at full draw before the arm starts to shake. */
  steady: 2.6,
};

export type BowState = 'ready' | 'drawing' | 'nocking';

export interface Bow {
  state: BowState;
  /** Draw progress in time, 0..1. */
  pull: number;
  /** Seconds held at full draw. */
  held: number;
  nock: number;
}

export const newBow = (): Bow => ({ state: 'ready', pull: 0, held: 0, nock: 0 });

/** How far back the string is, 0..1: eases out, so it comes back fast then slows. */
export const drawAmount = (b: Bow): number => 1 - (1 - b.pull) * (1 - b.pull);

export const arrowSpeed = (draw: number): number => BOW.minSpeed + (BOW.maxSpeed - BOW.minSpeed) * draw;

export type BowEvent = { type: 'drawStart' } | { type: 'fullDraw' } | { type: 'release'; draw: number } | { type: 'letDown' } | { type: 'nocked' };

/** Advances the bow. `holding` is the draw button; `cancel` lowers it without shooting. */
export function stepBow(b: Bow, holding: boolean, cancel: boolean, dt: number): BowEvent[] {
  const out: BowEvent[] = [];
  if (b.state === 'nocking') {
    b.nock -= dt;
    if (b.nock <= 0) {
      b.state = 'ready';
      out.push({ type: 'nocked' });
    } else {
      return out;
    }
  }
  if (b.state === 'ready') {
    if (holding && !cancel) {
      b.state = 'drawing';
      b.pull = 0;
      b.held = 0;
      out.push({ type: 'drawStart' });
    }
    return out;
  }
  // Drawing.
  if (cancel) {
    b.state = 'ready';
    b.pull = 0;
    out.push({ type: 'letDown' });
    return out;
  }
  if (holding) {
    const was = b.pull;
    b.pull = Math.min(1, b.pull + dt / BOW.drawTime);
    if (b.pull >= 1) {
      if (was < 1) out.push({ type: 'fullDraw' });
      b.held += dt;
    }
    return out;
  }
  const draw = drawAmount(b);
  b.pull = 0;
  b.held = 0;
  if (draw < BOW.minDraw) {
    b.state = 'ready';
    out.push({ type: 'letDown' });
  } else {
    b.state = 'nocking';
    b.nock = BOW.nockTime;
    out.push({ type: 'release', draw });
  }
  return out;
}

/**
 * Aim wander in radians as (yaw, pitch): a slow breathing drift, more while still
 * drawing or moving, growing once the arm tires.
 */
export function sway(b: Bow, time: number, moving: number): { yaw: number; pitch: number; amount: number } {
  if (b.state !== 'drawing') return { yaw: 0, pitch: 0, amount: 0 };
  const draw = drawAmount(b);
  const tired = Math.min(0.03, Math.max(0, b.held - BOW.steady) * 0.008);
  const amount = 0.0012 + 0.003 * (1 - draw) + tired + moving * 0.006;
  const shake = tired > 0 ? Math.sin(time * 23) * tired * 0.25 : 0;
  return {
    yaw: amount * (Math.sin(time * 0.9) * 0.7 + Math.sin(time * 2.3 + 1) * 0.3) + shake,
    pitch: amount * (Math.sin(time * 1.3 + 2) * 0.6 + Math.sin(time * 3.1) * 0.25) + shake * 0.6,
    amount,
  };
}

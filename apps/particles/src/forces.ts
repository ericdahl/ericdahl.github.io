// Fingers and the mouse as force sources, in world units (y up, the screen is 2 units tall).
//
// Each source becomes a slot of 8 floats for the shaders:
//   x, y, vx, vy, attract (+1 pull, -1 push, 0 none), wake (0..1), radius, spare
// A held finger attracts (or repels). Moving drags particles along and leaves a pair of
// counter-rotating swirls; a fast flick leaves a fading swirl behind after the finger lifts.

import { MAX_POINTERS } from './layout';

export const SLOT_FLOATS = 8;

interface Source {
  x: number;
  y: number;
  vx: number;
  vy: number;
  lastMove: number; // ms
  down: boolean; // false: a hovering mouse, which only stirs
  repel: boolean;
}

interface Ghost {
  x: number;
  y: number;
  vx: number;
  vy: number;
  strength: number; // 1 → 0
  radius: number;
}

const RADIUS = 0.2;
const FLICK_SPEED = 0.8; // world units/s needed to leave a swirl behind
const GHOST_SECONDS = 1.1;
const MAX_SPEED = 12;

export class Forces {
  /** The Repel toggle: every finger pushes instead of pulls. */
  repelAll = false;
  private sources = new Map<number, Source>();
  private ghosts: Ghost[] = [];

  get activeCount(): number {
    let n = 0;
    for (const s of this.sources.values()) if (s.down) n++;
    return n;
  }

  down(id: number, x: number, y: number, now: number, repel = false): void {
    const prev = this.sources.get(id);
    this.sources.set(id, { x, y, vx: prev?.vx ?? 0, vy: prev?.vy ?? 0, lastMove: now, down: true, repel });
  }

  /** Pointer moved. A pointer that isn't down is a hovering mouse. */
  move(id: number, x: number, y: number, now: number): void {
    let s = this.sources.get(id);
    if (!s) {
      s = { x, y, vx: 0, vy: 0, lastMove: now, down: false, repel: false };
      this.sources.set(id, s);
      return;
    }
    const dtMs = now - s.lastMove;
    if (dtMs >= 4) {
      const k = Math.min(1, dtMs / 40); // smooth over ~40 ms
      const ivx = clampSpeed(((x - s.x) / dtMs) * 1000);
      const ivy = clampSpeed(((y - s.y) / dtMs) * 1000);
      s.vx += (ivx - s.vx) * k;
      s.vy += (ivy - s.vy) * k;
      s.lastMove = now;
    }
    s.x = x;
    s.y = y;
  }

  /** Finger lifted or mouse released (a mouse keeps hovering). Fast pointers leave a swirl behind. */
  up(id: number, now: number, keepHovering = false): void {
    const s = this.sources.get(id);
    if (!s) return;
    const recent = now - s.lastMove < 80;
    const speed = Math.hypot(s.vx, s.vy);
    if (recent && speed > FLICK_SPEED) {
      this.ghosts.push({ x: s.x, y: s.y, vx: s.vx, vy: s.vy, strength: 1, radius: RADIUS });
      if (this.ghosts.length > MAX_POINTERS) this.ghosts.shift();
    }
    if (!keepHovering) this.sources.delete(id);
    else {
      s.down = false;
      s.repel = false;
    }
  }

  /** Pointer gone (left the window, cancelled). */
  remove(id: number): void {
    this.sources.delete(id);
  }

  clear(): void {
    this.sources.clear();
    this.ghosts = [];
  }

  /** Advance time: resting pointers lose their velocity, swirls fade and spread. */
  step(dt: number, now: number): void {
    for (const s of this.sources.values()) {
      if (now - s.lastMove > 50) {
        const k = Math.exp(-dt * 12);
        s.vx *= k;
        s.vy *= k;
      }
    }
    for (const g of this.ghosts) {
      g.strength -= dt / GHOST_SECONDS;
      g.radius += dt * 0.12;
      g.x += g.vx * dt * 0.08;
      g.y += g.vy * dt * 0.08;
    }
    this.ghosts = this.ghosts.filter((g) => g.strength > 0);
  }

  /** Writes up to MAX_POINTERS slots; returns how many. */
  pack(out: Float32Array): number {
    let n = 0;
    const put = (x: number, y: number, vx: number, vy: number, attract: number, wake: number, radius: number) => {
      if (n >= MAX_POINTERS) return;
      const o = n * SLOT_FLOATS;
      out[o] = x;
      out[o + 1] = y;
      out[o + 2] = vx;
      out[o + 3] = vy;
      out[o + 4] = attract;
      out[o + 5] = wake;
      out[o + 6] = radius;
      out[o + 7] = 0;
      n++;
    };
    for (const s of this.sources.values()) {
      if (!s.down) continue;
      const repel = s.repel !== this.repelAll;
      put(s.x, s.y, s.vx, s.vy, repel ? -1 : 1, 1, RADIUS);
    }
    for (const s of this.sources.values()) if (!s.down) put(s.x, s.y, s.vx, s.vy, 0, 0.6, RADIUS);
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      const k = g.strength * g.strength;
      put(g.x, g.y, g.vx * k, g.vy * k, 0, 1, g.radius);
    }
    return n;
  }
}

function clampSpeed(v: number): number {
  return Math.max(-MAX_SPEED, Math.min(MAX_SPEED, v));
}

/** Client pixels → world units for a canvas rect. */
export function toWorld(clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }): [number, number] {
  const aspect = rect.width / Math.max(1, rect.height);
  const u = (clientX - rect.left) / Math.max(1, rect.width);
  const v = (clientY - rect.top) / Math.max(1, rect.height);
  return [(u * 2 - 1) * aspect, 1 - v * 2];
}

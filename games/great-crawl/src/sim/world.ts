import { clamp } from './util';

/** Something you can bump into or stand on. Turned only about the upright axis. */
export interface Solid {
  k: 'box' | 'cyl' | 'ramp';
  x: number; z: number; y0: number; y1: number;
  hx: number; hz: number; // half sizes; a cylinder's radius is hx
  c: number; s: number; // cos and sin of its turn
  lo?: number; // ramp: height at its low end (local -z)
  climb?: boolean; bounce?: number;
  only?: 'critter'; // lets Alex through
  ghost?: boolean; // the camera sees through it
  piece?: number; // id of a fort piece
  off?: boolean;
}
export interface Water { x0: number; z0: number; x1: number; z1: number; y: number; bed: number }
export interface Body { x: number; y: number; z: number; r: number; h: number; vy: number; grounded: boolean; on: Solid | null }

export function solid(k: Solid['k'], x: number, y0: number, z: number, w: number, h: number, d: number, yaw = 0, o: Partial<Solid> = {}): Solid {
  return { k, x, z, y0, y1: y0 + h, hx: w / 2, hz: d / 2, c: Math.cos(yaw), s: Math.sin(yaw), ...o };
}

const CELL = 8, W = 48, H = 42, OX = -16, OZ = -16;

export class World {
  private cells: Solid[][] = Array.from({ length: W * H }, () => []);
  all = new Set<Solid>();
  water: Water[] = [];
  private seen: Solid[] = [];

  private span(s: Solid): [number, number, number, number] {
    const ex = s.k === 'cyl' ? s.hx : Math.abs(s.c) * s.hx + Math.abs(s.s) * s.hz, ez = s.k === 'cyl' ? s.hx : Math.abs(s.s) * s.hx + Math.abs(s.c) * s.hz;
    const q = (v: number, o: number, m: number) => clamp(Math.floor((v - o) / CELL), 0, m - 1);
    return [q(s.x - ex, OX, W), q(s.x + ex, OX, W), q(s.z - ez, OZ, H), q(s.z + ez, OZ, H)];
  }
  add(s: Solid): Solid { const [a, b, c, d] = this.span(s); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) this.cells[j * W + i].push(s); this.all.add(s); return s; }
  remove(s: Solid): void { const [a, b, c, d] = this.span(s); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const l = this.cells[j * W + i], k = l.indexOf(s); if (k >= 0) l.splice(k, 1); } this.all.delete(s); }

  near(x: number, z: number, r: number): Solid[] {
    const out = this.seen; out.length = 0;
    const a = clamp(Math.floor((x - r - OX) / CELL), 0, W - 1), b = clamp(Math.floor((x + r - OX) / CELL), 0, W - 1), c = clamp(Math.floor((z - r - OZ) / CELL), 0, H - 1), d = clamp(Math.floor((z + r - OZ) / CELL), 0, H - 1);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) for (const s of this.cells[j * W + i]) if (!s.off && (a === b && c === d ? true : !out.includes(s))) out.push(s);
    return out;
  }

  waterAt(x: number, z: number): Water | null { for (const w of this.water) if (x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1) return w; return null; }
  floor(x: number, z: number): number { return this.waterAt(x, z)?.bed ?? 0; }

  /** Height of a solid's top under a point, or null if the point is not over it (grown by r). */
  static top(s: Solid, x: number, z: number, r = 0): number | null {
    const dx = x - s.x, dz = z - s.z;
    if (s.k === 'cyl') return dx * dx + dz * dz <= (s.hx + r) ** 2 ? s.y1 : null;
    const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
    if (Math.abs(lx) > s.hx + r || Math.abs(lz) > s.hz + r) return null;
    if (s.k === 'ramp') return (s.lo ?? s.y0) + (s.y1 - (s.lo ?? s.y0)) * clamp((lz + s.hz) / (2 * s.hz), 0, 1);
    return s.y1;
  }

  /** The highest thing to stand on at or below yMax. */
  ground(x: number, z: number, r: number, yMax: number, critter = false): { y: number; s: Solid | null } {
    let y = this.floor(x, z), on: Solid | null = null;
    for (const s of this.near(x, z, r + 0.1)) {
      if (s.only && !critter) continue;
      const t = World.top(s, x, z, r);
      if (t !== null && t <= yMax && t > y) { y = t; on = s; }
    }
    return { y, s: on };
  }

  roof(x: number, z: number, r: number, y: number): number {
    let best = 1e9;
    for (const s of this.near(x, z, r)) if (!s.only && s.y0 >= y - 0.05 && s.y0 < best && World.top(s, x, z, r) !== null) best = s.y0;
    return best;
  }

  inside(x: number, y: number, z: number, r = 0): Solid | null {
    for (const s of this.near(x, z, r)) { if (s.ghost || s.only || y < s.y0 - r) continue; const t = World.top(s, x, z, r); if (t !== null && y < t + r) return s; }
    return null;
  }

  /** Is the straight line between two points clear? */
  clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number, step = 1): boolean {
    const d = Math.hypot(bx - ax, by - ay, bz - az), n = Math.ceil(d / step);
    for (let i = 1; i < n; i++) { const t = i / n; if (this.inside(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t)) return false; }
    return true;
  }

  /** Slide a body along the floor plane. Returns what it pushed against last. */
  slide(b: Body, dx: number, dz: number, step: number, critter = false): { s: Solid; nx: number; nz: number } | null {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (b.r * 0.6)));
    let hit: { s: Solid; nx: number; nz: number } | null = null;
    for (let i = 0; i < n; i++) {
      b.x += dx / n; b.z += dz / n;
      for (let pass = 0; pass < 2; pass++) {
        let moved = false;
        for (const s of this.near(b.x, b.z, b.r + 0.1)) {
          if (s.only && !critter) continue;
          if (b.y + b.h <= s.y0) continue;
          const ddx = b.x - s.x, ddz = b.z - s.z;
          let nx: number, nz: number, push: number;
          if (s.k === 'cyl') {
            if (s.y1 <= b.y + step) continue;
            const d = Math.hypot(ddx, ddz), R = s.hx + b.r;
            if (d >= R) continue;
            nx = d > 1e-4 ? ddx / d : 1; nz = d > 1e-4 ? ddz / d : 0; push = R - d;
          } else {
            const lx = ddx * s.c - ddz * s.s, lz = ddx * s.s + ddz * s.c;
            const qx = clamp(lx, -s.hx, s.hx), qz = clamp(lz, -s.hz, s.hz);
            const top = s.k === 'ramp' ? (s.lo ?? s.y0) + (s.y1 - (s.lo ?? s.y0)) * ((qz + s.hz) / (2 * s.hz)) : s.y1;
            if (top <= b.y + step) continue;
            let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez);
            if (d >= b.r) continue;
            if (d > 1e-4) { ex /= d; ez /= d; push = b.r - d; } else {
              // The middle is inside: leave by the nearest side
              const px = s.hx - Math.abs(lx), pz = s.hz - Math.abs(lz);
              if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; push = px + b.r; } else { ex = 0; ez = Math.sign(lz) || 1; push = pz + b.r; }
            }
            nx = ex * s.c + ez * s.s; nz = -ex * s.s + ez * s.c;
          }
          b.x += nx * push; b.z += nz * push; moved = true;
          hit = { s, nx, nz };
        }
        if (!moved) break;
      }
    }
    return hit;
  }

  /** Fall, land, bump heads. Returns the landing speed when it lands, else 0. */
  fall(b: Body, dt: number, g: number, step: number, critter = false): number {
    const was = b.grounded;
    b.vy -= g * dt;
    let y = b.y + b.vy * dt;
    if (b.vy > 0) { const up = this.roof(b.x, b.z, b.r * 0.6, b.y + b.h); if (y + b.h > up) { y = Math.max(b.y, up - b.h); b.vy = 0; } }
    const gr = this.ground(b.x, b.z, b.r * 0.55, b.y + step, critter);
    if (b.vy <= 0 && (y <= gr.y || (was && b.y - gr.y < step))) {
      const v = -b.vy; b.y = gr.y; b.vy = 0; b.grounded = true; b.on = gr.s;
      return was ? 0 : v;
    }
    b.y = y; b.grounded = false; b.on = null;
    return 0;
  }
}

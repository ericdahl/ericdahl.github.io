import { type Vec3, v3 } from './vec';

/** An axis-aligned box. Every solid thing in the level is one or more of these. */
export interface AABB {
  min: Vec3;
  max: Vec3;
}

export const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): AABB => ({
  min: v3(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)),
  max: v3(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)),
});

export interface RayHit {
  t: number;
  point: Vec3;
  normal: Vec3;
}

const AXES = ['x', 'y', 'z'] as const;

/**
 * Slab test. Returns the entry distance along a unit (or any) direction and the face
 * normal it entered through, or null. A ray starting inside the box reports t = 0.
 */
export function rayAABB(o: Vec3, d: Vec3, b: AABB, maxT: number): RayHit | null {
  let tmin = 0;
  let tmax = maxT;
  let axis = -1;
  let sign = 0;
  for (let i = 0; i < 3; i++) {
    const k = AXES[i];
    if (Math.abs(d[k]) < 1e-12) {
      if (o[k] < b.min[k] || o[k] > b.max[k]) return null;
      continue;
    }
    const inv = 1 / d[k];
    let t0 = (b.min[k] - o[k]) * inv;
    let t1 = (b.max[k] - o[k]) * inv;
    let s = -1;
    if (t0 > t1) {
      [t0, t1] = [t1, t0];
      s = 1;
    }
    if (t0 > tmin) {
      tmin = t0;
      axis = i;
      sign = s;
    }
    if (t1 < tmax) tmax = t1;
    if (tmin > tmax) return null;
  }
  const normal = v3();
  if (axis >= 0) normal[AXES[axis]] = sign;
  return { t: tmin, point: { x: o.x + d.x * tmin, y: o.y + d.y * tmin, z: o.z + d.z * tmin }, normal };
}

/** The nearest hit among many boxes. */
export function raycast(boxes: readonly AABB[], o: Vec3, d: Vec3, maxT: number): RayHit | null {
  let best: RayHit | null = null;
  let limit = maxT;
  for (const b of boxes) {
    const h = rayAABB(o, d, b, limit);
    if (h && (!best || h.t < best.t)) {
      best = h;
      limit = h.t;
    }
  }
  return best;
}

/** Distance along the ray to a sphere's surface, or null. */
export function raySphere(o: Vec3, d: Vec3, c: Vec3, r: number, maxT: number): number | null {
  const ox = o.x - c.x;
  const oy = o.y - c.y;
  const oz = o.z - c.z;
  const a = d.x * d.x + d.y * d.y + d.z * d.z;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const cc = ox * ox + oy * oy + oz * oz - r * r;
  if (cc <= 0) return 0;
  const disc = b * b - a * cc;
  if (disc < 0 || b > 0) return null;
  const t = (-b - Math.sqrt(disc)) / a;
  return t <= maxT ? t : null;
}

export function overlaps(a: AABB, b: AABB): boolean {
  return a.min.x < b.max.x && a.max.x > b.min.x && a.min.y < b.max.y && a.max.y > b.min.y && a.min.z < b.max.z && a.max.z > b.min.z;
}

/** The box a standing body occupies: its feet are at `feet`, centred on x and z. */
export function bodyBox(feet: Vec3, halfWidth: number, height: number): AABB {
  return {
    min: v3(feet.x - halfWidth, feet.y, feet.z - halfWidth),
    max: v3(feet.x + halfWidth, feet.y + height, feet.z + halfWidth),
  };
}

export interface MoveResult {
  onGround: boolean;
  hitCeiling: boolean;
  hitWall: boolean;
  /** How far the body was lifted onto a step this move, for smoothing the camera. */
  stepped: number;
}

const EPS = 1e-4;
/** Longest move per substep; thinner than the thinnest solid, so nothing tunnels. */
const MAX_STEP = 0.2;

/**
 * Moves an upright box body by `delta`, one axis at a time (x, z, then y), stopping it
 * at boxes. Low ledges up to `stepHeight` are climbed while grounded. Mutates `feet`.
 */
export function moveBody(
  boxes: readonly AABB[],
  feet: Vec3,
  halfWidth: number,
  height: number,
  delta: Vec3,
  stepHeight: number,
  grounded: boolean,
): MoveResult {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(delta.x), Math.abs(delta.y), Math.abs(delta.z)) / MAX_STEP));
  const part = { x: delta.x / n, y: delta.y / n, z: delta.z / n };
  const total: MoveResult = { onGround: false, hitCeiling: false, hitWall: false, stepped: 0 };
  for (let i = 0; i < n; i++) {
    const r = moveOnce(boxes, feet, halfWidth, height, part, stepHeight, grounded || total.onGround);
    total.onGround = r.onGround;
    total.hitCeiling ||= r.hitCeiling;
    total.hitWall ||= r.hitWall;
    total.stepped += r.stepped;
  }
  return total;
}

function moveOnce(
  boxes: readonly AABB[],
  feet: Vec3,
  halfWidth: number,
  height: number,
  delta: Vec3,
  stepHeight: number,
  grounded: boolean,
): MoveResult {
  const res: MoveResult = { onGround: false, hitCeiling: false, hitWall: false, stepped: 0 };

  for (const k of ['x', 'z'] as const) {
    if (delta[k] === 0) continue;
    feet[k] += delta[k];
    for (const b of boxes) {
      const me = bodyBox(feet, halfWidth, height);
      if (!overlaps(me, b)) continue;
      const rise = b.max.y - feet.y;
      if (grounded && rise > 0 && rise <= stepHeight && canStand(boxes, feet, halfWidth, height, b.max.y)) {
        res.stepped += rise;
        feet.y = b.max.y + EPS;
        continue;
      }
      feet[k] = delta[k] > 0 ? b.min[k] - halfWidth - EPS : b.max[k] + halfWidth + EPS;
      res.hitWall = true;
    }
  }

  feet.y += delta.y;
  for (const b of boxes) {
    if (!overlaps(bodyBox(feet, halfWidth, height), b)) continue;
    if (delta.y <= 0) {
      feet.y = b.max.y + EPS;
      res.onGround = true;
    } else {
      feet.y = b.min.y - height - EPS;
      res.hitCeiling = true;
    }
  }
  // Standing still on a floor still counts as grounded: probe just below the feet.
  if (!res.onGround && delta.y <= 0) {
    const probe = bodyBox({ x: feet.x, y: feet.y - 0.02, z: feet.z }, halfWidth - 0.01, 0.02);
    res.onGround = boxes.some((b) => overlaps(probe, b));
  }
  return res;
}

function canStand(boxes: readonly AABB[], feet: Vec3, hw: number, h: number, y: number): boolean {
  const me = bodyBox({ x: feet.x, y: y + EPS, z: feet.z }, hw, h);
  return !boxes.some((b) => overlaps(me, b));
}

/** Pushes a sphere out of any boxes it sinks into. Mutates `c`; returns true if it moved. */
export function pushSphereOut(boxes: readonly AABB[], c: Vec3, r: number): boolean {
  let moved = false;
  for (const b of boxes) {
    const px = Math.max(b.min.x, Math.min(c.x, b.max.x));
    const py = Math.max(b.min.y, Math.min(c.y, b.max.y));
    const pz = Math.max(b.min.z, Math.min(c.z, b.max.z));
    const dx = c.x - px;
    const dy = c.y - py;
    const dz = c.z - pz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-12) {
      const d = Math.sqrt(d2);
      const push = (r - d) / d;
      c.x += dx * push;
      c.y += dy * push;
      c.z += dz * push;
    } else {
      // Centre inside the box: leave by the nearest face.
      let best = Infinity;
      let axis: 'x' | 'y' | 'z' = 'y';
      let to = 0;
      for (const k of AXES) {
        const lo = c[k] - b.min[k];
        const hi = b.max[k] - c[k];
        if (lo < best) [best, axis, to] = [lo, k, b.min[k] - r];
        if (hi < best) [best, axis, to] = [hi, k, b.max[k] + r];
      }
      c[axis] = to;
    }
    moved = true;
  }
  return moved;
}

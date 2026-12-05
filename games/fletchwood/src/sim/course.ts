import { fbm, noise2 } from './noise';
import { type Target, type TargetKind } from './targets';
import { HALF, Terrain } from './terrain';
import { type Vec3, clamp, norm, rng, v3 } from './vec';

// The course: a trail winding through the forest with eight shooting stations. Each
// station has its own set of targets off to one side of the trail. The trees, rocks
// and fallen logs are placed around the trail, kept off it, out of each station's
// clearing and out of every line of fire from a station to its targets.

export type TreeKind = 'pine' | 'oak' | 'birch';

export interface TreeShape {
  trunkHeight: number;
  trunkRadius: number;
  /** Canopy collision spheres on the trunk axis, as height and radius (before scaling). */
  canopy: { y: number; r: number }[];
}

export const TREE_SHAPES: Record<TreeKind, TreeShape> = {
  pine: { trunkHeight: 7.5, trunkRadius: 0.24, canopy: [{ y: 3.0, r: 1.75 }, { y: 4.8, r: 1.35 }, { y: 6.4, r: 0.95 }] },
  oak: { trunkHeight: 4.2, trunkRadius: 0.32, canopy: [{ y: 5.2, r: 2.9 }] },
  birch: { trunkHeight: 5.6, trunkRadius: 0.15, canopy: [{ y: 5.6, r: 1.6 }, { y: 4.4, r: 1.3 }] },
};

export interface Tree {
  x: number;
  z: number;
  y: number;
  kind: TreeKind;
  scale: number;
  rot: number;
  tint: number;
}

export interface Rock {
  x: number;
  z: number;
  y: number;
  r: number;
  rot: number;
  shape: number;
}

export interface Log {
  x: number;
  z: number;
  y: number;
  yaw: number;
  length: number;
  r: number;
}

export interface Station {
  index: number;
  /** Centre of the shooting spot, on the ground. */
  pos: Vec3;
  /** Yaw from the station toward its targets. */
  facing: number;
  /** Wind as a horizontal acceleration on arrows, m/s². */
  wind: Vec3;
  targets: Target[];
}

export interface Course {
  seed: number;
  terrain: Terrain;
  /** The trail as a dense polyline (x, z, ground height). */
  trail: Vec3[];
  stations: Station[];
  targets: Target[];
  trees: Tree[];
  rocks: Rock[];
  logs: Log[];
  start: Vec3;
  startYaw: number;
}

export const EYE = 1.65;
export const STATION_COUNT = 8;

interface Spec {
  kind: TargetKind;
  d: number;
  a: number;
}

const b = (d: number, a: number): Spec => ({ kind: 'board', d, a });
const sw = (d: number, a: number): Spec => ({ kind: 'swing', d, a });
const sl = (d: number, a: number): Spec => ({ kind: 'slide', d, a });
const bell = (d: number, a: number): Spec => ({ kind: 'bell', d, a });

/** Targets per station: distance in metres and angle off the station's facing. */
const PLAN: Spec[][] = [
  [b(13, -0.32), b(16, 0.02), b(19, 0.36)],
  [b(21, -0.4), b(25, 0.08), b(18, 0.44)],
  [b(23, -0.34), sw(17, 0.06), b(27, 0.42)],
  [sl(19, 0), b(29, -0.46), b(24, 0.4)],
  [bell(13, -0.32), bell(15, 0.04), bell(14, 0.38)],
  [b(34, -0.22), sw(21, 0.28), b(39, 0.06)],
  [sl(22, -0.28), sl(27, 0.3), bell(17, 0.02)],
  [b(28, -0.5), sw(22, -0.16), sl(25, 0.22), bell(18, 0.46), b(42, 0.02)],
];

/** Distance from point to segment in the xz plane, and how far along it the nearest point is. */
function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): { d: number; t: number } {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1) : 0;
  return { d: Math.hypot(px - ax - dx * t, pz - az - dz * t), t };
}

function catmull(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: number): Vec3 {
  const t2 = t * t;
  const t3 = t2 * t;
  const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return v3(f(p0.x, p1.x, p2.x, p3.x), 0, f(p0.z, p1.z, p2.z, p3.z));
}

export function buildCourse(seed = 7): Course {
  const random = rng(seed);
  const r = (a: number, b: number) => a + (b - a) * random();
  const base = (x: number, z: number) => 9 * fbm(x / 150, z / 150, seed) + 2.2 * fbm(x / 30, z / 30, seed + 9, 3);

  // ---- The trail: start, then a station every 40-48 m, wandering but staying inside.
  const nodes: Vec3[] = [v3(r(-30, 30), 0, -140)];
  let heading = r(-0.3, 0.3);
  for (let i = 0; i < STATION_COUNT; i++) {
    const prev = nodes[nodes.length - 1];
    heading += r(-0.65, 0.65);
    let next = v3(prev.x + Math.sin(heading) * r(40, 48), 0, prev.z + Math.cos(heading) * r(40, 48));
    // Turn back toward the middle if the trail is heading out of bounds.
    for (let k = 0; k < 12 && (Math.abs(next.x) > 135 || Math.abs(next.z) > 140); k++) {
      const toward = Math.atan2(-prev.x, -prev.z);
      heading += clamp(((toward - heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -0.5, 0.5);
      next = v3(prev.x + Math.sin(heading) * 44, 0, prev.z + Math.cos(heading) * 44);
    }
    nodes.push(next);
  }
  // A short run-out past the last station.
  const last = nodes[nodes.length - 1];
  nodes.push(v3(last.x + Math.sin(heading) * 25, 0, last.z + Math.cos(heading) * 25));

  const trail: Vec3[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const p0 = nodes[Math.max(0, i - 1)];
    const p3 = nodes[Math.min(nodes.length - 1, i + 2)];
    for (let k = 0; k < 14; k++) trail.push(catmull(p0, nodes[i], nodes[i + 1], p3, k / 14));
  }
  trail.push({ ...nodes[nodes.length - 1] });
  // Trail height: the ground, smoothed along the trail so it climbs gently.
  const raw = trail.map((p) => base(p.x, p.z));
  trail.forEach((p, i) => {
    let sum = 0;
    let n = 0;
    for (let k = -8; k <= 8; k++) {
      const v = raw[Math.max(0, Math.min(raw.length - 1, i + k))];
      sum += v;
      n++;
    }
    p.y = sum / n;
  });
  const stationAt = nodes.slice(1, STATION_COUNT + 1).map((n) => {
    let best = 0;
    trail.forEach((p, i) => {
      if (Math.hypot(p.x - n.x, p.z - n.z) < Math.hypot(trail[best].x - n.x, trail[best].z - n.z)) best = i;
    });
    return best;
  });

  // ---- Terrain: base noise, with the trail and the station clearings levelled.
  const terrain = new Terrain((x, z) => {
    let h = base(x, z);
    let best = Infinity;
    let pathH = h;
    for (let i = 0; i < trail.length - 1; i++) {
      const a = trail[i];
      const c = trail[i + 1];
      if (Math.abs(x - a.x) > 12 && Math.abs(x - c.x) > 12) continue;
      if (Math.abs(z - a.z) > 12 && Math.abs(z - c.z) > 12) continue;
      const s = segDist(x, z, a.x, a.z, c.x, c.z);
      if (s.d < best) {
        best = s.d;
        pathH = a.y + (c.y - a.y) * s.t;
      }
    }
    const w = smoothstep(7, 2.5, best);
    h += (pathH - h) * w;
    for (const i of stationAt) {
      const p = trail[i];
      const ws = smoothstep(10, 5.5, Math.hypot(x - p.x, z - p.z));
      h += (p.y - h) * ws;
    }
    return h;
  });

  // ---- Stations and their targets.
  const targets: Target[] = [];
  const stations: Station[] = stationAt.map((ti, index) => {
    const p = trail[ti];
    const q = trail[Math.min(trail.length - 1, ti + 2)];
    const o = trail[Math.max(0, ti - 2)];
    const tangent = Math.atan2(q.x - o.x, q.z - o.z);
    const side = index % 2 === 0 ? 1 : -1;
    // Targets are off to one side of the trail; the finale looks straight ahead.
    const facing = index === STATION_COUNT - 1 ? tangent + side * 0.5 : tangent + side * 1.15;
    const pos = v3(p.x, terrain.height(p.x, p.z), p.z);
    const windDir = random() * Math.PI * 2;
    const windStrength = index === 0 ? 0 : r(0.3, 0.6 + index * 0.18);
    const wind = v3(Math.sin(windDir) * windStrength, 0, Math.cos(windDir) * windStrength);
    const list = PLAN[index].map((spec) => {
      const a = facing + spec.a + r(-0.05, 0.05);
      const d = spec.d * r(0.94, 1.06);
      const gx = pos.x + Math.sin(a) * d;
      const gz = pos.z + Math.cos(a) * d;
      const ground = terrain.height(gx, gz);
      const toStation = norm(v3(pos.x - gx, 0, pos.z - gz));
      const sideDir = v3(toStation.z, 0, -toStation.x);
      const anchorY = { board: 1.3, swing: 3.9, slide: 1.45, bell: 3.25 }[spec.kind];
      const t: Target = {
        id: targets.length,
        station: index,
        kind: spec.kind,
        anchor: v3(gx, ground + anchorY, gz),
        normal: toStation,
        side: sideDir,
        radius: { board: 0.6, swing: 0.45, slide: 0.5, bell: 0.2 }[spec.kind],
        amp: spec.kind === 'swing' ? r(0.45, 0.6) : spec.kind === 'slide' ? r(2.8, 3.6) : 0,
        freq: spec.kind === 'swing' ? Math.sqrt(9.81 / 2.2) : spec.kind === 'slide' ? r(0.55, 0.8) : 0,
        phase: random() * Math.PI * 2,
        rope: spec.kind === 'swing' ? 2.2 : spec.kind === 'bell' ? 1.1 : 0,
        hit: false,
      };
      targets.push(t);
      return t;
    });
    return { index, pos, facing, wind, targets: list };
  });

  // Lines of fire that must stay clear: station eye to each target (both ends of a slide
  // or swing too), as 2D segments with the target height for reference.
  const corridors: { ax: number; az: number; bx: number; bz: number }[] = [];
  for (const s of stations) {
    for (const t of s.targets) {
      const ends = t.kind === 'slide' || t.kind === 'swing' ? [-1, 0, 1] : [0];
      for (const e of ends) {
        const reach = t.kind === 'slide' ? t.amp : t.kind === 'swing' ? Math.sin(t.amp) * t.rope : 0;
        corridors.push({ ax: s.pos.x, az: s.pos.z, bx: t.anchor.x + t.side.x * reach * e, bz: t.anchor.z + t.side.z * reach * e });
      }
    }
  }
  const clearOf = (x: number, z: number, margin: number) => {
    for (const c of corridors) if (segDist(x, z, c.ax, c.az, c.bx, c.bz).d < margin) return false;
    for (const s of stations) if (Math.hypot(x - s.pos.x, z - s.pos.z) < 9 + margin * 0.3) return false;
    for (const t of targets) {
      const reach = t.kind === 'slide' ? t.amp + 1 : 2.5;
      if (segDist(x, z, t.anchor.x - t.side.x * reach, t.anchor.z - t.side.z * reach, t.anchor.x + t.side.x * reach, t.anchor.z + t.side.z * reach).d < 2 + margin * 0.3) return false;
    }
    return true;
  };
  const trailDist = (x: number, z: number) => {
    let best = Infinity;
    for (let i = 0; i < trail.length - 1; i++) best = Math.min(best, segDist(x, z, trail[i].x, trail[i].z, trail[i + 1].x, trail[i + 1].z).d);
    return best;
  };

  // ---- Trees on a jittered grid, thinned by noise into groves and glades.
  const trees: Tree[] = [];
  const spacing = 4.4;
  for (let gz = -HALF + 4; gz < HALF - 4; gz += spacing) {
    for (let gx = -HALF + 4; gx < HALF - 4; gx += spacing) {
      const x = gx + r(-1.6, 1.6);
      const z = gz + r(-1.6, 1.6);
      const td = trailDist(x, z);
      if (td > 95) continue;
      const density = 0.5 + 0.5 * fbm(x / 35, z / 35, seed + 21, 3);
      const keep = td > 70 ? density * 0.8 : density * 0.9 + 0.05;
      if (random() > keep) continue;
      const birch = noise2(x / 9, z / 9, seed + 5) > 0.55;
      const kind: TreeKind = birch ? 'birch' : fbm(x / 60, z / 60, seed + 33, 2) + (base(x, z) / 18) > -0.05 ? 'pine' : 'oak';
      const scaleT = kind === 'oak' ? r(0.8, 1.25) : r(0.75, 1.35);
      const shape = TREE_SHAPES[kind];
      const canopyR = Math.max(...shape.canopy.map((c) => c.r)) * scaleT;
      if (td < Math.max(2.8, shape.trunkRadius * scaleT + 2.4)) continue;
      if (!clearOf(x, z, canopyR + 0.7)) continue;
      trees.push({ x, z, y: terrain.height(x, z), kind, scale: scaleT, rot: random() * Math.PI * 2, tint: random() });
    }
  }

  // ---- Rocks and fallen logs near the trail.
  const rocks: Rock[] = [];
  for (let i = 0; i < 160; i++) {
    const p = trail[Math.floor(random() * trail.length)];
    const a = random() * Math.PI * 2;
    const d = r(3.5, 45);
    const x = p.x + Math.sin(a) * d;
    const z = p.z + Math.cos(a) * d;
    const rr = random() < 0.15 ? r(1.1, 2.2) : r(0.3, 0.9);
    if (trailDist(x, z) < 2.5 + rr || !clearOf(x, z, rr + 0.6)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < rr + 0.8)) continue;
    rocks.push({ x, z, y: terrain.height(x, z), r: rr, rot: random() * Math.PI * 2, shape: Math.floor(random() * 3) });
  }
  const logs: Log[] = [];
  for (let i = 0; i < 40 && logs.length < 22; i++) {
    const p = trail[Math.floor(random() * trail.length)];
    const a = random() * Math.PI * 2;
    const d = r(5, 30);
    const x = p.x + Math.sin(a) * d;
    const z = p.z + Math.cos(a) * d;
    const length = r(3, 7);
    if (trailDist(x, z) < 3 + length / 2 || !clearOf(x, z, length / 2 + 0.8)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < length / 2 + 0.6)) continue;
    logs.push({ x, z, y: terrain.height(x, z), yaw: random() * Math.PI, length, r: r(0.22, 0.38) });
  }

  const s0 = trail[0];
  const s1 = trail[3];
  return {
    seed,
    terrain,
    trail,
    stations,
    targets,
    trees,
    rocks,
    logs,
    start: v3(s0.x, terrain.height(s0.x, s0.z), s0.z),
    startYaw: Math.atan2(s1.x - s0.x, s1.z - s0.z),
  };
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

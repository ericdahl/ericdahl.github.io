import { type Vec3, copy, v3 } from './vec';

// Three kinds of hostile security drone:
// - wasp: light and quick, circles at mid range and snipes single bolts
// - seeker: a flying mine that rushes you and blows up; shoot it early
// - sentinel: a heavy, slow gunship that fires three-bolt bursts and drops a health cell

export type DroneKind = 'wasp' | 'seeker' | 'sentinel';

export interface DroneStats {
  hp: number;
  radius: number;
  speed: number;
  accel: number;
  range: [number, number];
  height: [number, number];
  fireEvery: [number, number];
  burst: number;
  burstGap: number;
  boltSpeed: number;
  boltDamage: number;
  score: number;
  dropChance: number;
}

export const DRONES: Record<DroneKind, DroneStats> = {
  wasp: {
    hp: 40,
    radius: 0.55,
    speed: 9,
    accel: 14,
    range: [11, 18],
    height: [2.2, 6.5],
    fireEvery: [1.5, 2.4],
    burst: 1,
    burstGap: 0,
    boltSpeed: 24,
    boltDamage: 8,
    score: 100,
    dropChance: 0.14,
  },
  seeker: {
    hp: 24,
    radius: 0.45,
    speed: 12.5,
    accel: 16,
    range: [0, 0],
    height: [1, 2],
    fireEvery: [99, 99],
    burst: 0,
    burstGap: 0,
    boltSpeed: 0,
    boltDamage: 0,
    score: 75,
    dropChance: 0.1,
  },
  sentinel: {
    hp: 170,
    radius: 1.05,
    speed: 4.6,
    accel: 6,
    range: [15, 22],
    height: [5, 9],
    fireEvery: [2.6, 3.4],
    burst: 3,
    burstGap: 0.16,
    boltSpeed: 19,
    boltDamage: 10,
    score: 300,
    dropChance: 1,
  },
};

/** Seekers blow up when this close to you, and their blast reaches this far. */
export const SEEKER_TRIGGER = 1.7;
export const BLAST_RADIUS = 4.5;
export const BLAST_DAMAGE = 30;

/** Seconds a drone spends warping in before it moves or can shoot. */
export const WARP_TIME = 0.9;

export interface Drone {
  id: number;
  kind: DroneKind;
  pos: Vec3;
  vel: Vec3;
  hp: number;
  warp: number;
  orbit: number;
  orbitDir: number;
  prefDist: number;
  prefHeight: number;
  retarget: number;
  fireTimer: number;
  burstLeft: number;
  burstTimer: number;
  /** Seconds since last hit, for the white flash. */
  sinceHit: number;
  alive: boolean;
}

export function newDrone(id: number, kind: DroneKind, at: Vec3, random: () => number): Drone {
  const s = DRONES[kind];
  const pick = ([a, b]: [number, number]) => a + (b - a) * random();
  return {
    id,
    kind,
    pos: copy(at),
    vel: v3(),
    hp: s.hp,
    warp: WARP_TIME,
    orbit: random() * Math.PI * 2,
    orbitDir: random() < 0.5 ? -1 : 1,
    prefDist: pick(s.range),
    prefHeight: pick(s.height),
    retarget: 2 + random() * 3,
    fireTimer: 1 + pick(s.fireEvery) * 0.6,
    burstLeft: 0,
    burstTimer: 0,
    sinceHit: 99,
    alive: true,
  };
}

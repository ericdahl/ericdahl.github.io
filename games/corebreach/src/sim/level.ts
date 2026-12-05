import { type AABB, box } from './collision';
import { type Vec3, v3 } from './vec';

// The arena: a reactor hall on an orbital station. A tall reactor core in the middle,
// four raised decks in the corners reached by jump pads, pillars and low walls for
// cover, and a spawn bay door in the middle of each wall where drones come in.
//
// All units are metres. +Y is up; the hall spans x and z from -HALF to +HALF.

export const HALF = 29.5;
export const CEILING = 14;
export const DECK_Y = 3.6;

export type Surface = 'floor' | 'wall' | 'ceiling' | 'metal' | 'deck' | 'crate' | 'cover' | 'pillar' | 'base' | 'core';

export interface Solid {
  box: AABB;
  surface: Surface;
  /** Not drawn: part of a shape drawn another way (the round reactor core). */
  hidden?: boolean;
}

export interface JumpPad {
  pos: Vec3;
  radius: number;
  launch: Vec3;
}

export interface Door {
  /** Centre of the doorway on the wall's inner face, at floor level. */
  pos: Vec3;
  /** Into the room. */
  normal: Vec3;
}

export interface Level {
  solids: Solid[];
  colliders: AABB[];
  pads: JumpPad[];
  doors: Door[];
  /** Where drones appear: in front of each door, up in the air. */
  spawns: Vec3[];
  playerSpawn: Vec3;
  playerYaw: number;
  /** Drones keep inside this. */
  flight: AABB;
}

export function buildLevel(): Level {
  const solids: Solid[] = [];
  const add = (b: AABB, surface: Surface, hidden = false) => solids.push({ box: b, surface, hidden });

  // Shell
  add(box(-HALF - 1, -1, -HALF - 1, HALF + 1, 0, HALF + 1), 'floor');
  add(box(-HALF - 1, CEILING, -HALF - 1, HALF + 1, CEILING + 1, HALF + 1), 'ceiling');
  add(box(-HALF - 1, 0, -HALF - 1, -HALF, CEILING, HALF + 1), 'wall');
  add(box(HALF, 0, -HALF - 1, HALF + 1, CEILING, HALF + 1), 'wall');
  add(box(-HALF, 0, -HALF - 1, HALF, CEILING, -HALF), 'wall');
  add(box(-HALF, 0, HALF, HALF, CEILING, HALF + 1), 'wall');

  // Reactor: a low round plinth you can step onto, and the core column, whose round
  // shape is approximated for collision by three overlapping boxes (an octagon).
  add(box(-5, 0, -5, 5, 0.35, 5), 'base');
  add(box(-2.4, 0, -1, 2.4, CEILING, 1), 'core', true);
  add(box(-1, 0, -2.4, 1, CEILING, 2.4), 'core', true);
  add(box(-1.7, 0, -1.7, 1.7, CEILING, 1.7), 'core', true);

  const pads: JumpPad[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // Corner deck with its support columns and a railing that has a gap facing the pad.
      const x0 = sx * 18;
      const z0 = sz * 18;
      add(box(x0, DECK_Y - 0.4, z0, sx * HALF, DECK_Y, sz * HALF), 'deck');
      for (const [px, pz] of [
        [18.3, 18.3],
        [18.3, 28.9],
        [28.9, 18.3],
      ]) {
        add(box(sx * (px - 0.3), 0, sz * (pz - 0.3), sx * (px + 0.3), DECK_Y - 0.4, sz * (pz + 0.3)), 'metal');
      }
      // Railing along the edge facing the centre in z, full length.
      add(box(x0, DECK_Y, z0, sx * HALF, DECK_Y + 1, z0 + sz * 0.12), 'metal');
      // Railing along the x edge, with a 4 m gap in the middle for the jump pad landing.
      add(box(x0, DECK_Y, z0, x0 + sx * 0.12, DECK_Y + 1, sz * 21.75), 'metal');
      add(box(x0, DECK_Y, sz * 25.75, x0 + sx * 0.12, DECK_Y + 1, sz * HALF), 'metal');

      pads.push({ pos: v3(sx * 14.6, 0, sz * 23.75), radius: 1.3, launch: v3(sx * 6.5, 15, 0) });

      // Big pillars on the diagonals.
      add(box(sx * 10, 0, sz * 10, sx * 12, CEILING, sz * 12), 'pillar');
    }
  }

  // Low cover walls across the four approaches.
  add(box(-2.5, 0, -18.3, 2.5, 1.3, -17.7), 'cover');
  add(box(-2.5, 0, 17.7, 2.5, 1.3, 18.3), 'cover');
  add(box(-18.3, 0, -2.5, -17.7, 1.3, 2.5), 'cover');
  add(box(17.7, 0, -2.5, 18.3, 1.3, 2.5), 'cover');

  // Crate stacks.
  const crate = (x: number, z: number, y = 0, s = 1.4) => add(box(x - s / 2, y, z - s / 2, x + s / 2, y + s, z + s / 2), 'crate');
  crate(7.5, -21);
  crate(9, -21);
  crate(8.2, -21, 1.4);
  crate(-8, 21);
  crate(-8, 19.5);
  crate(-22, -7);
  crate(-22, -8.5, 0, 1.1);
  crate(22, 8);
  crate(22.2, 6.5);
  crate(22.1, 7.2, 1.4);

  const doors: Door[] = [
    { pos: v3(0, 0, -HALF), normal: v3(0, 0, 1) },
    { pos: v3(0, 0, HALF), normal: v3(0, 0, -1) },
    { pos: v3(-HALF, 0, 0), normal: v3(1, 0, 0) },
    { pos: v3(HALF, 0, 0), normal: v3(-1, 0, 0) },
  ];
  const spawns = doors.map((d) => v3(d.pos.x + d.normal.x * 3, 4.5, d.pos.z + d.normal.z * 3));

  return {
    solids,
    colliders: solids.map((s) => s.box),
    pads,
    doors,
    spawns,
    playerSpawn: v3(0, 0.01, -25),
    playerYaw: 0,
    flight: box(-HALF + 1.2, 1.2, -HALF + 1.2, HALF - 1.2, CEILING - 1.5, HALF - 1.2),
  };
}

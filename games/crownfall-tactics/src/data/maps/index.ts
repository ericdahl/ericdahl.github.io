import type { BattleMap, Prop, Terrain } from '../../sim/types';
import { CAMP } from './camp';
import { FOUR, unlit, winter } from './four';
import { ONE } from './one';
import { burning, THREE } from './three';
import { TWO } from './two';

const TERR: Record<string, Terrain> = {
  g: 'grass', d: 'dirt', r: 'road', s: 'stone', a: 'sand', w: 'water', '~': 'deep', m: 'marsh', n: 'snow', i: 'ice', p: 'wood', k: 'rock',
  R: 'roof', c: 'carpet', L: 'lava', f: 'crop', '.': 'void', o: 'moss', t: 'tile', h: 'ash',
};

/** How tall a prop stands, in steps. Zero is scenery you can walk through. */
export const TALL: Record<string, number> = {
  oak: 9, pine: 10, dead: 8, birch: 9, willow: 9, bush: 2, rock: 3, boulder: 4, barrel: 2, crate: 3, crates: 4, stall: 5, cart: 4, well: 4, fountain: 5, windmill: 16,
  haystack: 3, tomb: 3, statue: 7, pillar: 8, broken: 4, lamp: 6, brazier: 3, tent: 5, wall: 5, fence: 2, table: 2, throne: 5, pew: 2, altar: 3, anvil: 2,
  crucible: 5, press: 5, greatlamp: 14, darklamp: 14, bell: 7, mast: 12, crane: 11, boat: 2, stump: 1, sarcophagus: 3, shelf: 5, wreck: 4, cage: 5, stack: 6,
  // walk through
  grass: 0, flowers: 0, reeds: 0, lily: 0, banner: 0, candle: 0, bones: 0, puddle: 0, rug: 0, mushrooms: 0, torch: 0, pebbles: 0, wheat: 0, chain: 0, web: 0, snowdrift: 0, leaves: 0, icicle: 0, vines: 0,
};

export type Sky = 'day' | 'dusk' | 'night' | 'fog' | 'snow' | 'storm' | 'indoor' | 'forge' | 'crypt' | 'ember' | 'lamp' | 'dawn';
export interface MapSpec {
  id: string;
  name: string;
  h: string[];
  t: string[];
  /** "kind x,y[,turn]" separated by semicolons; several spots for a kind are fine. */
  p: string;
  sky: Sky;
  rain?: boolean;
  /** Depth of ground drawn under the board. */
  base?: number;
}

export function buildMap(s: MapSpec): BattleMap {
  const h = s.h.length, w = s.h[0].length;
  const height: number[] = [], terr: Terrain[] = [];
  for (let y = 0; y < h; y++) {
    if (s.h[y].length !== w || s.t[y]?.length !== w) throw new Error(`Map ${s.id}: row ${y} is not ${w} wide`);
    for (let x = 0; x < w; x++) {
      height.push(parseInt(s.h[y][x], 36));
      const t = TERR[s.t[y][x]];
      if (!t) throw new Error(`Map ${s.id}: no terrain "${s.t[y][x]}"`);
      terr.push(t);
    }
  }
  const props: Prop[] = [];
  const block = new Array<number>(w * h).fill(0);
  for (const part of s.p.split(';')) {
    const [kind, ...spots] = part.trim().split(/\s+/);
    if (!kind) continue;
    if (!(kind in TALL)) throw new Error(`Map ${s.id}: no prop "${kind}"`);
    for (const sp of spots) {
      const [x, y, r] = sp.split(',').map(Number);
      if (!(x >= 0 && y >= 0 && x < w && y < h)) throw new Error(`Map ${s.id}: ${kind} at ${sp} is off the board`);
      props.push({ k: kind, x, y, r: r ?? 0 });
      if (TALL[kind] > 0) block[y * w + x] = TALL[kind];
    }
  }
  return { id: s.id, name: s.name, w, h, height, terr, props, block, rain: s.rain };
}

export const MAPS: Readonly<Record<string, MapSpec>> = Object.fromEntries(
  [...ONE, ...TWO, ...THREE, ...FOUR, CAMP, burning(ONE[1]), winter(ONE[0], 'bank', 'One Bank'), unlit(FOUR)].map((m) => [m.id, m]),
);
export const mapSpec = (id: string): MapSpec => {
  const m = MAPS[id];
  if (!m) throw new Error(`No map ${id}`);
  return m;
};

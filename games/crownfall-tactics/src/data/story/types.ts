import type { Clause, Dir, Goal, Hazard } from '../../sim/types';
import type { FoeSpec } from '../people';
import type { Cond } from './script';

/** Something the board does by itself. Counting starts at `next`. */
export type HazardSpec = Omit<Hazard, 'i' | 'warned'>;

/** Something that happens part way through a battle, once. */
export interface Cue {
  id: string;
  when: { round?: number; fell?: string; hp?: [string, number]; chests?: number; foes?: number };
  script?: string;
  add?: FoeSpec[];
  /** Company members who arrive and take orders. */
  guests?: Guest[];
  /** Change a unit where it stands: a second wind for leaders. */
  change?: { id: string; heal?: number; skills?: string[]; pa?: number; ma?: number; sp?: number; hp?: number; body?: 'ismene' | 'hollow'; name?: string; free?: boolean };
  music?: string;
  /** Starts here, its rounds counted from now. */
  hazards?: HazardSpec[];
  if?: Cond;
}
/** A companion under the player's orders who is not in the company yet. */
export interface Guest { id: string; x: number; y: number; dir?: Dir; lv?: number; second?: string; known?: string[]; tier?: number }

export interface Encounter {
  id: string;
  n: number; // place in the story, from 1
  chapter: 1 | 2 | 3 | 4;
  title: string;
  /** Where it is on the drawn map. */
  node: string;
  map: string;
  level: number;
  tier: number;
  pay: number;
  goal: Goal;
  clause?: Clause;
  protect?: string[];
  max: number;
  tiles: [number, number][];
  dir: Dir;
  foes: FoeSpec[];
  guests?: Guest[];
  hazards?: HazardSpec[];
  /** Differences that hang on what was decided. The first that fits is used. */
  alt?: { if: Cond; tiles?: [number, number][]; max?: number; dir?: Dir; goal?: Goal; /** Quarter turns of the view, to see round a wall. */ turn?: number }[];
  /** Everyone who must be there. Wren always is. */
  must?: string[];
  chests?: { x: number; y: number; item?: string; marks?: number }[];
  reward?: string[];
  joins?: string[];
  before?: string;
  opening?: string;
  cues?: Cue[];
  after?: string;
  music?: string;
  /** A word for whoever has just lost it. */
  advice: string;
  /** What the notice on the map says. */
  blurb: string;
  day: number;
}

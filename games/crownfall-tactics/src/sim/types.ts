export type Dir = 0 | 1 | 2 | 3; // 0 +y (south), 1 -x (west), 2 -y (north), 3 +x (east)
export const DX = [0, -1, 0, 1] as const;
export const DY = [1, 0, -1, 0] as const;

/** 0 player, 1 enemy, 2 ally run by the AI, 3 a third side that fights everyone. */
export type Team = 0 | 1 | 2 | 3;
export type Element = 'fire' | 'frost' | 'storm' | 'stone' | 'light' | 'dark';
export type StatKey = 'pa' | 'ma' | 'sp' | 'nerve' | 'kindle';

export type StatusId =
  | 'haste' | 'slow' | 'stop' | 'sleep' | 'poison' | 'burn' | 'blind' | 'silence' | 'root' | 'daze'
  | 'regen' | 'guard' | 'ward' | 'veil' | 'rise' | 'doom' | 'fury' | 'charm' | 'taunt' | 'exposed' | 'bleed';

export type WeaponKind = 'fist' | 'knife' | 'sword' | 'great' | 'axe' | 'spear' | 'bow' | 'crossbow' | 'staff' | 'rod' | 'claw';
export type ArmorKind = 'heavy' | 'light' | 'robe';
export type Slot = 'weapon' | 'off' | 'head' | 'body' | 'acc';

export interface Item {
  id: string;
  name: string;
  slot: Slot | 'use';
  kind?: WeaponKind | ArmorKind | 'shield';
  tier: number;
  price: number;
  wp?: number;
  /** Weapon range, min and max; bows gain from height. */
  range?: [number, number];
  hit?: number;
  ev?: number; // evasion added, percent
  hp?: number;
  mp?: number;
  pa?: number;
  ma?: number;
  sp?: number;
  mv?: number;
  jump?: number;
  element?: Element;
  boost?: Element[];
  resist?: Element[];
  immune?: StatusId[];
  start?: StatusId[];
  inflict?: { id: StatusId; chance: number };
  heal?: number; // staffs: percent added to healing
  desc: string;
}

export type Eff =
  | { t: 'dmg'; k: 'weapon' | 'phys' | 'magic' | 'pct' | 'missing'; pow: number; el?: Element; drain?: number; execute?: number; times?: number }
  | { t: 'heal'; k: 'magic' | 'fixed' | 'pct'; pow: number }
  | { t: 'mp'; pow: number; drain?: boolean }
  | { t: 'status'; id: StatusId; chance: number; turns?: number }
  | { t: 'cure'; ids: StatusId[] }
  | { t: 'dispel' }
  | { t: 'raise'; pct: number }
  | { t: 'push'; n: number }
  | { t: 'stat'; s: StatKey; amt: number }
  | { t: 'ct'; amt: number }
  | { t: 'steal'; what: 'marks' | 'item' | 'weapon' }
  | { t: 'hire' }
  | { t: 'kill'; chance: number }
  | { t: 'take' } // move an ally's ailments onto the caster
  ;

export type AreaShape = 'diamond' | 'line' | 'ring' | 'front' | 'allies' | 'foes';

export interface Ability {
  id: string;
  name: string;
  jp: number;
  desc: string;
  /** 'weapon' takes the range of the weapon in hand. */
  range: 'weapon' | [number, number];
  /** Height steps the range reaches up or down. Omit for any. */
  vert?: number;
  area?: { shape: AreaShape; r: number; vert?: number };
  mp?: number;
  /** Ticks before it goes off. 0 or missing means at once. */
  charge?: number;
  /** Repeats every `charge` ticks until the singer does something else. */
  song?: boolean;
  who: 'foe' | 'ally' | 'any' | 'self' | 'fallen' | 'tile';
  hit: 'phys' | 'magic' | 'sure' | number;
  eff: Eff[];
  /** Spare friends (for harm) or foes (for help). */
  spare?: boolean;
  /** Needs a clear straight line. */
  direct?: boolean;
  item?: string;
  /** Hand-written behaviour in battle.ts. */
  special?: 'vault' | 'blink' | 'behind' | 'heave' | 'sink' | 'mire' | 'snare' | 'follow' | 'ground' | 'dash';
  /** Spell words: stopped by Silence. */
  spell?: boolean;
  marks?: number;
  anim: 'swing' | 'thrust' | 'shoot' | 'throw' | 'cast' | 'punch' | 'vault' | 'sing' | 'point' | 'bite';
  fx: string;
}

export type PassiveKind = 'reaction' | 'support' | 'move';
export interface Passive {
  id: string;
  name: string;
  kind: PassiveKind;
  jp: number;
  desc: string;
}

export interface Job {
  id: string;
  name: string;
  set: string; // name of its skill set
  desc: string;
  needs: Record<string, number>;
  /** Percent multipliers for HP, MP, Attack, Magic, then flat Speed, Move, Jump, Evasion. */
  m: [number, number, number, number, number, number, number, number];
  weapons: WeaponKind[];
  shield?: boolean;
  armor: ArmorKind[];
  abilities: string[];
  passives: string[];
  /** Passives this job always has. */
  innate?: string[];
  unique?: boolean;
}

export type Body = 'human' | 'wolf' | 'boar' | 'bogmaw' | 'wisp' | 'hollow' | 'saint' | 'harpy' | 'bear' | 'ismene';
export type HairStyle = 'short' | 'long' | 'tail' | 'bun' | 'bald' | 'curly' | 'bob' | 'spiky' | 'braid';
export interface Look {
  body: Body;
  skin: string;
  hair: string;
  style: HairStyle;
  beard?: 'full' | 'stubble' | 'moustache';
  c1: string; // main cloth
  c2: string; // trim
  c3?: string; // leather or metal
  cape?: string;
  hood?: boolean;
  scar?: boolean;
  patch?: boolean;
  crown?: boolean;
  age?: 'young' | 'adult' | 'old';
  fem?: boolean;
  scale?: number;
  eyes?: string;
}

export type Equipment = Partial<Record<Slot, string>>;

/** A member of the company, or a template for anyone else. Kept in saves. */
export interface Char {
  id: string;
  name: string;
  named?: boolean;
  look: Look;
  job: string;
  level: number;
  xp: number;
  /** Personal variation added to raw HP, MP, Attack, Magic. */
  seed: [number, number, number, number];
  nerve: number;
  kindle: number;
  jp: Record<string, number>; // unspent
  jpTotal: Record<string, number>;
  known: string[]; // abilities and passives learned
  second?: string; // job whose skill set is carried
  reaction?: string;
  support?: string;
  move?: string;
  eq: Equipment;
  /** Battles left to sit out. */
  hurt?: number;
  kills?: number;
  /** People this one fights better beside. */
  bonds?: string[];
  /** The job that takes the place of Recruit. */
  base?: string;
}

export interface Stats {
  hp: number; mp: number; pa: number; ma: number; sp: number; mv: number; jump: number; ev: number; shield: number; cloak: number;
}

export interface UnitStatus { id: StatusId; left: number; by?: string }

export interface Unit {
  id: string;
  name: string;
  team: Team;
  charId?: string;
  named?: boolean;
  look: Look;
  job: string;
  level: number;
  base: Stats;
  hp: number;
  mp: number;
  nerve: number;
  kindle: number;
  mod: { pa: number; ma: number; sp: number };
  eq: Equipment;
  skills: string[];
  second?: string;
  secondSkills?: string[];
  passives: string[];
  x: number;
  y: number;
  dir: Dir;
  ct: number;
  st: UnitStatus[];
  /** Turns left to be raised, once fallen. */
  down?: number;
  gone?: boolean;
  aloft?: boolean;
  moved?: boolean;
  acted?: boolean;
  from?: { x: number; y: number; dir: Dir };
  ai: AiKind;
  boss?: boolean;
  /** Cannot be hurt below this until the story lets go. */
  floor?: number;
  /** Weak and resisted elements for beasts. */
  weak?: Element[];
  strong?: Element[];
  undead?: boolean;
  jpGain: number;
  xpGain: number;
  kills: number;
  loot?: string;
  marks: number;
  bonds?: string[];
}

export type AiKind = 'player' | 'charge' | 'steady' | 'support' | 'hold' | 'flee' | 'idle';

export interface Pending {
  id: number;
  unit: string;
  ability: string;
  x: number;
  y: number;
  target?: string;
  left: number;
}

export interface Drop { x: number; y: number; kind: 'satchel' | 'ember' | 'chest'; item?: string; marks?: number }
export interface Trap { x: number; y: number; team: Team; by: string }

export type Terrain =
  | 'grass' | 'dirt' | 'road' | 'stone' | 'sand' | 'water' | 'deep' | 'marsh' | 'snow' | 'ice' | 'wood' | 'rock'
  | 'roof' | 'carpet' | 'lava' | 'crop' | 'void' | 'moss' | 'tile' | 'ash';

export interface Prop { k: string; x: number; y: number; r: number; c?: string }

export interface BattleMap {
  id: string;
  name: string;
  w: number;
  h: number;
  height: number[];
  terr: Terrain[];
  props: Prop[];
  /** Tiles nothing can stand on because of a prop, and how tall it is in steps. */
  block: number[];
  rain?: boolean;
}

export type Goal =
  | { t: 'rout' }
  | { t: 'slay'; id: string }
  | { t: 'hold'; rounds: number }
  | { t: 'reach'; id: string; tiles: [number, number][] }
  /** End a turn on each of these. `left` is what is still to do. */
  | { t: 'touch'; left: [number, number][]; n: number; what: string; done: string }
  /** Wear someone down to `pct` of their health, then end `by`'s turn beside them. */
  | { t: 'parley'; id: string; by: string; pct: number };

/** Trouble that comes round on its own: a tide, a slide, a furnace. It is shown a round ahead. */
export interface Hazard {
  id: string;
  kind: 'slide' | 'tide' | 'pour' | 'beam';
  /** Ground it takes, one set each time, in order, and round again unless `once`. */
  sets: [number, number][][];
  /** Which set is next, and the round it lands. */
  i: number;
  next: number;
  every: number;
  once?: boolean;
  warned?: boolean;
  /** Percent of full health. Leaders take half. */
  pct: number;
  st?: StatusId;
  /** Shoves whoever it catches this way. */
  dir?: Dir;
  push?: number;
  /** What the ground turns into. */
  terr?: Terrain;
  /** A side it does not touch. */
  spare?: Team;
  name: string;
  warn: string;
}

export type Clause =
  | { t: 'nofall' }
  | { t: 'rounds'; n: number }
  | { t: 'keep'; ids: string[] }
  | { t: 'chests'; n: number }
  | { t: 'fell'; id: string };

export interface Battle {
  rng: number;
  map: BattleMap;
  units: Unit[];
  tick: number;
  pending: Pending[];
  nextId: number;
  active?: string;
  goal: Goal;
  /** Losing any of these loses the battle. */
  protect: string[];
  clause?: Clause;
  drops: Drop[];
  traps: Trap[];
  bag: Record<string, number>; // the company's usable items
  marks: number;
  found: string[]; // gear picked up
  chests: number;
  fell: string[]; // player units that went down at any point
  lost: string[]; // charIds gone for good or carried off
  over?: 'won' | 'lost';
  easy?: boolean;
  hazards?: Hazard[];
}

export type Ev =
  | { t: 'turn'; u: string }
  | { t: 'move'; u: string; path: { x: number; y: number }[]; blink?: boolean }
  | { t: 'face'; u: string; dir: Dir }
  | { t: 'use'; u: string; ability: string; x: number; y: number; charged?: boolean }
  | { t: 'charge'; u: string; ability: string; ticks: number }
  | { t: 'fizzle'; u: string; why: string }
  | { t: 'dmg'; u: string; by?: string; n: number; crit?: boolean; ko?: boolean; el?: Element; dot?: StatusId; mp?: boolean }
  | { t: 'heal'; u: string; n: number; mp?: boolean }
  | { t: 'miss'; u: string; by?: string; why?: string }
  | { t: 'status'; u: string; id: StatusId; on: boolean }
  | { t: 'stat'; u: string; s: string; amt: number }
  | { t: 'push'; u: string; x: number; y: number; fall: number }
  | { t: 'react'; u: string; name: string }
  | { t: 'raise'; u: string }
  | { t: 'gone'; u: string; kind: 'satchel' | 'ember' | 'carried' | 'none' }
  | { t: 'text'; u: string; s: string }
  | { t: 'take'; u: string; kind: string; label: string }
  | { t: 'land'; u: string; x: number; y: number }
  | { t: 'terrain'; x: number; y: number }
  | { t: 'hazard'; id: string; phase: 'warn' | 'hit'; text: string; tiles: [number, number][] }
  | { t: 'goal'; left: number }
  | { t: 'gain'; u: string; xp: number; jp: number; level?: number; jobLevel?: number }
  | { t: 'join'; u: string; team: Team }
  | { t: 'add'; u: string }
  | { t: 'over'; result: 'won' | 'lost' };

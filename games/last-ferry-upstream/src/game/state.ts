// Everything a save holds.
import type { Flags } from '../world/places';
import type { Dir } from '../art/people';
import { GEAR, stats, xpFor, type HeroId, type Worn } from './rules';

export interface HeroState { hp: number; br: number; worn: Worn }
export interface State {
  v: 1; place: string; x: number; y: number; dir: Dir; f: Flags; party: HeroId[]; heroes: Record<HeroId, HeroState>; lv: number; xp: number; coins: number; items: Record<string, number>; gear: string[]; charms: string[]; chests: string[]; seen: string[]; time: number; diff: number; wins: number; met: string[]; steady: boolean;
  /** What is written in the notebook. Saves from before there was one get an empty book from `mend`. */ book: Book;
}
export interface Book { /** longest of each, in inches */ fish: Record<string, number>; /** what the hollow has given back */ aged: string[]; /** foes seen off, by name */ seen: Record<string, number> }
const blank = (): Book => ({ fish: {}, aged: [], seen: {} });
/** Bring a save from an older version up to date. Anything it lacks is given its ordinary first value. */
export function mend(s: State): State { const n = newState(s.diff ?? 1); for (const k of ['f', 'items'] as const) s[k] ??= {} as never; for (const k of ['gear', 'charms', 'chests', 'seen', 'met'] as const) s[k] ??= []; s.wins ??= 0; s.time ??= 0; s.steady ??= false; s.heroes = { ...n.heroes, ...s.heroes }; s.book = { ...blank(), ...(s.book ?? {}) }; return s; }
export function newState(diff = 1): State {
  const h = (id: HeroId): HeroState => { const worn = { tool: `${id}-t0`, coat: 'coat0' }, s = stats(id, 1, worn); return { hp: s.hp, br: s.br, worn }; };
  return { v: 1, place: 'mill:ferryhouse', x: 7, y: 8, dir: 3, f: { eve: 1 }, party: ['teal'], heroes: { teal: h('teal'), hild: h('hild'), oru: h('oru'), ambrose: h('ambrose') }, lv: 1, xp: 0, coins: 24, items: { bread: 3 }, gear: [], charms: [], chests: [], seen: [], time: 0, diff, wins: 0, met: [], steady: false, book: blank() };
}
export const statOf = (s: State, id: HeroId) => stats(id, s.lv, s.heroes[id].worn);
export function healAll(s: State) { for (const id of Object.keys(s.heroes) as HeroId[]) { const q = statOf(s, id); s.heroes[id].hp = q.hp; s.heroes[id].br = q.br; } }
export function join(s: State, id: HeroId, tier = 0) { if (!s.party.includes(id)) s.party.push(id); const h = s.heroes[id]; if (tier) { h.worn.tool = `${id}-t${tier}`; h.worn.coat = `coat${tier}`; } const q = statOf(s, id); h.hp = q.hp; h.br = q.br; }
/** Returns how many levels were gained. */
export function gainXp(s: State, n: number) { s.xp += n; let up = 0; while (s.lv < 30 && s.xp >= xpFor(s.lv)) { s.xp -= xpFor(s.lv); const was = s.party.map((id) => statOf(s, id)); s.lv++; up++; s.party.forEach((id, i) => { const q = statOf(s, id); s.heroes[id].hp += q.hp - was[i]!.hp; s.heroes[id].br += q.br - was[i]!.br; }); } return up; }
export const give = (s: State, id: string, n = 1) => { s.items[id] = Math.max(0, (s.items[id] ?? 0) + n); if (!s.items[id]) delete s.items[id]; };
/** Better things go straight on to whoever gains most. Gives back who, if anybody. */
export function takeGear(s: State, id: string): HeroId | '' { const g = GEAR[id]!; if (g.slot === 'charm') { if (!s.charms.includes(id)) s.charms.push(id); return ''; } const slot = g.slot as 'tool' | 'coat', to = (g.who ? [g.who] : s.party).filter((q) => s.party.includes(q)).sort((a, b) => GEAR[s.heroes[a].worn[slot]]!.tier - GEAR[s.heroes[b].worn[slot]]!.tier)[0];
  if (to && GEAR[s.heroes[to].worn[slot]]!.tier < g.tier) { s.gear.push(s.heroes[to].worn[slot]); s.heroes[to].worn[slot] = id; return to; } s.gear.push(id); return ''; }

// ---- keeping it
const KEY = 'last-ferry.save.';
let store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = null;
export const setStore = (s: typeof store) => { store = s; };
const box = () => { if (store) return store; try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
export function save(slot: string, s: State) { try { box()?.setItem(KEY + slot, JSON.stringify(s)); return true; } catch { return false; } }
export function load(slot: string): State | null { try { const t = box()?.getItem(KEY + slot); const s = t ? JSON.parse(t) as State : null; return s && s.v === 1 ? mend(s) : null; } catch { return null; } }
export interface Prefs { music: number; sound: number; clean: boolean; /** walk and fight at the quicker pace without holding a key */ brisk: boolean }
export const prefs: Prefs = { music: 0.8, sound: 0.8, clean: true, brisk: false };
export function loadPrefs() { try { Object.assign(prefs, JSON.parse(box()?.getItem(`${KEY}prefs`) ?? '{}')); } catch { /* first visit */ } }
export function savePrefs() { try { box()?.setItem(`${KEY}prefs`, JSON.stringify(prefs)); } catch { /* private window */ } }

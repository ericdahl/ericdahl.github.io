import type { Cue } from '../data/story';
import { holds, type Flags } from '../data/story/script';
import { addUnit, alive, checkOver, round } from '../sim/battle';
import { hash } from '../sim/rng';
import type { Battle, Ev } from '../sim/types';
import { foeUnit, guestUnit, type Save } from './company';

/** Leaders with a second wind cannot be felled before they have it. */
export function arm(b: Battle, cues: Cue[]): void {
  for (const c of cues) if (c.change && c.when.hp) { const u = b.units.find((q) => q.id === c.when.hp![0]); if (u) u.floor = Math.max(1, Math.floor((u.base.hp * c.when.hp[1]) / 100)); }
}
export function due(b: Battle, c: Cue, flags: Flags = {}): boolean {
  if (!holds(flags, c.if)) return false;
  const w = c.when, u = (id: string) => b.units.find((q) => q.id === id);
  if (b.over) return false;
  if (w.round !== undefined && round(b) < w.round) return false;
  if (w.fell !== undefined) { const q = u(w.fell); if (!q || alive(q)) return false; }
  if (w.hp !== undefined) { const q = u(w.hp[0]); if (!q || !alive(q) || (q.hp * 100) / q.base.hp > w.hp[1] + 0.5) return false; }
  if (w.chests !== undefined && b.chests < w.chests) return false;
  if (w.foes !== undefined && b.units.filter((q) => (q.team === 1 || q.team === 3) && alive(q)).length > w.foes) return false;
  return true;
}
/** Make it happen; the script is told separately. */
export function apply(s: Save, b: Battle, c: Cue, level: number, tier: number): Ev[] {
  const ev: Ev[] = [];
  const g = c.change;
  if (g) {
    const u = b.units.find((q) => q.id === g.id);
    if (u) {
      delete u.floor;
      if (g.hp) u.base.hp = Math.round(u.base.hp * g.hp);
      if (g.pa) u.base.pa += g.pa;
      if (g.ma) u.base.ma += g.ma;
      if (g.sp) u.base.sp += g.sp;
      if (g.skills) u.skills = g.skills;
      if (g.body) u.look = { ...u.look, body: g.body };
      if (g.name) u.name = g.name;
      for (const st of [...u.st]) ev.push({ t: 'status', u: u.id, id: st.id, on: false });
      u.st = []; u.mp = u.base.mp;
      if (g.heal) { const n = Math.min(u.base.hp - u.hp, Math.round((u.base.hp * g.heal) / 100)); u.hp += n; ev.push({ t: 'heal', u: u.id, n }); }
    }
  }
  for (const f of c.add ?? []) if (holds(s.flags, f.if)) ev.push(...addUnit(b, foeUnit(s, f, level, tier, hash(c.id + f.id))));
  for (const q of c.guests ?? []) ev.push(...addUnit(b, guestUnit(s, q, level)));
  if (c.hazards) b.hazards = [...(b.hazards ?? []), ...c.hazards.map((h) => ({ ...structuredClone(h), i: 0, next: round(b) + h.next }))];
  checkOver(b, ev);
  return ev;
}

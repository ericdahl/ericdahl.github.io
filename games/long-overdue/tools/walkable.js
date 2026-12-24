// Which things in which rooms cannot be reached on foot? Prints them all.
import { ROOMS } from '../src/world/places.js';
import { plan } from '../src/world/room.js';
import { game, step } from './driver.js';
import { Bot } from './bot.js';
import { Field } from '../src/game/field.js';
export const LATE = { start: 1, intro: 1, nibs: 1, jumped: 1, crumb: 1, marrow: 1, tilda: 1, fenIn: 1, hallIn: 1, seaIn: 1, castleIn: 1, tideIn: 1, kingTold: 1, b1: 1, b2: 1, b3: 1, b4: 1, b4home: 1, t1: 1, t2: 1, t3: 1, pen: 1, study: 1, cutdown: 1 };
export function check(only) {
  const g = game(), out = []; g.over = null;
  for (const id of only ?? Object.keys(ROOMS)) {
    const r = ROOMS[id], p = plan(r); for (const e of r.exits) if (!p.at[e.at]) out.push(`${id}: no exit mark ${e.at}`); else if (e.to !== 'map' && !(plan(ROOMS[e.to]).at[e.mark] || ROOMS[e.to].spots?.[e.mark])) out.push(`${id} to ${e.to}: no mark ${e.mark}`);
    for (const alt of r.alt ? [0, 1] : [0]) {
      if (r.alt && !r.tide && !alt) continue; if (r.tide && alt) continue;
      try {
        g.s.flags = { ...LATE }; if (alt) g.s.flags[id + ':alt'] = 1; const first = Object.values(ROOMS).flatMap(q => q.exits.map(e => [q.id, e])).find(([, e]) => e.to === id), f = g.field = new Field(g, id, first?.[1].mark ?? 'S'); step(g, 30); const b = new Bot(g); b.graph(); const seen = b.reach(), N = b.G, near = (x, y, z, d, up) => N.some(n => seen.has(n.i) && (n.slab ? n.pts : [[n.x, n.y, n.z]]).some(q => Math.hypot(q[0] - x, q[1] - y) < d && Math.abs(q[2] - z) < up));
        for (const t of f.things) { if (['slab', 'jelly', 'trig', 'crate'].includes(t.t)) continue; const small = t.t === 'penny' || t.t === 'loose'; if (!near(t.x, t.y, t.z, small ? 1.6 : (t.reach ?? 1.25) + Math.max(0, (t.r ?? 0.3) - 0.3), small ? 2.2 : 1.25)) out.push(`${id}: ${t.t} ${t.who ?? t.give ?? ''} at ${t.x},${t.y},${t.z.toFixed(1)}`); }
        for (const e of r.exits) if (f.at[e.at] && !N.some(n => !n.slab && seen.has(n.i) && f.at[e.at].some(c => c[0] === Math.floor(n.x) && c[1] === Math.floor(n.y)))) out.push(`${id}: way out ${e.at} to ${e.to}`);
      } catch (e) { out.push(`${id}: ${e.message} ${e.stack.split('\n')[1]}`); }
    }
  }
  return out;
}
if (process.argv[1].endsWith('walkable.js')) console.log(check(process.argv[2]?.split(',')).join('\n') || 'All reachable.');

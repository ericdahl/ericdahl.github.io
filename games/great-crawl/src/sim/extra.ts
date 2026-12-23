import type { Ev, Game } from './game';
import type { RoomId } from './house';
import type { Cost } from './data';
import { STEPS } from './story';
import { dist, rng } from './util';

// ---- Three small wishes a day
export interface Wish { id: string; n: number; done: boolean }
interface WishDef { id: string; text: string; many: number; ok: (g: Game) => boolean; on: (e: Ev, g: Game) => boolean }
const got = (k: string) => (e: Ev) => e.t === 'pick' && e.s === k;
export const WISHES: WishDef[] = [
  { id: 'fluff', text: 'Gather fluff', many: 12, ok: () => true, on: got('fluff') },
  { id: 'button', text: 'Pick up buttons', many: 5, ok: () => true, on: got('button') },
  { id: 'strand', text: 'Gather strands', many: 8, ok: (g) => g.has('snips'), on: got('strand') },
  { id: 'crumb', text: 'Gather crumbs', many: 9, ok: (g) => g.has('scoop'), on: got('crumb') },
  { id: 'build', text: 'Add to your fort', many: 3, ok: (g) => g.s.step > 7, on: (e) => e.t === 'build' },
  { id: 'eat', text: 'Have a snack', many: 2, ok: () => true, on: (e) => e.t === 'eat' },
  { id: 'nap', text: 'Take a nap', many: 1, ok: () => true, on: (e) => e.t === 'nap' },
  { id: 'dizzy', text: 'Bonk dust bunnies dizzy', many: 3, ok: (g) => !g.s.flags.clean, on: (e) => e.t === 'dizzy' },
  { id: 'roll', text: 'Roll over', many: 6, ok: (g) => g.can('roll'), on: (e) => e.t === 'roll' },
  { id: 'climb', text: 'Climb over something tall', many: 2, ok: (g) => g.can('climb'), on: (e) => e.t === 'mantle' && (e.y ?? 0) > 9 },
  { id: 'cat', text: 'Tickle Marble while she sleeps', many: 1, ok: (g) => g.s.step > 11, on: (e) => e.t === 'purr' },
  { id: 'boat', text: 'Go for a sail', many: 1, ok: (g) => g.s.step > 17, on: (e, g) => e.t === 'quack' && g.duck.on },
  { id: 'gus', text: 'Go for a ride on Gus', many: 1, ok: (g) => !!g.s.flags.gus, on: (e, g) => e.t === 'beep' && g.gus.ride },
  { id: 'seek', text: 'Find Flop at hide and seek', many: 1, ok: (g) => g.s.step > 11 && !!g.nest(), on: (e) => e.t === 'found' },
  { id: 'boing', text: 'Bounce on something squashy', many: 8, ok: (g) => g.s.step > 6, on: (e) => e.t === 'boing' },
];
const WISH = Object.fromEntries(WISHES.map((w) => [w.id, w]));
export const wishText = (w: Wish): string => { const d = WISH[w.id]; return d.many > 1 ? `${d.text} (${Math.min(w.n, d.many)} of ${d.many})` : d.text; };
/** New wishes for a new day. They start once there is a nest to come home to. */
export function newWishes(g: Game): void {
  if (g.s.step < 5) return; const r = rng(g.s.day * 131 + 7), L = WISHES.filter((w) => w.ok(g)), was = g.s.wishes.map((w) => w.id); g.s.wishes = [];
  for (let i = 0; i < 200 && g.s.wishes.length < 3; i++) { const w = L[Math.floor(r() * L.length)]; if ((i < 60 && was.includes(w.id)) || g.s.wishes.some((q) => q.id === w.id)) continue; g.s.wishes.push({ id: w.id, n: 0, done: false }); }
  g.s.wished = g.s.day;
}
export function heed(g: Game, e: Ev): void {
  for (const w of g.s.wishes) {
    const d = WISH[w.id]; if (w.done || !d?.on(e, g) || ++w.n < d.many) continue;
    w.done = true; g.s.stamps++; g.first('wish'); const left = g.s.wishes.filter((q) => !q.done).length, sticker = g.s.stamps % 6 === 0; g.gain(18);
    if (sticker) g.s.pts++; if (!left) g.give({ loop: 2, button: 3, spark: 1 });
    g.toast(`Wish granted: ${d.text.toLowerCase()}`, sticker ? 'Six more wishes, and a sticker to place!' : left ? `${left} more of Moss's wishes today` : 'All three today! A present from Moss', 'learn');
  }
}

// ---- Hide and seek with Flop
export const HIDES: { x: number; z: number; top: number; room: RoomId; clue: string }[] = [
  { x: 86, z: 24, top: 1, room: 'nursery', clue: 'I am very small and there are very many drawers.' },
  { x: 14, z: 16, top: 1, room: 'nursery', clue: 'It is dark, and somebody sleeps up there.' },
  { x: 108, z: 28, top: 1, room: 'nursery', clue: 'Toys to the left of me, toys to the right.' },
  { x: 33, z: 96, top: 1, room: 'nursery', clue: 'Beside me is somebody enormous. He has not said a word.' },
  { x: 150, z: 118, top: 1, room: 'hall', clue: 'There is a vase over my head. I am being brave about it.' },
  { x: 233.5, z: 138, top: 1, room: 'hall', clue: 'It smells of feet.' },
  { x: 18, z: 126, top: 1, room: 'hall', clue: 'I would be the first to know if it rained.' },
  { x: 100, z: 270, top: 1, room: 'living', clue: 'You found me here once before. You will never think of it.' },
  { x: 86, z: 222, top: 1, room: 'living', clue: 'Four legs, a roof, and somebody left their tea.' },
  { x: 14, z: 210, top: 1, room: 'living', clue: 'So many books, and I cannot read a single one.' },
  { x: 176, z: 178, top: 1, room: 'living', clue: 'I am either behind a plant or behind some parcels.' },
  { x: 250, z: 215, top: 1, room: 'kitchen', clue: 'It used to rain cookies here.' },
  { x: 207, z: 270, top: 1, room: 'kitchen', clue: 'Somebody very messy eats right above me.' },
  { x: 317, z: 190, top: 1, room: 'kitchen', clue: 'I am in the breakfast. Near the breakfast.' },
  { x: 312, z: 108, top: 1, room: 'laundry', clue: 'Everything here used to come in pairs.' },
  { x: 250, z: 28, top: 1, room: 'laundry', clue: 'It hums, and round and round it goes.' },
];
const warmth = (d: number) => (d < 16 ? 'Hot!' : d < 40 ? 'Warm' : d < 90 ? 'Chilly' : 'Cold');
export function startSeek(g: Game): void {
  const L = HIDES.map((h, i) => [h, i] as const).filter(([h, i]) => g.s.rooms.includes(h.room) && i !== g.s.flags.hid && dist(h.x, h.z, g.p.x, g.p.z) > 30 && (h.room !== 'laundry' || g.s.step > 19) && g.w.inside(h.x, 1, h.z, 0.6) === null);
  if (!L.length) return; const [h, i] = L[Math.floor(g.rnd() * L.length)]; g.s.flags.hid = i; const f = g.friend('flop')!; g.emit('puff', f.x, f.y + 1, f.z); g.seek = { x: h.x, z: h.z, y: g.w.ground(h.x, h.z, 0.5, h.top).y, clue: h.clue, t: 0 };
}
function stepSeek(g: Game, dt: number): void {
  const q = g.seek; if (!q) return; q.t += dt; const d = dist(q.x, q.z, g.p.x, g.p.z);
  if (g.hold) { g.seek = null; return; }
  if (d < 4.6 && Math.abs(g.p.y - q.y) < 3 && !g.talk) {
    const quick = q.t < 75; g.s.found++; g.emit('found', q.x, q.y, q.z); g.emit('giggle', q.x, q.y + 1, q.z, 5); g.first('seek'); g.gain(quick ? 25 : 15); const gift: Cost = quick ? { button: 2, loop: 1, spark: 1 } : { button: 2, loop: 1 };
    g.say(['found1', 'found2', 'found3'][g.s.found % 3], () => { g.give(gift); g.emit('puff', q.x, q.y + 1, q.z); g.seek = null; }, 'flop');
  } else if (q.t > 300) { g.seek = null; g.toast('Flop got bored', 'He has gone back to the fort. He says he won'); }
}

// ---- Gus's grand tour
export const GATES: [number, number][] = [[200, 130], [110, 127], [50, 127], [52, 166], [128, 188], [168, 220], [202, 221], [214, 176], [302, 166], [302, 131]];
export const MEDALS = [{ name: 'Gold', under: 36 }, { name: 'Silver', under: 45 }, { name: 'Bronze', under: 1e9 }];
const secs = (t: number) => `${t.toFixed(1)} s`;
function stepRace(g: Game, dt: number): void {
  const u = g.gus, r = g.race; if (!u.ride || g.hold) { if (r && r.i > 0) g.toast('Race over', 'Drive back through the light in the hall to try again'); g.race = null; return; }
  if (!r) { if (g.s.step < 21) return; const near = dist(u.x, u.z, ...GATES[0]) < 9; g.race = { i: 0, t: 0, armed: !near }; return; }
  const next = GATES[r.i % GATES.length], d = dist(u.x, u.z, next[0], next[1]);
  if (r.i === 0) { if (d > 15) r.armed = true; if (!r.armed || d > 9) return; r.i = 1; r.t = 0; g.toast('Off you go!', `${GATES.length} lights, once round the house`, 'beep'); return; }
  r.t += dt; if (d > 10) return;
  if (r.i < GATES.length) { r.i++; g.emit('chime', next[0], 3, next[1], r.i % 6); return; }
  const best = g.s.best.gus, old = best === undefined ? 3 : MEDALS.findIndex((m) => best <= m.under), now = MEDALS.findIndex((m) => r.t <= m.under); g.first('race'); g.emit('sunrise', u.x, 3, u.z);
  if (now < old) { g.gain(30); g.give({ spark: 2 }); if (now === 0) g.s.pts++; } if (best === undefined || r.t < best) g.s.best.gus = Math.round(r.t * 10) / 10;
  g.toast(`${MEDALS[now].name}! ${secs(r.t)}`, now === 0 && old > 0 ? 'Gus is beeping with pride. A sticker to place!' : best !== undefined && r.t >= best ? `Your best is ${secs(best)}` : now ? `${MEDALS[now - 1].name} is under ${MEDALS[now - 1].under} seconds` : 'A new best'); g.race = { i: 0, t: 0, armed: false };
}

// ---- The lost lullaby
export const NOTES: { x: number; y: number; z: number; where: string }[] = [
  { x: 14, y: 23, z: 94.4, where: 'on the big bear' }, { x: 152, y: 20.4, z: 117.2, where: 'on the hall table' }, { x: 8, y: 37.4, z: 172, where: 'on top of the bookcase' },
  { x: 331, y: 35.6, z: 214, where: 'along the kitchen counter' }, { x: 207, y: 30, z: 78, where: 'on the bathroom shelf' }, { x: 334, y: 18, z: 91, where: 'on the box of odd socks' },
];
/** The order he hums them in. Each round is a little more of the same tune. */
export const TUNE = [2, 4, 3, 1, 0, 2, 5];
export interface Lull { x: number; z: number; round: number; say: number; got: number; t: number; on: number }
export const ring = (l: { x: number; z: number }, i: number) => ({ x: l.x + Math.sin((i * Math.PI) / 3) * 7, z: l.z + Math.cos((i * Math.PI) / 3) * 7 });
export const long = (g: Game, round: number) => round + (g.s.mode === 'cozy' ? 2 : 3);
export function layNotes(g: Game): void {
  g.loose = g.loose.filter((l) => l.k !== 'note'); const s = g.s;
  if (s.step === 25) NOTES.forEach((n, i) => { if (!s.notes.includes(i)) g.put('note', n.x, n.y, n.z).sock = i; });
  if (s.step === 27) { const c = g.freeNear(294, 62, 8.5) ?? { x: 294, z: 62 }; g.lull = { x: c.x, z: c.z, round: 0, say: 0, got: 0, t: -1.5, on: -1 }; for (let i = 0; i < 6; i++) { const q = ring(c, i), l = g.put('note', q.x, 0, q.z); l.sock = i; l.pull = true; } } else g.lull = null;
}
function stepLull(g: Game, dt: number): void {
  const l = g.lull; if (!l) return; const n = long(g, l.round), p = g.p; l.t += dt;
  const at = [0, 1, 2, 3, 4, 5].find((i) => { const q = ring(l, i); return dist(q.x, q.z, p.x, p.z) < 2.2 && p.y < 4; }) ?? -1;
  if (l.say < n) { l.on = at; if (l.t > 0.75 && dist(l.x, l.z, p.x, p.z) < 40) { l.t = 0; const i = TUNE[l.say++], q = ring(l, i); g.emit('chime', q.x, 1.6, q.z, i); if (l.say === n) l.got = 0; } return; }
  if (at === l.on) return; l.on = at; if (at < 0) return; const q = ring(l, at);
  if (at === TUNE[l.got]) { g.emit('chime', q.x, 1.6, q.z, at); if (++l.got < n) return; l.round++; l.say = 0; l.t = -1.8; l.got = 0; if (l.round < 3) { g.gain(15); g.toast(['Lovely!', 'Nearly the whole tune!'][l.round - 1], 'Listen, there is a little more', 'learn'); return; } g.advance(); }
  else { g.emit('nope', 0, 0, 0, 0, 'Not that one. Listen again'); l.say = 0; l.got = 0; l.t = -1.2; }
}
/** Where Grandfather Dust sits, now that he is only a very big, very soft old thing. */
export function oldOne(g: Game): { x: number; y: number; z: number } | null { return g.s.flags.clean && g.s.step > 23 && !g.hold ? g.elder : null; }

// ---- What to say on the card, and where to point
export function task(g: Game): string {
  const s = g.s, r = g.race; if (r && r.i > 0) return `Light ${r.i} of ${GATES.length}. ${secs(r.t)}${s.best.gus ? `, best ${secs(s.best.gus)}` : ''}`;
  if (g.seek) return `${warmth(dist(g.seek.x, g.seek.z, g.p.x, g.p.z))} Flop says: "${g.seek.clue}"`;
  if (g.lull) return g.lull.say < long(g, g.lull.round) ? 'Listen to Grandfather Dust humming, and watch the notes' : `Your turn. Touch the notes in the same order: ${g.lull.got} of ${long(g, g.lull.round)}`;
  if (s.step === 25) { const n = nextNote(g); return n ? `${STEPS[25].text}. The nearest is ${n.where}` : STEPS[25].text; }
  if (s.step >= STEPS.length - 1) { const w = s.wishes.find((q) => !q.done); if (w) return `A wish from Moss: ${wishText(w).replace(/^./, (c) => c.toLowerCase())}`; }
  return STEPS[s.step].text;
}
const nextNote = (g: Game) => NOTES.filter((_, i) => !g.s.notes.includes(i)).sort((a, b) => dist(a.x, a.z, g.p.x, g.p.z) - dist(b.x, b.z, g.p.x, g.p.z))[0] ?? null;
export function goal(g: Game): { x: number; y: number; z: number } | null {
  const s = g.s, free = s.step === 24 || s.step >= STEPS.length - 1; if (g.seek || g.lull) return null;
  if (g.race && (g.race.i > 0 || free)) { const [x, z] = GATES[g.race.i % GATES.length]; return { x, y: 0, z }; }
  if (s.step === 25) return nextNote(g);
  const at = STEPS[s.step].at; return at ? (typeof at === 'string' ? g.h.spots[at] : at(g)) : null;
}

// ---- A word from Moss when nothing has moved for a while
function nudge(g: Game, dt: number): void {
  const tip = STEPS[g.s.step].tip; if (g.nudgeFor !== g.s.step) { g.nudgeFor = g.s.step; g.nudgeT = 0; g.nudges = 0; } if (!tip || g.seek || g.race?.i) return;
  g.nudgeT += dt; if (g.nudgeT > (g.nudges ? 170 : 80) && g.nudges < 3 && !g.talk && g.p.grounded) { g.nudgeT = 0; g.nudges++; g.toast('Moss calls out', tip, 'notice'); }
}
export function stepExtra(g: Game, dt: number): void {
  if (g.s.wished !== g.s.day && g.s.step > 4) newWishes(g);
  stepSeek(g, dt); stepRace(g, dt); stepLull(g, dt); nudge(g, dt);
}

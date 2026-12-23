// What each boss does that nobody else does.
import { foe, inkMax } from './rules.js';
import { wait, all, tween, until } from '../core/co.js';
import { windows } from './rules.js';
const { min, max, floor, random, round } = Math;
const by = (c, name) => c.moves.find(m => m.name === name);
const pick = l => l[floor(random() * l.length)];

export const BOSS = {
  souffle: {
    tune: 'boss', spots: [[6.4, 2.9], [4.2, 3.6], [8.8, 4.4]],
    look: (b, c) => c.kind === 'souffle' ? { rise: round((b.mem.rise ?? 0.25) * 4) / 4, sad: c.hp < c.max * 0.25 ? 1 : 0 } : null,
    *turn(b, c) { if (c.kind !== 'souffle') return; b.mem.rise = min(1, (b.mem.rise ?? 0.25) + 0.25); b.word(b.mem.rise >= 1 ? 'Overflowing!' : 'Rises', c, 0xffe0a0); b.g.audio.sfx('rise'); yield* wait(0.45); if (b.mem.rise >= 1) { yield* b.foeMove(c, { ...by(c, 'Hot air'), name: 'BOILING OVER', p: 1.15, lead: 1.2 }); b.mem.rise = 0.25; return null; } },
    damage(b, a, d, n) { return a.kind === 'souffle' && n > 0 ? max(1, round(n * (0.75 + 0.5 * (b.mem.rise ?? 0)))) : n; },
    onHit(b, d, n, q) { if (d.kind !== 'souffle') return; if (q === 2 && (b.mem.rise ?? 0) > 0) { b.mem.rise = max(0, b.mem.rise - 0.25); b.word('Pffffff', d, 0xfff0d0); b.g.audio.sfx('puff'); } if (d.hp > 0 && d.hp < d.max * 0.5 && !b.mem.more) { b.mem.more = true; b.job((function* () { yield* wait(0.5); for (const i of [1, 2]) { const w = foe('whisk', 5 + i, 0); b.stand(w, BOSS.souffle.spots[i], Math.PI / 2); w.clock = 5 + i; w.z = 3; b.foes = b.foes.filter(f => f.hp > 0 || f.home[0] !== w.home[0]); b.foes.push(w); b.job(tween(0.3, k => { w.z = 3 * (1 - k); })); } b.say('Two whisks report for duty'); })()); } },
  },
  butler: {
    tune: 'boss', spots: [[6.4, 3.4], [4.3, 3.0], [8.5, 4.4]],
    look: (b, c) => ({ mood: c.kind === 'butler' ? (c.hp < c.max * 0.3 ? 'angry' : 'smug') : 'ok', pose: c.act > 0.5 ? 'windup' : 'idle', pt: c.act > 0.5 ? 1 : 0.2 }),
    *turn(b, c) {
      if (c.kind !== 'butler') return; const fakes = b.foes.filter(f => f.kind === 'butler2' && f.hp > 0).length; if (fakes || c.turn % 3 !== 2) return;
      b.say('Mr Didditt rings for himself'); b.g.audio.sfx('bell'); yield* wait(0.5); b.foes = b.foes.filter(f => f === c || f.hp > 0);
      for (const i of [1, 2]) { const w = foe('butler2', 20 + i + c.turn, 0); b.stand(w, [c.x, c.y], Math.PI / 2); w.clock = 6 + i; b.foes.push(w); }
      const S = [...BOSS.butler.spots].sort(() => random() - 0.5), L = b.foes.filter(f => f.hp > 0); for (let r = 0; r < 4; r++) { const T = [...S].sort(() => random() - 0.5); let left = 3; L.forEach((f, i) => { f.home = r === 3 ? S[i] : T[i]; b.job((function* () { yield* b.move(f, ...f.home, 0.26); left--; })()); }); b.g.audio.sfx('whoosh'); yield* until(() => !left); }
      b.say('One of them is smirking'); yield* wait(0.5); return null;
    },
    onHit(b, d) { if (d.kind === 'butler') { for (const f of b.foes) if (f.kind === 'butler2' && f.hp > 0) { f.hp = 0; f.gone = true; b.burst(f, 0xe0e8f0, 14); } } else if (d.hp > 0) { d.hp = 0; b.fall(d); b.word('Polish and mirrors', d, 0xc8d8f0); } },
  },
  kraken: {
    tune: 'boss', spots: [[6.4, 2.4], [4.0, 4.0], [8.9, 5.0]],
    look: (b, c) => c.kind === 'kraken' ? { bold: b.mem.bold ? 1 : 0 } : null,
    damage(b, a, d, n) { if (a.kind === 'kraken') return n > 0 ? max(1, round(n * (b.mem.bold ? 1.2 : 0.85))) : n; if (d.kind === 'kraken' && b.foes.some(f => f.kind === 'tentacle' && f.hp > 0)) { if (!b.mem.told) { b.mem.told = 1; b.say('He is hiding behind his tentacles'); } return max(1, round(n * 0.4)); } return n; },
    *turn(b, c) {
      if (c.kind !== 'kraken') return;
      if (c.hp < c.max * 0.55 && !b.mem.mid) {
        b.mem.mid = 1; b.g.audio.sfx('page'); const a = yield* b.talkOver(`kraken.sad| Sorry. Could we stop a moment? A letter has come. It's from a Mr Abridger.\nkraken.sad| It says "BE SHORTER". It says there's too much of me. It says two legs would do.\nmarrow| He's got eight, kid. Eight is the correct number.\nkraken.sad| Am I… am I a good kraken, do you think?`, ['You are a magnificent kraken', 'You are a perfectly average squid']);
        if (a === 0) { b.g.s.flags.krakenBold = 1; b.mem.bold = 1; c.name = 'THE KRAKEN'; b.g.audio.sfx('rumble'); b.shake = 1; yield* b.talkOver(`kraken.happy| Do you know, nobody has EVER said that.\nkraken.angry| RIGHT THEN. BEHOLD. I am the terror of the deep, and I am going to be VERY GOOD AT IT.\nwren.shock| Oh good. I've helped.`); }
        else { yield* b.talkOver(`kraken.sad| Oh. Yes. That's what Mother said.\nnibs.sad| that was harsh even by library standards`); c.on.smudge = 9; }
        for (const f of b.foes) if (f.kind === 'tentacle') f.gone = true; b.foes = b.foes.filter(f => f === c); for (const i of [1, 2]) { const w = foe('tentacle', 30 + i, 0); b.stand(w, BOSS.kraken.spots[i], Math.PI / 2); w.clock = 5 + i; b.foes.push(w); } return null;
      }
    },
  },
  dragon: {
    tune: 'boss', spots: [[6.6, 3.0]],
    look: (b) => ({ fold: round((b.mem.f ?? 0) * 4) / 4 }),
    damage(b, a, d, n, q) { if (d.kind !== 'dragon' || !b.mem.shut) return n; if (q === 2) { b.mem.shut = false; b.job(tween(0.3, k => { b.mem.f = 1 - k; })); b.word('Tab pulled!', d, 0xffe060, 2); b.g.audio.sfx('tab'); d.clock += 3; return round(n * 1.3); } b.word('Folded', d, 0xc8d8c8); return max(1, round(n * 0.3)); },
    onHit(b, d) { b.mem.n = (b.mem.n ?? 0) + 1; },
    *turn(b) { if (b.mem.shut) { b.mem.shut = false; b.mem.n = 0; b.g.audio.sfx('fold'); yield* tween(0.3, k => { b.mem.f = 1 - k; }); } },
    after(b, c) { if ((b.mem.n ?? 0) >= 2) { b.mem.n = 0; b.job((function* () { yield* wait(0.5); if (c.hp <= 0) return; b.mem.shut = true; b.g.audio.sfx('fold'); b.say('Concertina folds herself shut'); yield* tween(0.3, k => { b.mem.f = k; }); })()); } },
  },
  redpen: {
    tune: 'boss', spots: [[6.6, 3.2]],
    before(b, c) { const L = ['hit', 'skill', 'item', 'guard'].filter(k => k !== b.mem.cut && !(k === 'item' && !Object.keys(b.g.s.items).length)); b.mem.cut = pick(L); b.say(`The Red Pen crosses out “${{ hit: 'attack', skill: 'skill', item: 'item', guard: 'brace' }[b.mem.cut]}”`); b.g.audio.sfx('scratch'); void c; },
    cut: b => b.mem.cut,
  },
  abridger: {
    tune: 'boss2', spots: [[6.4, 3.3], [4.2, 3.6], [8.8, 4.6]],
    look: (b, c) => c.kind === 'abridger' ? { mood: c.hp < c.max * 0.4 ? 'angry' : 'smug', pose: c.act > 0.5 ? 'windup' : 'idle', pt: c.act > 0.5 ? 1 : 0.2 } : null,
    haste: b => { const c = b.foes.find(f => f.kind === 'abridger'); return c ? 0.78 + 0.22 * (c.hp / c.max) : 1; },
    *turn(b, c) {
      if (c.kind !== 'abridger') return; const f = c.hp / c.max;
      if (f < 0.7 && !b.mem.a) { b.mem.a = 1; b.short = true; b.g.audio.sfx('snip'); yield* b.talkOver('abridger| Your names are far too long. There. Better.'); return; }
      if (f < 0.45 && !b.mem.b) { b.mem.b = 1; b.g.audio.sfx('snip'); b.g.s.ink = floor(b.g.s.ink / 2); yield* b.talkOver('abridger.angry| And HALF the ink. Half of anything is plenty.'); for (const i of [1, 2]) { const w = foe('snip', 40 + i, 9); b.stand(w, BOSS.abridger.spots[i], Math.PI / 2); w.clock = 4 + i; b.foes.push(w); } }
    },
  },
  volume: {
    tune: 'final', spots: [[6.2, 2.7]],
    look: (b, c) => ({ open: c.act > 0.4 ? 0.8 : 0.35, sad: b.mem.sad ? 1 : 0, read: b.mem.read ? 1 : 0 }),
    damage(b, a, d, n) { if (d.kind === 'volume' && d.hp - n < 1 && !b.mem.read) { b.mem.end = 1; d.hp = 1 + n; } return n; },
    *turn(b, c) {
      const f = c.hp / c.max; if (b.mem.end) return;
      if (f < 0.72 && !b.mem.p2) { b.mem.p2 = 1; b.g.audio.sfx('page'); yield* b.talkOver('volume.angry| CHAPTER FOUR HUNDRED AND SIX. IN WHICH NOBODY IS LISTENING.\ntilda| I am listening, dear. I am also ducking.'); c.st = { ...c.st, spd: c.st.spd + 3 }; if (b.g.s.flags.krakenBold) { yield* b.talkOver('kraken.happy| Excuse me! Sorry! I heard shouting! I brought ALL of the tentacles!\nwren.happy| You magnificent kraken!'); b.g.audio.sfx('rumble'); b.shake = 1; b.sting(c, 160, 0xc0a0ff, 2); yield* wait(0.8); } }
      if (f < 0.4 && !b.mem.p3) { b.mem.p3 = 1; b.mem.sad = 1; yield* b.talkOver('volume.sad| Page twelve. You always stop at page twelve.\nvolume.angry| EVERYBODY STOPS AT PAGE TWELVE!'); return { name: 'Page twelve', kind: 'throw', lead: 0.9, p: 0.42, beats: [0, 0.25, 0.5, 0.75, 1.0, 1.6], shot: 'paper' }; }
    },
    onHit(b, d) { if (b.mem.end && d.hp > 0) for (const f of b.foes) f.hp = max(1, min(f.hp, 1)); if (b.mem.end) { d.hp = 0; } },
    /** He does not fall down. He opens. */
    *last(b) {
      if (b.mem.read) return false; const c = b.foes.find(f => f.kind === 'volume'); b.jobs = []; c.hp = 1; c.shown = 1; c.gone = false; c.alpha = 1; c.z = 0; c.ang = Math.PI / 2; b.mem.sad = 1; b.g.audio.play('sad'); yield* wait(0.8);
      yield* b.talkOver('volume.sad| Go on, then. Finish me.\nvolume.sad| That\'s a joke. It\'s the only one in here. It\'s on page nine hundred.\nwren| …\nwren| When were you last borrowed?\nvolume.sad| Never. Not once. People take me down and say "ooh, heavy". Then they put me back.\nwren| Hold still.\nwren.happy| [STAMP].\nvolume.shock| What… what did you just do?\nwren.happy| Checked you out. To me. Three weeks, renewable.\nwren.happy| Now. Where were we? Page thirteen.');
      b.mem.read = 1; b.mem.sad = 0; b.g.audio.play('ending'); const P = ['"Chapter Two. The rain had stopped, and so, at last, had he…"', '"…and she said, of course I waited. What else are doors for?"', '"There was a map in the lining. There is always a map in the lining…"', '"…they ate the sandwiches in silence, and it was the best silence yet."', '"Nobody remembered who began it. Everybody remembered who laughed…"', '"…and if you listen, when the house is quiet, you can hear it still."', '"The End," read Wren. And then she turned the page, just to be sure.'];
      const hero = b.team.find(q => q.who === 'wren'); hero.hp = max(1, hero.hp); for (const q of b.team) { q.hp = max(1, q.hp); b.pose(q, q.who === 'wren' ? 'read' : 'sit', 'happy'); q.ang = -Math.PI / 2; } b.win = [0.1, 0.24]; b.page = { i: 0 };
      for (let i = 0; i < P.length; i++) { b.page = { text: P[i], t: b.t, i, n: P.length }; for (let slip = 0; ; slip++) { const q = b.cue(1.9, () => [b.scr.w / 2, b.scr.h * 0.62]); yield* b.moment(q); if (q.q || slip > 1) { b.g.audio.sfx('page'); b.g.audio.sfx('chime'); break; } b.page = { ...b.page, lost: b.t }; yield* wait(0.3); } b.page = { ...b.page, turned: b.t }; yield* wait(0.45); }
      b.page = null; yield* wait(0.5); yield* b.talkOver('volume.happy| You got to the end.\nvolume.happy| Nobody has ever… what did you think?\nwren.happy| Bit long.\nvolume.happy| …\nvolume.happy| HA!'); for (const f of b.foes) f.hp = 0; return false;
    },
    over(b, scr) { const p = b.page; if (!p?.text) return; const w = min(330, scr.w - 20), x = scr.w / 2 - w / 2, y = scr.h * 0.62 - 74, k = p.turned ? max(0, 1 - (b.t - p.turned) * 3) : 1; scr.card(x, y, w * k, 46, { c: 0xfffaf0, rule: 20 }); if (k > 0.98) { scr.para(p.text, x + 14, y + 12, w - 28, 0x3a3448, { mid: 1 }); scr.right(String(13 + p.i * 171), x + w - 8, y + 34, 0xa89a88); } if (p.lost && b.t - p.lost < 1) scr.mid('You lose your place. Try that line again.', scr.w / 2, y - 14, 0xffffff, { edge: 0x241a30 }); scr.mid('Turn the page as the ring closes', scr.w / 2, scr.h * 0.62 + 22, 0xffffff, { edge: 0x241a30 }); },
  },
  hours: {
    tune: 'hours', spots: [[6.4, 2.8], [4.1, 4.2], [8.9, 4.8]],
    look: (b, c) => c.kind === 'hours' ? { hour: b.mem.n ?? 1, dark: b.mem.dark ? 1 : 0 } : null,
    *turn(b, c) {
      if (c.kind !== 'hours') return; const M = b.mem, f = c.hp / c.max; M.k = (M.k ?? 0) + 1;
      if (c.lastShush !== undefined && c.lastShush !== M.sh) { M.sh = c.lastShush; M.n = 0; b.say('It has lost count!'); b.word('…one?', c, 0xb0c0ff, 2); yield* wait(0.7); }
      if (f < 0.25 && !M.gribble) { M.gribble = 1; yield* b.talkOver('gribble| Excuse me.\nhours.angry| WHO SAID THAT?\ngribble| I\'m under the bed. You are ON the bed. I\'d like you to think about your [ankles].'); const n = round(c.max * 0.1); b.shake = 1; b.g.audio.sfx('rumble'); b.sting(c, n, 0xc0f0d0, 2); c.clock += 2; yield* wait(0.8); if (c.hp <= 0) return null; }
      if (f < 0.45 && !M.minis) { M.minis = 1; yield* b.talkOver('hours.angry| ONE! TWO! GET UP. IT IS YOU.'); for (const i of [1, 2]) { const w = foe('hour' + i, 50 + i, 0); b.stand(w, BOSS.hours.spots[i], Math.PI / 2); w.clock = 4 + i; w.z = 3; b.foes.push(w); b.job(tween(0.3, k => { w.z = 3 * (1 - k); })); } b.g.audio.sfx('dong'); yield* wait(0.5); return null; }
      if (f < 0.7 && !M.dark && M.k >= (M.lit ?? 0)) { M.dark = 1; b.g.audio.sfx('puff'); b.say('Lights out'); yield* tween(0.5, k => { M.shade = k; }); if (!M.told) { M.told = 1; yield* b.talkOver('dot| It does a [rhythm]! Listen, and then do it back!'); } M.k = 1; }
      if (M.dark && M.k % 2) { yield* echo(b, c); return null; }
      M.n = min(7, (M.n ?? 0) + 1); yield* peal(b, c, M.n); return null;
    },
    gloom(b, scr) {
      if (b.mem.shade && !b.foes.some(q => q.kind === 'hours' && q.hp > 0)) b.mem.shade = max(0, b.mem.shade - 0.03); const k = b.mem.shade ?? 0; if (k <= 0) return; const L = []; for (const c of b.all) { if (c.gone || c.hp <= 0) continue; const [X, Y] = scr.at(c.x, c.y, c.z + 0.7); L.push([X, Y, c.kind ? 30 : c.who === 'tilda' ? 120 : b.g.s.gear[c.who]?.includes('nightlight') ? 92 : 48]); } scr.night(L, k * 0.9);
      const c = b.foes.find(q => q.kind === 'hours' && q.hp > 0); if (c) for (const s of [-1, 1]) { const [X, Y] = scr.at(c.x + s * 0.17, c.y + 0.5 - s * 0.17, c.z + 1.55); scr.disc(X, Y, 3, 0xffe060, k); scr.dot(X, Y, 0x241a30, k); }
      const E = b.mem.pips; if (E) { const w = E.T * 90 + 20, x = scr.w / 2 - w / 2, y = scr.h * 0.26; scr.card(x - 6, y - 12, w + 12, 26, { c: 0x2a2448, top: 0xffd060 }); for (const [i, u] of E.R.entries()) { const on = b.clock > E.t0 + u && b.clock < E.t0 + E.T + 0.3; scr.disc(x + 10 + u * 90, y + 2, on && b.clock < E.t0 + u + 0.16 ? 7 : 4, E.cs ? [0xffd060, 0x5a5488, 0xa8e0c8, 0xffe88a][E.cs[i].q === undefined ? 0 : E.cs[i].q + 1] : on ? 0xffd060 : 0x5a5488); } if (E.cs) { const p = (b.clock - E.t1); if (p > -0.4 && p < E.T + 0.3) scr.rect(x + 9 + p * 90, y - 7, 2, 18, 0xffffff); } }
    },
  },
  terms: {
    tune: 'boss2', spots: [[6.4, 2.9]],
    look: b => ({ agreed: b.mem.yes ? 1 : 0 }),
    *intro(b) { const a = yield* b.talkOver('terms| Before we begin, please confirm that you have read and understood the following four hundred pages.', ['Yes, obviously', 'No', 'Actually read them']), c = b.foes[0]; if (a === 0) { b.mem.yes = 1; c.on.brave = 3; yield* b.talkOver('terms.happy| Splendid. Clause one: you lose.'); } else if (a === 1) yield* b.talkOver('terms| Then you may not proceed. Proceeding constitutes acceptance. You are proceeding.'); else { c.on.ear = 9; c.on.soggy = 9; yield* b.talkOver('| Wren sits down and reads them. All of them. It takes until Thursday.\nwren.smug| Page three hundred and six. You\'ve spelled "indemnity" with two Ms. That\'s a loophole.\nterms.sad| Nobody has ever… oh no.'); } },
    *turn(b, c) { if (c.turn % 4 !== 3) return; const n = floor(random() * 3); yield* b.talkOver(['terms| Clause nineteen: ink is payable in advance.', 'terms| Clause forty: the other party shall be Slow.', 'terms| Clause seven: we reserve the right to feel better.'][n]); if (n === 0) b.g.s.ink = max(0, b.g.s.ink - 8); if (n === 1) for (const q of b.alive(0)) b.lay(q, 'slow', 3); if (n === 2) b.heal(c, round(c.max * 0.05)); },
  },
};
void inkMax; void all;
/** Strike the hour: n strokes, shared out between whoever is standing. */
function* peal(b, c, n) {
  const L = b.alive(0), gap = n > 4 ? 0.42 : 0.5, lead = 1.0; b.say(`It strikes ${['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'][n]}`); b.win = windows(b.g.s, max(...L.map(q => q.st.ease)) * 0.6); for (const q of L) if (q.pn !== 'block') b.pose(q, 'block');
  const who = Array.from({ length: n }, (_, i) => L[(i + floor(random() * 1.5)) % L.length]), cs = who.map((d, i) => b.cue(lead + i * gap, b.spotOf(d)));
  b.job((function* () { for (let i = 0; i < n; i++) { yield* until(() => b.clock > cs[i].t - 0.46); b.g.audio.sfx('dong', 0.8); b.job(b.shot('note', { ...c, z: c.z + 0.6 }, who[i], 0.46, 1.2)); c.act = 1; b.job(tween(0.2, k => { c.act = 1 - k; })); } })());
  for (let i = 0; i < n; i++) { yield* b.moment(cs[i]); const d = who[i]; if (d.hp <= 0) continue; b.judge(cs[i].q, d, 1); b.hit(c, d, 0.42, cs[i].q); if (cs[i].q === 2) b.pose(d, 'block'); }
  yield* wait(0.35); for (const q of b.alive(0)) if (!q.guard) b.pose(q, 'idle', 'ok');
}
const RHYTHM = [[0, 0.6, 1.2], [0, 0.35, 1.05], [0, 0.6, 0.95, 1.3], [0, 0.35, 0.7, 1.4], [0, 0.7, 1.05, 1.75], [0, 0.35, 1.05, 1.4, 1.75]];
/** In the dark: it taps something out, and you do it back. */
function* echo(b, c) {
  const M = b.mem, r = RHYTHM[min(RHYTHM.length - 1, floor(random() * 2) + min(4, (M.ech = (M.ech ?? -1) + 1)))], T = r[r.length - 1], L = b.alive(0), t0 = b.clock + 0.7; b.say('Listen…'); M.pips = { R: r, T, t0 }; b.win = windows(b.g.s, 0.35 + max(...L.map(q => q.st.ease)) * 0.6); for (const q of L) if (q.pn !== 'block') b.pose(q, 'block');
  for (const u of r) { yield* until(() => b.clock >= t0 + u); b.g.audio.sfx('dong'); c.act = 1; b.job(tween(0.2, k => { c.act = 1 - k; })); b.word('Bong', c, 0xffd060, 2); }
  yield* wait(0.5); b.say('Now you'); const t1 = b.clock + 0.85, cs = r.map((u, i) => b.cue(t1 + u - b.clock, () => [b.scr.w / 2, b.scr.h * 0.36], { hide: i > 0 })); M.pips = { R: r, T, t0: t1, t1, cs }; let tot = 0;
  for (let i = 0; i < cs.length; i++) { yield* b.moment(cs[i]); const d = L[i % L.length], q = cs[i].q; tot += q; if (q) b.g.audio.sfx('chime'); if (d.hp <= 0) continue; b.judge(q, d, 1); b.hit(c, d, 0.8, q); if (q === 2) b.pose(d, 'block'); }
  yield* wait(0.3); M.pips = null; if (cs.every(q => q.q)) { b.say(tot >= cs.length * 2 - 1 ? 'Perfect. The lamp comes back on!' : 'Got it. The lamp comes back on!'); b.g.audio.sfx('raise'); M.dark = 0; M.k = 0; M.lit = 3; c.clock += 3; b.burst(c, 0xffe8a0, 14); yield* tween(0.4, k => { M.shade = 1 - k; }); } for (const q of b.alive(0)) if (!q.guard) b.pose(q, 'idle', 'ok');
}

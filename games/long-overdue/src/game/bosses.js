// What each boss does that nobody else does.
import { foe, inkMax } from './rules.js';
import { wait, tween, until } from '../core/co.js';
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
  terms: {
    tune: 'boss2', spots: [[6.4, 2.9]],
    look: b => ({ agreed: b.mem.yes ? 1 : 0 }),
    *intro(b) { const a = yield* b.talkOver('terms| Before we begin, please confirm that you have read and understood the following four hundred pages.', ['Yes, obviously', 'No', 'Actually read them']), c = b.foes[0]; if (a === 0) { b.mem.yes = 1; c.on.brave = 3; yield* b.talkOver('terms.happy| Splendid. Clause one: you lose.'); } else if (a === 1) yield* b.talkOver('terms| Then you may not proceed. Proceeding constitutes acceptance. You are proceeding.'); else { c.on.ear = 9; c.on.soggy = 9; yield* b.talkOver('| Wren sits down and reads them. All of them. It takes until Thursday.\nwren.smug| Page three hundred and six. You\'ve spelled "indemnity" with two Ms. That\'s a loophole.\nterms.sad| Nobody has ever… oh no.'); } },
    *turn(b, c) { if (c.turn % 4 !== 3) return; const n = floor(random() * 3); yield* b.talkOver(['terms| Clause nineteen: ink is payable in advance.', 'terms| Clause forty: the other party shall be Slow.', 'terms| Clause seven: we reserve the right to feel better.'][n]); if (n === 0) b.g.s.ink = max(0, b.g.s.ink - 8); if (n === 1) for (const q of b.alive(0)) b.lay(q, 'slow', 3); if (n === 2) b.heal(c, round(c.max * 0.05)); },
  },
};
void inkMax;

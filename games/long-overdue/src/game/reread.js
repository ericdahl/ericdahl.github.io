// The lectern in the stacks: read an old fight again, harder, for ribbons.
import { FOE } from './data.js';
import { healAll } from './rules.js';
/** Fights that can be had again: who, where, when, and what they say about it. */
export const AGAIN = [
  { id: 'souffle', kinds: ['souffle'], arena: 'kitchen', when: f => f.b1, say: 'souffle.angry| AGAIN? I HAVE BEEN IN THE OVEN. I HAVE [PRACTISED].' },
  { id: 'butler', kinds: ['butler'], arena: 'hall', when: f => f.b2, say: 'butler.smug| Good evening. I have ironed the drawing room. Shall we say the same as last time, but worse?' },
  { id: 'kraken', kinds: ['kraken', 'tentacle', 'tentacle'], arena: 'trench', when: f => f.b3, say: 'kraken.happy| Oh! For FUN? I\'ve never done it for fun! I\'ll go and get the others!' },
  { id: 'dragon', kinds: ['dragon'], arena: 'roof', when: f => f.b4, say: 'dragon.happy| [From the beginning. Mind my wing. I shall not mind yours.]' },
  { id: 'hours', kinds: ['hours'], arena: 'night', when: f => f.b6, say: 'hours| WE ARE UP PAST OUR BEDTIME. [SHE SAID WE COULD].' },
  { id: 'redpen', kinds: ['redpen'], arena: 'closed', when: f => f.pen, say: 'redpen.angry| See me. AGAIN. I have found more things wrong with you.' },
  { id: 'abridger', kinds: ['abridger'], arena: 'closed', when: f => f.end, say: 'abridger| I have a meeting at four. I should like to be [thorough] about this.' },
  { id: 'volume', kinds: ['volume'], arena: 'finale', when: f => f.end, say: 'volume.happy| OH, IS IT MY TURN? I DO ALL THE [VOICES].' },
  { id: 'terms', kinds: ['terms'], arena: 'closed', when: f => f.terms, say: 'terms| We have [updated] our terms. They are now longer.' },
];
export const ribbonsOf = f => AGAIN.reduce((n, q) => n + (f['re:' + q.id] ?? 0), 0);
/** Ribbons for a fight: one for winning, one if nobody fell, one for good time-keeping. */
export const marks = b => 1 + (b.team.every(c => c.hp > 0) && !b.fell ? 1 : 0) + (b.tally[2] + b.tally[1] > 0 && b.tally[2] >= (b.tally[0] + b.tally[1] + b.tally[2]) * 0.5 ? 1 : 0);
const PRIZE = [[3, 'bracelet', 1], [8, 'sonnet', 5], [14, 'gown', 1], [21, 'inkhorn', 1]];
export function* lectern(w, s) {
  const f = s.flags, L = AGAIN.filter(q => q.when(f)); if (!L.length) { yield* w.talk('| A reading desk, with a big empty book on it. The label says [WHAT HAPPENED, IN CASE YOU MISSED IT].'); return; }
  const n = ribbonsOf(f); let top = 0; if (!f.lectern) { w.flag('lectern'); yield* w.talk('| The big book on the desk has started writing itself. It is about you.\nnibs| if you read a bit again it happens again only more so\nwren| "[Three ribbons] a chapter: one for winning, one if nobody falls down, one for good time-keeping." It\'s even got rules.'.replace('nibs|', w.g.s.team.includes('nibs') && w.find('nibs') ? 'nibs|' : '|')); }
  while (true) {
    const page = L.slice(top, top + 4), more = L.length > 4, list = page.map(q => `${FOE[q.id].name}  ${'*'.repeat(f['re:' + q.id] ?? 0) || '-'}`); const a = yield* w.ask(`| [What Happened]. ${n} of ${AGAIN.length * 3} ribbons. Read which part again?`, [...list, ...(more ? ['Turn over'] : []), 'Close the book']);
    if (more && a === page.length) { top = top + 4 >= L.length ? 0 : top + 4; continue; } if (a >= page.length) return;
    const q = page[a], up = Math.max(2, s.lv - FOE[q.id].lv + 2), keep = { bold: f.krakenBold }; healAll(s); let got = 0; const r = yield* w.fight(q.kinds, { arena: q.arena, up, noflee: 1, again: 0, reread: 1, intro: function* (b) { yield* b.talkOver(q.say); }, ended: b => { got = marks(b); } }); f.krakenBold = keep.bold; if (r !== 'win') return;
    const was = f['re:' + q.id] ?? 0, before = ribbonsOf(f); if (got > was) f['re:' + q.id] = got; yield* w.talk(`| ${got === 3 ? 'Three ribbons! There is nothing to add in the margin.' : got === 2 ? 'Two ribbons.' : 'One ribbon.'}${got > was ? '' : ' (No better than last time, but no worse.)'}`); const now = ribbonsOf(f); for (const [at, id, k] of PRIZE) if (before < at && now >= at) { yield* w.talk(`| ${at} ribbons. Something slides out from between the pages.`); yield* w.gift(id, k); } return;
  }
}

// The numbers: people, what they can do, what they carry, and what they meet.
export type HeroId = 'teal' | 'hild' | 'oru' | 'ambrose';
export type El = 'plain' | 'water' | 'ember' | 'star' | 'wind' | 'still';
export type Status = 'burn' | 'cut' | 'soft' | 'might' | 'stout' | 'mirror' | 'held' | 'mend';
export type Target = 'foe' | 'foes' | 'ally' | 'allies' | 'self' | 'rand' | 'fallen';
export interface Act {
  id: string; name: string; txt: string; el: El; kind: 'hit' | 'magic' | 'heal' | 'aid'; tgt: Target; pw: number;
  cost?: number; lv?: number; n?: number; /** time to recover, 100 is ordinary */ rest?: number; push?: number; pull?: number; st?: [Status, number]; fx: string; breath?: number; /** what it throws into the river of turns */ cast?: DriftId[]; rewind?: boolean; cure?: boolean; raise?: number; with?: HeroId;
}
const A = (id: string, name: string, el: El, kind: Act['kind'], tgt: Target, pw: number, fx: string, txt: string, o: Partial<Act> = {}): Act => ({ id, name, el, kind, tgt, pw, fx, txt, ...o });

export const STRIKE: Record<HeroId, Act> = {
  teal: A('strike', 'Strike', 'plain', 'hit', 'foe', 1, 'pole', 'A swing of the ferry pole.', { breath: 2 }),
  hild: A('strike', 'Strike', 'plain', 'hit', 'foe', 1.15, 'hammer', 'The hammer. Slow to lift, slow to forget.', { breath: 2, rest: 110 }),
  oru: A('strike', 'Strike', 'plain', 'hit', 'foe', 0.92, 'sling', 'A stone from the sling.', { breath: 2, rest: 90 }),
  ambrose: A('strike', 'Strike', 'plain', 'hit', 'foe', 0.9, 'satchel', 'The satchel, swung with regret.', { breath: 3 }),
};
export const BRACE = A('brace', 'Brace', 'plain', 'aid', 'self', 0, 'brace', 'Halve what hits you until your next turn, and get some breath back.', { st: ['stout', 1], breath: 5, rest: 70 });

export const SKILLS: Record<HeroId, Act[]> = {
  teal: [
    A('eddy', 'Eddy', 'water', 'magic', 'foe', 1.05, 'eddy', 'Water. Pushes one foe back upstream, so it acts later.', { cost: 3, lv: 1, push: 42 }),
    A('slack', 'Slack Water', 'water', 'heal', 'ally', 1.5, 'heal', 'Calm water. Heals one of you.', { cost: 4, lv: 2 }),
    A('quick', 'Quick Water', 'water', 'aid', 'ally', 0, 'haste', 'Sends a friend downstream: their turn comes much sooner.', { cost: 5, lv: 5, pull: 80, rest: 60 }),
    A('cross', 'Crosscurrent', 'water', 'magic', 'foes', 0.85, 'wave', 'Water on every foe.', { cost: 7, lv: 7, push: 10 }),
    A('second', 'Second Thought', 'water', 'aid', 'allies', 0, 'rewind', 'Turns the hurt back: everybody is as they were at your last turn, if that was better.', { cost: 11, lv: 10, rewind: true }),
    A('spring', 'Spring Tide', 'water', 'magic', 'foes', 1.7, 'tide', 'All the water there is.', { cost: 18, lv: 13, push: 20 }),
  ],
  hild: [
    A('hot', 'Strike Hot', 'ember', 'hit', 'foe', 1.7, 'forge', 'Ember. One heavy blow.', { cost: 4, lv: 1, st: ['burn', 3] }),
    A('stand', 'Stand Fast', 'plain', 'aid', 'allies', 0, 'guard', 'Everybody takes half until they next act.', { cost: 5, lv: 4, st: ['stout', 1] }),
    A('toll', 'Toll', 'plain', 'hit', 'foes', 0.6, 'toll', 'One stroke of the bell. Pushes every foe upstream.', { cost: 7, lv: 6, push: 30 }),
    A('temper', 'Temper', 'ember', 'aid', 'ally', 0, 'might', 'Puts an edge on a friend: they hit a third harder.', { cost: 5, lv: 8, st: ['might', 3], rest: 70 }),
    A('pour', 'Molten Pour', 'ember', 'magic', 'foes', 1.5, 'pour', 'Ember on every foe, and it keeps burning.', { cost: 9, lv: 11, st: ['burn', 3] }),
    A('maud', 'Great Maud', 'ember', 'hit', 'foe', 3.6, 'maud', 'The biggest bell in the valley, from above.', { cost: 17, lv: 13, rest: 130 }),
  ],
  oru: [
    A('skip', 'Skipping Stone', 'star', 'hit', 'rand', 0.62, 'skip', 'Star. Three hits, wherever they land.', { cost: 3, lv: 1, n: 3 }),
    A('count', 'Count the Stars', 'star', 'aid', 'allies', 0, 'stars', 'A quiet moment. Everybody gets breath back.', { cost: 0, lv: 1, breath: 6, rest: 90 }),
    A('low', 'Low Star', 'star', 'magic', 'foe', 1.35, 'star', 'Star. One foe is hurt, and its guard goes soft.', { cost: 5, lv: 6, st: ['soft', 3] }),
    A('night', 'Shortest Night', 'star', 'aid', 'allies', 0, 'haste', 'Everybody’s turn comes sooner.', { cost: 9, lv: 9, pull: 45, rest: 80 }),
    A('nine', 'Nine Stones', 'star', 'magic', 'foes', 1.35, 'nine', 'Star on every foe.', { cost: 10, lv: 12 }),
    A('solstice', 'Solstice', 'star', 'magic', 'foe', 3.2, 'solstice', 'The longest day of the year, all at once.', { cost: 17, lv: 13 }),
  ],
  ambrose: [
    A('first', 'First Post', 'wind', 'magic', 'foe', 1, 'letter', 'Wind. Quick: you act again sooner.', { cost: 3, lv: 1, rest: 60 }),
    A('kind', 'A Kind Word', 'wind', 'heal', 'allies', 0.95, 'heal', 'Heals everybody a little.', { cost: 6, lv: 1 }),
    A('sender', 'Return to Sender', 'wind', 'aid', 'ally', 0, 'mirror', 'The next blow on a friend goes back where it came from.', { cost: 5, lv: 9, st: ['mirror', 3], rest: 70 }),
    A('smell', 'Signed For', 'wind', 'aid', 'fallen', 0, 'raise', 'Gets somebody back on their feet.', { cost: 8, lv: 10, raise: 0.5 }),
    A('cuts', 'Paper Cuts', 'wind', 'magic', 'foes', 1.05, 'paper', 'Wind on every foe, and it stings after.', { cost: 8, lv: 12, st: ['cut', 3] }),
    A('must', 'It Must Arrive', 'wind', 'magic', 'foes', 2, 'storm', 'Three hundred years of post, delivered.', { cost: 18, lv: 13 }),
  ],
};
/** Two people with nobody between them on the river can act as one. */
export const JOINED: Record<string, Act> = {
  'hild+teal': A('steam', 'Head of Steam', 'ember', 'magic', 'foes', 1.5, 'steam', 'Hild’s fire and Teal’s water. Hits everything, softens every guard.', { cost: 5, st: ['soft', 3] }),
  'oru+teal': A('tidetable', 'Tide Table', 'star', 'magic', 'foes', 1.15, 'tidetable', 'Oru knows when. Teal knows how. Hurts every foe and pushes it far upstream.', { cost: 5, push: 60 }),
  'ambrose+teal': A('bottle', 'Message in a Bottle', 'water', 'heal', 'allies', 2, 'bottle', 'Heals everybody well, and cures what ails them.', { cost: 6, cure: true }),
  'hild+oru': A('iron', 'Falling Iron', 'star', 'hit', 'foe', 3.1, 'iron', 'Oru throws it up. Hild sends it down. One foe.', { cost: 6 }),
  'ambrose+hild': A('lanterns', 'Paper Lanterns', 'wind', 'magic', 'foes', 1.5, 'lanterns', 'Burning post. Wind on every foe, and it keeps burning.', { cost: 6, st: ['burn', 3] }),
  'ambrose+oru': A('starpost', 'Star Post', 'star', 'magic', 'rand', 0.7, 'starpost', 'Six stars, addressed to nobody in particular.', { cost: 6, n: 6 }),
};
export const WHOLE = A('river', 'The Whole River', 'water', 'magic', 'foes', 4.2, 'river', 'All four of you, every age at once. Once in a battle.', { cost: 0 });
export const joinedKey = (a: string, b: string) => [a, b].sort().join('+');

// ---- growing ---------------------------------------------------------------
const G: Record<HeroId, number[]> = { // hp, breath, pow, wit, grd, spd: base then per level
  teal: [46, 9.5, 14, 2.1, 10, 2.3, 9, 2.2, 6, 1.55, 11],
  hild: [62, 12.5, 10, 1.6, 13, 2.8, 7, 1.9, 8, 1.95, 8.6],
  oru: [38, 8.2, 16, 2.4, 9, 2.1, 11, 2.6, 5, 1.4, 13],
  ambrose: [42, 8.8, 18, 2.7, 8, 1.9, 11, 2.5, 6, 1.5, 10.4],
};
export interface Stats { hp: number; br: number; pow: number; wit: number; grd: number; spd: number }
export interface Gear { id: string; name: string; who?: HeroId; slot: 'tool' | 'coat' | 'charm'; pow?: number; wit?: number; grd?: number; spd?: number; hp?: number; br?: number; price: number; tier: number; txt?: string; perk?: string }
const tool = (who: HeroId, tier: number, name: string, pow: number, wit: number, price: number, txt = ''): Gear => ({ id: `${who}-t${tier}`, name, who, slot: 'tool', pow, wit, price, tier, txt });
const coat = (tier: number, name: string, grd: number, hp: number, price: number): Gear => ({ id: `coat${tier}`, name, slot: 'coat', grd, hp, price, tier });
export const GEAR: Record<string, Gear> = Object.fromEntries([
  tool('teal', 0, 'Marl’s spare pole', 2, 1, 0), tool('teal', 1, 'Ash quant', 6, 3, 60), tool('teal', 2, 'Reed-bound pole', 11, 6, 160), tool('teal', 3, 'Steel-shod quant', 18, 9, 380), tool('teal', 4, 'The Long Oar', 27, 16, 900, 'It has been in the water a very long time.'),
  tool('hild', 0, 'Bench hammer', 3, 0, 0), tool('hild', 1, 'Founder’s maul', 8, 1, 70), tool('hild', 2, 'Stone-headed maul', 14, 2, 180), tool('hild', 3, 'Mill sledge', 22, 3, 420), tool('hild', 4, 'Granddaughter', 33, 6, 950, 'Made by Hild’s great-great-many-greats granddaughter.'),
  tool('oru', 0, 'Reed sling', 2, 2, 0), tool('oru', 1, 'Plaited sling', 5, 5, 60), tool('oru', 2, 'Star-knot sling', 9, 10, 160), tool('oru', 3, 'India-rubber sling', 15, 15, 380), tool('oru', 4, 'Tally of All Days', 22, 25, 900, 'Every day so far, in knots.'),
  tool('ambrose', 0, 'Post-worn satchel', 2, 2, 0), tool('ambrose', 1, 'Second-best satchel', 6, 6, 60), tool('ambrose', 2, 'Registered satchel', 9, 11, 160), tool('ambrose', 3, 'Postmaster’s bag', 13, 17, 380), tool('ambrose', 4, 'Dead Letter Office', 20, 27, 900, 'Still taking deliveries.'),
  coat(0, 'What you stand up in', 1, 0, 0), coat(1, 'Good wool coat', 5, 10, 50), coat(2, 'Eelskin jerkin', 10, 24, 150), coat(3, 'Oilskin', 17, 44, 360), coat(4, 'Weir-grey mantle', 26, 80, 880), tool('teal', 5, 'Rod, pole and perch', 34, 23, 0, 'Old Mudge’s. He says it knows the way to where they are.'), tool('hild', 5, 'Harbour bell-clapper', 41, 10, 1200), coat(5, 'Sailcloth and tar', 32, 110, 1100),
  { id: 'c-feather', name: 'Heron feather', slot: 'charm', spd: 1.6, price: 0, tier: 2, txt: 'Your turns come round faster.' },
  { id: 'c-bark', name: 'Willow bracelet', slot: 'charm', hp: 60, price: 0, tier: 2, txt: 'You can take more.' },
  { id: 'c-acorn', name: 'Oak acorn', slot: 'charm', grd: 12, price: 0, tier: 2, txt: 'Harder to hurt.' },
  { id: 'c-pip', name: 'Apple pip', slot: 'charm', br: 22, price: 0, tier: 2, txt: 'More breath.' },
  { id: 'c-bell', name: 'Handbell', slot: 'charm', pow: 9, wit: 9, price: 0, tier: 2, txt: 'You hit harder, one way and the other.' },
  { id: 'c-boat', name: 'Little reed boat', slot: 'charm', hp: 40, br: 12, spd: 0.8, price: 0, tier: 3, txt: 'Somebody small made this.' },
  { id: 'c-stamp', name: 'Unused stamp', slot: 'charm', br: 14, wit: 7, price: 0, tier: 2, txt: 'Good for one letter to anywhere.' },
  { id: 'c-loaf', name: 'The Everlasting Loaf', slot: 'charm', hp: 45, grd: 7, price: 0, tier: 2, txt: 'Two thousand years old. It has stopped being bread and started being an idea.' },
  { id: 'c-eel', name: 'Relic of Saint Eel', slot: 'charm', wit: 15, price: 0, tier: 2, txt: 'Somebody found it under a boulder and drew the wrong conclusion.' },
  { id: 'c-mint', name: 'The Last Mint', slot: 'charm', br: 30, price: 0, tier: 2, txt: 'You are saving it.' },
  { id: 'c-ladle', name: 'Ladle of Victory', slot: 'charm', pow: 14, price: 0, tier: 2, txt: 'Won, in single combat, from a soup.' },
  { id: 'c-salt', name: 'Salt crystal', slot: 'charm', spd: 1.3, br: 8, price: 0, tier: 2, txt: 'One sniff and you are Thursday.' },
  { id: 'c-scale', name: 'Scale of Old Gold', slot: 'charm', hp: 70, br: 16, spd: 0.8, price: 0, tier: 3, txt: 'He left it in your hand. It might have been on purpose.' },
  { id: 'c-whisker', name: 'Cat’s whisker', slot: 'charm', spd: 2, price: 0, tier: 3, txt: 'You always know exactly when to move.' },
  { id: 'c-chalk', name: 'Stub of chalk', slot: 'charm', wit: 11, br: 10, price: 0, tier: 3, txt: 'Kit’s. The first one he wore out.' },
  { id: 'c-cork', name: 'Cork float', slot: 'charm', hp: 110, price: 0, tier: 3, txt: 'You will not go under.' },
  { id: 'c-tide', name: 'Something somebody lost', slot: 'charm', hp: 50, br: 14, pow: 8, wit: 8, grd: 6, price: 0, tier: 3, txt: 'You cannot tell what it was. It is glad to be wanted.' },
  { id: 'c-lens', name: 'Juno’s lens', slot: 'charm', pow: 7, spd: 1, price: 0, tier: 3, txt: 'Everything a little sharper.' },
].map((g) => [g.id, g as Gear]));
export interface Worn { tool: string; coat: string; charm?: string }
export function stats(id: HeroId, lv: number, w: Worn): Stats {
  const g = G[id], L = lv - 1, s: Stats = { hp: g[0]! + g[1]! * L, br: g[2]! + g[3]! * L, pow: g[4]! + g[5]! * L, wit: g[6]! + g[7]! * L, grd: g[8]! + g[9]! * L, spd: g[10]! };
  for (const k of [w.tool, w.coat, w.charm]) { const q = k ? GEAR[k] : undefined; if (!q) continue; s.hp += q.hp ?? 0; s.br += q.br ?? 0; s.pow += q.pow ?? 0; s.wit += q.wit ?? 0; s.grd += q.grd ?? 0; s.spd += q.spd ?? 0; }
  s.hp = Math.round(s.hp); s.br = Math.round(s.br); s.pow = Math.round(s.pow); s.wit = Math.round(s.wit); s.grd = Math.round(s.grd);
  return s;
}
export const xpFor = (lv: number) => Math.round(16 * lv + 4.6 * lv * lv);
export const known = (id: HeroId, lv: number) => SKILLS[id].filter((s) => (s.lv ?? 1) <= lv);

/** Things that come down the river of turns. Whoever lands next after one gets it, friend or foe. */
export type DriftId = 'cider' | 'lantern' | 'bottle' | 'weed' | 'log';
export const DRIFTS: Record<DriftId, { name: string; txt: string; good: boolean; often: number }> = {
  cider: { name: 'Cider', txt: 'A barrel of cider. Heals a good quarter.', good: true, often: 3 },
  lantern: { name: 'Lantern', txt: 'A lantern, still lit. The next blow is a third harder.', good: true, often: 3 },
  bottle: { name: 'Bottle', txt: 'A letter in a bottle. Ten breath for a friend. Foes take it badly, and drop their guard.', good: true, often: 3 },
  weed: { name: 'Weed', txt: 'A great wet armful of weed. Guard down.', good: false, often: 2 },
  log: { name: 'Log', txt: 'A log. Whoever meets it is knocked back upstream.', good: false, often: 3 },
};
/** Throwing something at somebody. */
export interface Throw { n: number; el: El; st?: [Status, number]; push?: number }
export interface Item { id: string; name: string; txt: string; price: number; tgt: Target; heal?: number; breath?: number; raise?: number; cure?: boolean; key?: boolean; field?: boolean; hurl?: Throw; might?: boolean }
const I = (id: string, name: string, txt: string, price: number, tgt: Target, o: Partial<Item> = {}): Item => ({ id, name, txt, price, tgt, field: true, ...o });
export const ITEMS: Record<string, Item> = Object.fromEntries([
  I('bread', 'Bread and dripping', 'Heals 60.', 8, 'ally', { heal: 60 }), I('pie', 'Eel pie', 'Heals 180.', 26, 'ally', { heal: 180 }), I('apple', 'Osselby apple', 'Heals 140 and gives 6 breath.', 30, 'ally', { heal: 140, breath: 6 }),
  I('broth', 'Pot of broth', 'Heals everybody 120.', 60, 'allies', { heal: 120 }), I('mint', 'Peppermints', 'Gives 15 breath.', 24, 'ally', { breath: 15 }),
  I('salts', 'Smelling salts', 'Gets somebody back on their feet.', 32, 'fallen', { raise: 0.5 }), I('tonic', 'Willow tonic', 'Cures and heals 100.', 28, 'ally', { heal: 100, cure: true }),
  I('letterq', 'Ambrose’s letter', 'From the postman at Osselby, to you, three hundred years from now.', 0, 'self', { key: true }),
  I('keystone', 'Keystone', 'A wedge of stone the size of a loaf and the weight of a pig.', 0, 'self', { key: true }),
  I('song', 'Ibb’s song', 'Written down at last, in Brother Lammas’s good black ink.', 0, 'self', { key: true }),
  I('glass', 'Cold lamp glass', 'From a street lamp that has not been lit in three hundred years.', 0, 'self', { key: true }),
  I('knot', 'Tam’s knot', 'How the Reed people untie a net without cutting it.', 0, 'self', { key: true }),
  I('charterq', 'The hands’ list', 'Two hundred and eleven names. Nan has gone over each one in ink.', 0, 'self', { key: true }),
  I('pips', 'Bag of apple pips', 'From the great tree in Stumpfield.', 0, 'self', { key: true }),
  I('fish', 'Fried fish', 'Heals 90. Caught by you.', 6, 'ally', { heal: 90 }),
  // what the hollow under the boulder gives back
  I('biscuit', 'Ship’s biscuit', 'It was bread. Heals 130.', 14, 'ally', { heal: 130 }), I('brick', 'Bread, once', 'Throw it. It used to have dripping on.', 20, 'foe', { hurl: { n: 150, el: 'plain', push: 30 } }),
  I('oldpie', 'Well-kept pie', 'Three hundred years in a cool dry place. Heals 320.', 40, 'ally', { heal: 320 }), I('wrongpie', 'Pie with a past', 'Do not open it near anybody you like. Hurts every foe, and drops their guard.', 40, 'foes', { hurl: { n: 95, el: 'wind', st: ['soft', 3] } }),
  I('cider', 'Osselby cider', 'It was an apple. Heals 240 and gives 10 breath.', 40, 'ally', { heal: 240, breath: 10 }), I('oldcider', 'Old Osselby', 'Heals everybody 220.', 70, 'allies', { heal: 220 }), I('reserve', 'Osselby Reserve', 'Laid down by the Reed people, by accident. Heals everybody 400 and gives 20 breath.', 140, 'allies', { heal: 400, breath: 20 }),
  I('bigmint', 'One large peppermint', 'They have all become friends. Gives 40 breath.', 50, 'ally', { breath: 40 }), I('mintrock', 'Peppermint rock', 'Throw it. It says OSSEL all the way through.', 50, 'foe', { hurl: { n: 220, el: 'star' } }),
  I('aspic', 'Broth in aspic', 'You can stand a spoon in it. You can stand on it. Heals everybody 260.', 90, 'allies', { heal: 260 }), I('potthing', 'Something in a pot', 'It is warm. Nobody warmed it. Throw it at them, quickly.', 90, 'foes', { hurl: { n: 165, el: 'ember', st: ['burn', 3] } }),
  I('strongsalts', 'Stronger salts', 'Gets somebody right back on their feet, all the way.', 60, 'fallen', { raise: 1 }), I('fiercesalts', 'Furious salts', 'Gets somebody back on their feet, and angry with it.', 80, 'fallen', { raise: 1, might: true }),
  I('bitters', 'Pym’s Bitters', 'Cures, and heals 260.', 50, 'ally', { heal: 260, cure: true }), I('oldbitters', 'Ancient bitters', 'Cures everybody, and heals 180. It tastes of trees.', 90, 'allies', { heal: 180, cure: true }),
  I('abc', 'Brother Lammas’s letters', 'One page, twenty-six pictures. A is for abbot. Q gave him trouble.', 0, 'self', { key: true }),
  I('cord', 'A knotted cord', 'Reed, and very old. Somebody has been telling it something.', 0, 'self', { key: true }),
].map((i) => [i.id, i]));

// ---- what you meet ---------------------------------------------------------
export interface Move { name: string; pw: number; el?: El; kind?: 'hit' | 'magic' | 'heal' | 'aid'; tgt?: Target; st?: [Status, number]; push?: number; w?: number; wind?: number; n?: number; fx?: string; say?: string; below?: number; every?: number; cast?: DriftId[] }
export interface FoeDef { name: string; look: string; lv: number; hp: number; pow: number; wit: number; grd: number; spd: number; weak?: El; firm?: El; xp: number; coin: number; drop?: [string, number]; moves: Move[]; boss?: boolean; dim?: string; note?: string }
const F = (name: string, look: string, lv: number, k: { hp?: number; pow?: number; wit?: number; grd?: number; spd?: number; weak?: El; firm?: El; xp?: number; coin?: number; drop?: [string, number]; boss?: boolean; dim?: string; note?: string }, ...moves: Move[]): FoeDef => ({
  name, look, lv, hp: Math.round((26 + lv * 13 + lv * lv * 1.9) * (k.hp ?? 1)), pow: (9 + lv * 3.5 + lv * lv * 0.085) * (k.pow ?? 1), wit: (9 + lv * 3.5 + lv * lv * 0.085) * (k.wit ?? 1), grd: (4 + lv * 1.9) * (k.grd ?? 1), spd: 10 * (k.spd ?? 1), weak: k.weak, firm: k.firm,
  xp: Math.round((7 + lv * 5.4) * (k.xp ?? 1)), coin: Math.round((5 + lv * 3.2) * (k.coin ?? 1)), drop: k.drop, boss: k.boss, dim: k.dim, note: k.note, moves,
});
export const FOES: Record<string, FoeDef> = {
  breath: F('A Held Breath', 'breath', 1, { hp: 1.1, pow: 0.8, xp: 1.6, weak: 'water', note: 'Somebody from the town, stopped mid-step. It is not them doing this.' }, { name: 'Clutch', pw: 1 }, { name: 'Stare', pw: 0.5, kind: 'magic', el: 'still', st: ['held', 1], w: 0.4 }),
  rat: F('Tow-path rat', 'rat', 2, { hp: 0.7, spd: 1.35, weak: 'ember', drop: ['bread', 0.3] }, { name: 'Nip', pw: 0.85 }, { name: 'Gnaw', pw: 0.6, st: ['soft', 2], w: 0.4 }),
  crow: F('Beggar crow', 'crow', 2, { hp: 0.8, spd: 1.2, weak: 'star', coin: 1.8, drop: ['mint', 0.15] }, { name: 'Peck', pw: 1 }, { name: 'Rags and dust', pw: 0.6, kind: 'magic', el: 'wind', tgt: 'foes', w: 0.35 }),
  leech: F('Fen leech', 'leech', 3, { hp: 1.3, spd: 0.8, weak: 'ember', firm: 'water', drop: ['tonic', 0.2] }, { name: 'Latch', pw: 1.05, st: ['soft', 2] }, { name: 'Drink deep', pw: 1.3, wind: 60, w: 0.4 }),
  imp: F('Taper imp', 'imp', 3, { hp: 0.8, wit: 1.15, weak: 'water', firm: 'ember', drop: ['mint', 0.2] }, { name: 'Spit wax', pw: 0.9, kind: 'magic', el: 'ember' }, { name: 'Gutter', pw: 0.7, kind: 'magic', el: 'ember', tgt: 'foes', st: ['burn', 2], w: 0.4 }),
  bellrat: F('Bell rat', 'bellrat', 4, { hp: 0.95, spd: 1.2, weak: 'ember', drop: ['bread', 0.3] }, { name: 'Bite', pw: 0.95 }, { name: 'Clang', pw: 0.5, tgt: 'foes', push: 16, w: 0.4, fx: 'toll' }),
  novice: F('Hollow novice', 'novice', 4, { hp: 1.05, wit: 1.1, weak: 'star', firm: 'wind', coin: 1.3 }, { name: 'Cold candle', pw: 1, kind: 'magic', el: 'still' }, { name: 'Hush', pw: 0.4, kind: 'magic', el: 'still', st: ['held', 1], w: 0.35 }, { name: 'Murmur', pw: 1, kind: 'heal', tgt: 'ally', w: 0.25 }),
  boar: F('Moss boar', 'boar', 6, { hp: 1.35, pow: 1.1, spd: 0.85, weak: 'ember', firm: 'plain', drop: ['pie', 0.25] }, { name: 'Tusk', pw: 1 }, { name: 'Charge', pw: 1.7, wind: 70, w: 0.5 }),
  wisp: F('Marsh wisp', 'wisp', 6, { hp: 0.7, wit: 1, spd: 1.25, weak: 'wind', firm: 'ember', drop: ['mint', 0.25] }, { name: 'Lead astray', pw: 0.8, kind: 'magic', el: 'ember', push: 18 }, { name: 'Flare', pw: 0.75, kind: 'magic', el: 'ember', tgt: 'foes', w: 0.4 }),
  tick: F('Standing tick', 'tick', 7, { hp: 1.1, grd: 1.7, spd: 0.75, weak: 'water', firm: 'star' }, { name: 'Pincer', pw: 1.05 }, { name: 'Harden', pw: 0, kind: 'aid', tgt: 'self', st: ['stout', 1], w: 0.4 }),
  skipper: F('Mud skipper', 'skipper', 6, { hp: 1, spd: 1.15, weak: 'star', firm: 'water', drop: ['pie', 0.2] }, { name: 'Slap', pw: 0.95 }, { name: 'Belly-flop', pw: 0.7, kind: 'magic', el: 'water', tgt: 'foes', w: 0.4 }),
  moth: F('Ash moth', 'moth', 9, { hp: 0.75, wit: 0.95, spd: 1.35, weak: 'ember', drop: ['mint', 0.25] }, { name: 'Dust', pw: 0.7, kind: 'magic', el: 'wind', tgt: 'foes', st: ['soft', 2] }, { name: 'Flutter', pw: 0.9 }),
  stillman: F('Stopped man', 'stillman', 9, { hp: 1.3, pow: 1.08, spd: 0.75, weak: 'water', firm: 'wind', drop: ['salts', 0.15], note: 'There is a name sewn in the collar.' }, { name: 'Lurch', pw: 1.1 }, { name: 'Hold still', pw: 0.6, kind: 'magic', el: 'still', st: ['held', 1], w: 0.4 }),
  paper: F('Dead letter', 'paper', 10, { hp: 0.95, wit: 1.1, weak: 'ember', firm: 'wind', drop: ['mint', 0.2] }, { name: 'Final notice', pw: 1, kind: 'magic', el: 'wind', st: ['cut', 3] }, { name: 'Flurry', pw: 0.45, n: 3, tgt: 'rand', kind: 'magic', el: 'wind', w: 0.5 }),
  clocktick: F('Clock tick', 'clocktick', 11, { hp: 1.05, grd: 1.35, spd: 1.1, weak: 'star', drop: ['salts', 0.15] }, { name: 'Tick', pw: 0.95 }, { name: 'Tock', pw: 0.8, push: 34, w: 0.6 }),
  eel: F('Culvert eel', 'eel', 11, { hp: 1.15, wit: 1.1, weak: 'wind', firm: 'water', drop: ['pie', 0.4] }, { name: 'Coil', pw: 1.05 }, { name: 'Jolt', pw: 0.95, kind: 'magic', el: 'star', push: 20, w: 0.5 }),
  crab: F('Boiler crab', 'crab', 12, { hp: 1.2, grd: 1.5, spd: 0.85, weak: 'water', firm: 'ember', coin: 1.4 }, { name: 'Pinch', pw: 1.1 }, { name: 'Let off steam', pw: 0.85, kind: 'magic', el: 'ember', tgt: 'foes', wind: 50, st: ['burn', 2], w: 0.5 }),
  spider: F('Bobbin spider', 'spider', 12, { hp: 1, spd: 1.3, weak: 'ember', drop: ['tonic', 0.2] }, { name: 'Stitch', pw: 0.9, st: ['cut', 3] }, { name: 'Tie down', pw: 0.5, st: ['held', 1], w: 0.35 }),
  hound: F('Still hound', 'hound', 14, { hp: 1.1, spd: 1.4, weak: 'ember', firm: 'still' }, { name: 'Course', pw: 1 }, { name: 'Bay', pw: 0.3, kind: 'magic', el: 'still', tgt: 'foes', push: 24, w: 0.4 }),
  echo: F('Somebody like you', 'echo', 15, { hp: 1.15, wit: 1.1, spd: 1.1, weak: 'star', drop: ['broth', 0.2], note: 'It holds the pole exactly the way you do.' }, { name: 'Eddy', pw: 1.05, kind: 'magic', el: 'water', push: 30 }, { name: 'Slack Water', pw: 1.1, kind: 'heal', tgt: 'ally', w: 0.4 }, { name: 'Swing', pw: 1.1 }),
  gull: F('Harbour gull', 'gull', 14, { hp: 0.9, spd: 1.35, weak: 'star', firm: 'wind', coin: 1.2, drop: ['fish', 0.5] }, { name: 'Snatch', pw: 1.05 }, { name: 'Shriek', pw: 0.6, kind: 'magic', el: 'wind', tgt: 'foes', st: ['soft', 2], w: 0.5 }),
  urchin: F('Rolling urchin', 'urchin', 14, { hp: 1.05, grd: 1.6, spd: 0.85, weak: 'ember', firm: 'plain' }, { name: 'Roll', pw: 1.15, push: 18 }, { name: 'Bristle', pw: 0.5, n: 4, tgt: 'rand', st: ['cut', 2], w: 0.5 }),
  hermit: F('Lodger crab', 'hermit', 15, { hp: 1.25, grd: 1.4, spd: 0.9, weak: 'water', drop: ['broth', 0.2], note: 'It is living in somebody’s kettle.' }, { name: 'Nip', pw: 1.1 }, { name: 'Put the kettle on', pw: 0.9, kind: 'magic', el: 'ember', tgt: 'foes', wind: 50, w: 0.5, say: 'The kettle begins to sing…' }),
  lampfish: F('Lamp-fish', 'lampfish', 15, { hp: 0.95, wit: 1.08, spd: 1.05, weak: 'wind', firm: 'water', drop: ['mint', 0.3] }, { name: 'Dazzle', pw: 0.95, kind: 'magic', el: 'star', push: 12 }, { name: 'Lights out', pw: 0.7, kind: 'magic', el: 'still', st: ['held', 1], w: 0.35 }),
  prow: F('Somebody’s figurehead', 'prow', 16, { hp: 1.4, pow: 1.1, spd: 0.85, weak: 'ember', firm: 'water', drop: ['salts', 0.25], note: 'She came off a ship, in weather. She would like to know which.' }, { name: 'Ram', pw: 1.25, push: 24 }, { name: 'Broadside', pw: 0.85, tgt: 'foes', wind: 50, w: 0.5, cast: ['log'], say: 'She squares her shoulders…' }),
  soup: F('Soup', 'soup', 14, { hp: 2.2, pow: 1.05, wit: 1.1, grd: 0.7, spd: 1, weak: 'star', firm: 'ember', xp: 3, coin: 2, note: 'You left it. It has had time to think about that.' }, { name: 'Ladle', pw: 1.15 }, { name: 'Boil over', pw: 0.8, kind: 'magic', el: 'ember', tgt: 'foes', st: ['burn', 2], w: 0.6 }, { name: 'Simmer', pw: 1.4, kind: 'heal', tgt: 'self', below: 0.5, w: 0.4 }),
  // ---- the ones with names
  ringer: F('The Ringer', 'ringer', 6, { hp: 3.2, pow: 1, grd: 1.1, spd: 0.87, weak: 'star', firm: 'wind', xp: 7, coin: 7, boss: true, note: 'He has not put the rope down in eighty years. He would like to.' }, { name: 'Handstroke', pw: 1.1 }, { name: 'Backstroke', pw: 0.72, tgt: 'foes', push: 12, w: 0.7, fx: 'toll' }, { name: 'Great Maud', pw: 1.5, tgt: 'foes', wind: 90, every: 4, fx: 'maud', say: 'The Ringer hauls the rope down, hand over hand…' }),
  ninth: F('The Long Afternoon', 'sunstone', 9, { hp: 3.4, wit: 0.84, pow: 0.9, grd: 1.1, spd: 0.9, weak: 'water', firm: 'star', xp: 6.5, coin: 7, boss: true, note: 'It is so nearly evening. It has been so nearly evening for such a long time.' }, { name: 'Glare', pw: 1.1, kind: 'magic', el: 'ember' }, { name: 'Warm stone', pw: 0.8, kind: 'magic', el: 'ember', tgt: 'foes', st: ['burn', 2], w: 0.7 }, { name: 'Again', pw: 2.2, kind: 'heal', tgt: 'self', w: 0.5, below: 0.6, say: 'The shadows slide back. It is mid-afternoon again.' }, { name: 'Noon', pw: 1.6, kind: 'magic', el: 'star', tgt: 'foes', wind: 85, every: 4, fx: 'solstice', say: 'The light gathers itself…' }),
  nobody: F('Nobody At All', 'nobody', 12, { hp: 5.2, wit: 1.2, pow: 1.25, grd: 1.15, spd: 0.85, weak: 'ember', firm: 'still', xp: 6.5, coin: 7, boss: true, note: 'Everybody who waited to see what would happen.' }, { name: 'Lean on', pw: 1.25 }, { name: 'We are fine here', pw: 0.75, kind: 'magic', el: 'still', tgt: 'foes', st: ['held', 1], w: 0.5 }, { name: 'Gather in', pw: 1.8, kind: 'heal', tgt: 'self', w: 0.4, below: 0.5 }, { name: 'All stop', pw: 1.55, kind: 'magic', el: 'still', tgt: 'foes', wind: 90, every: 4, push: 20, say: 'Every face on it breathes in…' }),
  engine: F('Crake’s Engine', 'engine', 14, { hp: 5, wit: 1.08, pow: 1.15, grd: 1.35, spd: 0.95, weak: 'water', firm: 'ember', xp: 6.5, coin: 9, boss: true, note: 'Somebody has put a hat on it. It is Crake’s hat. It may be Crake.' }, { name: 'Piston', pw: 1.3, push: 20 }, { name: 'Scald', pw: 0.85, kind: 'magic', el: 'ember', tgt: 'foes', st: ['burn', 3], w: 0.7 }, { name: 'Stoke', pw: 0, kind: 'aid', tgt: 'self', st: ['might', 3], w: 0.4 }, { name: 'Full Steam', pw: 1.7, kind: 'magic', el: 'ember', tgt: 'foes', wind: 90, every: 4, fx: 'steam', say: 'The needle goes past the red, and keeps going…' }),
  keeper: F('The Weirkeeper', 'weirkeeper', 17, { hp: 4.8, pow: 1.2, wit: 1.14, grd: 1.2, spd: 1.12, weak: 'ember', firm: 'still', xp: 0, coin: 0, boss: true, note: 'He keeps the river. He has kept it a long time.' }, { name: 'Weir-staff', pw: 1.2 }, { name: 'Stay', pw: 0.7, kind: 'magic', el: 'still', st: ['held', 1], push: 20 }, { name: 'Close the gates', pw: 0.95, kind: 'magic', el: 'water', tgt: 'foes', w: 0.8 }, { name: 'As it was', pw: 2, kind: 'heal', tgt: 'self', w: 0.4, below: 0.5 }, { name: 'The Day Before', pw: 1.6, kind: 'magic', el: 'still', tgt: 'foes', wind: 85, every: 4, fx: 'rewind', say: 'He lifts the staff, and the light goes back to gold…' }),
  flood: F('Everything Held Back', 'flood', 18, { hp: 6.4, wit: 1.3, pow: 1.3, grd: 1.2, spd: 1.1, weak: 'star', firm: 'water', xp: 0, coin: 0, boss: true, note: 'Two thousand years of river, all of it owed.' }, { name: 'Break', pw: 1.3 }, { name: 'Spate', pw: 0.95, kind: 'magic', el: 'water', tgt: 'foes', push: 12, w: 0.9 }, { name: 'Undertow', pw: 0.9, kind: 'magic', el: 'water', push: 50, w: 0.6 }, { name: 'Two Thousand Years', pw: 1.75, kind: 'magic', el: 'water', tgt: 'foes', wind: 90, every: 4, fx: 'tide', say: 'The whole river stands up…' }),
  letgo: F('Everything Let Go', 'letgo', 17, { hp: 5.2, pow: 1.2, wit: 1.2, grd: 1.15, spd: 0.95, weak: 'wind', firm: 'plain', xp: 6, coin: 8, boss: true, note: 'Every single thing anybody ever dropped in the river. It is not angry. It only wants to be somebody’s.' }, { name: 'Left boot', pw: 1.25 }, { name: 'Odds and ends', pw: 0.55, n: 5, tgt: 'rand', w: 0.7, cast: ['log'] }, { name: 'Wash up', pw: 0.8, kind: 'magic', el: 'water', tgt: 'foes', w: 0.6, cast: ['weed', 'bottle'] }, { name: 'Pull itself together', pw: 1.6, kind: 'heal', tgt: 'self', w: 0.4, below: 0.5, cast: ['cider'] }, { name: 'Does Anybody Want This', pw: 1.65, tgt: 'foes', wind: 90, every: 4, fx: 'tide', cast: ['lantern'], say: 'It gathers up everything it has, and holds it out…' }),
};
export const GROUPS: Record<string, string[]> = {
  first: ['breath'], rats: ['rat', 'rat'], crows: ['crow', 'crow'], leeches: ['leech', 'leech'], imps: ['imp', 'imp'], rats2: ['bellrat', 'bellrat', 'rat'], novices: ['novice', 'bellrat'],
  boars: ['boar', 'boar'], wisps: ['wisp', 'wisp', 'wisp'], ticks: ['tick', 'tick'], skippers: ['skipper', 'skipper', 'skipper'], wisps2: ['wisp', 'tick', 'wisp'], ticks2: ['tick', 'boar'],
  stillfolk: ['stillman', 'stillman'], ashmoths: ['moth', 'moth', 'moth'], paper: ['paper', 'paper'], stillfolk2: ['stillman', 'stillman', 'moth'], clockticks: ['clocktick', 'clocktick'],
  eels: ['eel', 'eel'], crabs: ['crab', 'eel'], crabs2: ['crab', 'crab'], spiders: ['spider', 'spider', 'spider'], stillhounds: ['hound', 'hound', 'hound'], echoes: ['echo', 'hound'], echoes2: ['echo', 'echo'],
  gulls: ['gull', 'gull', 'gull'], urchins: ['urchin', 'urchin'], lodgers: ['hermit', 'urchin'], lampfish: ['lampfish', 'lampfish', 'lampfish'], prows: ['prow', 'gull'], prows2: ['prow', 'prow'], lodgers2: ['hermit', 'hermit', 'lampfish'], soup: ['soup'], letgo: ['letgo'],
  ringer: ['ringer'], ninth: ['ninth'], nobody: ['nobody'], engine: ['engine'], weirkeeper: ['keeper'], flood: ['flood'],
};
/** Beasts on the road keep some pace with you, so an old path is never quite empty. */
export const roadLevel = (def: FoeDef, party: number) => (def.boss ? def.lv : Math.max(def.lv, Math.min(party - 1, def.lv + 5)));
export const DIFFS = [{ id: 'gentle', name: 'Gentle', txt: 'For the story. Foes hit softly.', out: 1.25, inn: 0.55 }, { id: 'steady', name: 'Steady', txt: 'As it was meant.', out: 1, inn: 1 }, { id: 'spate', name: 'Spate', txt: 'High water. Foes hit hard.', out: 0.95, inn: 1.25 }] as const;
export const CHARM_IDS = Object.keys(GEAR).filter((k) => GEAR[k]!.slot === 'charm');

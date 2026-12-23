// Who can do what: the party, their skills, the shop's goods and every foe.

export const HEROES = {
  wren: { name: 'Wren', full: 'Wren Tally', job: 'Junior under-librarian (temporary)', hp: [26, 6], pow: [7, 2.1], def: [4, 1.5], wit: [6, 1.8], spd: 22, c: 0x2f8f86, bio: 'Has been temporary for six years. Owns one stamp, one satchel and a very firm voice.' },
  nibs: { name: 'Nibs', full: 'Nibs', job: 'Moth. Ate the full stops', hp: [21, 5], pow: [5, 1.5], def: [3, 1.2], wit: [9, 2.4], spd: 26, c: 0xc79a62, bio: 'Lives in the stacks and on the stacks. Has eaten most of a thesaurus and it shows.' },
  crumb: { name: 'Sir Crumb', full: 'Sir Percival Crumb', job: 'Knight of the Upper Crust', hp: [34, 7.6], pow: [7, 2.2], def: [6, 1.9], wit: [5, 1.4], spd: 15, c: 0xc8843c, bio: 'A loaf of honour. Heals others with slices of himself. It grows back. It is dough.' },
  marrow: { name: 'Marrow', full: 'Inspector Marrow', job: 'Detective, deceased', hp: [25, 5.6], pow: [8, 2.3], def: [4, 1.4], wit: [6, 1.7], spd: 24, c: 0xa8895c, bio: 'Solved every case but one. In fairness, he was busy being the body at the time.' },
  tilda: { name: 'Tilda', full: 'Tilda, of the Point', job: 'Lighthouse, retired', hp: [31, 7], pow: [9, 2.6], def: [5, 1.7], wit: [7, 2.1], spd: 13, c: 0x2f6f9a, bio: 'Stood still for two hundred years and would now like a go at something else.' },
};

// timing: tap, beats (a list), hold, mash, sweep, chain
export const SKILLS = {
  // Wren
  notice: { who: 'wren', lv: 1, name: 'Overdue Notice', ink: 2, kind: 'phys', p: 0.9, to: 'foe', time: 'tap', put: 'fee', fx: 'stamp', text: 'Stamps a foe OVERDUE. The fee grows every turn until you hit it again, and then it pays the lot.' },
  shush: { who: 'wren', lv: 2, name: 'Shh!', ink: 3, kind: 'wit', p: 0.7, to: 'foe', time: 'tap', put: 'shush', fx: 'shush', text: 'A look, a finger, a silence. Good timing makes a foe lose its next turn.' },
  renewal: { who: 'wren', lv: 4, name: 'Renewal', ink: 4, kind: 'heal', p: 1.0, to: 'allies', time: 'beats', beats: [0.7, 1.2, 1.7], fx: 'pages', text: 'Extends everybody by two weeks. Heals the whole party: one stamp for each.' },
  return: { who: 'wren', lv: 7, name: 'Returns Trolley', ink: 5, kind: 'phys', p: 1.25, to: 'foes', time: 'hold', fx: 'trolley', text: 'Hold to load the trolley, let go on the mark, and run it through every foe.' },
  letter: { who: 'wren', lv: 11, name: 'Strongly Worded Letter', ink: 8, kind: 'phys', p: 0.62, to: 'foe', time: 'beats', beats: [0.6, 0.95, 1.3, 1.6, 1.85, 2.3], hits: 1, fx: 'letters', text: 'Six stamps, each firmer than the last.' },
  // Nibs
  dust: { who: 'nibs', lv: 1, name: 'Dust Up', ink: 2, kind: 'wit', p: 0.85, to: 'foes', time: 'beats', beats: [0.8, 1.3], fx: 'dust', text: 'Shakes two hundred years of dust over every foe. Two flaps.' },
  nibble: { who: 'nibs', lv: 3, name: 'Eat Your Words', ink: 2, kind: 'wit', p: 1.15, to: 'foe', time: 'tap', put: 'smudge', fx: 'bite', steal: 3, text: 'Eats what a foe was about to say. It hits softer, and the party gets some ink back.' },
  flame: { who: 'nibs', lv: 5, name: 'Moth and Flame', ink: 4, kind: 'wit', p: 2.1, to: 'foe', time: 'hold', put: 'burn', fx: 'fire', text: 'Hold to circle the candle. Let go on the mark. Do not touch the candle.' },
  flutter: { who: 'nibs', lv: 8, name: 'Flutterby', ink: 4, kind: 'buff', to: 'allies', time: 'tap', put: 'quick', fx: 'flutter', text: 'A tailwind for everyone: the party acts sooner for three turns.' },
  swarm: { who: 'nibs', lv: 12, name: 'Extended Family', ink: 8, kind: 'wit', p: 2.5, to: 'foes', time: 'mash', fx: 'moths', text: 'Nibs has nine thousand cousins. Press as fast as you can to invite them.' },
  // Sir Crumb
  slice: { who: 'crumb', lv: 1, name: 'Slice of Life', ink: 2, kind: 'heal', p: 2.5, to: 'ally', time: 'tap', fx: 'slice', text: 'A slice of himself for a friend. Press as it lands, butter side up.' },
  crust: { who: 'crumb', lv: 4, name: 'Upper Crust', ink: 3, kind: 'buff', to: 'allies', time: 'tap', put: 'hard', fx: 'shield', text: 'A crisp salute. The whole party takes less from hits for three turns.' },
  stale: { who: 'crumb', lv: 6, name: 'Stale Blow', ink: 4, kind: 'phys', p: 2.2, to: 'foe', time: 'hold', put: 'soggy', fx: 'smash', text: 'Goes hard as a week-old loaf. Hold, and let go on the mark. Leaves a foe soft.' },
  butter: { who: 'crumb', lv: 9, name: 'Butter the Floor', ink: 4, kind: 'wit', p: 0.8, to: 'foes', time: 'sweep', put: 'slow', fx: 'butter', text: 'Slides the butter past every foe. Press as it passes each one to slow it.' },
  rise: { who: 'crumb', lv: 12, name: 'Prove and Rise', ink: 6, kind: 'raise', p: 3, to: 'ally', time: 'hold', fx: 'pages', text: 'Stands a fallen friend back up. Cannot be hurried: hold until the mark.' },
  // Marrow
  clue: { who: 'marrow', lv: 1, name: 'Elementary', ink: 1, kind: 'phys', p: 0.9, to: 'foe', time: 'tap', put: 'ear', scan: 1, fx: 'glass', text: 'Finds a foe’s weak spot and folds the corner down. It takes more from every hit, and you see its health.' },
  bone: { who: 'marrow', lv: 6, name: 'Bone to Pick', ink: 3, kind: 'phys', p: 0.42, to: 'foe', time: 'chain', fx: 'bone', text: 'Throws his own arm. Press as it comes back to throw it again, faster, for as long as you can.' },
  alibi: { who: 'marrow', lv: 8, name: 'Alibi', ink: 3, kind: 'buff', to: 'ally', time: 'tap', put: 'alibi', fx: 'shield', text: 'The next two hits on a friend did not happen. He has witnesses.' },
  rattle: { who: 'marrow', lv: 10, name: 'Rattle', ink: 4, kind: 'wit', p: 1.0, to: 'foes', time: 'mash', put: 'smudge', fx: 'rattle', text: 'Shakes every bone he has. Press fast. Foes lose their nerve and hit softer.' },
  reveal: { who: 'marrow', lv: 13, name: 'The Big Reveal', ink: 7, kind: 'phys', p: 1.7, to: 'foe', time: 'beats', beats: [0.7, 1.4, 2.2], hits: 1, perbad: 0.45, fx: 'reveal', text: 'It was YOU. Three accusations. Hits harder for everything already wrong with the foe.' },
  // Tilda
  sweep: { who: 'tilda', lv: 1, name: 'Beam Sweep', ink: 3, kind: 'wit', p: 1.2, to: 'foes', time: 'sweep', fx: 'beam', text: 'The lamp goes round once. Press as the light crosses each foe.' },
  horn: { who: 'tilda', lv: 8, name: 'Foghorn', ink: 3, kind: 'wit', p: 1.1, to: 'foe', time: 'hold', put: 'shush', fx: 'horn', text: 'Hold for breath, let go on the mark. The foe forgets its turn.' },
  harbour: { who: 'tilda', lv: 10, name: 'Safe Harbour', ink: 5, kind: 'heal', p: 1.0, to: 'allies', time: 'beats', beats: [0.8, 1.6], put: 'mend', fx: 'pages', text: 'Everybody in. Heals the party now and a little each turn after.' },
  tide: { who: 'tilda', lv: 12, name: 'Spring Tide', ink: 7, kind: 'wit', p: 1.9, to: 'foes', time: 'beats', beats: [0.8, 1.5, 2.3], put: 'soggy', fx: 'wave', text: 'Three waves, the third one much bigger. Everything it touches goes soggy.' },
  wreck: { who: 'tilda', lv: 14, name: 'Wrecker’s Light', ink: 9, kind: 'wit', p: 4.4, to: 'foe', time: 'hold', fx: 'beam', text: 'Two hundred years of light in one go. Hold, and let go on the mark.' },
};

export const STATUS = {
  fee: { name: 'Overdue', good: 0, c: 0xc8443a, mark: '£' }, shush: { name: 'Shushed', good: 0, c: 0x6a7ab8, mark: '"' }, smudge: { name: 'Smudged', good: 0, c: 0x4a4468, mark: '~' }, soggy: { name: 'Soggy', good: 0, c: 0x4a90b0, mark: ';' },
  ear: { name: 'Dog-eared', good: 0, c: 0xe0a13a, mark: '<' }, burn: { name: 'Singed', good: 0, c: 0xe87030, mark: '^' }, slow: { name: 'Slowed', good: 0, c: 0x8a7a6a, mark: '-' },
  hard: { name: 'Hardback', good: 1, c: 0x9a6236, mark: '#' }, quick: { name: 'Quick', good: 1, c: 0x4aa070, mark: '>' }, mend: { name: 'Mending', good: 1, c: 0xd8607a, mark: '+' }, alibi: { name: 'Alibi', good: 1, c: 0x5a5a78, mark: '?' }, brave: { name: 'Bold', good: 1, c: 0xd84a3a, mark: '!' },
};

export const ITEMS = {
  tea: { name: 'Cup of Tea', cost: 6, heal: 35, to: 'ally', text: 'Heals a friend by 35. Hot, sweet and slightly too full.' },
  builders: { name: 'Builder’s Tea', cost: 18, heal: 90, to: 'ally', text: 'Heals a friend by 90. The spoon stands up in it.' },
  pot: { name: 'Pot of Tea', cost: 24, heal: 50, to: 'allies', text: 'Heals everybody by 50. Somebody will have to be mother.' },
  fudge: { name: 'Emergency Fudge', cost: 40, heal: 999, to: 'ally', text: 'Heals a friend completely. Kept in the satchel for exactly this.' },
  salts: { name: 'Smelling Salts', cost: 16, raise: 0.5, to: 'ally', text: 'Gets a fallen friend up again, at half health and in a bad mood.' },
  inkwell: { name: 'Ink Well', cost: 14, ink: 10, to: 'self', text: 'Ten more ink for everybody to share.' },
  blotter: { name: 'Blotting Paper', cost: 5, cure: 1, to: 'ally', text: 'Soaks up everything bad on a friend.' },
  limerick: { name: 'Rude Limerick', cost: 12, dmg: 30, to: 'foes', text: 'Read aloud. Every foe is hurt by 30, and by the last line.' },
  sonnet: { name: 'Savage Sonnet', cost: 34, dmg: 90, to: 'foes', text: 'Fourteen lines, ninety hurt, to every foe.' },
  sign: { name: 'Do Not Disturb', cost: 15, put: 'hard', to: 'allies', text: 'Hang it up and the whole party takes less from hits for a while.' },
  whistle: { name: 'Kraken Whistle', cost: 60, dmg: 150, slap: 1, to: 'foes', text: 'One blast, eight arms. Every foe is hurt by 150, and apologised to.' },
  bang: { name: 'Exclamation Mark', cost: 15, put: 'brave', to: 'ally', text: 'Makes a friend hit harder for three turns!' },
};

export const GEAR = {
  // weapons: who, pow, wit
  stamp1: { slot: 0, who: 'wren', name: 'Date Stamp', pow: 4, cost: 0, text: 'Standard issue. Says TUESDAY. Has always said TUESDAY.' },
  stamp2: { slot: 0, who: 'wren', name: 'Self-Inker', pow: 9, cost: 60, text: 'No pad needed. No mercy either.' },
  stamp3: { slot: 0, who: 'wren', name: 'Seal of Approval', pow: 16, wit: 3, cost: 190, text: 'Approves of very little.' },
  stamp4: { slot: 0, who: 'wren', name: 'FINAL', pow: 25, wit: 6, cost: 420, text: 'There is only one word on it.' },
  dust1: { slot: 0, who: 'nibs', name: 'Household Dust', pow: 2, wit: 4, cost: 0, text: 'Mostly skin.' },
  dust2: { slot: 0, who: 'nibs', name: 'Chalk Dust', pow: 4, wit: 9, cost: 60, text: 'Smells of being told off.' },
  dust3: { slot: 0, who: 'nibs', name: 'Gold Leaf', pow: 7, wit: 16, cost: 190, text: 'Licked off the edges of better books.' },
  dust4: { slot: 0, who: 'nibs', name: 'Stardust', pow: 10, wit: 25, cost: 420, text: 'From the astronomy section. Still warm.' },
  pin1: { slot: 0, who: 'crumb', name: 'Rolling Pin', pow: 6, cost: 0, text: 'Beech. Slightly floured. Feared in several kitchens.' },
  pin2: { slot: 0, who: 'crumb', name: 'Day-Old Baguette', pow: 12, cost: 90, text: 'A relative. He would rather not discuss it.' },
  pin3: { slot: 0, who: 'crumb', name: 'Marble Pin', pow: 19, def: 3, cost: 220, text: 'Keeps its cool.' },
  pin4: { slot: 0, who: 'crumb', name: 'Excalibun', pow: 28, def: 5, cost: 440, text: 'Pulled from the scone.' },
  bone1: { slot: 0, who: 'marrow', name: 'Left Humerus', pow: 10, cost: 0, text: 'It is not that funny.' },
  bone2: { slot: 0, who: 'marrow', name: 'Somebody Else’s Shin', pow: 15, cost: 130, text: 'Evidence. He signed for it.' },
  bone3: { slot: 0, who: 'marrow', name: 'Femme Fatale’s Femur', pow: 21, cost: 240, text: 'She walked into his office. She hopped out.' },
  bone4: { slot: 0, who: 'marrow', name: 'Smoking Gun', pow: 29, cost: 450, text: 'It is just a bone that is somehow smoking.' },
  hook1: { slot: 0, who: 'tilda', name: 'Spare Anchor', pow: 15, wit: 9, cost: 0, text: 'She found it on the way down.' },
  hook2: { slot: 0, who: 'tilda', name: 'Fresnel Lens', pow: 21, wit: 17, cost: 230, text: 'Hits like the coast.' },
  hook3: { slot: 0, who: 'tilda', name: 'The Edge of the Map', pow: 30, wit: 27, cost: 460, text: 'Here be dents.' },
  // covers
  cov1: { slot: 1, name: 'Brown Paper', def: 2, cost: 0, text: 'Folded at the corners, like at school.' },
  cov2: { slot: 1, name: 'Paperback', def: 5, cost: 45, text: 'Bends, mostly on purpose.' },
  cov3: { slot: 1, name: 'Cloth Binding', def: 9, hp: 6, cost: 110, text: 'A sensible green.' },
  cov4: { slot: 1, name: 'Half Leather', def: 14, hp: 12, cost: 220, text: 'The other half is confidence.' },
  cov5: { slot: 1, name: 'Gilt Edges', def: 20, hp: 20, cost: 400, text: 'No guilt about it.' },
  // bookmarks
  ribbon: { slot: 2, name: 'Silk Ribbon', hp: 15, cost: 50, text: '15 more health. Holds your place.' },
  metronome: { slot: 2, name: 'Little Metronome', ease: 0.35, cost: 80, text: 'Timed presses are a third more forgiving.' },
  glasses: { slot: 2, name: 'Reading Glasses', see: 1, cost: 60, text: 'Shows how much health every foe has left.' },
  clip: { slot: 2, name: 'Bulldog Clip', counter: 1, cost: 120, text: 'A perfect block bites back.' },
  cuff: { slot: 2, name: 'Inky Cuff', inky: 1, cost: 120, text: 'Perfect hits give twice the ink.' },
  marker: { slot: 2, name: 'Highlighter', crit: 0.25, cost: 150, text: 'Perfect hits do a quarter more.' },
  slippers: { slot: 2, name: 'Library Slippers', first: 1, spd: 3, cost: 100, text: 'Nobody hears you coming. You go first.' },
  loyalty: { slot: 2, name: 'Loyalty Card', rich: 0.5, cost: 100, text: 'Half as many pennies again. One more stamp for a free coffee.' },
  quiet: { slot: 2, name: 'Quiet Please', calm: 1, cost: 90, text: 'Its owner cannot be shushed, smudged or made soggy.' },
  leaf: { slot: 2, name: 'Pressed Four-Leaf', luck: 0.25, cost: 0, text: 'One knock-out blow in four somehow misses. Found, never bought.' },
  notes: { slot: 2, name: 'Marginal Notes', pow: 6, wit: 6, cost: 0, text: 'Someone very clever had this book before you.' },
};

Object.assign(GEAR, {
  eiderdown: { slot: 1, name: 'Eiderdown', def: 17, hp: 24, cost: 0, text: 'Warm, wide and hard to argue with.' },
  gown: { slot: 1, name: 'Reading Gown', def: 24, hp: 30, cost: 0, text: 'What happened to you happened in this.' },
  feather: { slot: 2, name: 'Goose Feather', spd: 5, pow: 3, cost: 0, text: 'Quicker, and slightly ruder.' },
  chain: { slot: 2, name: 'Chain of Office', def: 7, hp: 14, cost: 0, text: 'Goes round twice. Stops most things, including conversation.' },
  duck: { slot: 2, name: 'Rubber Duck', calm: 1, hp: 20, cost: 0, text: 'Nothing bad sticks to its owner. Has never said an unkind word.' },
  postcard: { slot: 2, name: 'Picture Postcard', wit: 12, cost: 0, text: '“Wish you were here. Oh! You are.”' },
  circle: { slot: 2, name: 'Reading Circle', wit: 5, pow: 5, hp: 15, cost: 0, text: 'Everybody has read it. Everybody has a view.' },
  nightlight: { slot: 2, name: 'Night Light', glow: 0.05, cost: 0, text: 'Mends its owner a little every turn, just by being on.' },
  nightcap: { slot: 2, name: 'Nightcap', glow: 0.04, def: 6, cost: 0, text: 'Mends a little every turn, and keeps the ears in.' },
  snooze: { slot: 2, name: 'Snooze Button', ease: 0.6, cost: 0, text: 'Timed presses are more than half as forgiving again. Just five more minutes.' },
  bracelet: { slot: 2, name: 'Two Beads on a String', pal: 2, cost: 0, text: 'Duets cost its owner and their friend 2 less ink.' },
  inkhorn: { slot: 2, name: 'Bottomless Inkhorn', drip: 1, wit: 6, cost: 0, text: 'One more ink every time its owner takes a turn.' },
});

const M = (name, kind, lead, p, x = {}) => ({ name, kind, lead, p, ...x });
// kind: lunge, leap, throw, wave (hits everyone in turn), feint, delay, cast
export const FOE = {
  mite: { name: 'Paper Mite', lv: 1, hp: 0.8, pow: 0.9, spd: 18, size: 0.9, moves: [M('Nibble', 'lunge', 0.75, 1)], text: 'Eats the corners first, then the middle, then the shelf.' },
  jacket: { name: 'Dust Jacket', lv: 1, hp: 1.1, spd: 14, moves: [M('Flap', 'lunge', 0.95, 1.1), M('Blurb', 'throw', 0.9, 0.8, { shot: 'letter', put: 'smudge' })], text: 'All cover, no book. Says it is “a triumph” on the back.' },
  snip: { name: 'Snip', lv: 2, hp: 0.8, spd: 26, moves: [M('Snip', 'lunge', 0.6, 0.9), M('Snip snip', 'lunge', 0.7, 0.6, { beats: [0, 0.32] })], text: 'The Abridger’s birds. They cut to the chase, and then they cut the chase.' },
  footnote: { name: 'Footnote', lv: 2, hp: 1, spd: 16, moves: [M('See below*', 'leap', 1.1, 1.2), M('Ibid.', 'leap', 0.9, 0.7, { beats: [0, 0.55] })], text: 'Interrupts everything to add something small.*  (*Kicks.)' },
  dogear: { name: 'Dog-Ear', lv: 3, hp: 1, spd: 21, moves: [M('Bite', 'lunge', 0.7, 1), M('Fold corner', 'lunge', 0.95, 0.8, { put: 'ear' })], text: 'A very good boy who does terrible things to page corners.' },
  pepper: { name: 'Hot Pepper', lv: 3, hp: 0.9, spd: 24, moves: [M('Salsa', 'throw', 0.8, 0.7, { beats: [0, 0.3, 0.6], shot: 'fire' }), M('Repeat on you', 'leap', 1.0, 1, { put: 'burn' })], text: 'Dances. Then burns. Then dances again, about three hours later.' },
  dumpling: { name: 'Dumpling Heavy', lv: 4, hp: 1.6, def: 1.2, spd: 10, moves: [M('Suet', 'lunge', 1.25, 1.5), M('Belly flop', 'delay', 1.1, 1.7)], text: 'Stodge with a grudge. Hangs in the air longer than seems fair.' },
  herring: { name: 'Red Herring', lv: 6, hp: 0.9, spd: 22, moves: [M('Mislead', 'feint', 1.3, 1.1), M('Fishy business', 'lunge', 0.7, 1)], text: 'The first swing is never the real one. That is the whole point of it.' },
  wick: { name: 'The Candlestick', lv: 6, hp: 1, spd: 18, moves: [M('Drip', 'throw', 0.9, 0.8, { beats: [0, 0.45], shot: 'fire' }), M('In the hallway', 'lunge', 0.9, 1.2, { put: 'burn' })], text: 'Tired of always being the first thing anyone suspects.' },
  shady: { name: 'Shady Character', lv: 7, hp: 1.2, spd: 20, moves: [M('Loiter with intent', 'delay', 0.9, 1.3), M('Cosh', 'lunge', 0.65, 1.1), M('Seen nothing', 'cast', 0.8, 0, { put: 'hard', to: 'self' })], text: 'Was somewhere else. Has forgotten where. It will come to him.' },
  critic: { name: 'Crab Critic', lv: 8, hp: 1.1, def: 1.4, spd: 17, moves: [M('One out of five', 'throw', 0.85, 1.1, { shot: 'letter', put: 'smudge' }), M('Pan', 'lunge', 0.8, 0.8, { beats: [0, 0.5] })], text: 'Did not finish the book. Did not like the ending.' },
  cliffhanger: { name: 'Cliffhanger', lv: 8, hp: 1.1, spd: 15, moves: [M('Next week…', 'delay', 1.0, 1.5), M('Drop in', 'delay', 0.7, 1.3)], text: 'Raises an arm, and waits. And waits. Do not press yet.' },
  hosre: { name: 'Sea Hosre', lv: 9, hp: 1.2, spd: 23, moves: [M('Glalop', 'wave', 0.9, 0.8), M('Kcik', 'feint', 1.2, 1.3)], text: 'Somebody was in a hurry. The legs are nearly right.' },
  knight: { name: 'Paper Knight', lv: 10, hp: 1.1, def: 1.5, spd: 18, moves: [M('Paper cut', 'lunge', 0.6, 1.1), M('Charge', 'wave', 1.0, 0.8)], text: 'Terrifying from the front. From the side he is hard to find.' },
  crane: { name: 'Origami Crane', lv: 10, hp: 0.8, spd: 30, moves: [M('Swoop', 'leap', 0.85, 1), M('A thousand folds', 'throw', 0.7, 0.45, { beats: [0, 0.25, 0.5, 0.75], shot: 'paper' })], text: 'Fold a thousand and you get a wish. Annoy one and you get this.' },
  plothole: { name: 'Plot Hole', lv: 11, hp: 1.4, spd: 12, moves: [M('Wait, what?', 'leap', 1.2, 1.4, { put: 'slow' }), M('Swallow the point', 'cast', 0.9, 0, { drain: 4 })], text: 'Nobody can say how it got here, and it would rather you did not ask.' },
  runon: { name: 'Run-On Sentence', lv: 12, hp: 1.2, spd: 20, moves: [M('And then and then', 'lunge', 0.7, 0.42, { beats: [0, 0.35, 0.7, 1.05, 1.4, 1.75] }), M('And another thing', 'lunge', 0.8, 1.2)], text: 'Goes on and on and hits you and goes on and then hits you and' },
  bookend: { name: 'Bookend', lv: 12, hp: 1.3, def: 1.8, spd: 11, pair: 1, moves: [M('Prop up', 'lunge', 1.0, 1.3), M('Hold the row', 'cast', 0.8, 0, { put: 'hard', to: 'foes' })], text: 'They come in twos. While one still stands, it stands the other back up.' },
  spoiler: { name: 'Spoiler', lv: 13, hp: 0.9, spd: 27, moves: [M('He was dead all along', 'throw', 0.8, 1.2, { shot: 'letter' }), M('You block this one', 'throw', 1.0, 1.0, { shot: 'letter' }), M('It was all a dream', 'wave', 0.9, 0.8, { put: 'slow' })], text: 'Tells you exactly what will happen. Is annoyingly right.' },
  blot: { name: 'Ink Blot', lv: 13, hp: 1.4, def: 0.7, spd: 16, moves: [M('What do you see?', 'delay', 1.0, 1.3), M('Splotch', 'throw', 0.9, 0.9, { shot: 'ink', put: 'smudge' })], text: 'You see a butterfly. It sees an opening.' },
  // The Long Goodnight
  bunny: { name: 'Dust Bunny', lv: 10, hp: 0.8, spd: 27, moves: [M('Hop on it', 'leap', 0.8, 0.95), M('Hop hop hop', 'leap', 0.75, 0.55, { beats: [0, 1, 2] })], text: 'Lives under the bed. Would like you to know that it was here first.' },
  sock: { name: 'Odd Sock', lv: 10, hp: 1.2, spd: 19, moves: [M('Left', 'lunge', 0.7, 1.1), M('Left. No, the other left', 'feint', 1.2, 1.3), M('One-two', 'lunge', 0.75, 0.65, { beats: [0, 0.38] })], text: 'It used to be half of something. It has taken it badly.' },
  wolf: { name: 'Wolf in Pyjamas', lv: 11, hp: 1.3, spd: 21, moves: [M('Baa, honestly', 'delay', 0.9, 1.4), M('All the better', 'lunge', 0.65, 1.15), M('Pull the wool', 'cast', 0.8, 0, { put: 'hard', to: 'foes' })], text: 'Nobody has ever counted it. It is always about to be next.' },
  alarm: { name: 'Alarm Clock', lv: 11, hp: 1, def: 1.3, spd: 24, moves: [M('Drrring', 'wave', 0.8, 0.75), M('Tick, tick', 'throw', 0.8, 0.6, { beats: [0, 0.5], shot: 'note' }), M('Five more minutes', 'cast', 0.7, 0, { put: 'quick', to: 'foes' })], text: 'Set for seven. It has never once been allowed to get there.' },
  mare: { name: 'Night Mare', lv: 12, hp: 1.5, spd: 23, moves: [M('You are late for an exam', 'lunge', 0.8, 1.2, { put: 'slow' }), M('Falling', 'leap', 1.1, 1.4), M('Where are your trousers', 'wave', 0.9, 0.85, { put: 'smudge' })], text: 'It is only a dream, and it is a horse, and it has seen your homework.' },
  hours: { name: 'The Small Hours', lv: 12, hp: 10, def: 1.1, spd: 19, boss: 1, xp: 3.8, size: 1.05, moves: [M('Second hand', 'lunge', 0.8, 1.3), M('Tick. Tock.', 'throw', 0.8, 0.8, { beats: [0, 0.6], shot: 'note' })], text: 'One, Two and Three, standing on each other’s shoulders. Every time it strikes, it strikes one more. It can be hushed.' },
  hour1: { name: 'One O’Clock', lv: 11, hp: 0.5, spd: 20, moves: [M('Bong', 'lunge', 0.8, 0.9)], text: 'Only strikes once. Means it.' },
  hour2: { name: 'Two O’Clock', lv: 11, hp: 0.5, spd: 19, moves: [M('Bing, bong', 'lunge', 0.8, 0.6, { beats: [0, 0.45] })], text: 'The one when you remember something you said to a vicar.' },
  hour3: { name: 'Three O’Clock', lv: 11, hp: 0.5, spd: 18, moves: [M('Bing, bang, bong', 'lunge', 0.8, 0.45, { beats: [0, 0.4, 0.8] })], text: 'The smallest and the longest.' },
  // Bosses and their friends
  souffle: { name: 'The Grand Soufflé', lv: 5, hp: 6.2, spd: 17, boss: 1, size: 1.1, xp: 3, moves: [M('Hot air', 'wave', 1.0, 0.8, { put: 'burn' }), M('Ramekin ram', 'lunge', 0.95, 1.4), M('Dollop', 'throw', 0.8, 0.7, { beats: [0, 0.4, 0.8], shot: 'cream' })], text: 'Rises every turn and hits harder for it. A perfect hit lets some of the air out. Shouting also works.' },
  whisk: { name: 'Whisk', lv: 4, hp: 0.6, spd: 25, moves: [M('Beat', 'lunge', 0.6, 0.5, { beats: [0, 0.24, 0.48] }), M('Stiff peaks', 'cast', 0.7, 0, { put: 'brave', to: 'foes' })], text: 'Beats you up, in the technical sense.' },
  butler: { name: 'Mr Didditt', lv: 7, hp: 7.4, spd: 22, boss: 1, xp: 3.4, moves: [M('You rang?', 'lunge', 0.75, 1.2), M('Silver service', 'throw', 0.8, 0.75, { beats: [0, 0.45, 0.9], shot: 'tray' }), M('Will that be all?', 'feint', 1.25, 1.5), M('Dinner is served', 'wave', 0.95, 0.9)], text: 'The butler did it. He did the washing-up as well, in fairness.' },
  butler2: { art: 'butler', name: 'Mr Didditt', lv: 7, hp: 0.4, spd: 18, moves: [M('You rang?', 'lunge', 0.75, 0.6)], text: 'A cousin, or a mirror. One polish and he is gone.' },
  kraken: { name: 'The Kraken’t', lv: 9, hp: 8.2, spd: 16, boss: 1, xp: 3.6, size: 1.05, moves: [M('Sorry!', 'lunge', 1.1, 1.1), M('Oh no, a wave', 'wave', 1.0, 0.8, { put: 'soggy' }), M('Ink, I’m so sorry', 'throw', 0.85, 1.0, { shot: 'ink', put: 'smudge' })], text: 'Could sink a ship. Does not feel it is quite ready to.' },
  tentacle: { name: 'Tentacle', lv: 8, hp: 0.9, spd: 19, moves: [M('Slap', 'lunge', 0.8, 0.9), M('Slap, slap', 'lunge', 0.8, 0.6, { beats: [0, 0.6] })], text: 'More confident than the rest of him.' },
  dragon: { name: 'Concertina', lv: 11, hp: 9.4, def: 1.1, spd: 18, boss: 1, xp: 3.8, size: 1.15, moves: [M('Unfold', 'lunge', 1.05, 1.4), M('Pop!', 'delay', 0.8, 1.6), M('Crepe-paper fire', 'wave', 0.9, 0.9, { put: 'burn' }), M('Accordion', 'lunge', 0.8, 0.5, { beats: [0, 0.3, 0.6, 1.1] })], text: 'A dragon of eleven folds. When she is shut, hits slide off. A perfect one pulls the tab.' },
  redpen: { name: 'The Red Pen', lv: 13, hp: 8.2, spd: 23, boss: 1, xp: 3, moves: [M('See me', 'lunge', 0.8, 1.3), M('Sp.', 'throw', 0.75, 0.7, { beats: [0, 0.35, 0.7], shot: 'ink' }), M('Underline', 'wave', 0.85, 0.9), M('Awkward', 'feint', 1.2, 1.4)], text: 'Crosses out one of your choices each turn. Has never once written “good”.' },
  abridger: { name: 'The Abridger', lv: 14, hp: 9.5, spd: 25, boss: 1, xp: 3.6, moves: [M('Cut', 'lunge', 0.6, 1.3), M('Cut cut', 'lunge', 0.6, 0.8, { beats: [0, 0.3] }), M('Long story short', 'wave', 0.75, 0.9), M('Trim', 'throw', 0.7, 0.7, { beats: [0, 0.28, 0.8], shot: 'shear' }), M('To be brief', 'feint', 1.0, 1.4)], text: 'Took out his own middle to save time. Everything he does comes a little sooner than you expect.' },
  volume: { name: 'Volume One', lv: 15, hp: 15, def: 1.1, spd: 21, boss: 1, xp: 4, size: 1.1, moves: [M('Slam shut', 'lunge', 1.0, 1.5), M('Once upon a time', 'wave', 0.95, 0.9), M('Heavy reading', 'delay', 1.0, 1.7), M('Paper storm', 'throw', 0.7, 0.42, { beats: [0, 0.22, 0.44, 0.66, 1.1], shot: 'paper' }), M('Previously…', 'feint', 1.2, 1.5)], text: 'The longest book ever written. Nobody has got past page twelve.' },
  terms: { name: 'The Terms & Conditions', lv: 16, hp: 17, def: 1.2, spd: 24, boss: 1, xp: 6, size: 1.15, moves: [M('Clause 1', 'lunge', 0.75, 1.3), M('Clauses 2 to 6', 'throw', 0.7, 0.45, { beats: [0, 0.3, 0.6, 0.9, 1.2], shot: 'letter' }), M('Notwithstanding', 'feint', 1.3, 1.6), M('Hereinafter', 'delay', 1.1, 1.8), M('To all parties', 'wave', 0.8, 1.0, { put: 'smudge' }), M('Small print', 'throw', 0.55, 0.9, { shot: 'letter' })], text: 'Nobody has ever read them. They have noticed.' },
};

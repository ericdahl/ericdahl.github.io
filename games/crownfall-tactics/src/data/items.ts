import type { Item } from '../sim/types';

const out: Record<string, Item> = {};
const add = (id: string, name: string, slot: Item['slot'], tier: number, price: number, p: Partial<Item> & { desc: string }) => {
  // Later tiers cost less than their raw price, or nobody could dress six people a chapter.
  const cut = slot === 'use' ? 1 : [1, 1, 1, 0.62, 0.5, 1][tier] ?? 1;
  out[id] = { id, name, slot, tier, price: Math.round((price * cut) / 10) * 10, ...p };
};

// Knives: Attack and Speed together
add('knife1', 'Belt Knife', 'weapon', 1, 80, { kind: 'knife', wp: 3, ev: 5, desc: 'Cuts bread, rope and arguments.' });
add('knife2', 'Stiletto', 'weapon', 2, 350, { kind: 'knife', wp: 5, ev: 6, desc: 'Thin enough for a gap in mail.' });
add('knife3', 'Merrow Dirk', 'weapon', 3, 1100, { kind: 'knife', wp: 7, ev: 8, inflict: { id: 'bleed', chance: 25 }, desc: 'A sailor’s blade. May bleed.' });
add('knife4', 'Quiet Sister', 'weapon', 4, 2600, { kind: 'knife', wp: 9, ev: 10, sp: 1, desc: 'Speed +1.' });
// Swords
add('sword1', 'Soldier’s Sword', 'weapon', 1, 120, { kind: 'sword', wp: 4, ev: 5, desc: 'Issued by the hundred.' });
add('sword2', 'Longsword', 'weapon', 2, 480, { kind: 'sword', wp: 6, ev: 6, desc: 'A good plain blade.' });
add('sword3', 'Brackwater Steel', 'weapon', 3, 1400, { kind: 'sword', wp: 8, ev: 8, desc: 'Quenched in the moat, they say.' });
add('sword4', 'Oathkeeper', 'weapon', 4, 3200, { kind: 'sword', wp: 10, ev: 10, pa: 1, desc: 'Attack +1.' });
add('sword5', 'Marrick’s Edge', 'weapon', 5, 0, { kind: 'sword', wp: 12, ev: 12, pa: 1, sp: 1, desc: 'He never named it. You did. Attack +1, Speed +1.' });
// Greatswords: both hands
add('great2', 'Greatsword', 'weapon', 2, 700, { kind: 'great', wp: 8, hit: -5, desc: 'Takes both hands and some room.' });
add('great3', 'Headsman', 'weapon', 3, 1800, { kind: 'great', wp: 11, hit: -5, desc: 'Retired from public service.' });
add('great4', 'Tower’s Shadow', 'weapon', 4, 3900, { kind: 'great', wp: 14, hit: -5, element: 'dark', desc: 'Morcant work. Dark.' });
// Axes: heavy, less sure
add('axe1', 'Hand Axe', 'weapon', 1, 130, { kind: 'axe', wp: 5, hit: -10, desc: 'For wood, mostly.' });
add('axe2', 'War Axe', 'weapon', 2, 520, { kind: 'axe', wp: 7, hit: -10, desc: 'For everything else.' });
add('axe3', 'Bearded Axe', 'weapon', 3, 1500, { kind: 'axe', wp: 10, hit: -10, desc: 'Hooks a shield, then the man.' });
add('axe4', 'Hoarfrost Maul', 'weapon', 4, 3300, { kind: 'axe', wp: 12, hit: -10, element: 'frost', desc: 'Cold to hold. Frost.' });
// Spears: two tiles
add('spear2', 'Boar Spear', 'weapon', 2, 600, { kind: 'spear', wp: 6, range: [1, 2], desc: 'Reaches two tiles.' });
add('spear3', 'Partisan', 'weapon', 3, 1600, { kind: 'spear', wp: 8, range: [1, 2], desc: 'Reaches two tiles.' });
add('spear4', 'Heron', 'weapon', 4, 3400, { kind: 'spear', wp: 10, range: [1, 2], jump: 1, desc: 'Reaches two tiles. Jump +1.' });
// Bows: Attack and Speed, long range
add('bow1', 'Short Bow', 'weapon', 1, 140, { kind: 'bow', wp: 4, range: [2, 5], desc: 'Two to five tiles, more from height.' });
add('bow2', 'Hunting Bow', 'weapon', 2, 500, { kind: 'bow', wp: 6, range: [2, 5], desc: 'Two to five tiles, more from height.' });
add('bow3', 'Yew Longbow', 'weapon', 3, 1500, { kind: 'bow', wp: 8, range: [3, 6], desc: 'Three to six tiles, more from height.' });
add('bow4', 'Stormhorn', 'weapon', 4, 3400, { kind: 'bow', wp: 10, range: [3, 6], element: 'storm', desc: 'Hums before rain. Storm.' });
// Crossbows: flat shots
add('xbow1', 'Light Crossbow', 'weapon', 1, 150, { kind: 'crossbow', wp: 4, range: [2, 4], hit: 5, desc: 'Flat and sure. Needs a clear line.' });
add('xbow2', 'Arbalest', 'weapon', 2, 560, { kind: 'crossbow', wp: 6, range: [2, 4], hit: 5, desc: 'Flat and sure. Needs a clear line.' });
add('xbow3', 'Red Ledger', 'weapon', 3, 1600, { kind: 'crossbow', wp: 8, range: [2, 5], hit: 5, desc: 'Jory’s pattern. Needs a clear line.' });
add('xbow4', 'Argument', 'weapon', 4, 3500, { kind: 'crossbow', wp: 10, range: [2, 5], hit: 10, desc: 'The last word. Needs a clear line.' });
// Staffs: healing
add('staff1', 'Ash Staff', 'weapon', 1, 90, { kind: 'staff', wp: 3, ev: 5, heal: 5, desc: 'Healing +5%.' });
add('staff2', 'Lamp Staff', 'weapon', 2, 420, { kind: 'staff', wp: 4, ev: 6, heal: 12, ma: 1, desc: 'Healing +12%, Magic +1.' });
add('staff3', 'Pilgrim’s Staff', 'weapon', 3, 1300, { kind: 'staff', wp: 5, ev: 8, heal: 20, ma: 2, desc: 'Healing +20%, Magic +2.' });
add('staff4', 'Keeper’s Crook', 'weapon', 4, 3000, { kind: 'staff', wp: 6, ev: 10, heal: 30, ma: 3, desc: 'Healing +30%, Magic +3.' });
// Rods: elements
add('rod1', 'Hazel Rod', 'weapon', 1, 90, { kind: 'rod', wp: 2, ma: 1, desc: 'Magic +1.' });
add('rod2f', 'Cinder Rod', 'weapon', 2, 450, { kind: 'rod', wp: 3, ma: 1, boost: ['fire'], element: 'fire', desc: 'Magic +1. Fire spells do 25% more.' });
add('rod2i', 'Icicle', 'weapon', 2, 450, { kind: 'rod', wp: 3, ma: 1, boost: ['frost'], element: 'frost', desc: 'Magic +1. Frost spells do 25% more.' });
add('rod2s', 'Weathervane', 'weapon', 2, 450, { kind: 'rod', wp: 3, ma: 1, boost: ['storm'], element: 'storm', desc: 'Magic +1. Storm spells do 25% more.' });
add('rod3', 'Glass Rod', 'weapon', 3, 1500, { kind: 'rod', wp: 4, ma: 3, desc: 'Magic +3.' });
add('rod4', 'Three-Season Rod', 'weapon', 4, 3300, { kind: 'rod', wp: 5, ma: 3, boost: ['fire', 'frost', 'storm'], desc: 'Magic +3. Fire, frost and storm do 25% more.' });
// Shields
add('shield1', 'Buckler', 'off', 1, 90, { kind: 'shield', ev: 12, desc: 'Evasion +12.' });
add('shield2', 'Round Shield', 'off', 2, 380, { kind: 'shield', ev: 18, desc: 'Evasion +18.' });
add('shield3', 'Kite Shield', 'off', 3, 1100, { kind: 'shield', ev: 24, desc: 'Evasion +24.' });
add('shield4', 'Lantern Shield', 'off', 4, 2700, { kind: 'shield', ev: 30, resist: ['dark'], desc: 'Evasion +30. Halves dark.' });
// Head
add('cap1', 'Leather Cap', 'head', 1, 60, { kind: 'light', hp: 6, desc: 'HP +6.' });
add('cap2', 'Quilted Hood', 'head', 2, 260, { kind: 'light', hp: 16, sp: 0, desc: 'HP +16.' });
add('cap3', 'Feathered Hat', 'head', 3, 850, { kind: 'light', hp: 28, pa: 1, desc: 'HP +28, Attack +1.' });
add('cap4', 'Outlaw’s Mask', 'head', 4, 2200, { kind: 'light', hp: 42, sp: 1, desc: 'HP +42, Speed +1.' });
add('helm1', 'Iron Cap', 'head', 1, 90, { kind: 'heavy', hp: 10, desc: 'HP +10.' });
add('helm2', 'Kettle Helm', 'head', 2, 340, { kind: 'heavy', hp: 24, desc: 'HP +24.' });
add('helm3', 'Barbute', 'head', 3, 1000, { kind: 'heavy', hp: 42, desc: 'HP +42.' });
add('helm4', 'Crowned Helm', 'head', 4, 2500, { kind: 'heavy', hp: 64, immune: ['daze'], desc: 'HP +64. Never Dazed.' });
add('hood1', 'Linen Hood', 'head', 1, 60, { kind: 'robe', hp: 4, mp: 6, desc: 'HP +4, MP +6.' });
add('hood2', 'Scholar’s Cap', 'head', 2, 280, { kind: 'robe', hp: 10, mp: 12, ma: 1, desc: 'HP +10, MP +12, Magic +1.' });
add('hood3', 'Cantor’s Veil', 'head', 3, 900, { kind: 'robe', hp: 18, mp: 20, ma: 1, immune: ['silence'], desc: 'HP +18, MP +20, Magic +1. Never Silenced.' });
add('hood4', 'Sable Mitre', 'head', 4, 2300, { kind: 'robe', hp: 28, mp: 32, ma: 2, desc: 'HP +28, MP +32, Magic +2.' });
// Body
add('jack1', 'Padded Jack', 'body', 1, 100, { kind: 'light', hp: 12, desc: 'HP +12.' });
add('jack2', 'Studded Leather', 'body', 2, 420, { kind: 'light', hp: 30, desc: 'HP +30.' });
add('jack3', 'Brigandine', 'body', 3, 1200, { kind: 'light', hp: 52, ev: 4, desc: 'HP +52, Evasion +4.' });
add('jack4', 'Wyrmhide Coat', 'body', 4, 2900, { kind: 'light', hp: 78, resist: ['fire'], sp: 0, desc: 'HP +78. Halves fire.' });
add('mail1', 'Ring Mail', 'body', 1, 180, { kind: 'heavy', hp: 20, desc: 'HP +20.' });
add('mail2', 'Chain Hauberk', 'body', 2, 560, { kind: 'heavy', hp: 46, desc: 'HP +46.' });
add('mail3', 'Half Plate', 'body', 3, 1500, { kind: 'heavy', hp: 78, desc: 'HP +78.' });
add('mail4', 'King’s Plate', 'body', 4, 3600, { kind: 'heavy', hp: 116, desc: 'HP +116.' });
add('robe1', 'Wool Robe', 'body', 1, 100, { kind: 'robe', hp: 8, mp: 8, desc: 'HP +8, MP +8.' });
add('robe2', 'Dyed Robe', 'body', 2, 440, { kind: 'robe', hp: 20, mp: 18, desc: 'HP +20, MP +18.' });
add('robe3', 'Vestments', 'body', 3, 1300, { kind: 'robe', hp: 36, mp: 30, ma: 1, desc: 'HP +36, MP +30, Magic +1.' });
add('robe4', 'Robe of Small Hours', 'body', 4, 3200, { kind: 'robe', hp: 56, mp: 46, ma: 2, desc: 'HP +56, MP +46, Magic +2.' });
// Accessories
add('boots1', 'Marching Boots', 'acc', 1, 300, { mv: 1, desc: 'Move +1.' });
add('gloves1', 'Bracers', 'acc', 1, 300, { pa: 1, desc: 'Attack +1.' });
add('ring1', 'Wax-seal Ring', 'acc', 1, 300, { ma: 1, desc: 'Magic +1.' });
add('charm1', 'Rowan Charm', 'acc', 1, 250, { immune: ['poison', 'blind'], desc: 'Never Poisoned or Blinded.' });
add('cloak2', 'Travel Cloak', 'acc', 2, 700, { ev: 12, desc: 'Evasion +12, even from behind.' });
add('spring2', 'Goat Boots', 'acc', 2, 650, { mv: 1, jump: 2, desc: 'Move +1, Jump +2.' });
add('charm2', 'Nettle Garland', 'acc', 2, 750, { immune: ['sleep', 'charm', 'fury', 'silence'], desc: 'Never Asleep, Charmed, Furious or Silenced.' });
add('gloves3', 'Knuckle Guards', 'acc', 3, 1700, { pa: 2, desc: 'Attack +2.' });
add('ring3', 'Signet of Orla', 'acc', 3, 1700, { ma: 2, mp: 10, desc: 'Magic +2, MP +10.' });
add('charm3', 'Hourglass Pin', 'acc', 3, 2200, { immune: ['slow', 'stop'], sp: 1, desc: 'Speed +1. Never Slowed or Stopped.' });
add('ring4', 'Lampblack Ring', 'acc', 4, 4200, { start: ['regen'], immune: ['doom'], desc: 'Starts with Regen. Immune to Doom.' });
add('boots4', 'Long-road Boots', 'acc', 4, 4000, { mv: 2, jump: 1, desc: 'Move +2, Jump +1.' });
add('penny', 'The Bent Penny', 'acc', 5, 0, { pa: 1, ma: 1, start: ['rise'], desc: 'It has stopped worse. Attack +1, Magic +1, and Second Wind.' });
// Won from hunts, never sold
add('tusk', 'Old Tusk', 'weapon', 5, 0, { kind: 'spear', wp: 7, range: [1, 2], pa: 1, inflict: { id: 'bleed', chance: 35 }, desc: 'The Sow of Tarn Wood broke it off in a tree. Reaches two tiles. Attack +1. May bleed.' });
add('noose', 'Gallows Knot', 'acc', 5, 0, { ma: 2, ev: 8, immune: ['doom', 'silence'], desc: 'Magic +2, Evasion +8. Never Doomed or Silenced.' });
add('widow', 'The Widow’s Coat', 'body', 5, 0, { kind: 'light', hp: 60, ev: 6, resist: ['frost'], desc: 'Bearskin, and a great deal of it. HP +60, Evasion +6. Halves frost.' });
add('clapper', 'Bell Clapper', 'weapon', 5, 0, { kind: 'axe', wp: 12, hit: -5, inflict: { id: 'daze', chance: 25 }, desc: 'It came out of the quarry humming. May daze.' });
add('reedcrown', 'Reed Crown', 'head', 5, 0, { kind: 'light', hp: 50, sp: 1, ma: 1, pa: 1, desc: 'HP +50, Speed +1, Attack +1, Magic +1.' });
add('colours', 'The Old Colours', 'acc', 5, 0, { pa: 2, sp: 1, start: ['haste'], desc: 'The company’s first flag, worn as a scarf. Attack +2, Speed +1, and starts Hasted.' });
// The bag
add('salve', 'Salve', 'use', 1, 30, { desc: 'Restores 45 HP.' });
add('salve2', 'Strong Salve', 'use', 2, 110, { desc: 'Restores 110 HP.' });
add('salve3', 'Surgeon’s Salve', 'use', 3, 280, { desc: 'Restores 230 HP.' });
add('tonic', 'Lamp Tonic', 'use', 1, 120, { desc: 'Restores 25 MP.' });
add('purge', 'Bitter Draught', 'use', 1, 60, { desc: 'Clears every ailment but Doom.' });
add('salts', 'Smelling Salts', 'use', 1, 150, { desc: 'Raises the fallen with 25% HP.' });
add('firepot', 'Firepot', 'use', 1, 90, { desc: 'Bursts into flame over five tiles.' });


export const ITEMS: Readonly<Record<string, Item>> = out;
export const item = (id: string): Item => {
  const i = out[id];
  if (!i) throw new Error(`No item ${id}`);
  return i;
};

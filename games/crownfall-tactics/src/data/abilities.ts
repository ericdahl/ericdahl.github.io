import type { Ability, Eff, Element, StatusId } from '../sim/types';

const out: Record<string, Ability> = {};
type Part = Partial<Ability> & Pick<Ability, 'name' | 'desc' | 'eff'>;

function add(id: string, jp: number, p: Part): void {
  out[id] = { id, jp, range: [1, 1], who: 'foe', hit: 'phys', anim: 'swing', fx: 'slash', ...p };
}
const wpn = (pow: number, extra: Partial<Extract<Eff, { t: 'dmg' }>> = {}): Eff => ({ t: 'dmg', k: 'weapon', pow, ...extra });
const phys = (pow: number, extra: Partial<Extract<Eff, { t: 'dmg' }>> = {}): Eff => ({ t: 'dmg', k: 'phys', pow, ...extra });
const mag = (pow: number, el?: Element, extra: Partial<Extract<Eff, { t: 'dmg' }>> = {}): Eff => ({ t: 'dmg', k: 'magic', pow, el, ...extra });
const st = (id: StatusId, chance: number, turns?: number): Eff => ({ t: 'status', id, chance, turns });
const BAD: StatusId[] = ['poison', 'burn', 'bleed', 'blind', 'silence', 'root', 'daze', 'slow', 'sleep', 'stop', 'fury', 'charm', 'exposed', 'taunt'];

// Everyone
add('attack', 0, { name: 'Attack', range: 'weapon', eff: [wpn(1)], desc: 'Strike with the weapon in hand.' });

// Recruit: Grit
add('barge', 60, { name: 'Shoulder Barge', vert: 2, hit: 95, eff: [phys(1.6), { t: 'push', n: 1 }], anim: 'punch', fx: 'thud', desc: 'Knocks the target back a tile. Best near a cliff.' });
add('stone', 60, { name: 'Sling Stone', range: [2, 4], direct: true, hit: 90, eff: [phys(1.8)], anim: 'throw', fx: 'stone', desc: 'A thrown rock. Weak, but it reaches.' });
add('breath', 100, { name: 'Catch Breath', range: [0, 0], who: 'self', hit: 'sure', eff: [{ t: 'heal', k: 'pct', pow: 22 }], anim: 'point', fx: 'heal', desc: 'Recover 22% of your own HP.' });
add('lend', 90, { name: 'Lend a Hand', range: [0, 1], vert: 3, who: 'ally', hit: 'sure', eff: [{ t: 'cure', ids: ['poison', 'burn', 'bleed', 'blind', 'root', 'sleep'] }, { t: 'heal', k: 'pct', pow: 8 }], anim: 'point', fx: 'heal', desc: 'Clear simple ailments from yourself or a neighbour.' });
add('digin', 120, { name: 'Dig In', range: [0, 0], who: 'self', hit: 'sure', eff: [st('guard', 100, 2)], anim: 'point', fx: 'guard', desc: 'Brace. Physical damage is cut by a third for 2 turns.' });
add('hustle', 200, { name: 'Hustle', range: [0, 0], who: 'self', hit: 'sure', eff: [{ t: 'stat', s: 'sp', amt: 1 }], anim: 'point', fx: 'buff', desc: 'Speed +1 for the rest of the battle.' });

// Apothecary: Remedies (each uses up an item)
const med = { range: [0, 4] as [number, number], who: 'ally' as const, hit: 'sure' as const, anim: 'throw' as const };
add('salve', 30, { ...med, name: 'Salve', item: 'salve', eff: [{ t: 'heal', k: 'fixed', pow: 45 }], fx: 'heal', desc: 'Restores 45 HP.' });
add('salve2', 120, { ...med, name: 'Strong Salve', item: 'salve2', eff: [{ t: 'heal', k: 'fixed', pow: 110 }], fx: 'heal', desc: 'Restores 110 HP.' });
add('salve3', 300, { ...med, name: "Surgeon's Salve", item: 'salve3', eff: [{ t: 'heal', k: 'fixed', pow: 230 }], fx: 'heal', desc: 'Restores 230 HP.' });
add('tonic', 100, { ...med, name: 'Lamp Tonic', item: 'tonic', eff: [{ t: 'mp', pow: 25 }], fx: 'mp', desc: 'Restores 25 MP.' });
add('purge', 80, { ...med, name: 'Bitter Draught', item: 'purge', eff: [{ t: 'cure', ids: BAD }], fx: 'cleanse', desc: 'Clears every ailment but Doom.' });
add('salts', 90, { ...med, name: 'Smelling Salts', item: 'salts', who: 'fallen', eff: [{ t: 'raise', pct: 25 }], fx: 'raise', desc: 'Gets a fallen ally up with 25% HP.' });
add('firepot', 150, { ...med, name: 'Firepot', item: 'firepot', who: 'foe', area: { shape: 'diamond', r: 1, vert: 3 }, eff: [phys(2.6, { el: 'fire' }), st('burn', 40)], fx: 'fire1', desc: 'Bursts over five tiles and may set them burning.' });

// Vanguard: Sundering
add('sunblade', 120, { name: 'Sunder Arms', range: 'weapon', eff: [wpn(0.7), { t: 'stat', s: 'pa', amt: -3 }], fx: 'break', desc: "Beat the weapon aside. The target's Attack drops 3 for the battle." });
add('sunplate', 140, { name: 'Sunder Plate', range: 'weapon', eff: [wpn(0.8), st('exposed', 100)], fx: 'break', desc: 'Open the armour. The target takes 25% more damage for 2 turns.' });
add('hamstring', 160, { name: 'Hamstring', range: 'weapon', eff: [wpn(0.7), { t: 'stat', s: 'sp', amt: -1 }], fx: 'break', desc: 'Speed drops 1 for the battle.' });
add('cow', 130, { name: 'Cow', range: 'weapon', eff: [wpn(0.6), { t: 'stat', s: 'nerve', amt: -20 }], fx: 'break', desc: 'Nerve drops 20, so its reactions fail.' });
add('rush', 220, { name: 'Shield Rush', vert: 2, hit: 95, eff: [phys(2.6), { t: 'push', n: 2 }, st('daze', 35)], anim: 'punch', fx: 'thud', desc: 'Drives the target back two tiles and may daze it.' });
add('challenge', 110, { name: 'Challenge', range: [1, 4], hit: 90, eff: [st('taunt', 100), { t: 'ct', amt: -10 }], anim: 'point', fx: 'shout', desc: 'The target must come for you on its next turn.' });

// Ranger: Marksmanship
add('aimed', 100, { name: 'Aimed Shot', range: 'weapon', charge: 3, eff: [wpn(1.5)], anim: 'shoot', fx: 'arrow', desc: 'A short wait for half again the damage.' });
add('longdraw', 280, { name: 'Long Draw', range: 'weapon', charge: 7, eff: [wpn(2.1)], anim: 'shoot', fx: 'arrow', desc: 'A long wait for twice the damage.' });
add('pin', 180, { name: 'Pin Foot', range: 'weapon', eff: [wpn(0.6), st('root', 75)], anim: 'shoot', fx: 'arrow', desc: 'May pin the target where it stands.' });
add('sting', 150, { name: 'Dust Arrow', range: 'weapon', eff: [wpn(0.6), st('blind', 65)], anim: 'shoot', fx: 'arrow', desc: 'Bursts in the face and may blind.' });
add('volley', 300, { name: 'Arcing Volley', range: 'weapon', charge: 4, area: { shape: 'diamond', r: 1 }, eff: [wpn(0.85)], anim: 'shoot', fx: 'volley', desc: 'Arrows come down over five tiles.' });

// Kindler: Kindling
const sp3 = { range: [1, 5] as [number, number], hit: 'magic' as const, spell: true, anim: 'cast' as const, who: 'foe' as const };
const a1 = { shape: 'diamond' as const, r: 1, vert: 3 };
add('fire1', 50, { ...sp3, name: 'Spark', mp: 6, charge: 3, area: a1, eff: [mag(3.6, 'fire'), st('burn', 25)], fx: 'fire1', desc: 'Fire over five tiles. May burn.' });
add('fire2', 220, { ...sp3, name: 'Blaze', mp: 14, charge: 5, area: a1, eff: [mag(6.4, 'fire'), st('burn', 40)], fx: 'fire2', desc: 'A hotter fire. Often burns.' });
add('fire3', 520, { ...sp3, name: 'Pyre', mp: 28, charge: 8, area: { shape: 'diamond', r: 2, vert: 3 }, eff: [mag(9, 'fire'), st('burn', 60)], fx: 'fire3', desc: 'A wide pillar of flame.' });
add('frost1', 50, { ...sp3, name: 'Rime', mp: 6, charge: 3, area: a1, eff: [mag(3.4, 'frost'), st('slow', 25)], fx: 'frost1', desc: 'Frost over five tiles. May slow.' });
add('frost2', 220, { ...sp3, name: 'Hoarfrost', mp: 14, charge: 5, area: a1, eff: [mag(6, 'frost'), st('slow', 40)], fx: 'frost2', desc: 'Deeper cold. Often slows.' });
add('frost3', 520, { ...sp3, name: 'Deep Winter', mp: 28, charge: 8, area: { shape: 'diamond', r: 2, vert: 3 }, eff: [mag(8.5, 'frost'), st('slow', 60)], fx: 'frost3', desc: 'The month of January, all at once.' });
add('storm1', 50, { ...sp3, name: 'Crackle', mp: 6, charge: 2, eff: [mag(4.4, 'storm')], fx: 'storm1', desc: 'Quick lightning on one target.' });
add('storm2', 220, { ...sp3, name: 'Thunderhead', mp: 14, charge: 4, eff: [mag(8, 'storm')], fx: 'storm2', desc: 'A heavier bolt on one target.' });
add('storm3', 520, { ...sp3, name: 'Stormfall', mp: 26, charge: 6, area: a1, eff: [mag(10, 'storm'), st('daze', 25)], fx: 'storm3', desc: 'Lightning that spreads. May daze.' });

// Lampwright: Lamplight
const lamp = { range: [0, 4] as [number, number], hit: 'sure' as const, spell: true, anim: 'cast' as const, who: 'ally' as const, spare: true };
add('mend', 50, { ...lamp, name: 'Mend', mp: 6, charge: 2, area: a1, eff: [{ t: 'heal', k: 'magic', pow: 4.2 }], fx: 'heal', desc: 'Heals allies over five tiles.' });
add('mend2', 260, { ...lamp, name: 'Great Mend', mp: 15, charge: 4, area: a1, eff: [{ t: 'heal', k: 'magic', pow: 8.5 }], fx: 'heal2', desc: 'Heals a great deal over five tiles.' });
add('relight', 220, { ...lamp, name: 'Relight', mp: 14, charge: 3, who: 'fallen', eff: [{ t: 'raise', pct: 50 }], fx: 'raise', desc: 'Raises a fallen ally with half HP.' });
add('aegis', 100, { ...lamp, name: 'Aegis', mp: 8, charge: 2, area: a1, eff: [st('guard', 100)], fx: 'guard', desc: 'Guard for allies over five tiles.' });
add('halo', 100, { ...lamp, name: 'Halo', mp: 8, charge: 2, area: a1, eff: [st('ward', 100)], fx: 'ward', desc: 'Ward for allies over five tiles.' });
add('steady', 180, { ...lamp, name: 'Steady Flame', mp: 8, charge: 2, area: a1, eff: [st('regen', 100)], fx: 'heal', desc: 'Regen for allies over five tiles.' });
add('cleanse', 140, { ...lamp, name: 'Cleanse', mp: 6, eff: [{ t: 'cure', ids: BAD }], fx: 'cleanse', desc: 'Clears every ailment but Doom, at once.' });
add('glare', 300, { ...lamp, name: 'Lantern Glare', who: 'foe', hit: 'magic', range: [1, 5], mp: 16, charge: 4, eff: [mag(8, 'light'), st('blind', 40)], fx: 'light', desc: 'Light on one target. May blind. The dead hate it.' });

// Pugilist: Discipline
add('flurry', 150, { name: 'Flurry', vert: 2, eff: [phys(1.25, { times: 3 })], anim: 'punch', fx: 'flurry', desc: 'Three fast blows, each with its own chance to hit.' });
add('shockwave', 200, { name: 'Shockwave', range: [1, 3], direct: true, hit: 'sure', eff: [phys(2.6)], anim: 'punch', fx: 'wave', desc: 'Force sent along the ground. Never misses.' });
add('slam', 220, { name: 'Ground Slam', range: [0, 0], who: 'foe', area: { shape: 'ring', r: 1, vert: 1 }, hit: 'sure', eff: [phys(2.7, { el: 'stone' })], anim: 'punch', fx: 'quake', desc: 'Hits everyone around you on level ground.' });
add('breathe', 160, { name: 'Breathe', range: [0, 0], who: 'ally', area: { shape: 'diamond', r: 1, vert: 2 }, spare: true, hit: 'sure', eff: [{ t: 'heal', k: 'pct', pow: 18 }, { t: 'mp', pow: 5 }], anim: 'point', fx: 'heal', desc: 'You and neighbours regain 18% HP and 5 MP.' });
add('pressure', 240, { name: 'Pressure Point', vert: 2, hit: 85, eff: [phys(1.2), st('daze', 65)], anim: 'punch', fx: 'thud', desc: 'May leave the target unable to act.' });
add('wake', 200, { name: 'Waking Blow', vert: 2, who: 'fallen', hit: 90, eff: [{ t: 'raise', pct: 20 }], anim: 'punch', fx: 'raise', desc: 'Thump a fallen ally back to life with 20% HP.' });

// Cutpurse: Sleight
add('pick', 40, { name: 'Pick Pocket', vert: 2, hit: 85, eff: [{ t: 'steal', what: 'marks' }], anim: 'point', fx: 'coin', desc: 'Take the target’s marks.' });
add('lift', 200, { name: 'Lift Kit', vert: 2, hit: 55, eff: [{ t: 'steal', what: 'item' }], anim: 'point', fx: 'coin', desc: 'Take a piece of gear the target is wearing.' });
add('disarm', 260, { name: 'Disarm', vert: 2, hit: 50, eff: [{ t: 'steal', what: 'weapon' }], anim: 'point', fx: 'coin', desc: 'Take the weapon out of its hand.' });
add('sand', 90, { name: 'Pocket Sand', range: [1, 2], vert: 2, hit: 85, eff: [st('blind', 85), { t: 'ct', amt: -10 }], anim: 'throw', fx: 'dust', desc: 'Blinds, and costs the target a moment.' });
add('cheap', 200, { name: 'Cheap Shot', range: 'weapon', eff: [wpn(1), st('bleed', 60), { t: 'ct', amt: -15 }], fx: 'slash', desc: 'A dirty cut that bleeds and staggers.' });
add('steal_time', 300, { name: 'Steal a March', vert: 3, hit: 80, eff: [{ t: 'ct', amt: -35 }], anim: 'point', fx: 'time', desc: "Pushes the target's next turn well back." });

// Envoy: Parley
const talk = { range: [1, 4] as [number, number], anim: 'point' as const, hit: 85 };
add('rouse', 80, { ...talk, name: 'Rouse', who: 'ally', range: [0, 4], hit: 'sure', eff: [{ t: 'stat', s: 'nerve', amt: 10 }, { t: 'stat', s: 'pa', amt: 1 }], fx: 'buff', desc: 'An ally gains 10 Nerve and 1 Attack.' });
add('unnerve', 90, { ...talk, name: 'Unnerve', eff: [{ t: 'stat', s: 'nerve', amt: -20 }, { t: 'stat', s: 'pa', amt: -1 }], fx: 'shout', desc: 'A foe loses 20 Nerve and 1 Attack.' });
add('sermon', 120, { ...talk, name: 'Kindle Faith', who: 'any', eff: [{ t: 'stat', s: 'kindle', amt: 12 }], fx: 'buff', desc: 'Kindle +12: spells do more, both ways.' });
add('word', 260, { ...talk, name: 'Give the Word', who: 'ally', hit: 'sure', eff: [{ t: 'ct', amt: 45 }], fx: 'time', desc: "Brings an ally's next turn much closer." });
add('insult', 140, { ...talk, name: 'Insult', eff: [st('fury', 80)], fx: 'shout', desc: 'May drive the target into a blind rage.' });
add('buyout', 350, { ...talk, name: 'Better Terms', range: [1, 3], hit: 100, marks: 300, eff: [{ t: 'hire' }], fx: 'coin', desc: 'Offer 300 marks to change sides. Works best on the badly hurt. Leaders refuse.' });

// Hourkeeper: Hours
const hour = { range: [0, 4] as [number, number], spell: true, anim: 'cast' as const };
add('haste', 120, { ...hour, name: 'Quicken', mp: 8, charge: 2, who: 'ally', spare: true, hit: 'sure', area: a1, eff: [st('haste', 100)], fx: 'time', desc: 'Haste for allies over five tiles.' });
add('slow', 90, { ...hour, name: 'Linger', mp: 7, charge: 2, who: 'foe', spare: true, hit: 'magic', area: a1, eff: [st('slow', 85)], fx: 'time', desc: 'Slow for foes over five tiles.' });
add('stop', 340, { ...hour, name: 'Between Bells', mp: 14, charge: 5, who: 'foe', hit: 'magic', eff: [st('stop', 70)], fx: 'time', desc: 'May stop one foe outright.' });
add('minute', 360, { ...hour, name: 'Borrowed Minute', mp: 12, who: 'ally', range: [1, 4], hit: 'sure', eff: [{ t: 'ct', amt: 100 }], fx: 'time', desc: 'One ally takes a turn right after yours.' });
add('years', 280, { ...hour, name: 'Weight of Years', mp: 16, charge: 5, who: 'foe', hit: 'magic', area: a1, eff: [{ t: 'dmg', k: 'pct', pow: 30 }], fx: 'dark', desc: 'Takes 30% of current HP from everyone it covers.' });
add('blink', 200, { ...hour, name: 'Step Between', mp: 6, range: [1, 7], who: 'tile', hit: 'sure', eff: [], special: 'blink', fx: 'time', desc: 'Step to any open tile within seven.' });

// Hexer: Hexes
const hex = { range: [1, 4] as [number, number], spell: true, anim: 'cast' as const, who: 'foe' as const, hit: 'magic' as const };
add('murk', 60, { ...hex, name: 'Murk', mp: 5, charge: 1, area: a1, spare: true, eff: [st('blind', 85)], fx: 'dark', desc: 'Blinds foes over five tiles.' });
add('hush', 90, { ...hex, name: 'Hush', mp: 6, charge: 1, area: a1, spare: true, eff: [st('silence', 85)], fx: 'dark', desc: 'Silences foes over five tiles.' });
add('leaden', 120, { ...hex, name: 'Leaden Feet', mp: 7, charge: 1, area: a1, spare: true, eff: [st('root', 80)], fx: 'dark', desc: 'Roots foes over five tiles.' });
add('drowse', 220, { ...hex, name: 'Drowse', mp: 10, charge: 3, area: a1, spare: true, eff: [st('sleep', 70)], fx: 'dark', desc: 'Puts foes to sleep over five tiles.' });
add('leech', 200, { ...hex, name: 'Leech', mp: 8, eff: [mag(4, 'dark', { drain: 100 })], fx: 'drain', desc: 'Takes HP and gives it to you, at once.' });
add('sap', 120, { ...hex, name: 'Sap', mp: 0, eff: [{ t: 'mp', pow: 18, drain: true }], fx: 'drain', desc: 'Takes up to 18 MP for yourself.' });
add('doom', 380, { ...hex, name: 'Last Page', mp: 16, charge: 3, eff: [st('doom', 60)], fx: 'dark', desc: 'The target falls in three turns unless you do first.' });

// Lancer: Vault
add('vault', 150, { name: 'Vault', range: [1, 4], special: 'vault', charge: 5, hit: 'sure', eff: [wpn(1.5)], anim: 'vault', fx: 'land', desc: 'Leave the ground and come down on a target up to four tiles off. Untouchable while aloft.' });
add('vault2', 320, { name: 'Far Vault', range: [1, 7], special: 'vault', charge: 6, hit: 'sure', eff: [wpn(1.6)], anim: 'vault', fx: 'land', desc: 'The same, up to seven tiles off.' });
add('skewer', 180, { name: 'Skewer', range: [1, 1], area: { shape: 'line', r: 2, vert: 3 }, eff: [wpn(1)], anim: 'thrust', fx: 'pierce', desc: 'Runs through two tiles in a line.' });
add('sweep', 240, { name: 'Wide Sweep', range: [1, 1], area: { shape: 'front', r: 1, vert: 2 }, eff: [wpn(0.9)], fx: 'arc', desc: 'Hits the three tiles in front.' });
add('brace', 160, { name: 'Brace', range: [0, 0], who: 'self', hit: 'sure', eff: [st('guard', 100, 2), { t: 'stat', s: 'pa', amt: 1 }], anim: 'point', fx: 'guard', desc: 'Guard for 2 turns and Attack +1.' });

// Waywarden: Groundlore
add('ground', 80, { name: 'Call the Ground', range: [1, 5], vert: 4, area: { shape: 'diamond', r: 1, vert: 2 }, spare: true, hit: 'sure', eff: [{ t: 'dmg', k: 'phys', pow: 2.2 }], special: 'ground', anim: 'point', fx: 'ground', desc: 'The land you stand on strikes for you. What it does depends on the ground.' });
add('heave', 160, { name: 'Heave', range: [0, 4], who: 'tile', hit: 'sure', eff: [], special: 'heave', anim: 'point', fx: 'quake', desc: 'Raise a tile two steps, with whoever is on it.' });
add('sink', 160, { name: 'Sink', range: [0, 4], who: 'tile', hit: 'sure', eff: [], special: 'sink', anim: 'point', fx: 'quake', desc: 'Drop a tile two steps, with whoever is on it.' });
add('mire', 180, { name: 'Mire', range: [1, 4], who: 'tile', area: { shape: 'diamond', r: 1 }, hit: 'sure', eff: [], special: 'mire', anim: 'point', fx: 'quake', desc: 'Turns five tiles to marsh, which is slow to cross.' });
add('stoneskin', 200, { name: 'Stoneskin', range: [0, 1], vert: 3, who: 'ally', hit: 'sure', eff: [st('guard', 100), st('ward', 100)], anim: 'point', fx: 'guard', desc: 'Guard and Ward on yourself or a neighbour.' });

// Skald: Songs
const song = { range: [0, 0] as [number, number], song: true, spell: true, charge: 9, hit: 'sure' as const, anim: 'sing' as const, who: 'ally' as const, spare: true, area: { shape: 'allies' as const, r: 99 } };
add('hearth', 120, { ...song, name: 'Hearth Song', eff: [{ t: 'heal', k: 'pct', pow: 7 }], fx: 'song', desc: 'Every beat, all allies regain 7% HP.' });
add('march', 260, { ...song, name: 'Marching Song', eff: [{ t: 'ct', amt: 14 }], fx: 'song', desc: "Every beat, all allies' clocks jump 14." });
add('wardrum', 260, { ...song, name: 'War Chant', eff: [{ t: 'stat', s: 'pa', amt: 1 }], fx: 'song', desc: 'Every beat, all allies gain 1 Attack.' });
add('dirge', 220, { ...song, name: 'Dirge', who: 'foe', hit: 'sure', area: { shape: 'foes', r: 99 }, eff: [{ t: 'ct', amt: -10 }, { t: 'stat', s: 'nerve', amt: -4 }], fx: 'song', desc: 'Every beat, all foes lose time and Nerve.' });
add('lullaby', 340, { ...song, name: 'Lullaby', who: 'foe', hit: 'sure', charge: 10, area: { shape: 'foes', r: 99 }, eff: [st('sleep', 18)], fx: 'song', desc: 'Every beat, each foe may fall asleep.' });

// Invoker: Invocations
const inv = { range: [1, 5] as [number, number], spell: true, anim: 'cast' as const, who: 'foe' as const, hit: 'magic' as const, spare: true, area: { shape: 'diamond' as const, r: 2, vert: 4 } };
add('stag', 220, { ...inv, name: 'The Lantern Stag', mp: 22, charge: 5, who: 'ally', range: [0, 5], hit: 'sure', eff: [{ t: 'heal', k: 'magic', pow: 6.5 }, st('regen', 60)], fx: 'heal2', desc: 'A stag of light walks through your people and mends them.' });
add('hound', 200, { ...inv, name: 'The Cinder Hound', mp: 20, charge: 5, eff: [mag(6, 'fire'), st('burn', 40)], fx: 'fire3', desc: 'It runs where you point, and everything catches.' });
add('bell', 260, { ...inv, name: 'The Drowned Bell', mp: 24, charge: 6, eff: [mag(6.4, 'frost'), st('silence', 40)], fx: 'frost3', desc: 'It tolls under the ground. Voices stop.' });
add('hill', 320, { ...inv, name: 'The Sleeping Hill', mp: 30, charge: 7, eff: [mag(8, 'stone'), st('daze', 25)], fx: 'quake', desc: 'The hill turns over in bed.' });
add('crownless', 700, { ...inv, name: 'The Crownless', mp: 48, charge: 10, area: { shape: 'diamond', r: 3, vert: 6 }, eff: [mag(11, 'dark')], fx: 'darkbig', desc: 'Every king nobody remembers, all at once.' });

// Duelist: Bladework
add('crescent', 220, { name: 'Crescent', range: [1, 1], area: { shape: 'front', r: 1, vert: 2 }, eff: [wpn(1)], fx: 'arc', desc: 'Cuts the three tiles in front.' });
add('draw', 280, { name: 'Drawn Cut', range: [1, 3], vert: 3, direct: true, special: 'dash', eff: [wpn(1.15)], fx: 'slash', desc: 'Cross up to three tiles and cut, ending beside the target.' });
add('mooncut', 380, { name: 'Moon Cut', range: [0, 0], who: 'foe', area: { shape: 'ring', r: 2, vert: 3 }, hit: 'sure', eff: [mag(4.5, 'light'), phys(1.6)], fx: 'moon', desc: 'A ring of light two tiles wide.' });
add('mercy', 320, { name: 'Mercy Stroke', range: 'weapon', eff: [wpn(1, { execute: 1 })], fx: 'slash', desc: 'Twice the damage to a target below half HP.' });
add('vein', 160, { name: 'Open Vein', range: 'weapon', eff: [wpn(0.8), st('bleed', 100)], fx: 'slash', desc: 'Leaves the target bleeding.' });

// Wren: Orders
add('rally', 60, { name: 'Rally', range: [0, 0], who: 'ally', area: { shape: 'diamond', r: 2 }, spare: true, hit: 'sure', eff: [{ t: 'ct', amt: 12 }, { t: 'stat', s: 'nerve', amt: 5 }], anim: 'point', fx: 'buff', desc: 'Allies within two tiles gain time and 5 Nerve.' });
add('penny', 60, { name: 'Bent Penny', range: [1, 5], direct: true, hit: 95, eff: [phys(1.9), st('daze', 25)], anim: 'throw', fx: 'coin', desc: 'Flick the coin off a forehead. May daze. You always get it back.' });
add('follow', 180, { name: 'Follow My Lead', range: 'weapon', eff: [wpn(1)], special: 'follow', fx: 'slash', desc: 'Strike, and every ally in reach of the target strikes too.' });
add('line', 150, { name: 'Hold the Line', range: [0, 0], who: 'ally', area: { shape: 'diamond', r: 1 }, spare: true, hit: 'sure', eff: [st('guard', 100, 2)], anim: 'point', fx: 'guard', desc: 'Guard for you and your neighbours.' });
add('onfeet', 160, { name: 'On Your Feet', range: [1, 2], vert: 4, who: 'fallen', hit: 'sure', eff: [{ t: 'raise', pct: 30 }], anim: 'point', fx: 'raise', desc: 'Order a fallen ally up. It works. Nobody knows why.' });
add('copper', 420, { name: 'Every Last Copper', range: 'weapon', eff: [wpn(0.8), { t: 'dmg', k: 'missing', pow: 0.6 }], fx: 'moon', desc: 'Adds six tenths of the HP you have lost to the blow.' });

// Bastian: Old Tricks
add('behind', 80, { name: 'Stand Behind Me', range: [0, 0], who: 'foe', area: { shape: 'ring', r: 2 }, hit: 90, eff: [st('taunt', 100)], anim: 'point', fx: 'shout', desc: 'Every foe within two tiles must come for Bastian.' });
add('shieldslam', 80, { name: 'Shield Slam', vert: 2, hit: 95, eff: [phys(2.2), { t: 'push', n: 1 }, st('daze', 30)], anim: 'punch', fx: 'thud', desc: 'Pushes back a tile. May daze.' });
add('growl', 120, { name: 'Growl', range: [0, 0], who: 'foe', area: { shape: 'ring', r: 2 }, hit: 'sure', eff: [{ t: 'ct', amt: -15 }, { t: 'stat', s: 'nerve', amt: -8 }], anim: 'point', fx: 'shout', desc: 'Foes within two tiles hesitate.' });
add('nottoday', 340, { name: 'Not Today', range: [0, 0], who: 'self', hit: 'sure', eff: [st('rise', 100), { t: 'heal', k: 'pct', pow: 15 }], anim: 'point', fx: 'raise', desc: 'Second Wind: gets up once by himself after falling.' });
add('oldtrick', 150, { name: 'Boot and Blade', range: 'weapon', eff: [wpn(1), st('slow', 45)], fx: 'slash', desc: 'A stamp and a cut. May slow.' });

// Ilse: Woodcraft
add('snare', 80, { name: 'Snare', range: [1, 4], who: 'tile', hit: 'sure', eff: [], special: 'snare', anim: 'throw', fx: 'dust', desc: 'Hide a snare on a tile. The first foe to step there is hurt and rooted.' });
add('twin', 160, { name: 'Twin Nock', range: 'weapon', eff: [wpn(0.65, { times: 2 })], anim: 'shoot', fx: 'arrow', desc: 'Two arrows, each with its own chance to hit.' });
add('skin', 120, { name: 'Broadhead', range: 'weapon', eff: [wpn(0.8), st('bleed', 80)], anim: 'shoot', fx: 'arrow', desc: 'A wide-bladed arrow that leaves its target bleeding.' });
add('vanish', 180, { name: 'Vanish', range: [0, 0], who: 'self', hit: 'sure', eff: [st('veil', 100)], anim: 'point', fx: 'dust', desc: 'Foes lose sight of her until she attacks.' });
add('heartwood', 380, { name: 'Heartwood', range: 'weapon', charge: 2, eff: [wpn(1.7)], anim: 'shoot', fx: 'arrow', desc: 'One good arrow, after a breath.' });

// Osric: Heresies
add('snuff', 80, { ...sp3, name: 'Snuff', mp: 5, eff: [mag(3, 'light'), { t: 'dispel' }], fx: 'light', desc: 'Light that puts out every blessing on the target.' });
add('grace', 80, { ...lamp, name: 'Plain Grace', mp: 7, eff: [{ t: 'heal', k: 'magic', pow: 3.6 }], fx: 'heal', desc: 'Heals one ally at once, with no ceremony.' });
add('confess', 140, { ...sp3, name: 'Confession', mp: 7, charge: 1, area: a1, spare: true, eff: [st('silence', 80), { t: 'stat', s: 'kindle', amt: -10 }], fx: 'light', desc: 'Foes over five tiles fall silent and lose Kindle.' });
add('carry', 120, { ...lamp, name: 'Carry It for Them', mp: 4, range: [1, 4], eff: [{ t: 'take' }, { t: 'heal', k: 'pct', pow: 20 }], fx: 'cleanse', desc: "Takes an ally's ailments onto himself and heals them." });
add('unsaint', 420, { ...sp3, name: 'Unsaint', mp: 20, charge: 4, area: a1, spare: true, eff: [mag(8.5, 'light'), { t: 'dispel' }], fx: 'light', desc: 'Strips and burns foes over five tiles.' });

// Wick: Lamp Voices
add('wisp', 50, { ...sp3, name: 'Stray Light', mp: 4, hit: 'sure', eff: [mag(3.3, 'light')], fx: 'light', desc: 'One small light, sent at once. Never misses.' });
add('chorus', 200, { ...sp3, name: 'Chorus', mp: 12, charge: 4, spare: true, area: { shape: 'diamond', r: 2, vert: 4 }, eff: [mag(5.4, 'dark')], fx: 'dark', desc: 'The ones in the lamps all speak. Friends are spared.' });
add('borrow', 120, { ...sp3, name: 'Borrow a Light', mp: 0, eff: [mag(2.4, 'dark', { drain: 60 }), { t: 'mp', pow: 10, drain: true }], fx: 'drain', desc: 'Takes a little HP and MP.' });
add('hushnow', 180, { ...sp3, name: 'Hush Now', mp: 9, charge: 2, spare: true, area: a1, eff: [st('sleep', 75)], fx: 'dark', desc: 'Foes over five tiles may sleep.' });
add('myname', 420, { ...lamp, name: 'Say My Name', mp: 22, charge: 3, who: 'fallen', eff: [{ t: 'raise', pct: 100 }], fx: 'raise', desc: 'Calls a fallen ally back whole.' });

// Lucan: Black Letters
const blk = { range: [1, 3] as [number, number], hit: 'sure' as const, anim: 'swing' as const };
add('ember', 80, { ...blk, name: 'Ember Edge', mp: 5, eff: [wpn(0.9, { el: 'fire' }), st('burn', 35)], fx: 'fire1', desc: 'Fire off the blade, up to three tiles. Never misses.' });
add('courtesy', 140, { ...blk, name: 'Cold Courtesy', mp: 6, eff: [wpn(0.85, { el: 'frost' }), st('slow', 45)], fx: 'frost1', desc: 'Frost off the blade. May slow.' });
add('towerfall', 260, { ...blk, name: 'Tower Falls', mp: 12, range: [1, 4], area: a1, spare: true, eff: [wpn(0.9, { el: 'stone' }), st('daze', 25)], fx: 'quake', desc: 'Stone over five tiles. May daze.' });
add('due', 240, { ...blk, name: "Morcant's Due", mp: 10, eff: [wpn(0.9, { el: 'dark', drain: 75 })], fx: 'drain', desc: 'Takes HP for himself.' });
add('oathbreak', 380, { ...blk, name: 'Oathbreaker', mp: 14, eff: [wpn(1.1, { el: 'dark' }), { t: 'stat', s: 'pa', amt: -2 }, { t: 'stat', s: 'ma', amt: -2 }], fx: 'break', desc: "Breaks the target's Attack and Magic." });

// Sable: Night Work
add('shadow', 90, { name: 'Shadow Step', range: [1, 5], special: 'behind', eff: [wpn(1)], fx: 'slash', desc: 'Appears at the target’s back and cuts.' });
add('venom', 100, { name: 'Envenom', range: 'weapon', eff: [wpn(0.8), st('poison', 90)], fx: 'slash', desc: 'Poisons.' });
add('needle', 340, { name: 'Needle', vert: 2, hit: 70, eff: [phys(1.2), { t: 'kill', chance: 30 }, st('daze', 50)], anim: 'thrust', fx: 'pierce', desc: 'May end a common foe outright.' });
add('smoke', 200, { name: 'Smoke', range: [0, 0], who: 'ally', area: { shape: 'diamond', r: 1 }, spare: true, hit: 'sure', eff: [st('veil', 100)], anim: 'throw', fx: 'dust', desc: 'Veils you and your neighbours.' });
add('remember', 160, { name: 'Remember', range: [0, 0], who: 'self', hit: 'sure', eff: [{ t: 'heal', k: 'pct', pow: 30 }, { t: 'cure', ids: BAD }], anim: 'point', fx: 'heal', desc: 'A house with a blue door. She steadies.' });

// Beasts and others
add('bite', 0, { name: 'Bite', range: [1, 1], vert: 3, eff: [wpn(1), st('bleed', 25)], anim: 'bite', fx: 'bite', desc: 'Teeth.' });
add('howl', 0, { name: 'Howl', range: [0, 0], who: 'ally', area: { shape: 'diamond', r: 3 }, spare: true, hit: 'sure', eff: [{ t: 'ct', amt: 12 }, { t: 'stat', s: 'pa', amt: 1 }], anim: 'point', fx: 'shout', desc: 'Calls the pack on.' });
add('gore', 0, { name: 'Gore', range: [1, 1], vert: 2, eff: [wpn(1.1), { t: 'push', n: 2 }], anim: 'bite', fx: 'thud', desc: 'Tusks and weight.' });
add('lash', 0, { name: 'Bog Lash', range: [1, 3], vert: 4, eff: [wpn(0.8), st('poison', 45)], anim: 'bite', fx: 'whip', desc: 'A long wet tongue.' });
add('belch', 0, { name: 'Marsh Gas', range: [0, 0], area: { shape: 'ring', r: 2, vert: 3 }, hit: 80, eff: [st('poison', 70), st('blind', 30)], anim: 'bite', fx: 'dust', desc: 'Best not described.' });
add('flicker', 0, { ...sp3, name: 'Flicker', range: [1, 4], eff: [mag(3.4, 'fire')], fx: 'fire1', desc: 'A lick of lamp-fire.' });
add('rake', 0, { name: 'Rake', range: [1, 1], vert: 5, eff: [wpn(1), st('exposed', 35)], anim: 'bite', fx: 'bite', desc: 'Claws.' });
add('gust', 0, { name: 'Wingbeat', range: [1, 3], vert: 5, hit: 90, eff: [phys(1.4), { t: 'push', n: 1 }], anim: 'bite', fx: 'wave', desc: 'A blast of air that shoves.' });
add('maul', 0, { name: 'Maul', range: [1, 1], vert: 3, eff: [wpn(0.75, { times: 2 })], anim: 'bite', fx: 'bite', desc: 'Two paws, one after the other.' });
add('grasp', 0, { name: 'Cold Grasp', range: [1, 1], vert: 3, eff: [wpn(0.9, { drain: 50 }), st('slow', 25)], anim: 'bite', fx: 'drain', desc: 'It wants the warmth.' });
add('lampbeam', 0, { name: 'Lampbeam', range: [1, 1], area: { shape: 'line', r: 6, vert: 6 }, hit: 'magic', charge: 3, eff: [mag(6, 'light')], anim: 'cast', fx: 'beam', desc: 'A line of white fire six tiles long.' });
add('toll', 0, { name: 'Toll', range: [0, 0], area: { shape: 'ring', r: 3 }, hit: 'magic', charge: 4, eff: [mag(4.2, 'dark'), st('slow', 40)], anim: 'cast', fx: 'darkbig', desc: 'A bell inside its ribs.' });
add('crownlight', 0, { ...sp3, name: 'Crownlight', mp: 0, range: [1, 9], charge: 5, spare: true, area: { shape: 'diamond', r: 2 }, eff: [mag(6.5, 'light'), st('blind', 25)], fx: 'beam', desc: 'The crown looks at you.' });
add('extinguish', 0, { ...sp3, name: 'Extinguish', mp: 0, range: [1, 6], charge: 2, eff: [{ t: 'dmg', k: 'pct', pow: 50 }, { t: 'dispel' }], fx: 'darkbig', desc: 'Halves what is left of you.' });
add('vigilkeep', 0, { ...sp3, name: 'Keep Vigil', mp: 0, range: [0, 0], who: 'self', hit: 'sure', eff: [st('regen', 100), st('ward', 100), st('guard', 100)], fx: 'ward', desc: 'She has not slept in forty years.' });

export const ABILITIES: Readonly<Record<string, Ability>> = out;
export const ability = (id: string): Ability => {
  const a = out[id];
  if (!a) throw new Error(`No ability ${id}`);
  return a;
};

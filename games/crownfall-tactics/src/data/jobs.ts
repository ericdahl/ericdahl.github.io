import type { Job, Passive, WeaponKind } from '../sim/types';

const P = (id: string, kind: Passive['kind'], jp: number, name: string, desc: string): [string, Passive] => [id, { id, kind, jp, name, desc }];

export const PASSIVES: Readonly<Record<string, Passive>> = Object.fromEntries([
  // Reactions: fire on a roll against Nerve
  P('counter', 'reaction', 120, 'Hit Back', 'Strikes back when hit by a neighbour.'),
  P('autosalve', 'reaction', 200, 'Reach for the Salve', 'Uses a salve from the bag when hurt below half.'),
  P('parry', 'reaction', 220, 'Parry', 'Turns aside a physical blow from the front or side.'),
  P('returnfire', 'reaction', 200, 'Return Fire', 'Shoots back when hit from range by something in reach.'),
  P('drink', 'reaction', 200, 'Drink the Spark', 'Regains MP equal to a third of spell damage taken.'),
  P('embers', 'reaction', 180, 'Embers Within', 'Gains Regen when hurt.'),
  P('first', 'reaction', 420, 'First Strike', 'Hits a neighbour before its attack lands, and stops it.'),
  P('slip', 'reaction', 300, 'Slip Away', 'Steps out of sight when hurt: Veiled for a turn.'),
  P('soothe', 'reaction', 260, 'Silver Tongue', "An attacker's nerve fails: the damage is halved."),
  P('second', 'reaction', 280, 'Slip a Second', 'Clock jumps 20 when hurt.'),
  P('spite', 'reaction', 220, 'Spite', 'Ailments put on you land on whoever sent them too.'),
  P('setspear', 'reaction', 220, 'Set Spear', 'Strikes back at anyone within two tiles.'),
  P('groundecho', 'reaction', 260, 'Answering Ground', 'The ground strikes back at whoever hurt you.'),
  P('grit', 'reaction', 260, 'Grit', 'Attack +1 each time you are hurt.'),
  P('covenant', 'reaction', 340, 'Covenant', 'MP takes the damage in place of HP.'),
  P('catch', 'reaction', 380, 'Catch the Blade', 'Stops a weapon dead between two hands.'),
  // Supports
  P('study', 'support', 200, 'Quick Study', 'Half again as much JP.'),
  P('steadyhand', 'support', 180, 'Steady Hands', 'Items heal half again as much.'),
  P('heavykit', 'support', 220, 'Heavy Kit', 'Wear heavy armour and carry a shield in any job.'),
  P('swords', 'support', 180, 'Sword Training', 'Use swords in any job.'),
  P('hawkeye', 'support', 360, 'Hawk Eye', 'Physical attacks ignore evasion.'),
  P('stoke', 'support', 380, 'Stoke', 'Spells do 20% more.'),
  P('habit', 'support', 300, 'Warding Habit', 'Magic damage taken falls by a fifth.'),
  P('ironhands', 'support', 200, 'Iron Hands', "Bare hands hit like a Pugilist's in any job."),
  P('light', 'support', 240, 'Light Fingers', 'Theft lands far more often, and satchels hold better things.'),
  P('drill', 'support', 320, 'Drillmaster', 'Neighbouring allies do 10% more damage.'),
  P('quicktongue', 'support', 420, 'Quick Tongue', 'Charged actions take 40% less time.'),
  P('hollow', 'support', 280, 'Hollow Mind', 'Immune to Sleep, Fury, Charm and Silence.'),
  P('longarm', 'support', 240, 'Spear Training', 'Use spears in any job. They reach two tiles.'),
  P('heavyhand', 'support', 380, 'Heavy Hand', 'Physical attacks do 20% more.'),
  P('frugal', 'support', 360, 'Frugal Flame', 'Spells cost half the MP.'),
  P('twoblades', 'support', 700, 'Two Blades', 'Wield a one-handed weapon in each hand and strike twice.'),
  P('grip', 'support', 320, 'Two-Hand Grip', 'With nothing in the off hand, a sword, axe or spear hits 40% harder.'),
  P('thickhide', 'support', 260, 'Thick Skin', 'Physical damage taken falls by a sixth.'),
  // Movement
  P('move1', 'move', 160, 'Light Feet', 'Move +1.'),
  P('move2', 'move', 420, 'Fleet', 'Move +2.'),
  P('move3', 'move', 760, 'Gone Already', 'Move +3.'),
  P('jump2', 'move', 180, 'Climber', 'Jump +2.'),
  P('jump4', 'move', 420, 'Soar', 'Jump +4, and falls never hurt.'),
  P('walkoff', 'move', 200, 'Walk It Off', 'Regain 10% HP after moving.'),
  P('gather', 'move', 240, 'Gather Embers', 'Regain 8% MP after moving.'),
  P('reed', 'move', 160, 'Reedwalk', 'Water and marsh cost nothing extra, and deep water holds you.'),
  P('surefoot', 'move', 240, 'Sure Foot', 'Rough ground costs nothing extra, and nobody can shove you.'),
  P('blinker', 'move', 600, 'Between Steps', 'Move to any tile in range, whatever is in the way.'),
]);

type M = Job['m'];
const J = (id: string, name: string, set: string, needs: Record<string, number>, m: M, weapons: WeaponKind[], armor: Job['armor'], abilities: string[], passives: string[], desc: string, extra: Partial<Job> = {}): [string, Job] =>
  [id, { id, name, set, needs, m, weapons, armor, abilities, passives, desc, ...extra }];

const RECRUIT_SKILLS = ['barge', 'stone', 'breath', 'lend', 'digin', 'hustle'];

//                                             HP   MP   Atk  Mag  Sp Mv Jp Ev
export const JOBS: Readonly<Record<string, Job>> = Object.fromEntries([
  J('recruit', 'Recruit', 'Grit', {}, [100, 80, 100, 85, 0, 4, 3, 8], ['sword', 'knife', 'axe'], ['light'], RECRUIT_SKILLS, ['counter', 'study', 'move1'],
    'Everyone starts here. Good at nothing in particular and useful all day.', { shield: true }),
  J('apothecary', 'Apothecary', 'Remedies', {}, [88, 90, 80, 95, 0, 3, 3, 6], ['knife', 'crossbow'], ['light', 'robe'], ['salve', 'salve2', 'salve3', 'tonic', 'purge', 'salts', 'firepot'], ['autosalve', 'steadyhand', 'walkoff'],
    'Throws medicine four tiles, at once, and never misses. Uses up the bag.'),
  J('vanguard', 'Vanguard', 'Sundering', { recruit: 2 }, [122, 65, 114, 75, 0, 3, 3, 10], ['sword', 'axe', 'great'], ['heavy', 'light'], ['sunblade', 'sunplate', 'hamstring', 'cow', 'rush', 'challenge'], ['parry', 'heavykit', 'swords'],
    'A wall that hits back. Breaks what the enemy fights with.', { shield: true }),
  J('ranger', 'Ranger', 'Marksmanship', { recruit: 2 }, [94, 70, 104, 80, 0, 3, 4, 8], ['bow', 'crossbow', 'knife'], ['light'], ['aimed', 'longdraw', 'pin', 'sting', 'volley'], ['returnfire', 'hawkeye', 'jump2'],
    'Finds the high ground and stays on it.'),
  J('kindler', 'Kindler', 'Kindling', { apothecary: 2 }, [78, 130, 65, 128, 0, 3, 3, 4], ['rod', 'staff'], ['robe'], ['fire1', 'frost1', 'storm1', 'fire2', 'frost2', 'storm2', 'fire3', 'frost3', 'storm3'], ['drink', 'stoke', 'gather'],
    'Fire, frost and storm, after a pause. Mind your friends.'),
  J('lampwright', 'Lampwright', 'Lamplight', { apothecary: 2 }, [86, 125, 75, 118, 0, 3, 3, 5], ['staff'], ['robe', 'light'], ['mend', 'aegis', 'halo', 'cleanse', 'steady', 'relight', 'mend2', 'glare'], ['embers', 'habit', 'reed'],
    'Mends, wards and raises. Hard to win a long fight without one.'),
  J('pugilist', 'Pugilist', 'Discipline', { vanguard: 2 }, [118, 80, 118, 90, 1, 3, 4, 16], ['fist'], ['light'], ['flurry', 'shockwave', 'slam', 'breathe', 'pressure', 'wake'], ['first', 'ironhands', 'thickhide'],
    'Needs no weapon and very little help.', { innate: ['ironhands'] }),
  J('cutpurse', 'Cutpurse', 'Sleight', { ranger: 2 }, [90, 60, 100, 75, 2, 4, 4, 22], ['knife', 'sword'], ['light'], ['pick', 'sand', 'cheap', 'lift', 'disarm', 'steal_time'], ['slip', 'light', 'move2'],
    'Quick hands, quicker feet. Everything is for sale, including yours.'),
  J('envoy', 'Envoy', 'Parley', { recruit: 3, apothecary: 2 }, [90, 85, 88, 95, 0, 4, 3, 10], ['knife', 'crossbow', 'sword'], ['light', 'robe'], ['rouse', 'unnerve', 'sermon', 'insult', 'word', 'buyout'], ['soothe', 'drill', 'grit'],
    'Wars are arguments. Raises your side, spoils theirs, and hires the rest.'),
  J('hourkeeper', 'Hourkeeper', 'Hours', { kindler: 3 }, [82, 120, 68, 116, 0, 3, 3, 6], ['staff', 'rod'], ['robe'], ['haste', 'slow', 'minute', 'blink', 'years', 'stop'], ['second', 'quicktongue', 'blinker'],
    'Decides who goes next.'),
  J('hexer', 'Hexer', 'Hexes', { lampwright: 3 }, [84, 118, 72, 120, 0, 3, 3, 6], ['staff', 'rod', 'knife'], ['robe'], ['murk', 'hush', 'leaden', 'sap', 'leech', 'drowse', 'doom'], ['spite', 'hollow'],
    'A fight is easier against people who cannot see, speak or walk.'),
  J('lancer', 'Lancer', 'Vaulting', { vanguard: 3, cutpurse: 2 }, [112, 65, 118, 70, 0, 3, 5, 12], ['spear'], ['heavy', 'light'], ['vault', 'skewer', 'brace', 'sweep', 'vault2'], ['setspear', 'longarm', 'jump4'],
    'Reaches two tiles, and leaves the ground when that is not enough.', { shield: true }),
  J('waywarden', 'Waywarden', 'Groundlore', { pugilist: 3 }, [112, 95, 110, 108, 0, 4, 4, 8], ['axe', 'staff', 'fist'], ['light'], ['ground', 'heave', 'sink', 'mire', 'stoneskin'], ['groundecho', 'heavyhand', 'surefoot'],
    'On speaking terms with the land, which does as it is asked.'),
  J('skald', 'Skald', 'Songs', { envoy: 3, hourkeeper: 2 }, [84, 100, 84, 108, 0, 3, 3, 8], ['knife', 'staff'], ['light', 'robe'], ['hearth', 'dirge', 'march', 'wardrum', 'lullaby'], ['move3'],
    'Keeps singing until somebody stops them. The whole side hears.'),
  J('invoker', 'Invoker', 'Invocations', { hourkeeper: 3, kindler: 4 }, [74, 140, 60, 132, -1, 3, 3, 4], ['rod', 'staff'], ['robe'], ['hound', 'stag', 'bell', 'hill', 'crownless'], ['covenant', 'frugal'],
    'Calls old things by name. Slow, enormous, and kind to friends.'),
  J('duelist', 'Duelist', 'Bladework', { vanguard: 4, pugilist: 4, lancer: 2 }, [106, 80, 124, 95, 1, 4, 4, 18], ['sword', 'knife', 'great'], ['light', 'heavy'], ['vein', 'crescent', 'draw', 'mercy', 'mooncut'], ['catch', 'grip', 'twoblades'],
    'The end of the sword road. Two blades and no wasted steps.', { innate: ['twoblades'] }),

  J('captain', 'Captain', 'Orders', {}, [108, 90, 106, 95, 0, 4, 3, 10], ['sword', 'knife', 'axe'], ['light', 'heavy'], ['rally', 'penny', 'line', 'onfeet', 'follow', 'copper', 'breath'], ['counter', 'study', 'move1'],
    'Wren’s job, whether she wants it or not.', { shield: true, unique: true }),
  J('oldguard', 'Old Guard', 'Old Tricks', {}, [126, 60, 108, 75, 0, 3, 3, 10], ['sword', 'axe', 'great'], ['heavy', 'light'], ['shieldslam', 'behind', 'oldtrick', 'growl', 'nottoday', 'lend'], ['counter', 'heavykit', 'thickhide'],
    'Bastian has been hit by experts.', { shield: true, unique: true }),
  J('poacher', 'Poacher', 'Woodcraft', {}, [96, 70, 106, 80, 1, 4, 4, 14], ['bow', 'knife'], ['light'], ['snare', 'skin', 'twin', 'vanish', 'heartwood', 'lend'], ['returnfire', 'study', 'surefoot'],
    'Ilse’s trade. The duke has another word for it.', { unique: true }),
  J('apostate', 'Apostate', 'Heresies', {}, [92, 125, 78, 116, 0, 3, 3, 6], ['staff', 'knife'], ['robe', 'light'], ['snuff', 'grace', 'carry', 'confess', 'unsaint'], ['embers', 'habit', 'gather'],
    'Osric kept the words and lost the rest.', { unique: true }),
  J('lampchild', 'Lampchild', 'Lamp Voices', {}, [76, 140, 60, 126, 0, 4, 3, 14], ['staff', 'rod'], ['robe'], ['wisp', 'borrow', 'hushnow', 'chorus', 'myname'], ['drink', 'stoke', 'gather'],
    'Wick says what they say. They say a lot.', { unique: true }),
  J('blackblade', 'Blackblade', 'Black Letters', {}, [110, 95, 116, 104, 0, 4, 3, 12], ['sword', 'great'], ['heavy', 'light'], ['ember', 'courtesy', 'due', 'towerfall', 'oathbreak'], ['parry', 'study', 'move1'],
    'Lucan’s family writes its laws on swords.', { shield: true, unique: true }),
  J('nightwarden', 'Nightwarden', 'Night Work', {}, [96, 85, 112, 90, 2, 5, 5, 25], ['knife', 'sword'], ['light'], ['shadow', 'venom', 'smoke', 'remember', 'needle'], ['slip', 'light', 'move1'],
    'What the Vigil made of Sable.', { innate: ['twoblades'], unique: true }),

  // Not for hire
  J('beast', 'Beast', 'Wild', {}, [100, 50, 100, 80, 0, 4, 4, 6], ['claw'], [], [], [], 'A wild thing.', { unique: true }),
  J('keeper', 'First Keeper', 'Vigil', {}, [100, 200, 90, 125, 0, 3, 3, 10], ['staff'], ['robe'], [], [], 'The First Keeper of the Vigil.', { unique: true }),
]);

export const job = (id: string): Job => {
  const j = JOBS[id];
  if (!j) throw new Error(`No job ${id}`);
  return j;
};
/** The jobs a hired hand can take, in menu order. */
export const COMMON_JOBS = Object.values(JOBS).filter((j) => !j.unique).map((j) => j.id);

export const JOB_LEVELS = [0, 100, 250, 450, 750, 1150, 1700, 2500];
export const jobLevel = (total: number): number => {
  let l = 1;
  for (let i = 1; i < JOB_LEVELS.length; i++) if (total >= JOB_LEVELS[i]) l = i + 1;
  return l;
};

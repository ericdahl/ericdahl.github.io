import type { Encounter } from './types';

export const CH2: Encounter[] = [
  {
    id: 'pass', n: 6, chapter: 2, title: 'Kestrel Pass', node: 'pass', map: 'pass', level: 6, tier: 2, pay: 1000, day: 74,
    advice: 'Watch for red ground and be off it by the next round. Lucan stays by his chair until you come close, so rest before the last climb.',
    blurb: 'The Duchess wants a hostage: Lucan Morcant, the chancellor’s younger son, wintering at Kestrel Pass.',
    goal: { t: 'slay', id: 'lucan' }, clause: { t: 'nofall' }, max: 6, dir: 2,
    tiles: [[5, 12], [6, 12], [7, 12], [4, 12], [8, 12], [6, 11], [5, 11], [7, 11], [4, 11]],
    foes: [
      { id: 'lucan', name: 'Lucan Morcant', job: 'blackblade', x: 6, y: 1, f: 'morcant', lv: 1, boss: true, named: true, hp: 1.05, pw: 0.92, look: { hair: '#1d1820', style: 'short', skin: '#f0c6a0', eyes: '#7a2f3e', cape: '#2a2230', beard: undefined, fem: false, scar: false }, eq: { weapon: 'sword2', off: 'shield2', head: 'helm2', body: 'mail2' }, skills: ['ember', 'courtesy', 'due'], ai: 'hold' },
      { id: 'm1', job: 'vanguard', x: 3, y: 5, f: 'morcant', lv: -1 }, { id: 'm2', job: 'lancer', x: 8, y: 4, f: 'morcant', lv: -1 }, { id: 'm3', job: 'ranger', x: 6, y: 5, f: 'morcant', lv: -1 },
      { id: 'm5', job: 'kindler', x: 7, y: 3, f: 'morcant', lv: -1 }, { id: 'm6', job: 'recruit', x: 9, y: 8, f: 'morcant', lv: -1 },
    ],
    hazards: [{ id: 'slide', kind: 'slide', next: 4, every: 3, pct: 16, dir: 0, push: 2, name: 'The snow comes down', warn: 'The snow is shifting above the path', sets: [
      [[1, 4], [2, 4], [3, 4], [1, 5], [2, 5], [3, 5], [2, 6], [3, 6], [4, 6], [2, 7], [3, 7], [4, 7]],
      [[8, 4], [9, 4], [10, 4], [8, 5], [9, 5], [10, 5], [8, 6], [9, 6], [10, 6], [8, 7], [9, 7], [10, 7]],
      [[4, 4], [5, 4], [6, 4], [7, 4], [4, 5], [5, 5], [6, 5], [7, 5], [5, 7], [6, 7], [7, 7]],
    ] }],
    cues: [{ id: 'shout', when: { round: 3 }, script: `
@look 6,4
lucan: I should mention the snow! It comes down if people shout!
bastian/angry: THEN WHY ARE YOU SHOUTING?
lucan/shock: ...Ah.` }],
    music: 'battle',
    before: `
@map pass snow
@music tense
@put wren 6,12 n
@put bastian 5,12 n
@put ilse 8,11 n
@put osric 7,13 n
@put pim 4,13 n
@look 6,11 8.5
> Seventy-four days since the bells. Three houses have fought eleven battles, and not one of them has got anywhere.
osric: It fits. In November Vessaly lost at Marle. In December their pay went up by a third. It fits so well I'd like to be sick.
bastian: And we're here why?
wren: Because the Duchess said fetch, and I want to be the sort of captain who gets asked to dinner. I need to see her face when I show her that coin.
ilse: So we steal a boy off a mountain.
wren: We take a hostage. He'll be fed and warm and bored. It's practically a kindness.
pim/shock: There's a chair up there. Someone's put a chair up there, in the snow.
@look 6,2 8
@put lucan 6,1 s
lucan: Good morning! I'd come down, but I have only just got the brazier going.`,
    opening: `
@look 6,1
lucan: You'll be the Bent Penny. My father's people said I should expect assassins. You look far too tired to be assassins.
@look 6,11
wren: Lucan Morcant? You're to come with us. It needn't be unpleasant.
@look 6,1
lucan/smile: Everything my father has ever arranged for me has been unpleasant. But I'm obliged to fight you first. There's a form to it. Watch the left-hand path, by the way, it's murder on the knees.`,
    after: `
@map pass snow
@music calm
@put lucan 7,3 s
@put wren 7,5 n
@put bastian 5,5 n
@put ilse 8,4 w
@put osric 7,6 n
@put pim 4,4 e
@look 6,4 7
@hold lucan kneel
lucan: Ow. Yes. Thank you. That will do nicely for form.
bastian: You could have run. There's a horse.
lucan: And gone where? Home?
@hold lucan idle
lucan: I'll save you some trouble. My father won't pay for me. He has another son, and I believe he keeps him in a drawer.
wren: Then why does he put forty men round you?
lucan/grim: To keep me on the mountain, Captain. Not to keep you off it.
@wait 0.5
lucan: He has changed. He writes to me. He used to write like a lawyer. Now he writes like... He says he doesn't sleep any more, and that he doesn't miss it. He says the lamp is very good company.
osric/shock: What lamp?
lucan: One of the Vigil's. They gave it to him in the spring. He keeps it on his desk. He used to read by it.
osric/grim: Captain, there's a page I haven't been able to make out. An address, and the word "wick". I took it for a candle order.
wren: And?
osric: It's in the column for living expenses.`,
  },
  {
    id: 'orla', n: 7, chapter: 2, title: 'Saint Orla’s', node: 'orla', map: 'orla', level: 7, tier: 2, pay: 900, day: 88,
    advice: 'Walk Wick back to the south door at once. Then only the Inquisitor has to fall.',
    blurb: 'Osric’s ledger lists an address: the priory of Saint Orla. The Vigil pays for one bed there, and four guards.',
    goal: { t: 'slay', id: 'halewyn' }, clause: { t: 'keep', ids: ['wick'] }, protect: ['wick'], max: 6, dir: 2,
    tiles: [[5, 12], [6, 12], [7, 12], [8, 12], [4, 12], [9, 12], [6, 13], [7, 13], [5, 13]],
    guests: [{ id: 'wick', x: 7, y: 9, dir: 0 }],
    foes: [
      { id: 'halewyn', name: 'Inquisitor Halewyn', job: 'hexer', x: 6, y: 2, f: 'vigil', lv: 2, boss: true, named: true, hp: 1.6, look: { hair: '#2a1d18', style: 'bald', beard: 'moustache', skin: '#f3cfae', eyes: '#7a2f1e', fem: false, scale: 1.08 }, skills: ['murk', 'hush', 'leech', 'drowse'], second: 'lampwright', loot: 'hood3' },
      { id: 'q1', job: 'vanguard', x: 4, y: 4, f: 'vigil' }, { id: 'q2', job: 'vanguard', x: 9, y: 4, f: 'vigil' }, { id: 'q3', job: 'lampwright', x: 8, y: 3, f: 'vigil' }, { id: 'q4', job: 'ranger', x: 1, y: 6, f: 'vigil' }, { id: 'q5', job: 'ranger', x: 12, y: 6, f: 'vigil' },
      { id: 'q6', beast: 'wisp', x: 5, y: 8, lv: -1 },
    ],
    joins: ['wick'], reward: ['ring3'], music: 'vigil',
    before: `
@map orla dawn
@music vigil
@put wick 7,6 s
@put prioress 9,6 w
@look 7,6 7.5
> The priory of Saint Orla, at first light. Eighty-eight days.
prioress: You haven't touched your egg.
wick: Mister Bell doesn't like eggs. He says he had one the morning he fell off the roof.
prioress: And who is Mister Bell, child?
wick: He's in the third lamp from the door. He's been there since Tuesday.
prioress/sad: ...Eat your egg, Wick.
@put halewyn 6,3 s
@walk halewyn 7,4
halewyn: Prioress. The First Keeper has asked for the girl. The coach is outside.
prioress: She's a child. She has a cough.
halewyn: She has an ear. There isn't another like it. The Great Lamp is failing, and it will not tell anyone else why.
wick: It isn't failing. They're tired.
@face wick s
wick/smile: Oh, good. That's them.
halewyn: That is who?
@put wren 6,12 n
@put bastian 8,12 n
@put osric 7,13 n
wick: The people Mister Marrick said would come.
@look 6,11
wren/shock: What did she say?`,
    opening: `
@look 7,9
wick: Hello. You're Wren. He says you're to stop chewing your thumb.
@look 6,12
wren/shock: ...Who told you to say that?
osric/grim: Captain. They burn their dead at the mother house. Everybody knows that. "The lamp takes them in." I always thought it was a figure of speech.
@look 6,2
halewyn/angry: Take the child alive. Put the others out.`,
    cues: [{ id: 'hint', when: { hp: ['halewyn', 50] }, script: `
halewyn: You have no idea what she is holding up! When that lamp goes out, every bargain in this kingdom goes out with it!
wick: He's frightened. He's been told he can have a place near the glass.` }],
    after: `
@map orla dawn
@music sad
@put wick 7,9 s
@put wren 7,11 n
@put osric 6,11 n
@put prioress 9,10 w
@put bastian 5,12 n
@put lucan 9,12 n
@look 7,10 7
prioress: Take her. I shall say you were a great many, and very rude.
wick: Thank you for the eggs.
@gone prioress
wren: Wick. The captain. Marrick. He's in a lamp?
wick: He's in all of them. They all are. It's one lamp, really. It just has a lot of windows.
wren/sad: ...Is he all right?
> The girl thinks about this for some time. It is plain that nobody has ever asked her before.
wick/sad: No. It's very bright and there's nowhere to sit down.
osric: It burns them. That's what it runs on. Two hundred years of the faithful, and it's burning through them, and now it's running low.
lucan/grim: And there's a war on. Three armies. How many dead would you say, Captain, since autumn?
osric/shock: Oh, no. Oh, that's what the money's for.
wren/angry: Get the horses. We're going to Merrow. I'm going to put this in front of the Duchess, and she is going to stop.`,
  },
  {
    id: 'docks', n: 8, chapter: 2, title: 'Merrow Docks', node: 'merrow', map: 'docks', level: 8, tier: 2, pay: 1100, day: 97,
    advice: 'You need six rounds, not a victory. Put your backs to the water, with a strong arm at each end, and let them come.',
    blurb: 'Dinner with the Duchess of Vessaly. Wren has a coin to show her.',
    goal: { t: 'hold', rounds: 6 }, clause: { t: 'fell', id: 'sable' }, max: 6, dir: 3,
    tiles: [[7, 5], [7, 6], [8, 6], [8, 5], [6, 6], [9, 6], [7, 4], [8, 4], [9, 4]],
    foes: [
      { id: 'sable', name: 'Sable', job: 'nightwarden', x: 1, y: 2, f: 'vigil', lv: 2, boss: true, named: true, hp: 1.2, look: { fem: true, hair: '#1d1820', style: 'short', skin: '#8c5636', c1: '#2b2a38', c2: '#e6dfcf', eyes: '#c0a040', beard: undefined, scar: false }, tier: 3, skills: ['shadow', 'venom', 'smoke'], dir: 3 },
      { id: 'k1', job: 'cutpurse', x: 3, y: 1, f: 'vigil' }, { id: 'k2', job: 'ranger', x: 2, y: 0, f: 'vigil', ai: 'hold' }, { id: 'k3', job: 'vanguard', x: 13, y: 1, f: 'vigil' }, { id: 'k4', job: 'recruit', x: 14, y: 2, f: 'vigil' }, { id: 'k5', job: 'lampwright', x: 15, y: 1, f: 'vigil' },
    ],
    cues: [
      { id: 'r3', when: { round: 3 }, add: [{ id: 'k6', job: 'vanguard', x: 11, y: 11, f: 'vigil' }, { id: 'k7', job: 'cutpurse', x: 12, y: 11, f: 'vigil' }], script: `
@look 11,10
bastian: Boats! They've got boats! Of course they've got boats, it's a dock!` },
      { id: 'r5', when: { round: 5 }, add: [{ id: 'k8', job: 'ranger', x: 11, y: 1, f: 'vigil' }, { id: 'k9', job: 'vanguard', x: 9, y: 0, f: 'vigil' }], script: `
osric: Captain, I've found a culvert! It's the old aqueduct, it goes up and right out of the city! I need two more minutes!
wren: You've got one!` },
      { id: 'sab', when: { hp: ['sable', 40] }, script: `
@look 6,4
wick: You had a blue door.
sable/shock: What?
wick: A blue door. And there was a step that you had to miss.
sable/grim: ...Shut that child up.` },
    ],
    reward: ['cloak2'], music: 'battle2',
    before: `
@map docks storm
@music town
@put ysolde 6,3 s
@put wren 7,4 n
@put bastian 8,5 n
@put lucan 9,6 n
@put osric 7,6 n
@put wick 8,6 n
@put marshal 5,3 e
@look 7,4 8
> Merrow, capital of the Vessaly shore. The Duchess receives them on the wharf, under an awning, in the rain. She says she thinks better near ships.
ysolde: Lucan Morcant, alive and in good temper. That's more than his father ever managed. Well done, Captain. Now. You asked for five minutes.
wren: I only need one. Turn that over. Look under the chin.
> The Duchess of Vessaly looks at the coin for a long moment. She doesn't turn it over.
ysolde: It's a little lamp.
@wait 0.7
wren/shock: ...You knew.
ysolde: My dear. I have eleven thousand men and a harvest that failed. In November a very polite priest offered to make up the difference. What would you have done? Asked to see the engraving?
osric/angry: They pay Thornwald as well! They pay all three of you!
ysolde: Yes. I worked that out at about midwinter. So whichever of us stops first, loses. You see how it is. It's rather beautifully made.
wren/angry: They're burning the dead for lamp oil.
ysolde/sad: I'm the last of my family and I have not slept since June, and I cannot afford to know that. I am sorry. I did like you.
@walk& ysolde 5,4
ysolde: Marshal, tell them they may come out now.
bastian/grim: How much did we go for?
ysolde: The girl, the clerk and the book. Twelve thousand. The rest of you were thrown in.
@gone ysolde
@gone marshal`,
    opening: `
@look 1,2
sable: Bent Penny. Put the girl down and walk away. I'm paid the same either way.
@look 7,5
wick: She isn't, you know. She isn't paid at all.
wren: Backs to the water. Osric, find us a way out of here. Everybody else, buy him some time.`,
    after: `
@map docks storm
@music tense
@put wren 7,5 w
@put osric 5,7 n
@put bastian 8,6 w
@put wick 7,6 w
@put lucan 9,6 w
@put ilse 6,6 w
@put pim 4,8 n
@look 7,6 8
osric: It's open! It's disgusting, but it's open!
pim: It's not that bad. There's only the one rat. No. No, there's
bastian: MOVE, lad!
wren: Lucan. You're not a hostage any more. There's nobody left to sell you to. You can walk home from here.
lucan: Hm. In this weather?
lucan: My father sits up all night talking to a lamp, Captain. I'd like very much to know who's been talking back. I believe that's your line of work.`,
  },
  {
    id: 'aqueduct', n: 9, chapter: 2, title: 'The Old Aqueduct', node: 'aqueduct', map: 'aqueduct', level: 9, tier: 2, pay: 900, day: 98,
    advice: 'Only Wren has to get there. There are no walls, so anyone standing at the edge is one shove from gone.',
    blurb: 'Up and out of Merrow, by a road that has not carried water for a century.',
    goal: { t: 'reach', id: 'wren', tiles: [[3, 0], [4, 0], [5, 0]] }, clause: { t: 'chests', n: 2 }, max: 6, dir: 2,
    tiles: [[4, 15], [5, 15], [3, 15], [4, 16], [5, 16], [3, 16], [2, 15], [6, 15]],
    chests: [{ x: 8, y: 11, item: 'cap3' }, { x: 2, y: 5, item: 'boots1' }],
    guests: [{ id: 'lucan', x: 6, y: 16, dir: 2 }],
    foes: [
      { id: 'h1', beast: 'harpy', x: 5, y: 9 }, { id: 'h2', beast: 'harpy', x: 1, y: 8 }, { id: 'h3', beast: 'harpy', x: 6, y: 7 },
      { id: 'a1', job: 'lancer', x: 4, y: 8, f: 'vigil' }, { id: 'a2', job: 'ranger', x: 3, y: 5, f: 'vigil', ai: 'hold' }, { id: 'a3', job: 'vanguard', x: 4, y: 3, f: 'vigil', ai: 'hold', lv: 1 }, { id: 'a4', job: 'hourkeeper', x: 5, y: 2, f: 'vigil' },
    ],
    cues: [{ id: 'chase', when: { round: 4 }, add: [{ id: 'a5', job: 'recruit', x: 0, y: 15, f: 'vigil' }, { id: 'a6', job: 'cutpurse', x: 8, y: 14, f: 'vigil' }], script: `
@look 4,15
ilse: They're in the culvert behind us! Stop admiring the view!` }],
    joins: ['lucan'], reward: ['spring2'], music: 'tense',
    before: `
@map aqueduct dusk
@music tense
@put wren 4,15 n
@put bastian 5,16 n
@put ilse 3,14 n
@put lucan 5,14 n
@put osric 4,16 n
@put wick 3,15 n
@put pim 2,15 n
@look 4,13 9
bastian/grim: No.
wren: It's the only way out.
bastian: It's a hundred feet up and as wide as a cart. I'm fifty-four.
lucan: My tutor told me that it was built by a king who was afraid of rivers. It's held up for four hundred years. Mostly.
pim: What does "mostly" mean?
@look 4,3
ilse: There's nests up there. Big ones. And someone's lit a lamp at the far end.
wren: Then they knew. All right. I'll go for the top, and nobody stops to be brave.
wick: Mister Marrick says somebody always stops to be brave.`,
    opening: `
wren: If I get to the far end, we're all out. I'll need the road clear and I'll need it soon.
lucan: May I say how refreshing it is to be on the side that explains things?
bastian/grim: There's no wall on this. There's no wall on EITHER side of this.
ilse/smile: No. Not for them, either.`,
    after: `
@map aqueduct dusk
@music calm
@put wren 4,0 s
@put bastian 4,2 n
@put ilse 3,2 n
@put lucan 5,2 n
@put osric 4,4 n
@put wick 5,1 w
@put pim 3,1 e
@look 4,1 7
bastian: Fifty-four. I said fifty-four. I want it written down.
> Behind them Merrow is a scatter of lights in the rain. Nobody pays them any more. Nobody is on their side.
pim: What are we now? If we're not Vessaly's?
wren: Nine people and a bad book.
osric: It says that the largest payment yet goes out next week. All three houses at once. To arrive at the same place.
lucan: Corrin Field. My father's been writing about it for a month. "Where it will all be settled."
ilse: Three armies on one field. With somebody's thumb on every scale.
wick/sad: They're making room. In the lamp. They've been told to budge up.
wren/grim: Duke Harrod's going to be there. Everyone says that he's an honest man.
bastian: Everyone says he's a stubborn old boar.
wren: Good. I've got something to show him.`,
  },
  {
    id: 'corrin', n: 10, chapter: 2, title: 'Corrin Field', node: 'corrin', map: 'corrin', level: 10, tier: 2, pay: 1600, day: 105,
    advice: 'Go straight up the west rise, wear Harrod down, and end Wren’s turn beside him. The other two armies are happy to fight each other.',
    blurb: 'Three armies on one field. Get to Duke Harrod and make him look at a coin.',
    goal: { t: 'parley', id: 'harrod', by: 'wren', pct: 65 }, alt: [{ if: { aldous: 1 }, goal: { t: 'parley', id: 'harrod', by: 'wren', pct: 40 } }], clause: { t: 'nofall' }, must: ['wren'], max: 6, dir: 1,
    tiles: [[15, 8], [15, 7], [15, 9], [14, 8], [16, 8], [16, 7], [14, 7], [14, 9], [16, 9]],
    foes: [
      { id: 'harrod', name: 'Duke Harrod', job: 'vanguard', x: 4, y: 8, f: 'thornwald', lv: 3, boss: true, named: true, hp: 2.4, tier: 3, look: { hair: '#d8d2c4', style: 'short', beard: 'full', skin: '#e8b890', age: 'old', scale: 1.15, cape: '#2c4d2a', fem: false }, eq: { weapon: 'great3', head: 'helm3', body: 'mail3' }, skills: ['rush', 'sunplate', 'cow', 'challenge'], dir: 3, loot: 'great3' },
      { id: 't1', job: 'vanguard', x: 6, y: 7, f: 'thornwald', dir: 3 }, { id: 't2', job: 'recruit', x: 7, y: 9, f: 'thornwald', dir: 3 }, { id: 't3', job: 'ranger', x: 3, y: 6, f: 'thornwald', dir: 3 }, { id: 't4', job: 'lampwright', x: 3, y: 10, f: 'thornwald', dir: 3 }, { id: 't5', job: 'pugilist', x: 5, y: 10, f: 'thornwald', dir: 3 },
      { id: 'c1', team: 3, job: 'vanguard', x: 8, y: 2, f: 'morcant' }, { id: 'c2', team: 3, job: 'lancer', x: 10, y: 3, f: 'morcant' }, { id: 'c3', team: 3, job: 'kindler', x: 9, y: 1, f: 'morcant' }, { id: 'c4', team: 3, job: 'ranger', x: 7, y: 1, f: 'morcant' },
    ],
    cues: [
      { id: 'lamps', when: { round: 4 }, music: 'vigil', add: [{ id: 'z1', beast: 'hollow', x: 9, y: 5, team: 3 }, { id: 'z2', beast: 'hollow', x: 10, y: 10, team: 3 }, { id: 'z3', beast: 'hollow', x: 12, y: 6, team: 3 }, { id: 'z4', beast: 'hollowbow', x: 8, y: 12, team: 3 }], script: `
@flash
@shake 1
@sfx bell
@look 9,8
> Every lamp on the field lit itself.
wick/shock: They've run out of room. Some of them are getting up.
osric/shock: That's... I buried men on this field in December. I said the words over them!` },
      { id: 'har', when: { hp: ['harrod', 65] }, if: { aldous: 0 }, script: `
@look 5,8
harrod/angry: You're the one who sent my nephew home with a coin! He's talked of nothing else for two months!
wren: Did you look at it?
harrod: I threw it in the moat!
wren: I've brought another! Stand STILL!` },
      { id: 'har2', when: { hp: ['harrod', 40] }, if: { aldous: 1 }, script: `
@look 5,8
harrod/angry: You sold my nephew like a pig! Two thousand marks!
wren: Six hundred! And I'm sorry! And would you please LOOK at this!` },
    ],
    reward: ['sword3'], music: 'boss',
    before: `
@map corrin ember
@music tense
@put wren 14,8 w
@put bastian 15,7 w
@put lucan 15,9 w
@put osric 16,8 w
@put ilse 14,6 w
@put pim 16,7 w
@look 14,8 8.5
> Corrin Field, the hundred and fifth day. Green to the west. Crimson to the north. Blue somewhere in the smoke behind them. It has been going on since dawn.
pim/sad: I can't tell who's winning.
osric: Nobody. That's what it cost.
lucan: That's Harrod's banner, on the west rise. He leads from the front. It's considered very old-fashioned.
bastian: So, across a battlefield, through his guard, up to a man who's killed more people than the weather. And show him a coin.
wren: One coin. It's very small.
bastian: And if he won't look?
wren/grim: Then you're to hit him until he sits down, and I'll sit next to him.`,
    opening: `
@look 4,8
harrod/angry: More of them! Vessaly's hired knives, is it? Come on, then! I've had no breakfast!
@look 14,8
wren: Your Grace! I need a word!
@look 4,8
harrod: Have two!
@look 14,8
wren: Nobody kills him. Knock the wind out of him, and get me close enough to hold it under his nose.`,
    after: `
@map corrin ember
@music sad
@put harrod 6,8 e
@put wren 8,9 w
@put osric 9,7 w
@put bastian 9,9 w
@put lucan 10,7 w
@put wick 9,10 w
@put ilse 7,10 n
@look 7,8 7.5
@hold harrod kneel
> She held it out. He was still holding the sword. For a moment it could have gone either way.
@if aldous=0
harrod: Aldous said there was a lamp. I told him he'd had a knock on the head.
@end
harrod: Forty years I've carried a purse of that. Never looked at a coin in my life. I looked at the men.
> He turns it to the light. It's very small. It takes him a while to find it.
harrod/sad: That's a lamp.
wren: Three houses. One paymaster. Every man you lost today goes into that.
harrod: Willem got up and walked. I closed his eyes in December, and he got up and he walked.
harrod/grim: I can't call it off. You understand that? There's six thousand men out there who've lost a brother to the other side. If I say it was all for a candle, they'll hang me and carry on.
wren: Then who can?
wick: The lady who lights it. She can stop. She doesn't want to. She thinks that she's saving us.
osric: The First Keeper. Ismene. She taught me my letters.
@wait 0.5
harrod: A year and a day, is it? You've got until autumn, then, Captain. When you've a plan that needs an old fool with an army, send to me.
> At sundown both sides went back for their dead. There were fewer than there should have been.`,
  },
];

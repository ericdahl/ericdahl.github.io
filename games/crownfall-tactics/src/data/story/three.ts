import type { Encounter } from './types';

export const CH3: Encounter[] = [
  {
    id: 'windbreak', n: 11, chapter: 3, title: 'Windbreak', node: 'windbreak', map: 'windbreak', level: 12, tier: 3, pay: 1800, day: 160,
    advice: 'They come from two sides. Stay near the barn walls, where the archers cannot see you, and go for Jory when he steps up.',
    blurb: 'The company has gone to ground in a ruined barn. Somebody has told the Red Ledger which one.',
    goal: { t: 'slay', id: 'jory' }, clause: { t: 'rounds', n: 10 }, max: 6, dir: 0,
    tiles: [[5, 4], [6, 4], [4, 4], [6, 5], [7, 5], [5, 3], [6, 3], [4, 7], [6, 6], [7, 6]],
    foes: [
      { id: 'jory', name: 'Jory Kessel', job: 'envoy', x: 5, y: 11, f: 'ledger', lv: 1, boss: true, named: true, hp: 1.2, dir: 2, look: { hair: '#7a2f1e', style: 'spiky', beard: 'stubble', skin: '#f3cfae', eyes: '#4d6b46', cape: '#7a2e2a', fem: false }, eq: { weapon: 'xbow3', head: 'cap3', body: 'jack3', acc: 'cloak2' }, skills: ['unnerve', 'insult', 'word', 'rouse'], second: 'cutpurse', passives: ['soothe'], ai: 'steady', loot: 'xbow3' },
      { id: 'r1', job: 'vanguard', x: 4, y: 10, f: 'ledger', name: 'Sergeant Pike', dir: 2, lv: -1 }, { id: 'r2', job: 'duelist', x: 7, y: 10, f: 'ledger', dir: 2, lv: -1 }, { id: 'r3', job: 'ranger', x: 1, y: 6, f: 'ledger', dir: 3, lv: -1 }, { id: 'r4', job: 'ranger', x: 11, y: 6, f: 'ledger', dir: 1, lv: -1 },
      { id: 'r6', job: 'hexer', x: 7, y: 12, f: 'ledger', dir: 2, lv: -1 }, { id: 'r7', job: 'lampwright', x: 3, y: 12, f: 'ledger', dir: 2 },
    ],
    cues: [{ id: 'jo', when: { hp: ['jory', 40] }, script: `
jory: I told you it wasn't mine! That bolt! I've been telling everyone since Harrowgate!
wren/angry: Then whose was it?
jory/grim: I've been trying not to think about that!` }],
    reward: ['gloves3'], music: 'battle2',
    before: `
@map windbreak dusk
@music calm
@put wren 5,4 s
@put bastian 6,3 w
@put pim 4,7 e
@put ilse 7,5 w
@put wick 5,6 n
@put lucan 6,6 n
@put osric 4,3 s
@look 5,5 7.5
> Fifty-five days in barns and ditches. The Vigil has put a price on the company. It's a good price. Bastian is rather proud of it.
pim: Stew's up. It's turnip. It's turnip and hope.
lucan: At Blackspire we had a cook who could make a turnip taste of partridge.
ilse: What did he do with the partridge?
lucan: You know, nobody ever asked.
wick: Mister Marrick used to like turnips.
wren: He hated turnips.
wick/smile: He says he was being polite. Thirty years.
> It's the first time anyone has laughed since Corrin.
@wait 0.4
@face ilse s
ilse/grim: Birds have stopped.
bastian: How many?
wren: ...Seven. And I know that whistle. Put out the fire.`,
    opening: `
@look 5,11
jory: Evening, Wren! Nice barn! I've been told it's you or me, and I've always been fond of me!
@look 5,5
wren: Who's paying, Jory?
@look 5,11
jory: Does it matter?
@look 5,5
wren: Look under the chin!`,
    after: `
@map windbreak dusk
@music sad
@put jory 4,9 n
@put wren 4,7 s
@put bastian 6,7 s
@put ilse 7,8 w
@put osric 7,7 s
@look 5,8 7
@hold jory kneel
jory: Go on, then. I would.
wren: Turn it over first.
> He has a good handful of it. He tips it out on the grass. He turns over one, and then another, and then all of them, faster and faster.
jory/shock: All of it. That's all of it. That's everything I've got.
jory/sad: The lad on the roof in Harrowgate. New boy. Lovely shot. Brought his own bow. He had a letter from a priest and I took him on because he was cheap.
@wait 0.5
jory/sad: I liked Marrick. I owed him forty marks.
bastian: He knew. He said you were good for it.
@hold jory idle
wren: Where's the money made?
jory: Candlewick. The old bell foundry. They bring it out at night in candle boxes. I've guarded the wagons. I thought it was candles. No. That's a lie. I thought it was better not to think.
@choice jory What becomes of Jory Kessel? | Let him go: somebody ought to be loud about this | Ask him to stay: he can talk, and he can shoot | Take his crossbow and his clean money: 1,500 marks
@if jory=0
wren: Go home, Jory.
jory/smile: With what? I'm not touching that stuff. ...I'll tell the other companies. They'll not believe me. But I shall be very loud, and very annoying, and it seems to me that somebody ought to be.
@end
@if jory=1
wren: There's turnip. It's not good.
jory/shock: You're asking me to supper?
wren: I'm asking you to stay. I've got nine people who can fight and not one who can talk.
bastian/angry: I can talk.
@wait 0.4
jory/smile: ...You see her difficulty. All right, Captain. I'll want a share. I'll want it in turnips.
@join jory
@end
@if jory=2
wren/grim: You guarded the wagons. You can pay for some of what was in them. Leave the bow as well.
jory/sad: That's most of what I had left. No. No, that's fair. You're getting good at this, Wren. I'm not sure I'd want to be.
@marks 1500
@item xbow3
@gone jory
@end`,
  },
  {
    id: 'blackspire', n: 12, chapter: 3, title: 'Blackspire', node: 'blackspire', map: 'blackspire', level: 13, tier: 3, pay: 2200, day: 172,
    advice: 'Spread out, or Lord Cassian will burn three of you at once. Keep something back for when he gets up again.',
    blurb: 'Lucan is going home. He has asked, very politely, whether anybody would care to come with him.',
    goal: { t: 'slay', id: 'cassian' }, clause: { t: 'nofall' }, must: ['lucan'], max: 6, dir: 2,
    tiles: [[5, 14], [6, 14], [7, 14], [5, 13], [6, 13], [7, 13], [6, 15], [5, 15], [7, 15]],
    foes: [
      { id: 'cassian', name: 'Lord Cassian', job: 'kindler', x: 6, y: 1, f: 'morcant', lv: 2, boss: true, named: true, hp: 1.75, pw: 0.86, ai: 'steady', look: { hair: '#d8d2c4', style: 'long', beard: 'moustache', skin: '#f0c6a0', age: 'old', eyes: '#ffb050', scale: 1.12, cape: '#2a2230', fem: false }, eq: { weapon: 'rod3', head: 'hood3', body: 'robe3', acc: 'charm2' }, skills: ['fire2', 'storm2', 'frost2'], second: 'hexer', loot: 'rod4' },
      { id: 'n1', job: 'vanguard', x: 4, y: 8, f: 'morcant' }, { id: 'n2', job: 'vanguard', x: 8, y: 8, f: 'morcant' }, { id: 'n3', job: 'lancer', x: 6, y: 6, f: 'morcant' }, { id: 'n4', job: 'ranger', x: 1, y: 6, f: 'morcant', ai: 'hold' }, { id: 'n6', job: 'lampwright', x: 5, y: 4, f: 'vigil' },
    ],
    cues: [{
      id: 'lit', when: { hp: ['cassian', 50] }, music: 'boss',
      change: { id: 'cassian', heal: 25, ma: 2, sp: 2, skills: ['fire3', 'storm2', 'chorus', 'leech'] },
      add: [{ id: 'z1', beast: 'hollow', x: 4, y: 5 }, { id: 'z2', beast: 'hollow', x: 8, y: 5 }],
      script: `
@look 6,2
@flash
@shake 1.4
cassian: There. Do you see? It doesn't hurt. You have been so frightened of me, Lucan, and it doesn't even hurt.
> The light comes out between his fingers, and from under his collar, and behind his eyes.
lucan/shock: ...Father?
wick/sad: There's hardly any of him in there. There's a lot of other people.`,
    }],
    reward: ['great4'], music: 'battle2',
    before: `
@map blackspire indoor
@music vigil
@put cassian 6,1 s
@put lucan 6,7 n
@put wren 6,12 n
@put bastian 5,13 n
@put wick 7,13 n
@look 6,6 9.5
> Blackspire, at two in the morning. Every window is lit. There are no servants.
lucan: Hello, Father. I've brought some friends home. I know that you prefer notice.
cassian: Lucan. Come in out of the dark. I was about to send for you.
lucan: No you weren't.
cassian: No. I wasn't. I find that I don't bother to lie now. It's such a saving of time.
lucan: They're saying you've a will. The king's. Naming you.
cassian: I drew it up myself. It doesn't matter. None of us was ever going to be king. A throne that's empty for a year and a day passes in trust to the Vigil. It's a very old statute. I found it. I was proud of that.
@look 6,11
wren/shock: That's what the date is. In the book.
osric: They don't need anybody to win. They only need nobody to.
@look 6,3
cassian/smile: And then there will be no more kings, or wars, or sons. Just one light, and everyone in it. She showed me. I cried, Lucan. I hadn't in thirty years.
lucan/sad: You never even wrote that you were unhappy.
cassian: Why would I have written it to you?`,
    opening: `
lucan: Captain, I should like to be the one who puts him out. If it's all the same to you.
wren: We'll get you there.`,
    after: `
@map blackspire indoor
@music sad
@put cassian 6,3 s
@put lucan 6,4 n
@put wren 6,7 n
@put wick 7,7 n
@put bastian 4,9 n
@look 6,4 7
@hold cassian kneel
cassian/sad: ...It's got dark.
lucan: It's two in the morning, Father.
cassian: Is it? I must have dropped off. Lucan, you're... You've got tall. When did you
@fall cassian
@wait 1
> The lamp on his desk had gone out. Lucan stood it carefully on its end, the way you'd right a chair.
lucan: He asked me when I got tall.
wren: I'm so sorry.
lucan/sad: No, no. That's the longest conversation we've had. I shall think it over for years.
@wait 0.5
wick: He isn't in there. In the lamp. You put him out before it could take him.
lucan: Then where is he?
wick/smile: I don't know. Isn't that nice?`,
  },
  {
    id: 'mint', n: 13, chapter: 3, title: 'Candlewick Mint', node: 'candlewick', map: 'mint', level: 14, tier: 3, pay: 2600, day: 190,
    advice: 'Four fires, and nobody has to be beaten. Two are close by on the left and right. Send your quickest pair for those at the back.',
    blurb: 'The old bell foundry at Candlewick. No bell has come out of it in two years.',
    goal: { t: 'touch', n: 4, left: [[4, 2], [10, 2], [3, 8], [11, 8]], what: 'Put out all four fires', done: 'Out!' }, clause: { t: 'rounds', n: 9 }, max: 6, dir: 2,
    hazards: [{ id: 'pour', kind: 'pour', next: 3, every: 2, pct: 18, st: 'burn', name: 'The metal runs over', warn: 'The channels are filling', sets: [
      [[5, 6], [6, 6], [7, 6], [8, 6], [9, 6]],
      [[4, 4], [4, 5], [4, 6], [4, 7], [3, 4], [3, 5], [3, 6], [3, 7]],
      [[10, 4], [10, 5], [10, 6], [10, 7], [11, 4], [11, 5], [11, 6], [11, 7]],
    ] }],
    tiles: [[7, 11], [6, 11], [8, 11], [9, 12], [6, 12], [8, 12], [5, 11], [10, 11], [5, 12]],
    chests: [{ x: 13, y: 1, marks: 1800 }],
    foes: [
      { id: 'dunstan', name: 'Assayer Dunstan', job: 'waywarden', x: 7, y: 1, f: 'vigil', lv: 2, boss: true, named: true, hp: 2.3, ai: 'steady', look: { hair: '#7a4a26', style: 'bald', beard: 'full', skin: '#d69c70', scale: 1.2, fem: false }, eq: { weapon: 'axe3', head: 'cap3', body: 'jack3', acc: 'gloves3' }, skills: ['ground', 'stoneskin', 'slam', 'shockwave'], second: 'pugilist', passives: ['surefoot'], loot: 'axe4' },
      { id: 'p1', job: 'vanguard', x: 6, y: 6, f: 'vigil' }, { id: 'p2', job: 'vanguard', x: 8, y: 6, f: 'vigil' }, { id: 'p3', beast: 'hollow', x: 3, y: 6 }, { id: 'p4', beast: 'hollow', x: 11, y: 6 }, { id: 'p5', job: 'kindler', x: 5, y: 2, f: 'vigil' }, { id: 'p6', job: 'ranger', x: 9, y: 2, f: 'vigil' }, { id: 'p7', beast: 'hollow', x: 3, y: 9 }, { id: 'p8', beast: 'wisp', x: 12, y: 9 },
    ],
    cues: [{ id: 'sab', when: { round: 3 }, script: `
@put sable 0,2 e
@look 1,2
sable: Dunstan. You're needed at the north door.
dunstan: There's no north door!
sable: Isn't there? I must have locked it, then.
@gone sable
@look 7,9
wren: Was that... Did she just shut his guards out?
wick/smile: She's still thinking about the step.` }],
    reward: ['charm3'], music: 'battle2',
    before: `
@map mint forge
@music tense
@put dunstan 7,6 s
@put wren 7,11 n
@put bastian 6,12 n
@put osric 8,12 n
@put ilse 5,11 n
@put lucan 9,12 n
@look 7,10 9
> Candlewick. Three presses, two furnaces, and enough silver to float a ship. The workers don't look up. The workers haven't looked up in some time.
osric/shock: Captain. Don't look at the ones by the furnaces.
wren: Are they
osric: It says "labour, no wages" in the book. I thought that was a clerical error.
dunstan: Mind the drip there. It'll take your foot off.
> He's a big, tidy man, with a jeweller's glass pushed up on his forehead.
dunstan: You'll be the Penny. I've got one of yours here. I bought it for the collection. You can't get the bend like that with a machine.
wren/angry: You're striking coin to pay for a war.
dunstan: I'm striking good coin. Nine parts in ten. There's some would have cut it with lead, but I said no, if men are going to die for it, it ought to be proper.
bastian/grim: He means it. God help us, he actually means it.`,
    opening: `
dunstan: Stand off the presses, please, and nobody goes in the metal. The channels run over every little while. You'll see them fill. I'd step back when they do.
wren/shock: Why would you TELL us that?
dunstan: It's a workshop. There's rules.
wren: Bastian. What happens to a furnace if you leave it to go cold?
bastian/smile: Cracks right down the middle. Takes a year to build another.
wren: We haven't got a year. Neither have they. Two crucibles at the back, two presses down here. Four fires. Split up, put them out, and never mind who's left standing.`,
    after: `
@map mint forge
@music tense
@put wren 7,9 n
@put bastian 5,10 n
@put osric 8,10 n
@put sable 7,3 s
@put wick 8,11 n
@look 7,7 8
@hold sable idle
bastian: That's the last of the fires. Hark at that. That's a lovely sound.
@sfx slam
@shake 1.5
> That left the silver. It was stacked to the rafters, struck and unstruck, nine parts in ten. It was the most money that any of them had ever seen.
@choice silver What becomes of the silver? | Leave it to go cold: take one steel die, as proof | Fill the wagon: 4,000 marks | Give it to the ones by the furnaces who can still stand
@if silver=0
osric: The die. The one that strikes the chin. Nobody can look at that and tell me it's a candle order.
wren: That's all we take. Lock the rest in.
@end
@if silver=1
bastian/grim: It's got lamps on it, Captain. All of it.
wren: It's got bread on it. It's got boots on it. Load the wagon.
wick/sad: They'll be able to see where it goes.
@marks 4000
@end
@if silver=2
> There were eleven who could still stand. They didn't cheer. One of them picked up a bar, looked at it, and used it to break the lock on the outside door.
wren: There's more than you can carry. Come back for it. Bring your families.
wick/smile: One of them says thank you. He'd forgotten that he could.
@end
@face wren n
wren: You held the door.
sable: I shut a door. I do that.
wick: It was blue.
sable/angry: Stop it.
@wait 0.5
sable/sad: I've never been to Harrowgate, except to work. I don't have a family. I've got a cell and a whetstone. So whose house is it?
osric: How long have you been with the Vigil?
sable: Always.
osric/sad: You're about thirty. What do you remember from before you were, say, twenty?
> She opens her mouth to answer. She stands there with it open.
@wait 0.8
sable/shock: ...Nothing. I don't remember anything.
wick/sad: They had some left over. They wanted to see if they could put someone back.
sable/grim: Harrowgate. She's sending the rest of the lamps to Harrowgate. Tonight. All of them, at once. It's the biggest town there is, and they're running short.
wren/shock: Short of what?
sable: You know what.`,
  },
  {
    id: 'bells', n: 14, chapter: 3, title: 'The Bells of Harrowgate', node: 'harrowgate', map: 'bells', level: 16, tier: 3, pay: 2600, day: 193,
    advice: 'Get between the Hollows and the girl first. Light and fire hurt the dead most, and mending hurts them too.',
    blurb: 'Harrowgate is burning, and its dead are up and walking.',
    goal: { t: 'rout' }, clause: { t: 'keep', ids: ['girl', 'baker', 'ringer'] }, protect: ['girl'], max: 6, dir: 2,
    tiles: [[6, 11], [5, 11], [7, 11], [8, 11], [5, 12], [7, 12], [8, 12], [5, 13], [7, 13]],
    guests: [{ id: 'sable', x: 11, y: 11, dir: 1 }],
    foes: [
      { id: 'girl', name: 'Dilly Cobb', team: 2, job: 'recruit', x: 7, y: 8, f: 'folk', look: { fem: true, hair: '#c99a4a', style: 'braid', skin: '#f3cfae', age: 'young', scale: 0.85, beard: undefined }, skills: [], ai: 'flee', eq: {}, lv: -4 },
      { id: 'baker', name: 'Tam Cobb', team: 2, job: 'recruit', x: 8, y: 7, f: 'folk', look: { fem: false, hair: '#c99a4a', style: 'curly', skin: '#f3cfae' }, skills: ['stone', 'barge'], eq: { weapon: 'knife1' }, ai: 'steady', lv: -1 },
      { id: 'ringer', name: 'Old Nettles', team: 2, job: 'recruit', x: 5, y: 8, f: 'folk', look: { fem: false, hair: '#d8d2c4', style: 'bald', beard: 'full', skin: '#e8b890', age: 'old' }, skills: ['lend'], eq: { weapon: 'axe1' }, ai: 'steady', lv: -1 },
      { id: 'z1', beast: 'hollow', x: 6, y: 3 }, { id: 'z2', beast: 'hollow', x: 9, y: 4 }, { id: 'z3', beast: 'hollow', x: 1, y: 5 }, { id: 'z4', beast: 'hollow', x: 11, y: 5 }, { id: 'z5', beast: 'hollowbow', x: 3, y: 3 }, { id: 'z6', beast: 'hollowbow', x: 13, y: 8 }, { id: 'z7', beast: 'direwolf', x: 5, y: 2, lv: 1 }, { id: 'za', beast: 'direwolf', x: 9, y: 2, lv: 1 }, { id: 'zb', beast: 'wisp', x: 6, y: 5, lv: 1 },
      { id: 'saint', beast: 'saint', x: 7, y: 1, boss: true, hp: 1.25, lv: 1, name: 'The Hollow Saint' },
      { id: 'y1', if: { silver: 1 }, beast: 'hollow', x: 12, y: 3, lv: 1 }, { id: 'y2', if: { silver: 1 }, beast: 'direwolf', x: 7, y: 2, lv: 1 }, { id: 'y3', if: { silver: 1 }, beast: 'hollowbow', x: 10, y: 3 },
      { id: 'm1', if: { silver: 2 }, team: 2, name: 'Foundryman', job: 'waywarden', x: 3, y: 9, f: 'folk', eq: { weapon: 'axe3', body: 'jack2' }, dir: 2, ai: 'charge' }, { id: 'm2', if: { silver: 2 }, team: 2, name: 'Foundryman', job: 'pugilist', x: 9, y: 9, f: 'folk', eq: { body: 'jack2' }, dir: 2, ai: 'charge' },
    ],
    cues: [{ id: 'more', when: { round: 3 }, add: [{ id: 'zc', beast: 'hollow', x: 0, y: 9 }, { id: 'z8', beast: 'hollow', x: 0, y: 7 }, { id: 'z9', beast: 'hollow', x: 13, y: 4 }], script: `
ringer: They're coming up the Tanner's Row! That's my wife's grave up there! Oh, don't let it be Margery!` }, { id: 'late', when: { round: 5 }, add: [{ id: 'zd', beast: 'hollow', x: 7, y: 0 }, { id: 'ze', beast: 'direwolf', x: 11, y: 1 }, { id: 'zf', beast: 'hollowbow', x: 6, y: 0 }], script: `
@sfx bell
wick/sad: That one was the schoolmaster. He says to tell the girl that she can have Friday off.` }],
    joins: ['sable'], reward: ['staff4'], music: 'boss',
    before: `
@map bells ember
@music tense
@put girl 7,8 s
@put baker 8,7 s
@put ringer 5,8 e
@put wren 6,11 n
@put bastian 5,11 n
@put sable 8,11 n
@put wick 7,12 n
@put osric 5,12 n
@look 6,9 8.5
@sfx bell
> You could see it from the hill road. You could hear it, too. Somebody was still ringing the bell.
baker: Get back, Dilly! Get behind the fountain!
girl/sad: But it's Grandad!
baker/shock: It's not Grandad, love. It's only got his coat on.
@face sable w
sable/shock: ...I know this square.
@walk sable 8,9
sable: There's a street behind the baker's. There's a step, and it's loose, and you have to miss it. He was always going to mend it.
wren: Sable. Which side are you on?
sable/grim: I don't know who I am, Captain. Ask me an easier one.
wick: Her name was Annis.
@wait 0.7
sable/sad: ...Later. Tell me later. Give me something to hit.`,
    opening: `
@if silver=1
@look 8,12
wick/shock: They're all looking at the wagon! They can see it! It's lit up like a window!
wren/sad: ...The silver. We've brought it into the middle of a town.
@look 6,9
@end
@if silver=2
@look 3,9
> Two big men in leather aprons came round the corner at a run, carrying hammers. They had come fourteen miles to say thank you.
@look 6,9
@end
wren: Three people in the square. We get them out. All three of them. I'm not counting any higher than that tonight.
osric: They hate the light. It's what they're made of, but they can't bear to see it. Use it.`,
    after: `
@map bells ember
@music sad
@put wren 6,9 n
@put sable 8,3 n
@put wick 8,5 n
@put girl 7,8 n
@put bastian 5,10 n
@put osric 7,10 n
@put lucan 9,9 n
@look 7,7 8
> At dawn it rained, and that did for most of the fires. The streets were full of people sitting on kerbs.
> Behind the baker's there was a house with a blue door. An old man opened it. He looked at Sable for a very long time, and he didn't say anything at all, and he stood aside to let her in.
> She was gone an hour.
@walk sable 8,4 8,7
sable: He mended the step.
@wait 0.6
bastian/grim: I make it four hundred, Captain. That's the ones who were alive at supper.
wren: How long have we got? Till the year and the day.
osric: A hundred and seventy-three days. Then the throne's hers by law, and nobody may lift a hand to her. Not that they'd want to. She'll have an army that doesn't eat.
wren/angry: No more barns. No more asking quietly.
wren/grim: Send to Harrod. Send to the Duchess, and tell her that she still owes me dinner. Lucan, what's left of your father's men?
lucan: About three thousand, and all very embarrassed.
wren: Tell them Sallow Ford, before the year's out. All three. I want them to stand on one side of a river.`,
  },
];

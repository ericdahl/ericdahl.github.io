import type { Encounter } from './types';

export const CH4: Encounter[] = [
  {
    id: 'bank', n: 15, chapter: 4, title: 'One Bank', node: 'ford', map: 'bank', level: 18, tier: 4, pay: 3200, day: 352,
    blurb: 'Three houses have come to Sallow Ford. They are standing on three different banks, and there are only two.',
    goal: { t: 'rout' }, clause: { t: 'nofall' }, max: 6, dir: 2,
    tiles: [[5, 10], [4, 10], [6, 10], [5, 9], [7, 9], [4, 9], [3, 9], [5, 11], [6, 11]],
    foes: [
      { id: 'a1', team: 2, name: 'Vessaly Marshal', job: 'vanguard', x: 9, y: 9, f: 'vessaly', dir: 2, ai: 'steady', look: { fem: true, hair: '#7a4a26', style: 'bun', skin: '#8c5636', beard: undefined } },
      { id: 'a2', team: 2, name: 'Ser Aldous', job: 'lancer', x: 10, y: 9, f: 'thornwald', dir: 2, look: { fem: false, hair: '#a8692f', style: 'short', beard: 'moustache', skin: '#f3cfae', cape: '#2c4d2a' } },
      { id: 'a3', team: 2, name: 'Morcant Captain', job: 'duelist', x: 11, y: 8, f: 'morcant', dir: 2 },
      { id: 'v1', job: 'vanguard', x: 4, y: 4, f: 'vigil', lv: 1 }, { id: 'v2', job: 'lancer', x: 5, y: 3, f: 'vigil' }, { id: 'v3', job: 'lampwright', x: 4, y: 2, f: 'vigil' }, { id: 'v4', job: 'kindler', x: 6, y: 3, f: 'vigil' }, { id: 'v5', job: 'ranger', x: 9, y: 3, f: 'vigil' },
      { id: 'z1', beast: 'hollow', x: 9, y: 5 }, { id: 'z2', beast: 'hollow', x: 11, y: 5 }, { id: 'z3', beast: 'hollow', x: 7, y: 4 }, { id: 'v7', job: 'duelist', x: 7, y: 2, f: 'vigil' }, { id: 'saint', beast: 'saint', x: 5, y: 1, boss: true, hp: 1.3, lv: 1 },
    ],
    cues: [{ id: 'more', when: { round: 3 }, add: [{ id: 'z4', beast: 'direwolf', x: 11, y: 3 }, { id: 'z5', beast: 'direwolf', x: 2, y: 3 }, { id: 'v6', job: 'hexer', x: 5, y: 1, f: 'vigil' }], script: `
@look 9,9
a2: Madam! Your left!
a1: I see it! ...Thank you!
@look 5,10
bastian/smile: Hear that, Captain? That's a Thornwald saying "madam" to a Vessaly.` }],
    reward: ['boots4'], music: 'battle2',
    before: `
@map bank snow
@music calm
@put wren 6,9 n
@put bastian 5,10 n
@put ysolde 9,9 w
@put harrod 8,10 e
@put lucan 7,9 e
@put osric 4,9 e
@put marshal 10,9 w
@put aldous 9,11 n
@look 7,9 8
> It took all summer. Lucan wrote forty letters. Jory Kessel stood on tables in every tavern from Merrow to the pass, and was very loud, and very annoying. It snowed early that year.
harrod: I said I'd come. I never said I'd stand next to THAT.
ysolde: I've brought eight thousand men and my own chair, Harrod. Do try to rise to it.
harrod: You sold these people! For twelve thousand!
ysolde/sad: Yes.
@wait 0.5
ysolde: Four hundred, in Harrowgate. I had it read to me, name by name. It took most of an afternoon. I should like to stop being a person who couldn't afford to know.
wren: Marrick brought us here a year ago to watch a box. This is the place. That's his cart.
wren: I've got nothing clever. There's a law that says in fourteen days the throne's hers. You three can't agree on who sits in it. Fine. Don't. Just agree that it isn't her.
lucan: As a lawyer's son, I'd call that a consensus.
harrod/smile: Hah! I could agree to that.
ysolde/smile: God help us. So could I.
ilse/shock: Captain! North bank!
@look 6,3
@sfx bell
> They came down the hill in white, with lamps, in good order. Behind them came everyone else. They'd been collecting for a year.`,
    opening: `
wren: One side of the river! That's all I asked! Whatever's on the other side, we stop it!
harrod: Aldous! Marshal! With the Captain! That's an ORDER, whoever's man you are!`,
    after: `
@map bank snow
@music calm
@put wren 6,9 n
@put harrod 8,9 w
@put ysolde 9,9 w
@put lucan 7,11 n
@put osric 5,9 e
@put wick 5,10 e
@put bastian 4,10 e
@look 7,9 7.5
harrod: They held. By God, they all held. I saw a Morcant boy carrying one of mine.
osric: That was her field army. All that's left is the mother house. Hallowmere. It's on a rock in the sea, and there's one road, and it's under water for half the day.
ysolde: We can't take an army down that.
wren: No. You can stand on the shore and look like you might.
bastian: And us?
wren/smile: Nine people and a wagon with a bad wheel. Nobody ever counts us.
@wait 0.4
wick: Mister Marrick says to come and see him.
wren/shock: See him?
wick/sad: He's underneath. They've put him on the door.`,
  },
  {
    id: 'causeway', n: 16, chapter: 4, title: 'The Causeway', node: 'causeway', map: 'causeway', level: 19, tier: 4, pay: 3400, day: 364,
    blurb: 'The sea road to Hallowmere. The tide is out until midnight.',
    goal: { t: 'slay', id: 'gatecap' }, clause: { t: 'rounds', n: 9 }, max: 6, dir: 2,
    tiles: [[5, 16], [6, 16], [7, 16], [5, 17], [6, 17], [7, 17], [4, 17], [4, 16], [8, 17]],
    foes: [
      { id: 'gatecap', name: 'Gate Captain Roe', job: 'lancer', x: 6, y: 2, f: 'vigil', lv: 2, boss: true, named: true, hp: 1.35, look: { fem: true, hair: '#c99a4a', style: 'bob', skin: '#b87a4e', beard: undefined, scar: false, cape: '#e2813a' }, eq: { weapon: 'spear4', off: 'shield3', head: 'helm3', body: 'mail3', acc: 'spring2' }, skills: ['vault2', 'skewer', 'brace', 'sweep'], second: 'vanguard', loot: 'spear4' },
      { id: 's1', job: 'vanguard', x: 6, y: 12, f: 'vigil', lv: -1 }, { id: 's2', job: 'lancer', x: 4, y: 13, f: 'vigil', lv: -1 }, { id: 's3', job: 'ranger', x: 8, y: 8, f: 'vigil', lv: -1, pw: 0.9 }, { id: 's5', job: 'hourkeeper', x: 6, y: 6, f: 'vigil' },
      { id: 's6', job: 'kindler', x: 7, y: 5, f: 'vigil', lv: -2 }, { id: 's7', beast: 'harpy', x: 9, y: 7, lv: -2, pw: 0.85 }, { id: 's8', beast: 'harpy', x: 3, y: 8, lv: -2, pw: 0.85 },
    ],
    cues: [{ id: 'tide', when: { round: 5 }, script: `
@sfx fx_wave
@shake 0.7
pim/shock: The road's getting narrower! Is the road meant to get narrower?
bastian: That's the tide, lad! WALK!` }],
    reward: ['cap4'], music: 'battle2',
    before: `
@map causeway storm
@music tense
@put wren 6,16 n
@put bastian 5,16 n
@put pim 7,16 n
@put ilse 4,17 n
@put sable 8,17 n
@put osric 6,17 n
@look 6,15 9
> Three hundred and sixty-four days. On the shore behind them, eleven thousand campfires. Harrod had told his men to light two each.
osric: I came up this road when I was nine. They gave me an orange. I'd never had an orange. I thought, whatever these people want, I'll do it.
sable: There's a gate, then a yard, then a stair down. Roe has the gate. She's good. She won't talk to you. She's not wicked. She just stands where she's put.
wren: So did you.
sable: Yes.
@face sable w
sable: The child told me the rest. Annis. I was a baker's daughter. I got a fever. Dad paid the Vigil to look after me.
@wait 0.5
sable: When that lamp goes out, I think that I go with it. I'd like it if nobody made a fuss.
wren/shock: Sable. We can find another
sable/smile: Captain. I've been dead for ten years. I've had a whole extra autumn. Come on, before the tide does.`,
    opening: `
@look 6,3
gatecap: This road is closed.
@look 6,16
wren: On whose word?
@look 6,3
gatecap: It was closed when I got here.`,
    after: `
@map causeway storm
@music tense
@put wren 6,3 n
@put gatecap 6,2 s
@put sable 7,3 n
@put bastian 5,4 n
@put osric 7,5 n
@look 6,3 7.5
@hold gatecap kneel
gatecap/sad: I put my brother in there. In the lamp. They said that he'd be warm.
wick/shock: Is he Col?
gatecap/shock: ...Yes.
@put wick 5,3 e
wick: He says it's been long enough, and will you please open the door.
@wait 0.9
> Gate Captain Roe got up. She took off a ring of keys the size of a dinner plate, and she put it in the girl's hands. Then she sat down on the step, in the rain, with her back to them, and she faced the sea.`,
  },
  {
    id: 'ossuary', n: 17, chapter: 4, title: 'The Ossuary', node: 'hallowmere', map: 'ossuary', level: 20, tier: 4, pay: 3600, day: 365,
    blurb: 'Under the mother house. Marrick is on the door.',
    goal: { t: 'slay', id: 'marrick2' }, clause: { t: 'nofall' }, max: 6, dir: 2,
    tiles: [[6, 11], [7, 11], [5, 11], [8, 11], [6, 12], [7, 12], [5, 12], [8, 12], [6, 13]],
    foes: [
      { id: 'marrick2', name: 'Marrick', job: 'duelist', x: 7, y: 2, f: 'penny', lv: 1, boss: true, named: true, hp: 1.7, undead: true, look: { fem: false, hair: '#8a8a8c', style: 'long', beard: 'moustache', skin: '#c9cbb8', age: 'old', eyes: '#ffb050', c1: '#4a5f6b', c2: '#ffb050', scale: 1.05 }, eq: { weapon: 'sword4', off: 'sword4', head: 'cap4', body: 'jack4' }, skills: ['vein', 'crescent', 'draw', 'mercy', 'mooncut'], passives: ['catch', 'move1'] },
      { id: 'o1', beast: 'hollow', x: 5, y: 5 }, { id: 'o2', beast: 'hollow', x: 9, y: 5 }, { id: 'o3', beast: 'hollowbow', x: 3, y: 4 }, { id: 'o4', beast: 'hollowbow', x: 10, y: 4 }, { id: 'o5', beast: 'hollow', x: 6, y: 7, name: 'Hollow Knight', hp: 1.3, lv: 1 }, { id: 'o6', beast: 'direwolf', x: 2, y: 7 }, { id: 'o7', beast: 'direwolf', x: 11, y: 7 },
      { id: 'o9', job: 'lampwright', x: 8, y: 1, f: 'vigil' },
    ],
    cues: [{ id: 'mar', when: { hp: ['marrick2', 50] }, script: `
marrick2/sad: ...Wren. How many?
wren/sad: Six. I count six. You've got one hiding behind the pillar on the left.
marrick2/smile: Good. Left foot first, then. I always drop my shoulder. You know that.` }],
    joins: [], reward: ['sword5', 'penny'], music: 'vigil',
    before: `
@map ossuary crypt
@music vigil
@put wren 6,11 n
@put bastian 7,11 n
@put osric 8,12 n
@put wick 5,12 n
@put marrick2 7,3 s
@look 6,9 9
> Under Hallowmere, everything is shelves. Every name is written very neatly.
osric: That's my hand. I wrote these labels. I was so proud of my capitals.
wick/sad: He's just there.
@look 7,4 7.5
> He was standing in front of the stair, with a sword in each hand. Somebody had brushed his coat. There was a hole in it, on the left side, about where a bolt would go.
wren/shock: ...Captain?
marrick2: This road is closed.
bastian/sad: Oh, you daft old man. What have they done to you.
marrick2: It's very bright. There's nowhere to sit down. This road is closed.
wren/sad: Can you hear me? It's me. It's Wren. I signed the company to Vessaly and I got us sold, and I got us hunted, and I think that I've started a, I don't know what I've started. I've been counting everything for a year and it doesn't come out. I need you to tell me if
marrick2: Wren.
@wait 0.9
marrick2: ...You'll call this one.`,
    opening: `
bastian/sad: I'll do it, lass. You needn't.
wren/sad: No. He asked me.`,
    after: `
@map ossuary crypt
@music sad
@put marrick2 7,4 s
@put wren 7,5 n
@put bastian 6,6 n
@put wick 8,5 w
@put pim 5,8 n
@look 7,5 6.5
@hold marrick2 kneel
@hold wren kneel
marrick2: That's better. Oh, that's a good deal better. I can feel my knees.
wren/sad: I turned the coin over. I asked. I asked everybody.
marrick2/smile: Loudly?
wren: No. Quietly.
marrick2: Well. That's why you're still here.
bastian/sad: You owe me for nine weeks.
marrick2/smile: Jory owes me forty. Get it off him.
@wait 0.6
marrick2: Have you still got it?
> She took it off over her head. It was warm. That was only from her neck.
marrick2: It never stopped an arrow, you know. I bent it in a door. I just thought we could do with a story.
@fall marrick2
@wait 1.4
wick: He's gone.
wren/sad: In the lamp?
wick/smile: No. He just went.
> Nobody said anything for a bit. Then Bastian picked up one of the swords, and he wiped it, and he held it out to her by the blade.
bastian: Up, then. Captain.`,
  },
  {
    id: 'greatlamp', n: 18, chapter: 4, title: 'The Great Lamp', node: 'hallowmere', map: 'greatlamp', level: 21, tier: 4, pay: 0, day: 366,
    blurb: 'The top of the tower. It is one hour to midnight, and then it is the law.',
    goal: { t: 'slay', id: 'ismene' }, max: 6, dir: 2,
    tiles: [[7, 12], [6, 12], [8, 12], [6, 13], [8, 13], [5, 13], [4, 11], [5, 11], [9, 11]],
    foes: [
      { id: 'ismene', name: 'First Keeper Ismene', job: 'keeper', x: 7, y: 5, f: 'vigil', lv: 2, boss: true, named: true, hp: 2.1, ai: 'steady', look: { body: 'human', fem: true, hair: '#e8e0d0', style: 'long', skin: '#f3cfae', c1: '#efe6d2', c2: '#e2813a', age: 'old', eyes: '#a8692f', crown: true, beard: undefined, scar: false }, eq: { weapon: 'staff4', head: 'hood4', body: 'robe4', acc: 'charm3' }, skills: ['glare', 'mend2', 'halo', 'hush', 'stop'], passives: ['habit'] },
      { id: 'i1', job: 'vanguard', x: 5, y: 7, f: 'vigil' }, { id: 'i2', job: 'vanguard', x: 9, y: 7, f: 'vigil' }, { id: 'i3', job: 'lancer', x: 7, y: 9, f: 'vigil' }, { id: 'i4', job: 'invoker', x: 6, y: 4, f: 'vigil' }, { id: 'i5', job: 'ranger', x: 11, y: 6, f: 'vigil', lv: -1 }, { id: 'i6', job: 'hexer', x: 3, y: 6, f: 'vigil' },
    ],
    cues: [{
      id: 'crown', when: { hp: ['ismene', 35] }, music: 'final',
      change: { id: 'ismene', heal: 100, hp: 1.1, ma: 2, sp: 2, body: 'ismene', name: 'Ismene, Lamp Eternal', skills: ['glare', 'chorus', 'lampbeam', 'toll', 'years', 'leech'], free: true },
      add: [{ id: 'j1', beast: 'saint', x: 4, y: 7, hp: 0.6 }, { id: 'j2', beast: 'wisp', x: 10, y: 7 }, { id: 'j3', beast: 'wisp', x: 7, y: 3 }],
      script: `
@look 7,5 9
ismene/sad: I'm eighty-one. I've buried everyone that I ever taught to read. Do you know what I hated? That it stopped. You'd have somebody, a whole person, with all their jokes. And it just stopped.
osric/sad: It's meant to stop, Mother.
ismene: No. I won't have it.
@flash
@shake 2
@sfx fx_darkbig
> She put her hand through the glass.
@flash
wick/shock: She's got in with them! They don't WANT her!`,
    }],
    music: 'boss',
    before: `
@map greatlamp lamp
@music vigil
@put ismene 7,5 s
@put wren 7,12 n
@put bastian 6,12 n
@put osric 8,12 n
@put wick 6,13 n
@put sable 8,13 n
@look 7,9 10
> At the top of Hallowmere there is no roof. There's only the Lamp, and the sea a long way down. It was an hour to midnight.
ismene: Osric. You've lost weight. Did you eat, on the way?
osric/sad: Yes, Mother.
ismene/smile: And there's Wick, and Annis. And you're the Captain. You've come all this way, and in such awful weather. Come and get warm.
wren: You killed four hundred people in Harrowgate.
ismene: I brought them in. It's not the same, dear. In an hour there'll be a law, and nobody will ever have to fight about a chair again. And nobody will be lost. Not one. Not ever. Isn't that what you want? I could have him here for you. I could have him here tonight.
@wait 0.8
wren/sad: ...He said there was nowhere to sit down.
ismene: Who did?
wren/angry: All of them! She's been telling you for years! A little girl's been telling you, at breakfast! You've got ten thousand people in there, and they are TIRED!
@wait 0.6
ismene/grim: They don't know what's good for them. I'm so sorry, Captain. You are going to be very bright.`,
    opening: `
bastian: Well, Captain? How many?
wren: Seven of them. Six of us. One lamp.
wren/smile: I've had worse odds. I've been paid less, too.`,
    after: `
@map greatlamp lamp
@music sad
@put ismene 7,8 s
@put wren 7,10 n
@put osric 8,9 w
@put wick 6,9 e
@put sable 9,10 w
@put bastian 6,11 n
@put lucan 8,11 n
@look 7,9 7
@hold ismene kneel
ismene/sad: It's so loud in there. I never knew. She did say. Wick, you did say.
wick: It's all right. They're not cross.
ismene: Will it hurt?
osric/sad: No, Mother. It just stops. You taught me that, before you forgot it. Shall I say the words?
ismene/smile: Do you believe them?
osric: I do tonight.
@fall ismene
@wait 1.2
> There was a crown on the floor. It had rolled under the glass. The Great Lamp was still burning, very low now, and blue at the edges, waiting for somebody to say.
wick: They want to know if they can go.
@face wren e
wren/sad: Sable.
sable/smile: I said no fuss.
@wait 0.7
wren: ...Tell them yes.
wick: They say thank you very much.
@flash
@sfx bell
@shake 1
@dark
@wait 1.8
> It went out.
@wait 1.2
> It was completely dark, and there was the sea, and for the first time in two hundred years nobody was saying anything at all.
@map lampout dawn
@music calm
@put wren 7,10 s
@put bastian 6,11 e
@put osric 8,9 s
@put wick 6,9 s
@put lucan 9,11 w
@put ilse 5,11 e
@put pim 8,12 n
@look 7,10 7
wick: It's quiet.
osric/sad: How is it?
wick/smile: It's lovely. I can hear a seagull.
pim/shock: Where's Sable? Captain? Where's
@put sable 9,9 s
sable: What?
@wait 0.6
bastian/shock: You're meant to be dead!
sable: I know! I've been standing here being dead for ten minutes! Nothing's HAPPENED!
> Nobody was ever able to say why. Osric looked in all the books. Wick thinks that somebody in there had asked, as a favour, on the way out.
@wait 0.5
@look 7,11
> And that left the crown.
lucan: It's gone midnight. A year and a day, and no keeper, and no king. As a lawyer's son, I believe that makes it legally yours, Captain. Finders.
wren: I'm not wearing that.
lucan: No. But I think you're going to have to give it to somebody. There's three armies on that beach. They'll take it from you. I'm not sure that they'd take it from anyone else.
@choice crown | Ysolde: she knows what it costs | Harrod: he turned the coin over | Lucan: he never wanted it | Nobody: throw it in the sea`,
  },
];

/** After the crown is given. */
export const ENDINGS: Record<number, string> = {
  0: `
@map docks dawn
@music calm
@put ysolde 6,3 s
@put wren 7,5 n
@put marshal 5,3 e
@look 7,4 7.5
ysolde: You're giving it to me. I sold you.
wren: You're the only one of them who worked out what it was. You knew it was a trap, and you knew why you couldn't get out. I'd rather have somebody who can do sums.
ysolde/sad: And if I'm ever that tired again?
wren: Then I'll come to dinner.
> Queen Ysolde ruled for nineteen years. She melted down every coin with a lamp on it, and it took four of the nineteen. She kept one, in a drawer. She was never loved, exactly, but nobody went hungry, and she slept.`,
  1: `
@map brackwater dawn
@music calm
@put harrod 6,3 s
@put wren 6,7 n
@put aldous 7,4 s
@look 6,5 7.5
harrod: I'm a stupid old man. I can't add. I shout.
wren: You looked. I put a coin in your hand and you looked at it, in the middle of a battle, with your own dead walking about. I've met a lot of clever people this year who wouldn't.
harrod/sad: ...I'll want somebody to stand next to me and tell me when I'm wrong.
ilse/angry: Oh, I'll do THAT.
> King Harrod ruled for six years, badly at first. In the second month he pardoned Ilse Fenn, and cut down an oak. In the third he wrote a law that any man might take one deer. It's still called the February law.`,
  2: `
@map blackspire dawn
@music calm
@put lucan 6,3 s
@put wren 6,6 n
@put bastian 5,8 n
@look 6,5 7.5
lucan/shock: No. Absolutely not. I've read the job description. My father WROTE the job description.
wren: You're the only person I've ever met who was offered it and was sick.
lucan: That isn't a qualification!
wren: I think it might be the only one.
@wait 0.6
lucan/smile: ...I shall be appalling at it, you know. I'll have to ask everyone about everything.
> King Lucan the Reluctant ruled for thirty-one years. He began every council by asking whether anybody else would like a go. Nobody ever took him up on it, though towards the end Pim did think about it.`,
  3: `
@map causeway dawn
@music calm
@put wren 6,10 s
@put bastian 7,9 w
@put osric 5,9 e
@put lucan 8,9 w
@put wick 7,10 w
@look 6,10 7.5
pim/shock: You can't just THROW it!
wren: How deep is it here, Osric?
osric: Oh, very.
@anim wren throw
@wait 0.7
@sfx fx_wave
@wait 0.8
lucan: ...Well. I suppose they'll have to talk to each other.
> They did. It took three years, and there was a great deal of shouting. There's a table now, in Harrowgate, where the fountain was. It's round, and there isn't a good seat. Anybody can come. There's a bent penny let into the middle of it, and people touch it for luck.`,
};
export const EPILOGUE = `
@map ford dawn
@music title
@put wren 5,10 n
@put bastian 6,10 n
@put pim 4,11 n
@put ilse 7,11 n
@put osric 3,11 e
@put wick 6,9 n
@put lucan 8,10 w
@put sable 4,9 e
@look 5,10 8
> Sallow Ford, in the spring. There's a new reeve, and a new chest, and he's paying for two weeks of eyes on the road.
pim: My mother says that lamps burn differently now. She says that when you blow one out, it's just out.
bastian: Is she still selling candles?
pim: She's doing ever so well.
ilse/smile: Rider coming. On his own. In a hurry.
bastian: What do you say, Captain? How many?
> She looks up the hill. She has a penny on a cord round her neck, bent nearly double. She's stopped telling people that it stopped an arrow. She tells them it was a door.
wren/smile: One. Just the one.
wren: Let's see what he wants.`;

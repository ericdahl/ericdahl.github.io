import type { Encounter } from './types';

export const CH1: Encounter[] = [
  {
    id: 'ford', n: 1, chapter: 1, title: 'The Toll at Sallow Ford', node: 'ford', map: 'ford', level: 1, tier: 1, pay: 300, day: 0,
    advice: 'Hold your side of the river and let them come over the bridge. Bastian and the recruits can shove a man into the water.',
    blurb: 'Two weeks of watching a toll chest for the Vessaly reeve. Nothing ever happens at a ford.',
    goal: { t: 'rout' }, clause: { t: 'nofall' }, max: 5, dir: 2,
    tiles: [[5, 10], [4, 10], [6, 10], [5, 9], [7, 9], [4, 9], [7, 10], [5, 11]],
    guests: [{ id: 'marrick', x: 6, y: 9, dir: 2, lv: 4, tier: 2, known: ['vein', 'crescent', 'mercy'] }],
    foes: [
      { id: 'brigand', name: 'Hob Tanner', x: 4, y: 3, look: { beard: 'full', scar: true, hair: '#4a2f1f', style: 'spiky' }, boss: true, hp: 1.15, loot: 'axe1', eq: { weapon: 'axe1', head: 'cap1', body: 'jack1' } },
      { id: 'b2', x: 5, y: 4 }, { id: 'b3', x: 9, y: 4, skills: ['stone'] }, { id: 'b4', x: 10, y: 4 }, { id: 'b5', x: 2, y: 3, job: 'recruit', skills: ['stone'] }, { id: 'b6', x: 6, y: 3, loot: 'salve' },
    ],
    music: 'battle',
    before: `
@map ford day
@music calm
@put marrick 5,9 n
@put bastian 4,10 n
@put wren 6,11 n
@put pim 8,9 w
@put reeve 7,10 w
@look 5,9 8
> Carrow, at the tail of autumn. King Oswin has been dying since spring, and everybody has got used to it.
marrick: Two weeks at a ford. Do you know what I like about a ford, Wren?
wren: Nobody shoots at you from it.
marrick/smile: Nobody shoots at you from it.
pim: My mother says that when the old king goes, the lamps go with him. All of them, at once. She says there was a man in Merrow who saw it written down.
bastian: Was he selling something?
pim: Candles.
reeve: Gentlemen. Miss. I am paying for eyes on the road, not for conversation.
@sfx bell
@wait 0.8
@sfx bell
@face marrick n
@face wren n
wren: That's Harrowgate's bell.
bastian: Bit early for noon.
@sfx bell
wren/shock: It isn't stopping. Nine. Ten. Eleven.
> They ring one for every year. They rang until forty-one.
reeve/shock: He's dead, then. God keep him. He's really... well. The toll stands, of course. The toll is the law.
marrick: Whose law, Reeve?
reeve: The king's!
@walk& marrick 5,8
marrick/grim: Then we had better have a look at who's coming down that hill.
@put brigand 4,2 s
@walk brigand 4,3 4,4
brigand/smile: Morning! Hear that? That's no more king. And no more king means no more toll. We've come to relieve you of the burden.
bastian: There's six of them, Captain.
wren: Seven. One's behind the oak, and he's not sure about this.
marrick/smile: She counts when she's frightened. Best eyes in the company. Wren, you'll call this one.
wren/shock: Me?
marrick: I'll be right beside you. I'm only the sword.`,
    opening: `
marrick: Deep water either side. They'll want the bridge, and the shallow place to the east. Pick your ground and let them come to it.
marrick: And if a man is fool enough to stand on a bridge in front of you, use your shoulder. It's November. He won't thank you.
wren: And if they don't come?
marrick/smile: Then we've been paid to stand in the sun.`,
    cues: [{ id: 'bridge', when: { round: 2 }, script: `
bastian: They can't swim, Captain. Look at them looking at it.
marrick/smile: Then I'd call that a hint.` }, { id: 'low', when: { foes: 2 }, script: `
marrick: You see it? They stopped being six men a minute ago. Now they're just men.
wren: I see it.` }],
    after: `
@map ford dusk
@music calm
@put marrick 5,9 n
@put wren 6,9 n
@put bastian 4,11 e
@put pim 7,11 w
@put hob 5,7 s
@put reeve 8,8 w
@hold hob kneel
@look 5,8 7.5
> When it was over, the man who had led them was still there. He was sitting on the bridge with his hands on his head and river water running out of his boots.
hob: Hob Tanner. I had a tannery. Then I had a tannery and a tax. Then I had an axe.
reeve: Hang him. It's the law. There's a tree just there.
marrick: You called it, Wren. So call this one, too.
@choice hob What becomes of Hob Tanner? | Let him walk home: he has had a bad morning | Give him to the reeve: there is a reward of 150 marks | Offer him a job: he hits like a gate
@if hob=0
wren: Go home, Hob Tanner.
hob/shock: Just... go?
wren: There's no king. I don't know whose law it is either.
hob: I'll remember that. I don't know what use it'll be. But I'll remember it.
@gone hob
@end
@if hob=1
wren/sad: ...He's yours, Reeve.
hob: That's fair. That's quite fair. You're the lass who counts, aren't you? I saw your lips moving.
@gone hob
@marks 150
> Marrick didn't say anything. He watched the reeve tie the knot, and he didn't say anything for some time.
@end
@if hob=2
wren: Three marks a day and a share. Can you follow orders?
hob: I couldn't follow my own.
wren: Good. You won't miss them.
@hold hob idle
@join hob
marrick/smile: Your first hire, and he tried to rob us. I hired Bastian the same way.
@end
@gone reeve
bastian: Fifteen marks a head and a chest full of someone else's money. Nobody even bit me.
pim: Someone bit ME.
marrick: You called that well.
wren: I counted wrong. There were six. The one behind the oak was a sheep.
marrick/smile: Then you frightened off a sheep as well.
> He has a penny on a cord round his neck. It is bent nearly double. Thirty years ago it stopped an arrow, and he built a company on the strength of it.
marrick: Wren. Our pay came up from the reeve this morning. New coin. Whole purse of it, all one year, all bright. Does that strike you as odd?
wren: Money's money.
marrick: It never is. Old king in his bed since spring, and somebody's minting. I mean to ask about it in Harrowgate.
wren: Ask who?
marrick: Everyone. Loudly. It's the only way I know.`,
  },
  {
    id: 'market', n: 2, chapter: 1, title: 'Harrowgate Market', node: 'harrowgate', map: 'market', level: 2, tier: 1, pay: 350, day: 4,
    advice: 'The crossbow on the east roof hurts most. Its stairs are on the south side. Backs cannot dodge, so go round the Sergeant and not through him.',
    blurb: 'Pay day, and the captain wants to ask around about the coin. The Red Ledger is in town too.',
    goal: { t: 'rout' }, clause: { t: 'rounds', n: 9 }, max: 5, dir: 2,
    tiles: [[6, 11], [5, 11], [7, 11], [8, 11], [5, 12], [6, 12], [7, 12], [8, 12]],
    foes: [
      { id: 'r1', job: 'vanguard', x: 6, y: 4, f: 'ledger', name: 'Sergeant Pike', hp: 0.9 }, { id: 'r2', job: 'recruit', x: 4, y: 6, f: 'ledger', lv: -1 }, { id: 'r3', job: 'recruit', x: 9, y: 6, f: 'ledger', lv: -1 },
      { id: 'r4', job: 'ranger', x: 13, y: 8, f: 'ledger', eq: { weapon: 'xbow1', head: 'cap1', body: 'jack1' }, dir: 1, lv: -1 }, { id: 'r6', job: 'apothecary', lv: -1, x: 8, y: 2, f: 'ledger', loot: 'salts' },
    ],
    music: 'tense',
    before: `
@map market night
@music town
@put marrick 6,9 n
@put wren 7,10 n
@put bastian 5,10 e
@put pim 8,11 w
@put jory 6,4 s
@look 6,8 8.5
> Harrowgate, four days on. Three houses have put up three sorts of flag, and every soldier for hire in Carrow has come to see who pays.
@walk jory 5,5 5,7
@face marrick n
jory/smile: Marrick! You old fossil. I heard you were guarding a puddle.
marrick: Jory. I heard you were working for Vessaly.
jory: Tuesday, I was. Wednesday, Thornwald. I'm having a lovely war and it hasn't started.
marrick: What did they pay you in?
jory: Money? You put it in a purse. It makes a noise.
marrick: New coin. All one year. So did Vessaly pay me, and so did the Morcant man pay Tolly Marsh. Three houses that can't agree on breakfast, and one mint.
jory: ...Lower your voice.
marrick: I've been asking everybody. Who has a mint, Jory? Who has ever had a mint, in this kingdom, but the crown and the
@sfx fx_arrow
@fx arrow 6,9 13,8
@shake 1.2
@flash
@fall marrick
wren/shock: Captain!
@walk& wren 7,9
@face wren w
bastian/angry: Roof! East side! Shields up!
jory/shock: That's not mine. Wren, listen to me, that is NOT mine
> But the crossbow on the roof was wearing red. And everyone in the square had a sword, and nobody was listening.
@gone jory
marrick/sad: ...Wren. How many?
wren/sad: Five. I count five. Don't talk.
marrick: Good girl. Call it.`,
    opening: `
bastian/grim: He's gone, lass.
bastian: They need somebody to shout. It won't be me. I've buried four captains and I'm not going to be a fifth.
wren/angry: Crossbow on the east roof. The stairs are on its south side. Get up there, and somebody shut that thing up.`,
    after: `
@map market night
@music sad
@put wren 6,8 s
@put bastian 5,9 e
@put pim 7,9 w
@look 6,8 7.5
@hold wren kneel
> They buried him outside the east wall, where the ground was soft. The company stood around with its hat in its hands. Nobody knew whose turn it was to say something.
pim/sad: He gave me his gloves once. He said they were too small. They weren't too small.
bastian: There's a paper. He had it drawn up in spring. It says the name goes to whoever they'll listen to.
wren: Then it's yours.
bastian: They heard you in the square. They all turned round. I've been shouting at this lot for twenty years and they have never once turned round.
@hold wren idle
> He holds out the penny. It is warm, which is only from his hand.
wren/sad: I'm twenty.
bastian: So was he.
@wait 0.5
wren/grim: ...One company. Nine swords. One wagon with a bad wheel. A purse of coin that got him killed.
wren: All right. Who's hiring?`,
  },
  {
    id: 'mill', n: 3, chapter: 1, title: 'Fennick’s Mill', node: 'mill', map: 'mill', level: 3, tier: 1, pay: 450, day: 12,
    advice: 'Climb together. Ilse can hold her roof for a few turns, so there is no need to run ahead of each other to reach her.',
    blurb: 'House Vessaly has signed the Bent Penny. First orders: Thornwald foresters are taking grain at the mill. Stop them.',
    goal: { t: 'rout' }, clause: { t: 'keep', ids: ['ilse'] }, max: 5, dir: 2,
    tiles: [[4, 13], [5, 13], [6, 13], [3, 13], [7, 13], [5, 12], [6, 12], [8, 13]],
    guests: [{ id: 'ilse', x: 7, y: 2, dir: 0 }],
    foes: [
      { id: 'f1', job: 'vanguard', x: 5, y: 6, f: 'thornwald', name: 'Forester Gault', boss: true, loot: 'sword1' }, { id: 'f2', job: 'recruit', x: 4, y: 8, f: 'thornwald' }, { id: 'f3', job: 'ranger', x: 8, y: 6, f: 'thornwald' },
      { id: 'f4', job: 'recruit', x: 9, y: 7, f: 'thornwald', lv: -1 }, { id: 'f5', beast: 'wolf', name: 'Forest Hound', x: 6, y: 5, lv: -1 }, { id: 'f6', beast: 'wolf', name: 'Forest Hound', x: 3, y: 7, lv: -1 },
    ],
    joins: ['ilse'], reward: ['bow2'], music: 'battle',
    before: `
@map mill day
@music calm
@put wren 4,13 n
@put bastian 5,13 n
@put pim 3,13 n
@put miller 4,11 s
@look 4,12 8
@if hob=0
@put hob 6,12 w
hob: Captain! It is captain, now? I heard. I'm sorry. He had a nice way with him.
hob: There's six up there with dogs. I walked past twice with a sack on my shoulder. Nobody looks at a man with a sack.
@item firepot 2
@item salve 3
hob: These fell off something. I'd want somebody to have them who doesn't hang people.
@gone hob
@end
> House Vessaly pays by the month and in advance. It pays in bright new coin. Wren signs anyway. Nine people have to eat.
miller: You're Vessaly's? You took your time. They've had the barley and they've had the pig. Now they're after the girl.
wren: What girl?
miller: The one on my roof with the bow. She says she's not one of yours. She says she isn't anybody's.
bastian: Thornwald foresters. That's a lot of men for a girl.
miller: They say she killed one of theirs.
pim: Did she?
miller: I didn't like to ask. She'd come to pay for a loaf.
@if hob=1
miller: They hanged a man down at the ford, too. He asked if the girl who counts was coming. The reeve told him no.
@end
wren: How many, up there?
miller: Six, with the dogs.
wren: ...Somebody who pays for a loaf in the middle of a war. Right. We're going up.`,
    opening: `
@look 7,2 9
ilse/angry: That's five arrows, and there's six of you! So who wants to be clever?
@look 5,6
f1/angry: Ilse Fenn! In the duke's name! Come down and hang like a decent woman!
@look 5,12
wren: You on the roof! We're coming up behind them! Don't shoot the ones in blue!
@look 7,2
ilse: ...I'll see how I feel.`,
    after: `
@map mill dusk
@music calm
@put wren 4,11 n
@put ilse 5,9 s
@put bastian 5,12 n
@put pim 3,12 n
@look 4,10 7.5
ilse: You didn't ask if I did it.
wren: Did you?
ilse: My brother took a deer. One deer, in February, with two children in the house. The forester hanged him from the duke's own oak, so it would be tidy. So yes. I did it. I'd do it again and I'd use the same oak.
pim/shock: Oh.
bastian: Can you hit a man at sixty yards?
ilse: I can hit a man at sixty yards and make him wonder what he did.
wren: It's three marks a day and a share. The food is bad. The last captain died asking questions, and I've started asking the same ones.
ilse: Is that meant to be a good offer?
wren: No. But it's true.
@wait 0.4
ilse/smile: ...I'll need arrows.`,
  },
  {
    id: 'marsh', n: 4, chapter: 1, title: 'The Drowned Road', node: 'marsh', map: 'marsh', level: 4, tier: 1, pay: 550, day: 21,
    advice: 'Bring Osric back to you with his first turn, and fight on the stones. The reeds slow everybody who steps in them.',
    blurb: 'Marching orders: Castle Brackwater, by way of the marsh. Somebody else is on the road, and running.',
    goal: { t: 'rout' }, clause: { t: 'nofall' }, protect: ['osric'], max: 5, dir: 3,
    tiles: [[2, 5], [2, 6], [3, 5], [3, 6], [1, 5], [1, 6], [4, 6], [4, 5]],
    guests: [{ id: 'osric', x: 7, y: 6, dir: 1 }],
    foes: [
      { id: 'v1', job: 'lampwright', x: 13, y: 5, f: 'vigil', name: 'Brother Tallow', lv: 1, loot: 'staff1' }, { id: 'v2', job: 'recruit', x: 12, y: 6, f: 'vigil' }, { id: 'v3', job: 'recruit', x: 12, y: 5, f: 'vigil' }, { id: 'v4', job: 'ranger', x: 14, y: 6, f: 'vigil' },
      { id: 'w1', beast: 'bogmaw', x: 7, y: 10 }, { id: 'w2', beast: 'bogmaw', x: 11, y: 4 },
    ],
    cues: [{ id: 'wisp', when: { round: 4 }, add: [{ id: 'w3', beast: 'wisp', x: 14, y: 8 }, { id: 'w4', beast: 'wisp', x: 13, y: 2 }], script: `
@look 13,3
pim/shock: Are those lamps? Who's carrying them?
osric/grim: Nobody. Nobody is carrying them. Don't look at them for long.` }],
    joins: ['osric'], reward: ['staff2'], music: 'tense',
    before: `
@map marsh fog
@music tense
@put wren 3,5 e
@put bastian 2,6 e
@put ilse 4,6 e
@put pim 1,5 e
@look 4,5 8
pim: They call it the Drowned Road because of the drowned people. I asked. I wish I hadn't asked.
bastian: Stay on the stones and stop asking.
ilse: Quiet. Someone's running. Heavy, bad boots, no idea how to run.
@put osric 9,6 w
@walk osric 7,6
osric/shock: Oh, thank God, soldiers. Are you soldiers? Please tell me you're not religious.
wren: Who's behind you?
osric: The Church of the Vigil. Five of them, with lanterns. I used to do their sums.
bastian: What did you do, get one wrong?
osric/grim: I got one right.
ilse: He's telling the truth. He's too out of breath to be good at it.
wren: Do they pay, the Vigil, if we hand you over?
osric: Extremely well. New coin. All one year.
@wait 0.6
wren/grim: ...Get behind me.`,
    opening: `
@look 12,5
v1: Company! That man is a thief and an apostate. Stand aside, and the lamp will remember you kindly.
@look 7,6
osric: It won't, you know. I've seen how it remembers people.
wren: Osric, is it? If you fall, this was all for nothing. Stay on your feet and stay out of the reeds.`,
    after: `
@map marsh fog
@music calm
@put wren 5,5 e
@put osric 6,5 w
@put bastian 4,6 e
@put ilse 5,7 n
@put pim 3,5 e
@look 5,5 7
osric: Eleven years I kept the Vigil's ledgers. Candles, tithes, roof repairs. Last month they gave me the wrong book by mistake.
> It is a small book, and very neat.
osric: Money out. So much to Vessaly. So much to Thornwald. So much to Morcant. Every month, all three, and always a little more to whoever is losing.
bastian: They're backing everyone?
osric: They're backing the war.
wren: Why?
osric: I don't know why. I'm a clerk. I only know that it's adding up to something, and there's a date at the bottom of the last page. A year and a day from the king's death.
ilse: And then what?
osric: That's just it. After that there aren't any more columns.
wren: A man asked about that money in Harrowgate. He was dead before he finished the sentence.
osric/sad: ...I'm sorry. Was he yours?
wren: We were his. Can you use that staff?
osric: I can still do the words. I don't believe in who I'm saying them to. It seems to work regardless, which I find very annoying.`,
  },
  {
    id: 'brackwater', n: 5, chapter: 1, title: 'Brackwater Gate', node: 'brackwater', map: 'brackwater', level: 5, tier: 1, pay: 800, day: 30,
    advice: 'Only Ser Aldous has to fall. If the bridge is too much, try the other way in.',
    blurb: 'Vessaly means to have the castle before the frost. The Bent Penny gets the honour of the front gate.',
    goal: { t: 'slay', id: 'aldous' }, clause: { t: 'chests', n: 1 }, max: 6, dir: 2,
    tiles: [[6, 11], [7, 11], [5, 11], [6, 12], [5, 12], [7, 12], [4, 11], [8, 11], [4, 12]],
    chests: [{ x: 9, y: 0, marks: 400 }],
    alt: [{ if: { postern: 1 }, tiles: [[12, 2], [12, 3], [13, 3], [13, 2], [12, 4], [13, 4]], max: 5, dir: 1, turn: 2 }],
    foes: [
      { id: 'aldous', name: 'Ser Aldous', job: 'vanguard', x: 6, y: 1, f: 'thornwald', lv: 2, boss: true, named: true, hp: 1.35, tier: 2, look: { hair: '#a8692f', style: 'short', beard: 'moustache', skin: '#f3cfae', cape: '#2c4d2a', scale: 1.06 }, ai: 'hold', skills: ['sunblade', 'rush', 'cow', 'challenge'], loot: 'helm2' },
      { id: 'g1', job: 'vanguard', x: 6, y: 5, f: 'thornwald' }, { id: 'g2', job: 'recruit', x: 7, y: 5, f: 'thornwald' }, { id: 'g3', job: 'ranger', x: 2, y: 4, f: 'thornwald', ai: 'hold' }, { id: 'g4', job: 'ranger', x: 11, y: 4, f: 'thornwald', ai: 'hold' },
      { id: 'g5', job: 'lampwright', x: 8, y: 2, f: 'thornwald' }, { id: 'g7', job: 'recruit', x: 7, y: 9, f: 'thornwald' },
    ],
    reward: ['ring1'], music: 'battle',
    before: `
@map brackwater dusk
@music tense
@put marshal 6,10 s
@put wren 6,12 n
@put bastian 5,13 n
@put ilse 8,13 n
@put pim 4,13 n
@put osric 7,13 n
@look 6,11 8.5
marshal: Captain Talloway. You're younger than your bill.
wren: It gets older every month you don't pay it.
marshal/smile: The gate's down and the bridge is six feet wide. Ser Aldous Thornwald holds the hall. Take him alive if it's convenient.
bastian: And where will the rest of your army be?
marshal: Behind you. Encouragingly.
@walk marshal 7,9 8,9
@gone marshal
osric: There will be a pay chest. Thornwald's quarter fell due on Tuesday. If I could just see inside it.
ilse: He wants us to storm a castle so he can check his sums.
wren: So do I.
ilse: There's another way in. There's a little door high up on the east wall, where the cooks tip the slops. I've sold them venison through it. It'd fit five of us, if they were quiet and didn't mind the smell.
bastian: Five. Inside. With all of them.
ilse/smile: Behind all of them.
@choice postern How do you take Brackwater? | By the front gate: six of you, over the bridge | By the slops door: five of you, on the wall above them
@if postern=1
wren: The marshal wants the gate knocked on. She can knock on it herself.
@end`,
    opening: `
@look 6,1
aldous: That's far enough! This castle has stood for three hundred years, and I am not going to be the one who has to write home about it!
@if postern=1
@look 12,3
wren: Now. Before he turns round. The drop won't hurt if you mind your feet, and it'll hurt them a good deal more.
@else
@look 6,10
wren: Archers on both walls. Don't bunch up on the bridge. There's a moat. Use it. And if you see the chest, open it.
@end`,
    cues: [{ id: 'half', when: { hp: ['aldous', 50] }, script: `
@look 6,1
aldous/angry: Is that Ilse Fenn? You brought the POACHER?
ilse/smile: Hello, Aldous. How's the oak?` }],
    after: `
@map brackwater dusk
@music tense
@put wren 7,2 n
@put aldous 6,1 s
@put osric 9,1 w
@put bastian 6,3 n
@put ilse 8,3 n
@put pim 5,3 n
@put marshal 8,2 w
@look 7,2 7.5
@hold aldous kneel
aldous: Well. That's me written off. You fight like people who don't get a pension.
osric/shock: Captain. Captain, look at this. Look under the chin.
> Two coins, side by side on his palm. One from the Thornwald chest. One from their own purse, paid out by Vessaly. The same dead king, on the same bright silver. And under each royal chin, no bigger than a grain of rice, the same tiny lamp.
wren: It's the Vigil's mark.
aldous: What's the Vigil's mark?
wren/grim: Your pay. And mine. We've been killing each other all day with the same money.
@wait 0.6
aldous/shock: ...That isn't possible. My uncle would never.
wren: I don't think he knows. I don't think any of them turned one over.
@if hob=1
aldous: I suppose there's a tree picked out.
@else
aldous: I suppose I'm to be hanged. I should like it done by somebody who's sober.
@end
marshal: I'll give you six hundred marks for him, Captain. His uncle will pay me two thousand.
@face wren n
@choice aldous What becomes of Ser Aldous? | Send him home: with the coin in his pocket | Sell him to the marshal: 600 marks
@if aldous=0
wren: Take that home. Put it in your uncle's hand, and make him look at it.
aldous/shock: You'd let me... Madam, I'll do it. He'll shout. I warn you, he always shouts.
@gone aldous
marshal: That was two thousand marks, Captain.
wren: Yours, not mine.
@else
wren: Take care of him.
marshal: Like silver.
@marks 600
aldous/sad: I would have told him, you know. If you had asked me to.
@gone aldous
@end
bastian: What do we do, Captain?
wren: Marrick asked out loud, in a square. So we won't do that.
wren: We find out who holds the other end. Quietly. One question at a time.
> Above the hall, the chapel lamp of Brackwater burned very bright that night, though nobody could remember having filled it.`,
  },
];

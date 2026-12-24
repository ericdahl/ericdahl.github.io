import type { Save } from '../../game/company';

/** Something to be said by the fire, once, when the right people are there to say it. */
export interface FireTalk {
  id: string;
  title: string;
  /** Story battles won before it can come up. */
  from: number;
  who: string[];
  /** Only once somebody has been buried. */
  buried?: boolean;
  src: string;
}

const T = (id: string, title: string, from: number, who: string[], src: string, extra: Partial<FireTalk> = {}): FireTalk => ({ id, title, from, who, src: `@map camp night\n@music camp\n${src.trim()}`, ...extra });

export const TALKS: readonly FireTalk[] = [
  T('gloves', 'Pim can’t sleep', 2, ['pim', 'bastian'], `
@put bastian 6,4 w
@put pim 4,4 e
@look 5,4 6
pim: Are you awake?
bastian: No.
pim: I keep hearing it. The bolt. It wasn't even loud. You'd think that it'd be loud.
bastian: They never are.
pim/sad: You've buried four captains. How do you... What do you do? After?
> Bastian thinks about it. He puts another piece of somebody's fence on the fire.
bastian: Boots.
pim: Boots?
bastian: I do everybody's boots. By the time they're done it's morning, and nobody's feet are wet. It doesn't help. But then it's morning.
@wait 0.5
pim: ...Can I do the left ones?
bastian/smile: Go on, then. Mind the laces on that one. He was very particular.
@bond pim bastian`),
  T('fallen', 'An empty place', 2, ['wren', 'bastian'], `
@put wren 5,5 n
@put bastian 6,4 w
@look 5,4 6
> There was a bowl left over at supper. Somebody had counted wrong. Nobody liked to be the one to put it away.
wren/sad: It was me. I counted wrong. I counted how many we were yesterday.
bastian: Say the names, lass. Out loud. Marrick always did. He said that otherwise they start to run together.
wren/sad: {fallen}
> The fire settled. A long way off, a dog had something to say about it.
bastian: There. Now they've been said.
wren: Does it get easier?
bastian: No. You'd want to watch yourself, if it did.
@nerve wren 4
@nerve bastian 4`, { buried: true }),
  T('arrows', 'What Ilse is making', 3, ['ilse', 'pim'], `
@put ilse 4,4 e
@put pim 6,4 w
@look 5,4 6
pim: What sort of feather is that?
ilse: Goose.
pim: What's that one?
ilse: Also goose.
pim: Is it difficult, being an outlaw?
ilse/smile: It's mostly being cold. People think it's all jumping out of trees. I jumped out of one tree. I hurt my ankle.
@wait 0.4
pim: I ran away as well. From an apothecary. He wasn't cruel or anything. He just never said my name. Two years. He said "boy". I thought that if I died there he'd have to look it up.
> Ilse holds the arrow up to the fire and looks along it with one eye shut.
ilse: Pim.
pim: What?
ilse: Nothing. I was only saying it. Hand me the glue.
@bond ilse pim`),
  T('words', 'The words', 4, ['osric', 'bastian'], `
@put osric 4,4 e
@put bastian 6,4 w
@look 5,4 6
bastian: You were a priest.
osric: I was a clerk in a robe. But yes. I had the certificate.
bastian: We put a man in the ground outside Harrowgate. Nobody knew the words. I said something about him being tall.
osric/sad: Was he tall?
bastian: Not very.
@wait 0.5
osric: I could say them now, if you like. I ought to tell you that I don't believe a line of it.
bastian: He wouldn't have, either.
> So Osric said the words, to a fire, in a field, for a man he'd never met. He had a good voice for it. He got all the way to the end, and only stopped the once.
bastian: That was very nice.
osric: It was, rather. I'd forgotten that it was nice. That's how they get you.
@bond osric bastian`),
  T('counting', 'Why Wren counts', 5, ['wren', 'bastian'], `
@put wren 4,4 e
@put bastian 6,4 w
@look 5,4 6
bastian: Forty-one.
wren: What is?
bastian: Rivets on that kettle. You've been at it a quarter of an hour. I saved you the trouble.
wren: It's forty-two. There's one underneath.
bastian/smile: You were four. Your mother drove the wagon, and there was a night attack at Pell Bridge. Marrick put you under a blanket and told you to count to a thousand, and not to come out until you'd done it.
wren: I got to a thousand.
bastian: You got to eleven thousand. We'd won by about six hundred. Nobody dared interrupt you.
@wait 0.5
wren/sad: I don't do it because I'm frightened. Everyone thinks that. I do it because, if I know how many there are, I'll know if one's gone.
bastian: Aye. I know that. Why d'you think I turn round when you shout?
@bond wren bastian`),
  T('windows', 'Wick is talking to the lantern', 7, ['wick', 'wren'], `
@put wick 5,5 n
@put wren 4,4 e
@look 5,4 6
wick: No. No, I'll tell her in the morning. Because she's tired.
wren: Who is it?
wick: Mister Marrick. He's got the hang of the small lanterns. He's very pleased with himself.
> It's an ordinary lantern. There's a moth in it.
wren/shock: He's there now?
wick/sad: They all are. It never really stops. It's like sleeping next to a market.
@choice wick What do you say to her? | Ask her what he wants to say | Put a blanket over the lantern
@if wick=0
wren: ...What does he say?
wick: He says you're gripping the sword too hard. He says you hold it like it owes you money. He says it's a good company, and he's sorry he left it lying about for anyone to pick up.
wren/sad: Tell him I heard.
wick/smile: He can hear you. He's in the lantern.
@kindle wick 4
@nerve wren 4
@else
> Wren takes off her coat. She folds it twice, and she puts it over the lantern, moth and all.
wren: There. It's shut. Market's closed.
wick/shock: ...Oh.
@wait 0.7
wick/sad: Nobody's ever done that. They always wanted to know what it said.
wren: It'll still be there tomorrow. Budge up.
@bond wren wick
@end`),
  T('venison', 'A question of deer', 9, ['lucan', 'ilse'], `
@put lucan 6,4 w
@put ilse 4,4 e
@look 5,4 6
lucan: May I ask what this is?
ilse: Supper.
lucan: Only, it appears to be venison. And I couldn't help noticing that we're in a deer park. And that there's a sign.
ilse: Can you read it?
lucan: Certainly. It says that trespassers will be hanged.
ilse: Whose name's at the bottom?
lucan/shock: ...Oh. It's mine. I must have been about nine. They gave me a whole stack of things to sign, and a biscuit.
@wait 0.7
ilse/grim: My brother got one deer. He had two children.
> Lucan looks at the plate for a while. Then he gets up. He's gone for some time, and there's a noise of splintering, and he comes back with a sign.
lucan: It's good dry oak. It ought to burn all night.
ilse/smile: ...Sit down, my lord. It's getting cold.
@bond lucan ilse`),
  T('letters', 'Osric teaches a class', 10, ['osric', 'wick'], `
@put osric 4,4 e
@put wick 6,4 w
@look 5,4 6
osric: And that one?
wick: That's a W. It's the one that's falling over.
osric: Very good. And then?
wick: I, C, K. That's all of me. It's not very long.
osric: The best ones aren't. Somebody taught me on that same road, you know. With an orange. She'd cut the letters into the peel.
wick: The First Keeper.
osric/sad: Yes.
wick: Was she nice?
osric: She was the kindest person I've ever met. I want you to remember that, Wick. It's the most important thing I know. She was very, very kind, and she never once asked anybody if they minded.
@wait 0.5
wick: How do you write "no"?
osric/smile: Oh, that's an easy one. It's only two.
@bond osric wick`),
  T('forty', 'The price of a drink', 11, ['jory', 'bastian'], `
@put jory 6,4 w
@put bastian 4,4 e
@look 5,4 6
jory: You haven't said a word to me in a week.
bastian: No.
jory: I'd rather you hit me.
bastian: I know you would.
@wait 0.6
jory/sad: He lent me the forty marks at Cold Abbey. My lot had been wiped out. I had one boot. He said, "Pay me when you're a captain." I've been a captain for eight years. Every time I saw him I thought, I'll do it next time, and we'll have a laugh about it.
bastian: He used to bring it up. When things were bad. He'd say, "Cheer up. Jory still owes me forty marks."
jory/sad: ...Did he?
bastian: I think he'd have been put out if you'd paid.
> After a time Bastian pushes the kettle over with his foot. It isn't much. But it's in the right direction.
@bond jory bastian`),
  T('desk', 'Lucan writes a letter', 12, ['lucan', 'wren'], `
@put lucan 4,4 e
@put wren 6,4 w
@look 5,4 6
wren: Who are you writing to?
lucan: My brother. The one in the drawer. I've got as far as "I regret to inform you", and I find that I'm not sure I do.
wren: Do you want to stop?
lucan: No, I'd like to get it right. He'll have it read out by a man with a trumpet.
@wait 0.5
lucan/sad: How did you do it? When it was Marrick?
wren: I didn't. Somebody gave me a penny and nine people looked at me, and it was a Tuesday. I've been meaning to get round to it.
lucan: How long has it been?
wren: Hundred and sixty-eight days.
lucan/smile: Well, then. I've a clean sheet of paper, Captain, and there's plenty of ink. You start. I'll do the commas.
@bond lucan wren`),
  T('bread', 'Pim has brought bread', 14, ['sable', 'pim'], `
@put sable 6,4 w
@put pim 4,4 e
@look 5,4 6
pim: I brought you some bread. I didn't know if you, um. If you still
sable: Eat?
pim: I was going to say "like bread".
sable/smile: No you weren't.
@wait 0.4
sable: I tried to kill you, you know. At Merrow. You were on the wharf with a satchel. I had a clean line. I remember thinking, that one's nobody, leave him till last.
pim: Oh. Thank you?
> She turns the bread over. She smells it, for a good deal longer than most people would.
sable/sad: He puts too much salt in. My father. He always did. There'd be a queue all the same.
pim: Is it good, though?
sable: It's terrible. Is there any more?
@bond sable pim`),
  T('night', 'The night before', 15, ['wren', 'bastian', 'pim', 'osric'], `
@put wren 5,5 n
@put bastian 6,4 w
@put pim 4,3 e
@put osric 4,4 e
@put lucan 6,3 w
@put wick 6,5 w
@put ilse 3,4 e
@look 5,4 7
> You could see it from the camp. It was a long way out, across the water, and it was very bright, and it didn't flicker.
pim: What's everybody going to do? After?
bastian: Sit down.
osric: I should like to open a school. A small one. With a great deal of arguing.
ilse: Go home. Knock on a door. See if they've grown.
lucan: I thought I might learn to make soup.
wick: I'm going to be bored. I've never been. It sounds lovely.
pim: Captain?
@wait 0.7
wren: I'll tell you what I'm doing. It's nine o'clock, and I'm counting. And for once it's come out right.
> Nobody said anything clever. Bastian did the boots. Pim did the left ones.
@nerve wren 4
@nerve bastian 4
@nerve pim 6
@nerve osric 4
@nerve ilse 4
@nerve lucan 4
@nerve wick 4`),
];

/** What there is to say tonight, oldest first. */
export function talksFor(s: Save): FireTalk[] {
  const here = (id: string) => s.chars.some((c) => c.id === id);
  return TALKS.filter((t) => s.won >= t.from && s.ended === undefined && !s.talks?.includes(t.id) && t.who.every(here) && (!t.buried || s.fallen.length > 0));
}
/** Put this company's own names into the words. */
export const fill = (src: string, s: Save): string => src.replace(/\{fallen\}/g, s.fallen.slice(-6).map((f) => `${f.name}.`).join(' '));
export const talkFor = (t: FireTalk, s: Save): string => fill(t.src, s);

// Request slips: small favours for people met along the way. Progress is kept in the flags, as everything is.
import { wait, tween } from '../core/co.js';
import { stats } from './rules.js';

const count = (f, k, n) => Array.from({ length: n }, (_, i) => f[k + i] ? 1 : 0).reduce((a, b) => a + b, 0);
export const SHEEP = 8, VIEWS = 5, SPEECH = 3;
export const flockOf = f => count(f, 'lamb', SHEEP), viewsOf = f => count(f, 'view', VIEWS), speechOf = f => count(f, 'speech', SPEECH);

/** What the satchel shows. at(f): 0 not heard of, 1 under way, 2 done. */
export const SLIPS = [
  { id: 'goose', name: 'One Goose, Escaped', who: 'Old Tobble', at: f => f.gooseDone ? 2 : f.goose ? 1 : 0, text: f => f.goose >= 5 ? 'The goose has gone home by herself. Go and see Old Tobble.' : ['', 'She was last seen in Margin itself, over the bridge.', 'Heading for Simmer Fen, by the path, at some speed.', 'Somebody honked at the gates of Gallowglass Hall.', 'There are large wet footprints on the shore of the Dry Sea.'][f.goose] ?? '', end: 'Back in her story, and worse than ever.' },
  { id: 'speech', name: 'The Forty-Minute Speech', who: 'Mayor Quillon', at: f => f.speechDone ? 2 : f.speechOn ? 1 : 0, text: f => speechOf(f) >= SPEECH ? 'All three bits. Take them to the Mayor. Perhaps bring a cushion.' : `${speechOf(f)} of ${SPEECH} bits found. They blew away: a maze, a ship on a hill, and somewhere made of card.`, end: 'Delivered in full. The clapping was mostly relief.' },
  { id: 'towel', name: 'A Dry Towel', who: 'Lady Gallowglass', at: f => f.towelDone ? 2 : f.towelOn ? 1 : 0, text: f => f.towel === 3 ? 'You have the towel. Lady Gallowglass is waiting, and dripping.' : f.towel === 2 ? 'You have a dry hat. Take it to Skipper Brine.' : f.towel === 1 ? 'Skipper Brine will swap his towel for a dry hat. Somebody somewhere must have a spare one.' : 'Out of the bath for the first time in a hundred years. Sailors have towels.', end: 'Dry at last. She has already complained of the draught.' },
  { id: 'views', name: 'What Is Behind You', who: 'Tilda', at: f => f.viewsDone ? 2 : f.viewsOn ? 1 : 0, text: f => viewsOf(f) >= VIEWS ? 'Five views. Tilda has something to say about it. Have a chat with her.' : `${viewsOf(f)} of ${VIEWS} views. Bring Tilda to the highest or furthest spot in the village, the soup, the sea, the castle, and at the very end of the stacks.`, end: 'She stood still for two hundred years, and then she didn\'t.' },
  { id: 'pen', name: 'A Pen Friend', who: 'The Kraken’t', at: f => f.pen5 ? 2 : f.pen1 ? 1 : 0, text: f => f.pen4 ? 'Oriel has written back. Take it to the Trench.' : f.pen3 ? 'Oriel is writing. See her in Margin.' : f.pen2 ? 'The Kraken’t has written a second letter. Oriel is in Margin.' : 'Take the letter to somebody in Margin with a lot of questions.', end: 'They write every week. She does most of the asking.' },
  { id: 'sheep', name: 'Eight Sheep Short', who: 'Wink', at: f => f.flockDone ? 2 : f.flockOn ? 1 : 0, text: f => flockOf(f) >= SHEEP ? 'All eight found. Tell Wink, in the Counting Pens.' : `${flockOf(f)} of ${SHEEP} found. They have wandered right out of the book. Look anywhere with grass, or anywhere a sheep might be mistaken for something else.`, end: 'All present, all accounted for, all chewing.' },
  { id: 'club', name: 'The Book Club', who: 'King Foldwick', at: f => f.clubDone ? 2 : f.clubOn ? 1 : 0, text: f => f.clubBook ? 'You have a book for the king. He is in the throne room, hoping.' : 'He needs a book to bring. Madam Colophon will know the one.', end: 'He is in the club. He is also in charge of biscuits.' },
  { id: 'night', name: 'The Long Goodnight', who: 'Mrs Bolster', at: f => f.b6 ? 2 : f.nightTold || f.nightIn ? 1 : 0, text: f => f.gribble ? 'Up the blanket, on to the bed, and have a word with the clock.' : f.counted ? 'Up the creaking stair, and under the door at the top.' : 'A bedtime book that never got to tomorrow. It is on the map, past the castle, where the moon is.', end: 'Returned, a day early. Everybody slept in.' },
];
export const opened = f => SLIPS.filter(q => q.at(f));
const met = (w, q) => w.g.s.team.includes(q) && w.find(q);

// ---------------------------------------------------------------- the goose
export function* tobbleGoose(w, s) {
  const f = s.flags;
  if (f.goose >= 5) { yield* w.talk(`tobble.happy| She's back! Walked straight in and bit the postman!\ntobble| So now it goes: once upon a time there was a young man who was afraid of nothing, and then he met a [goose].\nwren| And then what happened?\ntobble.happy| He was afraid of one thing!\ngoose| HONK.\ntobble| She says you're to have this. I wouldn't argue.`); w.flag('gooseDone'); yield* w.gift('feather'); return; }
  yield* w.talk(f.goose ? 'tobble| You\'ll know her when you see her. She\'ll have seen you first.' : `tobble| ${f.end ? 'I\'ve got all my words back, bar one. It goes: once upon a time, and then a great long gap, and then the end.' : 'I was telling the lad a story. It goes: once upon a time, the end. I\'m sure there was more to it.'}\ntobble.sad| There was a [goose] in it.\nwren| I could look for the goose.\ntobble| Would you? She'll not have gone far. She's not frightened of anything, that's the trouble. She went [over the bridge], shouting.`); if (!f.goose) w.flag('goose', 1);
}
const HONKS = [
  'goose| HONK.\nwren| There you are. Mr Tobble would like you back in his story, please.\ngoose.angry| HONK.\n| The goose bites the satchel, on principle, and leaves.\nwren| She\'s gone off down the [Fen] road.',
  'goose| Honk.\nwren| I don\'t want any trouble.\n| The goose does.\nwren.shock| OW! …She went that way. Towards the [rain].',
  'goose| Honk?\nwren| Yes. Him. He says there isn\'t any story without you. It just goes "once upon a time, the end".\ngoose| …\n| The goose thinks about this. Then she remembers she is a goose.\ngoose.angry| HONK!\nwren| Next stop the [sea], I suppose.',
  'goose| …\nwren| Long way from home.\ngoose| …honk.\nwren| He tells it every day, you know. He gets to where you\'d be, and he stops.\ngoose.sad| …\n| The goose puts her head down, walks three times round Wren, and sets off for Margin on foot. She does not look back. She does bite Wren, but only a bit.',
];
export function* gooseMeet(w, s, q) {
  const f = s.flags, n = f.goose; w.f.staged = true; q.act = 0.6; w.sfx('honk'); yield* wait(0.35); q.act = 0; yield* w.talk(HONKS[n - 1]); q.act = 1; q.x2 = { run: 1 }; w.sfx('honk'); q.ang = -Math.PI / 4; const x = q.x, y = q.y, z = q.z; yield* tween(0.9, k => { q.x = x + k * 3; q.y = y - k * 3; q.z = z + k * k * 6; q.pt += 0.06; }); q.gone = true; w.flag('goose', n + 1); w.free();
}
export function* gooseHome(w) { w.sfx('honk'); yield* w.talk('goose| Honk.\n| It is, on balance, a friendly one.'); }

// ---------------------------------------------------------------- the speech
export function* mayorSpeech(w, s) {
  const f = s.flags; if (speechOf(f) >= SPEECH) {
    const a = yield* w.ask(`mayor.happy| My speech! All of it! Even the bit about drains!\nmayor| A-HEM. "Friends. Marginals. Bridge-users. Unaccustomed as I am…"\n| It is forty minutes. There is a part about drains.\nmayor| "…and THAT is why I have always said: Hello."\nmayor| Well? What did you think?`, ['Clap loudly', 'Clap politely', 'Wake up with a start']);
    yield* w.talk(['mayor.happy| An ovation! I shall do it again at the harvest!\n| Somewhere behind you, the harvest is quietly cancelled.', 'mayor| Thank you. One does like to be understood.', 'mayor| You closed your eyes, to listen! So few people know how to listen.'][a]); w.flag('speechDone'); yield* w.gift('chain'); s.pennies += 120; yield* w.got(null, 120); return; }
  yield* w.talk(f.speechOn ? `mayor.sad| ${speechOf(f)} of the three so far. I tried to do it from memory. It came out as "Hello. Drains."` : `mayor.sad| I had a speech for this. Forty minutes. He cut it into [three], and the wind had it, and all I've got left is "Hello".\nwren| Where did the wind take it?\nmayor| One went into a [maze]. One was seen on a [ship], up a hill. And one ended up somewhere made of [card], and I expect it feels very at home.\nwren| I'll keep an eye out.`); if (!f.speechOn) w.flag('speechOn');
}
export const speechBit = i => function* (w, s) { w.flag('speech' + i); w.sfx('page'); const n = speechOf(s.flags); yield* w.talk(`| Part of a speech. ${['It says: "…which brings me, at length, to my second point about drains…"', 'It says: "…pause for laughter. If none, pause anyway…"', 'It says: "…and in conclusion (page 9 of 31)…"'][i]}\n| That makes ${n} of ${SPEECH}.`); };

// ---------------------------------------------------------------- the towel
export function* ladyTowel(w, s) {
  const f = s.flags; if (f.towel === 3) { yield* w.talk(`lady.happy| Is that a TOWEL?\n| She vanishes into it for some time.\nlady.happy| I am DRY. Look at me. I am a hundred and forty, and I am dry.\nlady| You must have this. He has been in there with me the whole time, and he has never said an unkind word.`); w.flag('towelDone'); yield* w.gift('duck'); return; }
  yield* w.talk(f.towelOn ? 'lady| It need not be a GOOD towel. I am past all that.' : `lady| So THAT was who did it. I had fifty pounds on the Colonel.\nlady| And now the case is closed, I find I am allowed to get out of the bath. After a hundred years. I got out this morning.\nlady.sad| Nobody has ever written me a [towel].\nwren| I could find you one.\nlady| Could you? Something large. A [sailor] would have one. They are always wet.`); if (!f.towelOn) w.flag('towelOn');
}
export function* skipperTowel(w, s) {
  const f = s.flags; if (f.towel === 2) { yield* w.talk(`skipper.shock| Is that a CROWN?\nwren| It's a hat. It's dry. It's made of card, so please don't–\nskipper.happy| I'll never take it to sea. I'll never take ME to sea. [King Brine of the Hill]. That's what they'll call me.\nwren| And the towel?\nskipper| Take it, take it. It was the ship's flag. We were always surrendering.`); w.flag('towel', 3); w.sfx('item'); return; }
  yield* w.talk(f.towel === 1 ? 'skipper| A [dry hat], and the towel\'s yours. This one\'s had the sea in it.' : `wren| Skipper, have you got a towel?\nskipper| I've got a grand big one. I'd swap it, too. For a [dry hat]. Yesterday the sea came in this one, and it hasn't all gone.\nwren| A dry hat.\nskipper| Aye. Something with a bit of height to it.`); if (!f.towel) w.flag('towel', 1);
}
export function* kingHat(w, s) { yield* w.talk(`wren| Your Majesty, have you got a spare hat?\nking| A spare CROWN, my dear. One is always tearing. It's only card. It must never, ever get wet.\nwren| It's going to a sailor.\nking.sad| Oh.\nking| …Is he a careful sailor?\nwren| His ship's on top of a hill.\nking.happy| Then it will be the safest crown in the kingdom.`); s.flags.towel = 2; w.sfx('item'); }

// ---------------------------------------------------------------- the pen friend
export function* penKraken(w, s) {
  const f = s.flags;
  if (f.pen4) { yield* w.talk(`wren| There's a letter for you.\n| The Kraken't opens it with four arms and reads it with the rest.\nkraken| "Dear Kraken. How do you hold a pen? Do you hold EIGHT pens? You are my favourite sea monster and I have asked everybody and they all said they did not have one. Please come to my birthday. It is on a hill. Love, Oriel."\nkraken.sad| …\nkraken.happy| I'm somebody's FAVOURITE.\nkraken| Here. It's a whistle. It only works on me. If you're ever in a fight, and you wouldn't mind some company…`); w.flag('pen5'); yield* w.gift('whistle', 3); return; }
  if (f.pen2) { yield* w.talk('kraken| Has she written back? No, don\'t tell me. Tell me. No.'); return; }
  yield* w.talk(f.pen1 ? 'kraken| It\'s only a short letter. It took me nine goes. The ink kept being me.' : `kraken.sad| Could I ask you something? You can say no. Most people are already saying it by now.\nkraken| I've written a letter. I've never had anybody to send one to. I just put [To Somebody].\nwren.happy| I know exactly who. She's got a lot of questions.\nkraken.shock| About ME?`); if (!f.pen1) { w.flag('pen1'); w.sfx('item'); }
}
export function* penOriel(w, s) {
  const f = s.flags; if (!f.pen2) { yield* w.talk(`wren| Oriel, there's a letter for you. It's from a sea monster.\noriel.shock| A REAL one?\noriel| "Dear Somebody. I hope you are well. I am eight arms long. What is it like on land? Is it very dry? I am sorry about my writing. Yours, if that's all right, K."\noriel.happy| He's POLITE! Wait there! Don't move! I've got to write back! I've got so many THINGS!`); w.flag('pen2'); w.flag('pen3'); return; }
  yield* w.talk(`oriel| It's four pages. I had to stop because I ran out of front.\noriel| I drew him in the corner. I didn't know which way up he goes, so I did both.\n| Got [a letter to a Kraken].`); w.flag('pen4'); w.sfx('item');
}

// ---------------------------------------------------------------- Tilda's views
const VIEW = [
  ['tilda| So that is a village. I could see the smoke from the Point, you know. I used to wonder what they were all cooking.\nwren| Leeks, mostly.\ntilda.happy| [Leeks]. Two hundred years I have wondered that.'],
  ['tilda| I have never looked [down] a waterfall before. One is generally looking along things.\nwren| It\'s gravy.\ntilda.happy| Don\'t spoil it, dear.'],
  ['tilda| There. That is where I stood. From here you cannot tell there was ever anything on it.\nwren.sad| Does that make you sad?\ntilda| I thought it might. But look, dear. The boats are going round it anyway. I must have [taught] them something.'],
  ['tilda| You can see everything from up here. It is all cut out and stuck down. Somebody took such care over the edges.\nwren| Is it what you hoped?\ntilda| It is better. Nobody told me there would be [dragons].'],
  ['tilda| So this is the end of the last page.\nwren| It\'s just white after that.\ntilda| That is not nothing, dear. That is a very [big margin].'],
];
export const view = i => function* (w, s) {
  const f = s.flags; if (!met(w, 'tilda')) { yield* w.talk(f.tilda ? '| A fine view. Somebody you know would like to see this.' : '| A fine view. It would be nice to show it to somebody.'); return; }
  w.f.staged = true; w.flag('viewsOn'); w.face('wren', 'tilda'); w.pose('tilda', 'idle', 'happy'); w.cam('tilda'); yield* wait(0.5); if (viewsOf(f) === 0) yield* w.talk('tilda| Oh. Do stop a moment, dear. I should like to see what is [behind] this.'); w.flag('view' + i); yield* w.talk(VIEW[i][0] + `\n| That is ${viewsOf(f)} of ${VIEWS} views.`); w.free();
};
export const viewLeft = i => f => f.tilda && !f['view' + i];
export function* viewsEnd(w) {
  yield* w.talk(`tilda| I have been thinking, dear. I stood on that rock for two hundred years, and I shone my light on everything in front of me, and I was always sure that the best of it was behind.\nwren| And was it?\ntilda| Some of it. But do you know what was behind me at every single one of them?\nwren| What?\ntilda.happy| [You lot], dear. Dawdling.`); w.flag('viewsDone'); yield* w.gift('postcard'); }

// ---------------------------------------------------------------- the sheep
export const lamb = i => function* (w, s, q) {
  const f = s.flags; w.f.staged = true; w.flag('flockOn'); w.flag('lamb' + i); const n = flockOf(f); w.sfx('baa'); yield* w.talk(`sheep| Baa.\n${n === 1 && !f.counted ? 'wren| That\'s a sheep. That\'s not one of OUR sheep. It\'s got pyjamas on.\n' : ''}wren| ${['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'][n - 1]}.\n| ${['It yawns, and trots off towards bedtime.', 'It looks relieved, and goes.', 'It had been pretending to be a cloud.', 'It had been pretending to be a bush, and it had been good at it.', 'It jumps over nothing at all, to keep its hand in, and is gone.', 'It had been there for days. Somebody had started to leave it cabbage.', 'It was only waiting to be asked.', 'That is the last one. All at once Wren feels very sleepy.'][n - 1]}`); q.gone = true; w.f.puff(q.x, q.y, q.z, 10); w.sfx('chime'); w.free();
};
export const lambLeft = i => f => f.b2 && !f['lamb' + i];
export function* winkFlock(w, s) {
  const f = s.flags; if (flockOf(f) >= SHEEP) { yield* w.talk(`wink.happy| Eight! That's all of them. Where WERE they?\nwren| One was in a shipwreck. One was in a hedge.\nwink.happy| That'll be Gerald.\nwink| You've a gift, you know. Here. It's what the best counters wear. You could drop off standing up in it.`); w.flag('flockDone'); yield* w.gift('nightcap'); return true; }
  if (!f.flockSaid) { w.flag('flockSaid'); w.flag('flockOn'); yield* w.talk(`wink| While you're out and about. I'm [eight short]. Some of the flock got tired of waiting to be counted, and went for a walk, and walked clean out of the book.\nwink| They'll be about. [Anywhere a sheep might stop.] They can't resist standing still.\nwren| How many have I got so far?\nwink| ${flockOf(f) ? `You've sent me ${flockOf(f)}. I did wonder.` : 'None. But you look like a finisher.'}`); return true; }
  return false;
}

// ---------------------------------------------------------------- the book club
const BOOKS = ['A Hundred Suppers', 'How to Be Taller', 'Volume One, Pages 1 to 12'];
export function* clubKing(w, s) {
  const f = s.flags; if (f.clubBook) {
    const b = f.clubBook - 1; yield* w.talk(`king.happy| A BOOK! For ME to bring! "[${BOOKS[b]}]"!\nking| I shall read it tonight. I shall read it TWICE. What if they ask me what I thought?\nwren| Then you tell them.\nking| But what if I'm wrong?\nwren.happy| It's a book club, Your Majesty. Nobody's been right yet.`);
    yield* w.fade(1, 0.5); yield* w.talk(`| Later, on the roof.\ndreamer| ${['He\'s marked all the pudding pages. He CRIED about one of them.', 'He says it doesn\'t work. He says he read it standing on a box, and then it did.', 'He only read twelve pages, but he\'s got MORE to say about them than anybody.'][b]}\ndragon.happy| [He may stay. He turns the pages slowly.]\nking.happy| I'm in the club.`); yield* w.fade(0, 0.5); w.flag('clubDone'); yield* w.gift('circle'); return; }
  yield* w.talk(f.clubOn ? 'king| Has she thought of one? It needn\'t be a clever one. I should only worry about it.' : `king| They've started a book club, on the roof. My daughter and the dragon. I'm not in it.\nking.sad| I asked. They said one has to [bring a book], and the only one I ever had, I was in.\nwren| I know a library, Your Majesty.\nking.shock| So you do!`); if (!f.clubOn) w.flag('clubOn');
}
export function* clubColophon(w, s) { const a = yield* w.ask(`wren| Madam Colophon, what would you give a king who's never been to a book club?\ncolophon| Something he can finish, something he can argue with, or something he can carry. One may not have all three.`, BOOKS); w.flag('clubBook', a + 1); yield* w.talk(`colophon${a === 2 ? '.happy' : ''}| ${['Suppers. Sound. Everybody has an opinion about supper.', 'Hm. It has never been returned by anybody who got any taller. But they do all come back.', 'Volume One will be delighted. He has been practising being borrowed.'][a]}`); w.sfx('item'); void s; }

// ---------------------------------------------------------------- Mrs Bolster
export function* bolsterNight(w, s) { void s; yield* w.talk(`innkeep.sad| Nobody's slept in those beds for days, love. Not SLEPT. They lie there. I lie there. The dog lies there.\ninnkeep| My sister's girl had a bedtime book out, years back. [The Long Goodnight]. "It's not due back till tomorrow, Auntie." That's what she said.\ninnkeep| And ever since those bangs started, it's been bedtime, and no further.\nwren| Where is it now?\ninnkeep| Past the castle. You can see the [moon] over it. In the daytime. It's not right.`); w.flag('nightTold'); }
void stats;

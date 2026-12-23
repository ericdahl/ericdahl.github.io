// The story, scene by scene. "who.mood| words" is a line of talk; see talk.js.
import { healAll, stats, inkMax } from './rules.js';
import { wait, all, tween } from '../core/co.js';

export const PAGES = [
  'Once there was a moth who could read. This was a problem, because his favourite books were also his favourite lunch.',
  'He made himself a rule. He would only eat a page after he had read it twice.',
  'The first book was about a king. He read it twice. He ate it. He was sad for a week, because now nobody would know about the king.',
  'So he told somebody. He told a spider. The spider said it needed more flies in it.',
  'He told a mouse. The mouse fell asleep at the good part, but smiled.',
  'He read a book about the sea and told it to a puddle.',
  'He read a very bad book. He ate that one quite quickly.',
  'By winter he had eaten a whole shelf, and he was the shelf now. Anyone who wanted a story had to ask the moth.',
  'People did ask. They stood in the snow with candles. This was hard for the moth, for reasons to do with candles.',
  'He kept getting the endings wrong. Nobody minded. Some of the wrong ones were better.',
  'One night a very small girl asked for the story about the king. He opened his mouth and it was not there.',
  '"I have eaten him," said the moth, "and I have told him so many times that he has worn away."',
  'The girl said: "He had a red hat." The moth had not known that. It had not been in the book.',
  '"And he was afraid of geese," said the girl. "And he was kind on Tuesdays."',
  'They sat up until morning and made the king again from the beginning, with a hat.',
  'She wrote him down. It took her all year. Her spelling was a disgrace.',
  'She put the book on the empty shelf. The moth looked at it for a long time. He was very hungry.',
  'He read it twice. Then he read it again. Then he went and had some cabbage.',
  'It is still there, that book. There is one small bite out of the corner, where he was only checking.',
  'If you find it, it is due back on a Tuesday. There is no hurry. Somebody will want to tell you about the hat.',
];
export function goalOf(s) {
  const f = s.flags;
  if (f.end) return 'Nothing is overdue. (Though there is an odd door at the back of the stacks.)';
  if (f.pen) return 'Go up to Page Twelve and stop the Abridger.'; if (f.b4home) return 'The Abridger has the books. Follow him into the Closed Stacks, through the red door in the Lending House.'; if (f.b4) return 'Take all four books home to the Lending House.';
  if (f.b3) return 'The Pop-Up Book of Dragons is overdue. Look for the paper castle on the map.'; if (f.b2) return 'Tides & Tables is overdue. Find the Dry Sea on the map.'; if (f.study) return 'Upstairs, to the study. Mr Didditt has some explaining to do.'; if (f.marrow) { const n = clues(f); return n < 3 ? `Find clues in Gallowglass Hall (${n} of 3): the dining room, the gallery and the foyer.` : 'You have three clues. Talk to Marrow’s suspects, then try the study door upstairs in the foyer.'; }
  if (f.b1) return 'The Mystery of Gallowglass Hall is overdue. It is on the map, where the weather is.'; if (f.fenIn) return 'Cross Simmer Fen and find the kitchen where A Hundred Suppers is.'; if (f.jumped) return 'A Hundred Suppers is overdue. Leave the village by the east road and pick Simmer Fen.'; if (f.start) return 'Leave Margin by the bridge, to the east.'; if (f.nibs) return 'Get the Overdue Ledger from the top of the stacks.'; return f.intro ? 'Fetch the Overdue Ledger from the stacks, through the arch at the back.' : 'Talk to Madam Colophon.';
}
const clues = f => (f.clock ? 1 : 0) + (f.soup ? 1 : 0) + (f.will ? 1 : 0);
const refuse = lines => function* (w) { yield* w.talk(lines); };
/** Wren reaches for a book and stamps it. */
function* bookBack(w, s, title, n) { w.tune(null); w.pose('wren', 'win', 'happy'); w.g.audio.jingle('book'); yield* wait(0.4); yield* w.talk(`| Got back [${title}]!\n| ${['Fine owed: four pounds, elven pence and a village.', 'Fine owed: nine pounds, and one very good hat.', 'Fine owed: twelve pounds and all the sand.', 'Fine owed: waived. She said please.'][n - 1].replace('elven', 'eleven')}`); w.pose('wren', 'idle', 'ok'); healAll(s); }
const team = (w, skip) => w.g.s.team.filter(q => q !== 'wren' && q !== skip && w.find(q));

// ================================================================= Margin
export function* chair(w, s) { w.pose('wren', 'sit'); const h = w.find('wren'); yield* wait(0.15); healAll(s); w.sfx('heal'); w.g.save(0); h.pose = 'read'; yield* w.talk(`| Wren reads a chapter. Everybody feels much better. [Your place is kept.]`); h.pose = 'idle'; for (const q of w.f.things) if (q.t === 'foe' && q.gone) { q.gone = false; q.x = q.hx; q.y = q.hy; } }
export function* foundPage(w, s) { const i = PAGES.findIndex((_, k) => !s.flags['page' + k]); if (i < 0) return; s.flags['page' + i] = 1; const n = PAGES.filter((_, k) => s.flags['page' + k]).length; w.g.audio.jingle('join'); yield* w.talk(`| A [loose page]! That makes ${n}.${n === 1 ? ' Somebody at the Lending House will want these back. You can read them in the satchel.' : ''}`); }

export function hallEnter(s) {
  const f = s.flags;
  if (!f.intro) return intro;
  if (f.b4 && !f.b4home) return theft; if (f.end && !f.party) return party; if (f.b1 && !f.t1) return between1; if (f.b2 && !f.t2) return between2; if (f.b3 && !f.t3) return between3; return null;
}
function* intro(w, s) {
  w.f.staged = true; w.place({ who: 'colophon', at: [9.8, 2.6], dir: 's', thin: 1 }); w.f.things = w.f.things.filter((q, i, l) => !(q.who === 'colophon' && l.findIndex(z => z.who === 'colophon') !== i)); const h = w.find('wren'); [h.x, h.y] = [9.6, 5.2]; w.face('wren', 'colophon'); w.cam([9.8, 4.2]); yield* wait(0.7);
  yield* w.talk(`| The Lending House, in the village of Margin. It is Tuesday.
colophon| Tally.
wren| Madam Colophon.
colophon| How long have you been our temporary junior under-librarian?
wren| Six years on Tuesday, Madam Colophon.
colophon| It is always Tuesday on that stamp.
wren.happy| Yes, Madam Colophon. That's why it's six years.
colophon| Hm. I have something for you to do. It is not filing.
wren.shock| Not… filing?`);
  yield* w.talk(`colophon| Five books went out of this house one hundred years ago today. They have not come back.
wren| We could send another postcard.
colophon| We have sent a hundred years of postcards. Tally, do you know what happens to a book when it is a century late?
wren| The fine goes up?
colophon| The binding goes. And then the story gets out.`);
  w.shake(1.2); yield* wait(0.5); yield* w.react('wren', '!'); yield* w.talk(`wren.shock| What was that?
colophon.angry| That, I expect, was a story getting out.
colophon| The five are written in the [Overdue Ledger]. It is at the top of the stacks, through the arch. Fetch it, please. Do not hurry. Do not dawdle either.`);
  w.flag('intro'); w.free(); yield* w.talk(`| [Arrows or WASD] to walk, or hold the left side of a touch screen. [Space] or [Hop] to hop. [Enter], [E] or [Stamp] to do things, and to swing the stamp at whatever deserves it.`);
}
export function stacksOpen(f) { return f.intro ? true : refuse('colophon| Tally. When I have finished speaking.'); }
export function leaveHall(f) { return f.start ? true : refuse('colophon| The stacks, Tally. The arch at the back. The other door is for people who have finished.'); }
export function* colophon(w, s) { if (s.flags.end) { yield* w.talk(['colophon.happy| Tally. The desk is yours on Wednesdays. Do try to look surprised.', 'colophon| I was very short for a while. I have decided to be kinder to short people. And to short books.', `colophon| There is a door at the back of the stacks I would rather you did not open. I mention it because I know you.`][Math.floor(Math.random() * 3)]); return; } yield* w.talk(s.flags.nibs ? 'colophon| The ledger, Tally. The top of the stacks.' : 'colophon| The [Overdue Ledger]. The stacks. The arch behind me.'); }
export function stacksEnter(s) {
  return s.flags.crunch || s.flags.nibs ? null : function* (w) { w.flag('crunch'); w.f.staged = true; yield* wait(0.5); w.cam('nibs'); w.sfx('snip'); yield* wait(1.2); yield* w.talk(`| Crunch.\nwren| Something is eating the dictionaries. Over there, past the low shelf.`); w.cam(null); w.free(); yield* w.talk(`| [Hop] over low shelves with [Space] or the [Hop] button. Keep walking as you do it.`); };
}
export function* meetNibs(w, s) {
  if (s.flags.nibs) return; w.flag('nibs'); w.f.staged = true; const n = w.find('nibs'); w.cam([5.4, 5]); yield* wait(0.4); yield* w.talk(`| Crunch. Crunch. Crunch.\nwren| Excuse me?`); w.face('nibs', 'wren'); yield* w.react('nibs', '!');
  yield* w.talk(`nibs.shock| i can explain
wren| You're eating a dictionary.
nibs| only the full stops they are the best bit very crisp
wren.angry| That's why nobody could find the end of anything in here!
nibs.sad| i am sorry i live here i have always lived here my name is nibs i also ate the capital letters
wren| Those are library books, Nibs.
nibs| i know i have read them all twice first that is the rule`);
  w.shake(0.8); yield* w.react('nibs', '!', 0.4); const a = w.place({ foe: 'mite', who: 'mite', at: [8, 6.4], dir: 'w', r: 0.3, thin: 1 }), b = w.place({ foe: 'jacket', who: 'jacket', at: [8.4, 4.6], dir: 'w', r: 0.3, thin: 1 }); a.z = b.z = 2.5; yield* tween(0.35, k => { a.z = b.z = 2.5 * (1 - k); }); w.sfx('land'); w.face('wren', 'e'); n.ang = 0;
  yield* w.talk(`nibs| oh no they got out of a storybook just now there was a bang
wren.angry| Right. No running, no biting, and NO dog-ears.
nibs| can i help i am very good at dust`);
  yield* w.join('nibs'); w.f.staged = true;
  yield* w.fight(['mite', 'jacket'], { arena: 'stacks', noflee: 1, intro: function* (b) { yield* b.talkOver(`nibs| listen i have read about this it is all in the timing\nnibs| when you hit something press [again] just as you hit it there is a ring it closes that is when\nnibs.happy| and when something hits US press then too it hurts less if you do it exactly it does not hurt at all\nwren| Is that really in a book?\nnibs| it was`); } });
  w.remove('mite'); w.remove('jacket'); yield* w.talk(`wren.happy| Settled.
nibs.happy| that was amazing do you do this every day
wren| I mostly do filing.
nibs| the ledger is up there on top of the far shelves i did not eat it it tastes of numbers`); w.free();
}
export function* ledger(w, s) {
  if (s.flags.start) return; w.f.staged = true; w.cam([14, 3]); w.sfx('item'); yield* w.talk(`| The [Overdue Ledger]. It is very heavy and rather cross.
wren| "[A Hundred Suppers]. A cookery book. Lent to Chef Ladle."
wren| "[The Mystery of Gallowglass Hall]. Lent to Lady Gallowglass. [Tides & Tables]. Lent to a Skipper Brine."
wren| "[The Pop-Up Book of Dragons]. Lent to King Foldwick, aged six." And the fifth one is…
nibs| smudged
wren| Smudged. That's four, then, and a smudge.`);
  const a = w.place({ who: 'abridger', at: [14.4, 5.4], dir: 'n', thin: 1 }); a.hidden = 1; a.z = 5; w.sfx('snip'); yield* wait(0.2); w.sfx('snip'); yield* tween(0.6, k => { a.z = 5 * (1 - k); }); w.sfx('land'); w.face('wren', 's'); w.face('nibs', 's'); w.cam([14, 4.6]); w.tune('closed'); yield* w.react('wren', '!');
  yield* w.talk(`abridger| Good evening. I'll be brief.
wren| We're closed. Also, there's… you haven't got a middle.
abridger| No. I took it out. It was holding me up.
abridger| I am the [Abridger]. The world, young lady, is far too long. I am shortening it.
wren.angry| You can't shorten the world!
abridger| Can. Watch.`);
  w.sfx('snip'); w.g.wipe = 0; yield* w.fade(1, 0.15); yield* w.fade(0, 0.25); w.shake(1);
  yield* w.talk(`colophon.shock| TALLY! WHAT HAVE YOU D—
colo.shock| —
nibs.shock| did he just
abridger| I took a little off your head librarian. She'll thank me. In fewer words.
abridger| There are five books out there with their stories hanging loose. I shall cut them down to a sentence each, and be home for tea.
wren.angry| Those books are DUE BACK. To US.
abridger| Then you had better be quick. Good—`);
  w.sfx('snip'); yield* tween(0.4, k => { a.z = 6 * k; }); w.remove('abridger'); w.tune('library'); yield* w.talk(`wren| He didn't even finish saying goodbye.\nnibs| rude\nwren.angry| Come on. We've got four books and a smudge to get back.`); w.flag('start'); w.flag('cutdown'); w.remove('ledger'); w.free();
}
export function* colo(w, s) {
  const f = s.flags, n = PAGES.filter((_, k) => f['page' + k]).length; if (!f.metColo) { w.flag('metColo'); yield* w.talk(`wren.shock| Madam Colophon! You're… you're…\ncolo.angry| Short.\nwren| I was going to say "well".\ncolo| Books. Five. Fetch.\nwren| Yes, Madam Colo— yes.\ncolo| Pages too. Loose. Bring.\nnibs| she is very efficient like this`); return; }
  for (const [at, id, line] of [[4, 'clip', 'colo| Four pages. Good. Clip.'], [8, 'leaf', 'colo| Eight. Lucky.'], [12, 'metronome2', 'colo| Twelve. Fudge.'], [16, 'notes', 'colo| Sixteen. My notes. Careful.'], [20, 'stamp4', 'colo.happy| All twenty! Tally. This was mine.']]) if (n >= at && !f['prize' + at]) { w.flag('prize' + at); yield* w.talk(line); yield* w.gift(id === 'metronome2' ? 'fudge' : id, id === 'metronome2' ? 3 : 1); return; }
  yield* w.talk(f.b4home ? 'colo.angry| Red door. Go. Stamp him.' : [`colo| ${n} pages. Twenty, there are. Were.`, 'colo| Reach. Things. Can\'t.', 'colo| Stool. Please.\n| Wren finds her a stool. It helps a bit.', `colo| ${goalOf(s).split('. ')[0]}.`][Math.floor(Math.random() * 4)]);
}
export function* netty(w, s) {
  const f = s.flags; if (!f.netty) { w.flag('netty'); yield* w.talk(`netty.happy| Wren! It's all come off the shelves. Every time there's a bang, down they come.\nnetty| I've been putting them back as they slide past. It's all in the wrist. And the timing. Want a go?`); }
  const a = yield* w.ask(`netty| Shelving? Best so far is ${f.shelved ?? 0}. There's something in it for you at ten, at twenty and at thirty.`, ['Go on, then', 'Not now']); if (a) return; const n = yield* w.g.shelving(); yield* w.talk(`netty${n > 9 ? '.happy' : ''}| ${n}! ${n > 29 ? 'I am going to have a lie-down.' : n > 19 ? 'You\'re wasted on the desk.' : n > 9 ? 'Not bad at all.' : 'We\'ll sweep those up.'}`); f.shelved = Math.max(f.shelved ?? 0, n);
  for (const [at, id, k] of [[10, 'inkwell', 3], [20, 'metronome', 1], [30, 'sonnet', 3]]) if (n >= at && !f['shelf' + at]) { w.flag('shelf' + at); yield* w.gift(id, k); }
}
export function* closedDoor(w, s) { const f = s.flags; if (f.b4home) { w.sfx('door'); w.go('closed1', 'S', 0); yield* wait(1); return; } yield* w.talk(f.cutdown ? '| The red door to the [Closed Stacks]. Somebody has cut the handle off.' : '| The [Closed Stacks]. Staff only. Not that staff. Other staff.'); }
export function* bridge(w, s) {
  if (s.flags.jumped) return; w.f.staged = true; w.cam([16, 10.5]); yield* wait(0.3); yield* w.talk(`mayor.sad| It's gone! The middle's gone! There was a snipping noise, and then a splash!
wren| He abridged the bridge.
mayor| Say again?
wren| He took the… never mind.
nibs| that is actually quite good
mayor.sad| We're cut off! Nobody can ever leave Margin again! We'll have to marry each other!
wren| I could just jump it.
mayor.shock| You could WHAT?
wren| It's only a small gap. [Run and hop.] And if you fall in, it's only up to your knees.
mayor.shock| In all my years as mayor…`); w.flag('jumped'); w.free();
}
export function* mayor(w, s) { const f = s.flags; yield* w.talk(f.end ? 'mayor.happy| The bridge has its middle back! I\'ve cut a ribbon across it! Oh. I shouldn\'t say "cut".' : f.jumped ? `mayor| ${['I tried jumping the bridge. I will not be trying it again.', 'I had a speech for this. It was forty minutes. Somebody has made it "Hello".', 'My chain of office used to go round twice.'][Math.floor(Math.random() * 3)]}` : 'mayor.sad| The bridge! Look at the bridge! There is a great deal less of it!'); }
export function* tobble(w, s) { const f = s.flags; yield* w.talk(f.end ? 'tobble.happy| And THEN, the goose says to him, no wait, I\'ve skipped a bit. Oh, it\'s lovely to skip a bit on purpose.' : f.cutdown ? `tobble| I was telling the lad a story. It goes: once upon a time, the end. I'm sure there was more to it.\ntobble.sad| There was a goose in it.` : 'tobble| Morning.'); }
export function* oriel(w, s) { yield* w.talk(s.flags.b2 ? 'oriel.happy| Is that a real skeleton? Can I have a rib?' : 'oriel| I can hop and spin round at the same time! It doesn\'t do anything! It\'s just good!'); }
export function* finch(w, s) { yield* w.talk(s.flags.b1 ? 'finch| Your friend smells like toast. In a good way.' : 'finch| If you whack the crates, pennies come out. I don\'t know who puts them in. I think it\'s the crates.'); }
export function* poet(w, s) {
  const f = s.flags; if (f.poet) { yield* w.talk('poet| Hush. I am rhyming.'); return; } const a = yield* w.ask(`poet| Ambrose, poet. I had an epic. Nine thousand lines. This morning it was two.\npoet.sad| "The hero went to war and back. His trousers were entirely…" I've lost the last word. It has to rhyme.`, ['Black', 'Gone', 'Absent, alas, alack']); if (a === 1) { yield* w.talk('poet.shock| It doesn\'t rhyme at all. It\'s perfect. It\'s MODERN. Take this. I\'ve no use for the old stuff.'); w.flag('poet'); yield* w.gift('limerick', 3); } else if (a === 2) { yield* w.talk('poet.happy| Oh, that\'s dreadful. That\'s wonderfully dreadful. Here. You\'ve earned it.'); w.flag('poet'); yield* w.gift('sign', 3); } else yield* w.talk('poet| Black. Hm. Safe. I\'ll keep thinking.');
}
export function* grocer(w, s) { yield* w.talk(s.flags.end ? 'grocer.happy| Everything\'s back to full length. Leeks and all.' : 'grocer| He\'s abridged my leeks. Look at that. That\'s an onion.'); }
export function* innkeep(w, s) { const f = s.flags, a = yield* w.ask(`innkeep| Welcome to the Dog-Eared Dog. Beds are free for library staff. ${f.b1 ? 'He\'s not to leave crumbs.' : 'You always did look tired, love.'}`, ['A lie-down, please', 'Just looking']); if (a) return; yield* w.fade(1); healAll(s); w.g.audio.jingle('level'); yield* wait(1.4); w.g.save(0); yield* w.fade(0); yield* w.talk(f.b3 ? 'innkeep| Your lighthouse kept the whole street up. Very bright, isn\'t she?' : f.b2 ? 'innkeep| Your skeleton didn\'t use the bed. He just stood by it, looking at it. All night.' : 'innkeep.happy| There. Good as new, and it\'s still Tuesday.'); }
export function* innGuest(w) { yield* w.talk('deckhand| Came inland to get away from the sea. It followed me. It\'s up on the hills now, looking for its book.'); }
const STOCK = [['tea', 'salts', 'blotter', 'inkwell', 'stamp2', 'dust2', 'cov2', 'ribbon', 'glasses'], ['tea', 'pot', 'salts', 'blotter', 'inkwell', 'limerick', 'stamp2', 'dust2', 'pin2', 'cov2', 'glasses', 'slippers'], ['tea', 'builders', 'pot', 'salts', 'inkwell', 'limerick', 'sign', 'bang', 'pin2', 'bone2', 'cov3', 'marker', 'loyalty', 'metronome'], ['builders', 'pot', 'salts', 'inkwell', 'limerick', 'sign', 'bang', 'stamp3', 'dust3', 'pin3', 'bone3', 'hook2', 'cov3', 'cov4', 'cuff', 'clip'], ['builders', 'pot', 'fudge', 'salts', 'inkwell', 'sonnet', 'sign', 'bang', 'stamp4', 'dust4', 'pin4', 'bone4', 'hook3', 'cov4', 'cov5', 'quiet']];
export const stockOf = f => STOCK[f.b4 ? 4 : f.b3 ? 3 : f.b2 ? 2 : f.b1 ? 1 : 0];
export function* shop(w, s, q) { yield* vellum(w, s, q); }
export function* vellum(w, s) {
  const f = s.flags, k = w.f.id + 'V'; if (!f[k]) { w.flag(k); yield* w.talk({ margin: `vellum.happy| Hello, dear! Mrs Vellum, of the [Bookmobile]. Everything a reader needs.\nwren| How do you get about? You're a… I mean, you're very…\nvellum| A snail, dear. You can say it. One simply sets off early.`, fen3: `vellum.happy| Hello again, dear.\nwren.shock| We left you in the VILLAGE. We RAN here.\nvellum| Did you, dear? I came by the short way.`, gate: `vellum| Dreadful weather, dear. I've been here since Thursday.\nwren| It's TUESDAY.\nmarrow| I like her. She's got no alibi at all.`.replace(/\nmarrow.*/, f.marrow ? '\nmarrow| I like her. She\'s got no alibi at all.' : ''), shore: 'vellum.happy| I thought I\'d get some sun, dear.\nwren| …\nwren| I\'m not going to ask.\nvellum| Very wise, dear.', meadow: 'vellum| I had to fold myself to get in, dear. It tickles.', closed1: 'vellum| There you are, dear. I was beginning to worry.\nwren.shock| This is a sealed room. INSIDE a sealed room.\nvellum| Is it? The door was ever so small.', hall: 'vellum| I hear there\'s to be some unpleasantness, dear. I\'ve brought the good stock.' }[w.f.id] ?? 'vellum| Hello, dear.'); } else yield* w.talk('vellum| What can I find you, dear?'); yield* w.g.shop(stockOf(f), 'vellum');
}

function* between1(w) { w.flag('t1'); w.f.staged = true; yield* wait(0.4); yield* w.talk(`colo.happy| One!\nwren.happy| One, Madam Colophon. It smells of soup.\ncrumb| Madam. Sir Percival Crumb, Knight of the Upper Crust. I believe I am property of the library.\ncolo| Bread.\ncrumb| A LOAF, madam.\ncolo| Next. Hall. Raining.\nwren| [The Mystery of Gallowglass Hall]. It's on the map, where the weather is.`); w.free(); }
function* between2(w) { w.flag('t2'); w.f.staged = true; yield* wait(0.4); yield* w.talk(`colo| Two. Who's he?\nmarrow| Inspector Marrow, ma'am. Dead, but I don't let it slow me down.\ncolo| Hat. Off. Indoors.\nmarrow| Ma'am, if I take the hat off you'll see right in.\ncolo| …Hat on.\nnibs| next is the sea one it has gone up the hills by itself`); w.free(); }
function* between3(w) { w.flag('t3'); w.f.staged = true; yield* wait(0.4); yield* w.talk(`colo.shock| Three! Is that a lighthouse?\ntilda| Retired, dear. Don't get up. Oh. You are up.\ncolo.angry| …\ntilda| I was built short too, you know. They added to me. You'll see.\ncolo| …\ncolo.happy| Dragons next. Careful. Paper.`); w.free(); }
function* theft(w, s) {
  w.f.staged = true; yield* wait(0.5); w.cam([9.8, 5]); yield* w.gather([9.6, 7], [['wren', 0, 0, 'n'], ...team(w).map((q, i) => [q, i ? 1.3 : -1.3, 0.7, 'n'])]); yield* w.talk(`wren.happy| Four books, Madam Colophon! A Hundred Suppers, Gallowglass Hall, Tides & Tables, and the one with the dragon. She only bit it a little.\ncolo.happy| Tally! Good! GOOD!\nwren.happy| Two "goods"!`);
  w.sfx('snip'); yield* wait(0.25); w.sfx('snip'); w.tune('closed'); const a = w.place({ who: 'abridger', at: [6.6, 5.4], dir: 'e', thin: 1 }); a.z = 5; yield* tween(0.5, k => { a.z = 5 * (1 - k); }); w.sfx('land'); w.face('wren', 'abridger'); yield* w.react('wren', '!');
  yield* w.talk(`abridger| You've fetched them all. How thorough. How LONG you took.\nwren.angry| Those are ours!\nabridger| Four stories, all in one place. I shall cut them down together. One page. One line. One [word], if I'm careful.\ncolo.angry| NO.\nabridger| You see? She's getting the idea.`); w.shake(1); w.sfx('snip'); yield* w.fade(1, 0.12); yield* w.fade(0, 0.2); yield* w.walk('abridger', [1.6, 5.5], 7); w.sfx('door'); w.remove('abridger');
  yield* w.talk(`wren.shock| He's gone into the Closed Stacks!\ncolo.sad| Fifth book. In there. Always was.\nwren| The smudge? The fifth one was never lost?\ncolo| Returned. Wrong shelf. Never… never…\nnibs| never what\ncolo.sad| …[read].\nwren.angry| Right. Everybody in. And mind the edges.`); w.flag('b4home'); w.tune('library'); w.free();
}
function* party(w, s) { w.flag('party'); void s; }

// ================================================================= Simmer Fen
export function* fenArrive(w) { w.flag('fenIn'); w.f.staged = true; yield* wait(0.2); w.cam([9, 8]); yield* wait(1.0); yield* w.talk(`wren.shock| This was a valley. My aunt had a goat here.\nnibs| it is soup now\nwren| It's ALL soup.\nnibs.happy| there are croutons`); w.cam('wren'); yield* wait(0.4); yield* w.talk(`wren| [A Hundred Suppers]. It's leaked right up to the hills. If we follow it to where it's hottest, that'll be the kitchen.\nnibs| things in soup do not usually want to be got out of it be careful`); w.free(); }
export function* sprig(w, s) { yield* w.talk(s.flags.b1 ? 'potboy.happy| Chef says I can chop onions now! It\'s awful! I love it!' : 'potboy.sad| I only stirred it. Chef said "read me the next bit", and I turned the page, and the page kept going.\npotboy| The kitchen\'s over the falls. There\'s a big one in there. It ROSE.'); }
export function* meetCrumb(w, s) {
  if (s.flags.crumb) return; w.flag('crumb'); w.f.staged = true; w.cam([5.6, 5.6]); const a = w.place({ foe: 'dogear', who: 'pepper', at: [7.4, 5.4], dir: 'w', thin: 1 }), b = w.place({ foe: 'pepper', who: 'pepper2', at: [6.4, 7.2], dir: 'nw', thin: 1 }), c = w.place({ foe: 'dogear', who: 'dogear', at: [4, 6.6], dir: 'ne', thin: 1 }); void a; void b; void c; yield* wait(0.5);
  yield* w.talk(`crumb.angry| Have at you! Have at ALL of you! A Crumb does not crumble!\nwren| Is that… a loaf of bread?\nnibs| in armour yes\ncrumb.angry| Three against one! I like those odds! I would like them better the other way about!`); yield* w.gather([5.4, 8.2], [['wren', 0, 0, 'n'], ['nibs', 1.1, 0.3, 'n']]); yield* w.talk(`wren| Excuse me! Would you like some help?\ncrumb| Madam! It would be the BUTTER on my DAY!`);
  yield* w.join('crumb'); w.f.staged = true; yield* w.fight(['dogear', 'pepper', 'dogear'], { arena: 'fen', noflee: 1, intro: function* (q) { yield* q.talkOver('crumb| My method is simple. I [hold] the pin back, and [let go] when the moment is ripe. Do likewise!'); } }); for (const q of ['pepper', 'pepper2', 'dogear']) w.remove(q);
  yield* w.talk(`crumb.happy| Splendidly struck! Sir Percival Crumb, Knight of the Upper Crust, chapter nine, "Breads".\nwren| You're from the book! You leaked.\ncrumb| I ROSE, madam. I was between a brioche and a bloomer. There was a bang, and here was I with legs.\nwren| We're taking the book back to the library.\ncrumb| Then I shall see you to it. It is my oven, after all. Beware the thing in the kitchen. It is a [soufflé]. It is FULL of itself.\nnibs| can i ask are you all right with people eating toast\ncrumb.sad| We do not speak of toast.`); w.free();
}
export function kitchenDoor(f) { return f.crumb ? true : refuse('wren| Something enormous is breathing in there. I\'d like somebody large in front of me first.'); }
export function* souffle(w, s) {
  if (s.flags.b1 || w.f.busy) return; w.f.busy = 1; w.f.staged = true; w.cam([7.6, 5]); yield* w.gather([7.4, 7.6], [['wren', 0, 0, 'n'], ['nibs', 1.4, 0.4, 'n'], ['crumb', -1.4, 0.2, 'n']]); yield* w.talk(`ladle.shock| Shhh! Don't slam ANYTHING! It's been rising for a hundred years!\nwren| Chef Ladle? It's about your library book.\nladle.sad| I was going to bring it back! Straight after the soufflé! But it never… stopped…`); w.shake(1); yield* w.talk(`souffle.angry| WHO. SPEAKS. ABOVE. A WHISPER.\ncrumb.angry| Puffed-up custard! You are nine parts AIR!\nsouffle.angry| I AM THE GRAND SOUFFLÉ. I AM LIGHT. I AM GOLDEN. I SERVE [NOBODY].\nwren| It's a hundred years overdue.\nsouffle| SO IS DINNER.`);
  yield* w.fight(['souffle'], { arena: 'kitchen', intro: function* (b) { yield* b.talkOver('crumb| It swells each turn, and strikes harder for it! A hit [on the dot] will let the air out!'); } }); w.remove('souffle'); w.f.busy = 0; w.flag('b1');
  w.sfx('puff'); yield* w.talk(`| Pffffffffffff.\nsouffle.sad| …oh…\nladle.happy| It's DOWN! I can use my oven! I can have a BATH!\nladle| Here. Take it. Page forty-one's a bit gravy.`); yield* bookBack(w, s, 'A Hundred Suppers', 1);
  const a = w.place({ who: 'abridger', at: [11, 4.6], dir: 'w', thin: 1 }); a.z = 4; w.sfx('snip'); w.tune('closed'); yield* tween(0.4, k => { a.z = 4 * (1 - k); }); w.face('wren', 'e'); yield* w.talk(`abridger| Oh. You've got it. I had it down to six words. "Boil it. Eat it. Go away."\nwren.angry| That's not a cookery book!\nabridger| It is a very QUICK cookery book.\ncrumb.angry| Sirrah! You have cut the crusts off a hundred suppers!\nabridger| Nobody finishes the crusts. Keep it, then. Three more to go, and I read much faster than you do. I only read the ends.`); w.sfx('snip'); yield* tween(0.3, k => { a.z = 6 * k; }); w.remove('abridger'); w.tune('fen'); yield* w.talk(`wren| "Only the ends."\nnibs| that is the saddest thing i ever heard\nwren| Home first. Then the mystery one.`); w.free();
}
export function* ladle(w, s) { yield* w.talk(s.flags.b1 ? 'ladle.happy| I\'m doing toast. Only toast. For a MONTH.\ncrumb.shock| Madam!\nladle| Cheese! I meant cheese!' : 'ladle.shock| Shhhhhh!'); }

// ================================================================= Gallowglass Hall
export function* hallArrive(w) { w.flag('hallIn'); w.f.staged = true; yield* wait(0.2); w.cam([13, 7]); yield* wait(1.2); yield* w.talk(`crumb.sad| I shall go soggy.\nwren| It only rains over the house. Look, it stops at the gate.\nnibs| it is that kind of book there will be a body\nwren| [The Mystery of Gallowglass Hall]. I tried to read it once. Somebody had torn the last page out.\nnibs| so nobody knows who did it\nwren| Nobody has EVER known who did it.`); w.free(); }
export function* meetMarrow(w, s) {
  if (s.flags.marrow) return; w.flag('marrow'); w.f.staged = true; w.cam([9.5, 6.4]); yield* w.gather([9.5, 8.2], [['wren', 0, 0, 'n'], ['nibs', 1.3, 0.5, 'n'], ['crumb', -1.3, 0.5, 'n']]); yield* w.talk(`marrow| It was a dark and stormy night. It's always a dark and stormy night. I've asked them to look at the pipes.\nmarrow| Then she walked in. She had a stamp the size of a grudge and a loaf of bread that looked like it could handle itself.\nwren| Are you… describing us?\nmarrow| Force of habit. [Inspector Marrow]. Homicide.\nnibs| you are a skeleton\nmarrow| I'm a [thorough] skeleton.`);
  yield* w.talk(`marrow| There's been a murder in this house. I've been on the case a hundred years. I've got a locked study, four suspects and no last page.\nwren| Who was murdered?\nmarrow| That's the thing, kid. Nobody'll tell me. They go quiet. They look at my shoes.\nwren| …\ncrumb| …\nnibs| oh no\nwren| Inspector, have you ever thought it might be–\nmarrow| No spoilers. I'll get there. I always get there.`);
  yield* w.join('marrow'); yield* w.talk(`marrow| We need [three clues]. There's one in this room, one where they ate, and one where they hang the relatives. Then we go up to the study and point at somebody.\nwren| And the library book?\nmarrow| It'll be in the study. The good stuff's always in the study.`); w.free();
}
export function needMarrow(f) { return f.marrow ? true : refuse('nibs| there is a man there thinking very loudly we should see what he wants'); }
export function* clueClock(w, s) { const f = s.flags; if (!f.marrow) { yield* w.talk('| A grandfather clock. It has stopped.'); return; } if (f.clock) { yield* w.talk('marrow| Stopped at twelve minutes past midnight. Polished since. By somebody tidy.'); return; } w.flag('clock'); w.sfx('item'); yield* w.talk(`| The clock has stopped at [twelve past midnight]. There is a small dent in it, the shape of a head.\nmarrow| Somebody fell against this. Somebody with a hat on.\nwren| How do you know?\nmarrow| There's a hat-shaped dent round the head-shaped dent.\nmarrow| And the whole thing's been [polished]. You don't polish a crime scene unless you can't help yourself.\n| Clue found. That makes ${clues(f)}.`); }
export function* clueSoup(w, s) { const f = s.flags; if (f.soup) { yield* w.talk('marrow| Seven for dinner. Six bowls cleared. The seventh was mine.'); return; } w.flag('soup'); w.sfx('item'); yield* w.talk(`| Seven places. One bowl of soup is still full. The card says "[The Inspector]".\nmarrow| Huh. I was invited.\nwren| You never ate it?\nmarrow| Never got the chance. I remember somebody said "[Will there be anything else, sir?]" and then I remember the carpet.\nwren| Inspector…\nmarrow| Nice carpet. Persian.\n| Clue found. That makes ${clues(f)}.`); }
export function* clueWill(w, s) { const f = s.flags; if (f.will) { yield* w.talk('marrow| "And to my butler, who does everything, nothing."'); return; } w.flag('will'); w.sfx('item'); yield* w.talk(`| Behind the last shelf, a rolled-up paper. It is the old Lord's will.\nwren| "To my wife, the house. To the Colonel, the port. To the cook, my apologies. And to my butler, [who does everything, nothing]."\nmarrow| There it is. Motive. And I came here that night to read it out.\nwren| So somebody had to stop you reading.\nmarrow| Kid, somebody always does.\n| Clue found. That makes ${clues(f)}.`); }
export function* lady(w, s) { yield* w.talk(s.flags.b2 ? 'lady.happy| So THAT was who did it. I had fifty pounds on the Colonel.' : 'lady| I was in the bath. I am always in the bath. The author couldn\'t think of anything else for me.\nmarrow| Convenient.\nlady| It is NOT, Inspector. I have been in it for a hundred years.'); }
export function* colonel(w, s) { yield* w.talk(s.flags.b2 ? 'colonel| Never liked him. Too quiet. Man who folds a napkin like that is hiding something.' : 'colonel.angry| I was cleaning my gun, sir! In the billiard room, sir! With a candlestick, sir!\nmarrow| You were cleaning a gun with a candlestick.\ncolonel.shock| …I see how that sounds.'); }
export function* cook(w, s) { yield* w.talk(s.flags.b2 ? 'cook.happy| I\'ll do him a nice packed lunch for prison.' : 'cook| I made the soup, and I\'ll tell you what I told the last page: there was nothing wrong with that soup.\ncook| It was Mr Didditt who carried it in. It\'s always Mr Didditt who carries things. In, and out.'); }
export function* butler(w) { yield* w.talk('butler| Good evening. Shall I take your coats? Your stamp? Your… [conclusions]?\nmarrow| We\'ll hang on to them.\nbutler| Very good, sir. Do mind the clock. I have just done it.'); }
export function* studyDoor(w, s) {
  const f = s.flags; if (f.b2 || f.study) { w.sfx('door'); w.go('study', 'S', -Math.PI / 2); yield* wait(1); return; } if (!f.marrow) { yield* w.talk('| Locked. Somebody inside is dusting.'); return; } if (clues(f) < 3) { yield* w.talk(`marrow| Not yet. We've got ${['no clues', 'one clue', 'two clues'][clues(f)]}. You need three before you're allowed to be dramatic.`); return; }
  w.f.staged = true; yield* w.gather([7, 2.4], [['wren', 0, 0, 's'], ...team(w).map((q, i) => [q, i ? 1.2 : -1.2, 0.1, 's'])]); w.cam([8, 5]); yield* w.talk(`marrow| EVERYBODY STAY WHERE YOU ARE. Nobody leaves until I've finished pointing.\nlady| We can't leave. It's raining.\nmarrow| Kid, you do it. You've earned it. Who did it?`);
  while (true) {
    const a = yield* w.ask('marrow| Point the finger.', ['Lady Gallowglass', 'Colonel Bluster', 'Mrs Suet, the cook', 'Mr Didditt, the butler']);
    if (a === 3) break; yield* w.talk([`lady| I was in the BATH.\nmarrow| She's still wet, kid. Try again.`, `colonel.shock| With what? The candlestick? It's covered in gun oil! It'd slip right out of your hand!\nmarrow| He's got a point. Not a good one.`, `cook.angry| If I'd wanted him dead I'd have used the TRIFLE.\nmarrow| I believe her. Look at that trifle.`][a]); const r = yield* w.fight([['herring', 'herring'], ['herring', 'wick', 'herring'], ['herring', 'shady']][a], { arena: 'hall', noflee: 1 }); void r; yield* w.talk('marrow| Red herrings. You get them with a wrong accusation. Have another go.');
  }
  w.sfx('perfect'); w.tune(null); yield* w.talk(`wren.angry| It was [YOU], Mr Didditt! The clock was polished, you carried in the soup, and the will left you nothing!\n| A gasp. Everybody in the room has been saving it up.\ncook.shock| The butler did it!\ncolonel| The BUTLER? Good lord. That's hardly even trying.\nbutler| …\nbutler.smug| Will that be all?`); w.remove('butler'); w.sfx('door'); yield* w.talk(`marrow| He's gone into the study! Come on!\nmarrow| Kid. One thing. If the butler did it… who'd he do it [to]?`); w.flag('study'); w.free();
}
export function studyEnter(s) { return s.flags.b2 ? null : study; }
function* study(w, s) {
  w.f.staged = true; const b = w.place({ who: 'butler', at: 'O', dir: 's', thin: 1, mood: 'smug' }); void b; w.cam([7, 5.6]); yield* wait(0.4); yield* w.gather([6.8, 7.2], [['wren', 0, 0, 'n'], ...team(w).map((q, i) => [q, i ? 1.4 : -1.4, 0.4, 'n'])]);
  yield* w.talk(`butler| A hundred years I have kept this house. I have dusted the clues. I have ironed the evidence.\nbutler.angry| And nobody, in all that time, has said thank you.\nmarrow| Who was it, Didditt? Who'd you kill?\nbutler.smug| Sir… you never did look down, did you?\nmarrow| …\nmarrow| …Oh.\nmarrow.shock| Oh, that is a GOOD one.\nwren.sad| I'm so sorry, Inspector.\nmarrow.happy| Are you kidding? A hundred years, kid! I SOLVED it! It was ME!\nbutler| If sir would care to be dead again, I have prepared the drawing room.`);
  yield* w.fight(['butler'], { arena: 'hall', intro: function* (q) { yield* q.talkOver('butler| Do excuse my cousins. We all trained at the same mirror.\nmarrow| When he rings, there\'ll be three. The guilty one always [smirks].'); } }); w.remove('butler'); w.flag('b2');
  yield* w.talk(`| Mr Didditt folds himself neatly, twice, and lies down in a drawer.\nmarrow| Case closed. You know, I thought I'd feel different.\nwren| How do you feel?\nmarrow| Dead. But [tidy].\nmarrow| Here's your book. And here's the last page. He'd been using it to line the drawer.`); yield* bookBack(w, s, 'The Mystery of Gallowglass Hall', 2); yield* w.talk(`wren| You could stay here, Inspector. You're the hero of it.\nmarrow| Kid, I've read it now. I know how it ends. I'd like to see something I haven't.\nnibs.happy| there is a sea next`); w.free();
}

// ================================================================= The Dry Sea
export function* seaArrive(w) { w.flag('seaIn'); w.f.staged = true; yield* wait(0.2); w.cam([8, 6]); yield* wait(1.2); yield* w.talk(`wren| We're half way up a mountain.\nmarrow| That's a boat.\nwren| On a mountain.\nmarrow| I just say what I see.\ncrumb| I smell salt. It improves almost everything.`.replace(/\ncrumb.*/, team(w).includes('crumb') ? '\ncrumb| I smell salt. It improves almost everything.' : '')); w.free(); }
export function* skipper(w, s) { const f = s.flags; yield* w.talk(f.b3 ? 'skipper.happy| The sea\'s gone home! Now how do I get the boat down?' : f.skip ? 'skipper| Tidetables are east. It comes in, it goes out. Every [bell], get off the sand. The Point\'s beyond, where the light used to be.' : `skipper| Aye, I borrowed it. [Tides & Tables]. Told you when the sea was coming in. Then one day it told the SEA.\nskipper.sad| Now it comes in wherever it's been written down. Yesterday it came in my hat.\nwren| Where's the book now?\nskipper| Bottom of the Trench. Something down there took it. Something with a great many arms, and very polite about it.\nskipper| You'll want a light. There was one at the Point. Lovely old thing. Stood there two hundred years.`); w.flag('skip'); }
export function* tideHint(w) { w.flag('tideIn'); yield* w.talk(`nibs| there is a bell\nwren| When it rings, the sea comes in. When it rings again, it goes out.\nwren| So: stand on the [grey rocks] when it's in, and run when it's out.`.replace('nibs|', team(w).includes('nibs') ? 'nibs|' : 'wren|')); }
export function* meetTilda(w, s) {
  if (s.flags.tilda) return; w.flag('tilda'); w.f.staged = true; w.cam([7.5, 3.4]); yield* w.gather([7.4, 5], [['wren', 0, 0, 'n'], ...team(w).map((q, i) => [q, i ? 1.3 : -1.3, 0.3, 'n'])]); yield* w.talk(`wren| There's no lighthouse. There's just a hole where one was.\ntilda| Down here, dear. Mind the step. I'm the step.\nwren.shock| You're very…\ntilda| Small? They drew me small. I'm the little one in the margin of page six. I've been shining on this corner for two hundred years.\ntilda| And yesterday I thought: Tilda, you've never once seen what's [behind] you.`);
  yield* w.talk(`marrow| What was behind you?\ntilda| A rock. But a LOVELY one.\nwren| We need to get down into the Trench. It's dark, and something's got our book.\ntilda.happy| Walking AND shouting at things? In one day?\ntilda| I'm slow, mind. But when I land on something, it stays landed on.`.replace('marrow|', team(w).includes('marrow') ? 'marrow|' : 'wren|')); yield* w.join('tilda'); yield* w.talk('tilda| My light goes round. When it crosses somebody, [press], and I\'ll give them what for.\ntilda| The Trench is over that way, off the end of the rocks.'); w.free();
}
export function trenchDoor(f) { return f.tilda ? true : refuse('wren| It goes straight down into the dark. We\'d need a light. A big one.'); }
export function* kraken(w, s) {
  if (s.flags.b3 || w.f.busy) return; w.f.busy = 1; w.f.staged = true; w.cam([15, 6.4]); yield* w.gather([14.4, 7.6], [['wren', 0, 0, 'n'], ...team(w).map((q, i) => [q, i ? 1.4 : -1.4, 0.4, 'n'])]); w.shake(1); yield* w.talk(`kraken.sad| Oh! Oh no. Visitors. I'm so sorry about the state of the trench.\nwren| Are you the… Kraken?\nkraken.sad| The Kraken[’t]. It's a clerical thing. I was meant to sink ships. I kept helping them.\nwren| We've come for the library book.\nkraken.sad| But it's the only one I've got. It tells me when everything's going to happen. High water, 4.15. I [like] knowing.\nwren| It's a hundred years late.\nkraken.sad| Then I think I have to fight you? I think that's what I'm for? I'm so sorry about this.`);
  yield* w.fight(['kraken', 'tentacle', 'tentacle'], { arena: 'trench' }); w.flag('b3'); w.f.busy = 0;
  yield* w.talk(s.flags.krakenBold ? `kraken.happy| That was the best afternoon of my LIFE.\nkraken.happy| I roared! Did you hear? I ROARED!\nwren.happy| We heard. I've still got some of it in my ears.\nkraken| Here's your book. I know most of it by heart now. High water, 4.15.\nkraken.happy| If you ever need somebody SHOUTED at, you just call.` : `kraken.sad| Yes. Well. That's about what I expected.\nkraken.sad| Here's your book. High water, 4.15. I'll try to remember.\nwren.sad| …Thank you. You kept it very dry.\nkraken| Oh! Did I? …I did, didn't I.`); yield* bookBack(w, s, 'Tides & Tables', 3); w.free();
}
export function* krakenAfter(w, s) { yield* w.talk(s.flags.krakenBold ? 'kraken.happy| I\'ve been practising. RAAAR. Was that all right?' : 'kraken| Hello again. Sorry. Mind the wet.'); }

// ================================================================= The Pop-Up Castle
export function* castleArrive(w) { w.flag('castleIn'); w.f.staged = true; yield* wait(0.2); w.cam([10, 5]); yield* wait(1.1); yield* w.talk(`wren| Everything's made of card.\nwren| Oh! It's a [pop-up] book. The moat's painted on. But we still can't cross it.\nwren| There's a [red tab] by the water. You pull those. You're supposed to be gentle.`); w.free(); }
export function* pim(w, s) { yield* w.talk(s.flags.b4 ? 'page.happy| The dragon let me hold a tooth! It\'s flat!' : 'page| Are you here about the DRAGON? She\'s on the roof. She\'s got the princess. The princess won\'t come down. The princess says it\'s "none of our business".\npage| Pull the tab and the drawbridge pops up. Everything here pops up. I popped up.'); }
export function* crease(w, s) { yield* w.talk(s.flags.b4 ? 'guard| Stand aside, I— oh, it\'s you. Carry on.' : 'guard| Halt! Who goes there? Turn sideways. …Good lord, you\'re THICK.\nguard| The front stairs have folded flat. Hop up the pink steps on the west side and pull the [blue tab].'); }
export function* king(w, s) {
  const f = s.flags; if (f.b4) { yield* w.talk('king.happy| She\'s staying on the roof. With the dragon. They\'ve started a book club. I\'m not in it.\nking| I asked.'); return; } if (f.kingTold) { yield* w.talk('king| Pull the gold tab, my dear. The stairs will do the rest.'); return; }
  w.f.staged = true; w.cam([7.5, 4.4]); yield* w.gather([7.5, 5], [['wren', 0, 0, 'n'], ...team(w).map((q, i) => [q, i ? 1.3 : -1.3, 0.5, 'n'])]); yield* w.talk(`king| Visitors! With SIDES! How extraordinary.\nwren| King Foldwick? You borrowed [The Pop-Up Book of Dragons]. You were six.\nking.happy| I was! I loved it. I loved it so much I climbed in.\nking.sad| And then I was too old to climb out.\nwren| We need to take it home, Your Majesty.\nking.sad| You'll want the dragon, then. She's on the roof, on the last page. She's sitting on the spine.\nking| She has my daughter. Or my daughter has her. It's hard to tell, from the shouting.\nking| Pull the [gold tab], and the stairs will pop up. Gently, please. I tore one once. I've never forgiven myself.`); w.flag('kingTold'); w.sfx('tab'); w.free();
}
export function* dragon(w, s) {
  if (s.flags.b4 || w.f.busy) return; w.f.busy = 1; w.f.staged = true; w.cam([7.6, 5]); yield* w.gather([7.5, 6.8], [['wren', 0, 0, 'n'], ...team(w).map((q, i) => [q, i ? 1.4 : -1.4, 0.5, 'n'])]); yield* w.talk(`dreamer.angry| Go AWAY! She's not for slaying! I've told all of you!\nwren| We're not here to slay anyone. I'm from the library.\ndreamer| …Like the actual library?\nwren| Junior under-librarian. Temporary.\ndragon.angry| [They always say they will be careful.]\ndragon.angry| [Then they pull too hard.]`); yield* w.talk(`dreamer.sad| Somebody tore her wing. A hundred years ago. A little boy.\nwren| I've got tape.\ndragon.angry| [EVERYONE has TAPE.]\ndragon.angry| [Show me your hands. Show me you know WHEN TO PULL.]`);
  yield* w.fight(['dragon'], { arena: 'roof', intro: function* (b) { yield* b.talkOver('dreamer| When she folds up, hitting her does nothing! You have to pull the tab [exactly on the dot]!'); } }); w.flag('b4'); w.f.busy = 0; yield* w.talk(`dragon.ok| [Oh. That was… gently done.]\nwren| It's archive tape. It doesn't go yellow. Hold still.\n| Wren mends the wing. It takes a while. Nobody says "hurry up".\ndragon.happy| [I can feel the breeze in it.]\ndreamer.happy| Can she still live here? If the book goes back?\nwren.happy| The book lives at the library. She lives in the book. You can visit any time we're open. It's ten till five.\ndragon| [We will come at ten.]`); yield* bookBack(w, s, 'The Pop-Up Book of Dragons', 4); yield* w.talk(`wren.happy| That's four! That's all of them, except the smudge.\nwren| …It's very quiet. He was at the kitchen. He sent the Kraken a letter. Why hasn't he turned up?\ntilda| Perhaps he's gone home, dear.\nwren.shock| [Home]. That's where we're taking them. ALL of them. To the same place.`.replace('tilda|', team(w).includes('tilda') ? 'tilda|' : 'dreamer|')); w.free();
}
export function* dragonAfter(w) { yield* w.talk('dragon.happy| [Come in. Turn me slowly. The middle is the best part.]'); }
export function* tuck(w, s) { yield* w.talk(s.flags.b4 ? 'dreamer.happy| We\'re on chapter three. She does all the voices.' : 'dreamer.angry| If you hurt her I will bite you, and I have REAL teeth!'); }

// ================================================================= The Closed Stacks
export function* redpen(w, s) {
  if (s.flags.pen || w.f.busy) return; w.f.busy = 1; w.f.staged = true; w.cam([8, 5]); yield* w.gather([8, 7.2], [['wren', 0, 0, 'n'], ...team(w).map((q, i) => [q, i ? 1.4 : -1.4, 0.5, 'n'])]); yield* w.talk(`redpen.angry| STOP. That sentence had no verb. That ENTRANCE had no verb.\nwren| Who are you?\nredpen| [Whom.]\nwren| No, it's definitely "who".\nredpen.shock| …\nredpen.angry| I am the [RED PEN]. I mark what he cuts. I have crossed out forest and field and all but one of the adverbs, SAVAGELY.\nredpen.angry| And you, girl, are [SURPLUS].`);
  yield* w.fight(['redpen'], { arena: 'closed' }); w.remove('redpen'); w.flag('pen'); w.f.busy = 0; yield* w.talk(`redpen.sad| …See… me… after…\n| The Red Pen rolls under a shelf. It has left one small tick on the floor.\nwren| He's just up there. Everybody ready?`); w.free();
}
export function* finale(w, s) {
  if (s.flags.end || w.f.busy) return; w.f.busy = 1; w.f.staged = true; w.cam([8, 6]); yield* w.gather([8, 8.6], [['wren', 0, 0, 'n'], ...team(w).map((q, i) => [q, i ? 1.5 : -1.5, 0.4, 'n'])]); w.face('abridger', 's'); yield* w.talk(`abridger| You came all the way up. You could have skipped to here.\nwren.angry| Give me back the books.\nabridger| In a moment. Look. Four stories, and I've got them down to a line. "[Some people went somewhere and it was all right in the end.]" That does nearly everything, don't you think?\nwren| What about the soup? And the butler, and the dragon's wing?\nabridger| [Padding].`);
  yield* w.talk(`wren| Why are you DOING this?\nabridger| …\nabridger.sad| I borrowed a book here once. When I was young. I had all my own middle then.\nabridger.sad| It was long. It was the longest there is. I got as far as page twelve. And I couldn't. I put it down, and I walked past it every day, and it [looked] at me.\nabridger.angry| So I decided that nobody should ever have to feel like that again. If everything is short, then everyone will finish. EVERYONE will finish!\nwren.sad| Mr Bridger. You could've just renewed it.\nabridger.angry| It's too LATE!`);
  yield* w.fight(['abridger'], { arena: 'closed' }); w.pose('abridger', 'sit', 'sad'); yield* w.talk(`abridger.sad| Well. That took ages.\nwren| Where's the fifth book? The one you couldn't finish?\nabridger.sad| You're standing on it.`); w.tune(null); w.shake(1.6); yield* wait(0.8); w.shake(1.6); yield* w.talk(`volume.angry| [WHO. IS CUTTING. BOOKS.]\nabridger.shock| Oh no. It's awake. It's [awake].\nvolume.angry| I HAVE LAIN IN THE DARK FOR ONE HUNDRED YEARS. ONE MAN OPENED ME. ONE. AND HE STOPPED. AT PAGE TWELVE.\nvolume.angry| AND NOW I HEAR SCISSORS.`); yield* w.talk(`wren| That's the smudge. That's [Volume One].\nabridger.sad| Run. It's all right. Everybody does.\nwren| No.\nwren| He's not a monster. He's [overdue].`); healAll(s); s.ink = inkMax(s); w.sfx('heal'); yield* w.talk('| Everyone takes a deep breath. Health and ink are restored.');
  w.remove('abridger'); yield* w.fight(['volume'], { arena: 'finale', intro: function* (b) { yield* b.talkOver('volume.angry| I AM NINE THOUSAND PAGES. I AM THE COMPLETE AND UNABRIDGED EVERYTHING. AND I WILL BE [HEARD].'); } });
  w.flag('end'); w.flag('cutdown', 0); w.g.s.gauge = 0; yield* ending(w, s);
}
function* ending(w, s) {
  w.tune('ending'); yield* w.fade(1, 0.6); w.g.over = null; const slides = [
    '| Page by page, the middles came back.', '| The bridge at Margin grew its middle again. The Mayor walked across it eleven times.', '| The soup went down. The goat was found. She had enjoyed herself.', '| The Skipper’s boat is still on the mountain. He says he likes the view. High water is at 4.15.', `| ${s.flags.krakenBold ? 'A certain Kraken gives swimming lessons on Thursdays. He is very encouraging, very loudly.' : 'Somebody has been sending the Kraken’t postcards. They say “well done”. They are not signed, but they smell of ink.'}`, '| Mr A. Bridger was put in charge of the Short Stories. He is very good at it. He reads them all the way through.', '| Volume One lives on the front desk now. There is a waiting list.'];
  for (const l of slides) { yield* wait(0.3); yield* w.talk(l); } w.f.staged = false; const h = w.g; h.enter('hall', 'S'); const f = h.field; const W = f.w; f.scene = null; f.run((function* () {
    f.staged = true; s.flags.party = 1; yield* wait(0.6); W.cam([9.6, 5]); yield* W.gather([9.6, 6.6], [['wren', 0, 0, 'n'], ...f.pals.map((p, i) => [p.who, i ? 1.5 : -1.5, 0.4, 'n'])]); for (const [i, q] of s.team.filter(q => q !== 'wren' && !f.pals.some(p => p.who === q)).entries()) W.place({ who: q, at: [6.6 + i * 6.2, 5.4], dir: i ? 'w' : 'e', thin: 1 });
    yield* W.talk(`colophon.happy| Tally! I am TALL! I have ADJECTIVES! I have been thinking in telegrams for WEEKS!\nwren.happy| Welcome back, Madam Colophon. All five. Suppers, Gallowglass, Tides, Dragons and Everything.\ncolophon| All five. Yes. Which leaves the question of your position here.\nwren| Temporary junior under-librarian.\ncolophon| No.\nwren.sad| Oh.`); yield* W.talk(`| Madam Colophon picks up the big stamp. She turns the little wheel at the back. It has not moved in six years. It goes "[clunk]".\ncolophon.happy| Hold out your card.`); W.sfx('stamp'); W.shake(0.7); f.decals.push({ x: 9.6, y: 5.6, z: 0, t: 0, a: 0 }); yield* W.talk(`| It says [PERMANENT]. Underneath, in small letters, it says [WEDNESDAY].\nnibs.happy| i am not crying i am a moth we are just damp\ncrumb.happy| Three cheers! Hip, hip, [HOVIS]!`.replace('[HOVIS]', '[HURRAH]') + `\nmarrow| Kid, that's what I call a last page.\ntilda.happy| What's behind this one, dear?\nwren.happy| Another one, I think.\nwren.happy| Let's look.`); for (const q of [f.hero, ...f.pals]) { q.pose = 'win'; q.mood = 'happy'; } h.audio.jingle('book'); yield* wait(2.4); yield* W.g.open(new Credits(h)); for (const q of [f.hero, ...f.pals]) q.pose = 'idle'; W.free(); h.save(0); yield* W.talk('| You can carry on. The shelves are open, the loose pages are still loose, and there is that [odd little door] at the back of the stacks.');
  })()); while (true) yield;
}
class Credits {
  constructor(g) { this.g = g; this.t = 0; this.full = true; }
  update(dt) { this.t += dt * (this.g.input.held ? 4 : 1); if (this.t > 34) this.done = true; }
  draw(scr) { scr.rect(0, 0, scr.w, scr.h, 0x241a30); const s = this.g.s, L = [['LONG OVERDUE', 3, 0xd8503e], '', ['Wren Tally, librarian', 1, 0xf7ecd4], 'Nibs, who ate the full stops', 'Sir Percival Crumb, of the Upper Crust', 'Inspector Marrow, who solved it', 'Tilda, who went for a walk', '', ['Also starring', 1, 0xffc070], 'Madam Colophon, at full length', 'Mrs Vellum, who set off early', 'Mr A. Bridger, Short Stories', 'The Kraken, or not', 'Concertina and Princess Tuck', 'Volume One, on loan', '', ['No crusts were harmed.', 1, 0xf7ecd4], 'One was slightly toasted.', '', `Loose pages: ${PAGES.filter((_, i) => s.flags['page' + i]).length} of ${PAGES.length}`, `Kept you from your tea for ${Math.floor(s.time / 3600)} h ${Math.floor(s.time / 60) % 60} min`, '', '', '', ['Due back: whenever you like', 1, 0xffc070], '', ['The End', 2, 0xf7ecd4], '', '(She turned the page, just to be sure.)']; L.forEach((l, i) => { const [t, k, c] = Array.isArray(l) ? l : [l, 1, 0xc8b8c8], y = scr.h + 10 + i * 20 - this.t * 24; if (t && y > -30 && y < scr.h) scr.mid(t, scr.w / 2, y, c, { k: k === 3 && scr.w < 330 ? 2 : k }); }); }
}
export function* termsDoor(w, s) { const f = s.flags; if (f.terms) { yield* w.talk('| The little door. There is a note on it: “We have updated our terms. They are now [Be nice].”'); return; } const a = yield* w.ask('| A little door that was not here yesterday. A great many very small words are coming out from under it.', ['Open it', 'Leave it well alone']); if (a) return; yield* w.talk(`terms| At last. Somebody has scrolled all the way down.\nwren| What are you?\nterms| We are the [Terms and Conditions]. We are in the back of everything. Everyone says that they have read us.\nterms.angry| [Nobody has read us.]`); const r = yield* w.fight(['terms'], { arena: 'closed' }); if (r !== 'win') return; w.flag('terms'); yield* w.talk(`terms.sad| …In the event of termination… all parties shall… go home.\nwren.happy| I'd have liked an index.\nterms| Would you? …We could do an index.`); yield* w.gift('fudge', 5); s.pennies += 500; yield* w.got(null, 500); }
void all; void stats;

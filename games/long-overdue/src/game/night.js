// The Long Goodnight: a bedtime book that was due back tomorrow, a hundred years ago. Scenes, like story.js.
import { healAll } from './rules.js';
import { wait, tween } from '../core/co.js';
import { CountSheep } from './counting.js';

const team = w => w.g.s.team.filter(q => q !== 'wren' && w.find(q));
const has = (w, q) => team(w).includes(q);
/** A line for whoever is along, or somebody else's if they are not. */
const by = (w, who, line, other = '') => has(w, who) ? `\n${who}${line}` : other ? `\n${other}` : '';

export function* nightArrive(w, s) {
  w.flag('nightIn'); w.f.staged = true; yield* wait(0.3); w.cam([11, 6]); yield* wait(1.4);
  yield* w.talk(`wren| It's the middle of the night.\nwren| It was lunchtime on the path.${by(w, 'nibs', '| the ground is a blanket and the moon is asleep')}${by(w, 'marrow', '| Quiet. Too quiet. Somebody ought to be snoring.')}${by(w, 'crumb', '| Madam, I am standing on a hill, and it is SOFT.')}${by(w, 'tilda', '| I have done a great many nights, dear. This one has gone off.')}`);
  w.cam('wren'); yield* wait(0.3); yield* w.talk(`wren| [The Long Goodnight]. It's a bedtime book. It isn't even on the list. It isn't overdue.\nwren| It's due back [tomorrow].\nwren.shock| It went out a hundred years ago, and it's been bedtime in here ever since. Tomorrow never came!`); void s; w.free();
}
export function* nightSign(w) { yield* w.talk('| [THE LONG GOODNIGHT. Please walk softly.] Underneath, in crayon: “one mor stori”.'); }
export function* moonLook(w, s) { yield* w.talk(s.flags.b6 ? '| The moon has gone in. It has left a note: “Back tonight.”' : '| The moon is fast asleep. It has been up for a hundred years, and it has simply stopped waiting for permission.'); }
export function* milkLook(w) { yield* w.talk('| A pond of warm milk, with a biscuit in it. Everybody suddenly feels rather heavy about the eyelids.'); }

export function* wink(w, s) {
  const f = s.flags;
  if (f.b6) { yield* w.talk('wink.happy| Forty. I had all forty! I feel like a new woman. I might never sleep again.'); }
  else if (!f.counted) {
    w.f.staged = true; if (!f.metWink) { w.flag('metWink'); yield* w.talk(`wink| Shh. You'll set them off.\nwren| Set who off?\nwink| The sheep. Every night somebody has to count them over the fence, so that everybody else can drop off. That's the job. That's the whole job.\nwink.sad| I'm called Wink. I've had thirty-nine of them. I need forty. I get to thirty-nine, and then I'm awake, because I'm wondering about the last one.\nwren| So nobody in here has slept for a hundred years because you can't finish COUNTING?\nwink| It's always the same with books. It's never the monster. It's somebody tired.`); }
    const a = yield* w.ask('wink| Would you do the counting? Press as each one gets to the [fence], and over it goes. And mind the [wolf]. Whatever you do, do not help the wolf.', ['Count them over', 'In a minute']); w.free(); if (a) return;
    const n = yield* w.g.open(new CountSheep(w.g)); f.sheepBest = Math.max(f.sheepBest ?? 0, n); w.f.staged = true;
    yield* w.talk(n >= 25 ? `wink.happy| ${n}! They went over that fence like butter off a hot… oh, that's lovely. I can feel one coming on.` : n >= 10 ? `wink| ${n}. That's plenty. Half of them are only sheep to make up the numbers.` : `wink| ${n}. Well. It's the thought that counts, and the thought got to ${n}.`);
    yield* w.talk(`wink| That'll do for the little ones. The stair's behind me. The gate's open.\nwink| It's the child you want. She's at the top, and she's [wide] awake.\nwink| Go softly. That stair has creaked since it was a tree, and there's things sitting up there listening for it.`); w.flag('counted'); w.sfx('tab'); if (n >= 25) yield* w.gift('pot', 3); w.free(); return;
  }
  const a = yield* w.ask(`wink| Another count? Best so far is ${f.sheepBest ?? 0}. Twenty-five is a good night. Forty is the lot.`, ['Go on, then', 'Not tonight']); if (a) return; const n = yield* w.g.open(new CountSheep(w.g)); f.sheepBest = Math.max(f.sheepBest ?? 0, n); yield* w.talk(`wink${n > 24 ? '.happy' : ''}| ${n}.${n >= 40 ? ' All forty. Do you know, I believe you could do this for a living. It pays nothing.' : n >= 25 ? ' Now that is a good night.' : ' They\'re not easy. Sheep have no sense of rhythm.'}`);
  if (n >= 25 && !f.count25) { w.flag('count25'); yield* w.gift('pot', 3); } if (n >= 40 && !f.count40) { w.flag('count40'); yield* w.gift('snooze'); }
}
export const sheepLines = ['sheep| Baa.', 'sheep| Baa? Baa.', 'sheep| …\n| It is standing very still, in the hope of not being next.', 'sheep| Baa.\nwren| I know. Nearly done.'];
export function* penSheep(w, s, q) { yield* w.talk(sheepLines[Math.floor(q.x + q.y) % sheepLines.length]); }
export function penGate(f) { return f.counted ? true : function* (w) { yield* w.talk('wink| Not that way, not yet! Nobody goes up till the sheep are [counted]. It isn\'t safe. They\'re all still thinking.'); }; }

export function* stairEnter(w, s) {
  w.flag('stairIn'); void s; w.f.staged = true; yield* wait(0.5); w.sfx('creak'); yield* wait(0.8); yield* w.react('wren', '!'); yield* w.talk(`wren| That was me. I only stood on it.${by(w, 'nibs', '| the [dark boards] are the creaky ones they have been trodden on in the same place for years')}\nwren| Keep off the [dark boards], then. Or hop over them. And whisper.${by(w, 'crumb', '.angry| I AM WHISPERING.', 'wren| I AM whispering.')}`); w.free();
}
/** A dark board, trodden on: everything in the room looks round. */
export function* creak(w) {
  const f = w.f; w.sfx('creak'); f.shake = 0.3; let n = 0; for (const q of f.things) if (q.t === 'foe' && !q.gone && !(q.daze > 0)) { q.state = 'spot'; q.wait = 0.5; q.fast = 3.3; q.range = 14; q.ang = Math.atan2(f.hero.y - q.y, f.hero.x - q.x); n++; } if (n) { w.sfx('spot'); f.float('Crrreak', f.hero.x, f.hero.y, f.hero.z + 1.9, 0xffe8b0); } yield;
}
export function* stairWindow(w) { yield* w.talk('| Outside the landing window it is a quarter past three. It is a quarter past three as far as you can see.'); }
export function* gapUnder(w, s) { if (!s.flags.gap) { w.flag('gap'); yield* w.talk(`| The door at the top is as tall as a church. There is a sign on it: [DOT'S ROOM. NO GROWN UPS. NO CLOCKS.]\nwren| It's shut. But look at the gap underneath.${by(w, 'marrow', '| I\'ve been slid under a door before, kid. Mostly as a photograph.')}`); } }

export function* underArrive(w) {
  w.flag('underIn'); w.f.staged = true; yield* wait(0.5); yield* w.talk(`wren| It's pitch dark. Where are we?${by(w, 'tilda', '.happy| Under a bed, by the smell of it. One moment, dear. There. I do like to be useful.', 'wren| Oh. It\'s under the bed. It would be.')}\nwren| It's just fluff and lost socks. There's nothing under here to be frightened of.\n| Something under here sniffs.`); w.free();
}
export function* gribble(w, s) {
  const f = s.flags; if (f.b6) { yield* w.talk('gribble.happy| She said goodnight to me. By NAME. I\'ve asked for it to be put in writing.'); return; }
  if (f.gribble) { yield* w.talk('gribble| Up the blanket, in the far corner. I\'d come with you, only it\'s against the rules. Monsters go [under] the bed. It\'s the first thing they teach you.'); return; }
  w.flag('gribble'); w.f.staged = true; w.cam('gribble'); w.face('wren', 'gribble'); w.face('gribble', 'wren'); yield* w.react('gribble', '!');
  yield* w.talk(`gribble.sad| Don't look on top of the bed!\nwren| Why? What's on top of the bed?\ngribble.sad| A [CHILD].\nwren| …\nwren| You're the monster under the bed.\ngribble| Gribble. Yes. It's a good job, normally. One night at a time, home by breakfast. Only there's been just the one night. I haven't been off shift since it started.\nwren.sad| A hundred years?\ngribble| My sandwiches have gone.`);
  yield* w.talk(`gribble| It's the little one. Dot. Every time the old man gets to the end, she says "one more". So he does one more. He's lovely like that.\ngribble| And the [Small Hours] heard. One, Two and Three. They were only little. But they saw that nobody was using the morning, and they [ate] it.\ngribble.sad| And now they've joined up. They're one big Hour, and it's sitting on the end of the bed, and it won't let anybody off to sleep.\nwren| We're going up there. We need the book.\ngribble.shock| Up THERE? With the CHILD?\ngribble| You'd best have this, then. I've been keeping it on for myself.`);
  yield* w.gift('nightlight'); yield* w.talk('gribble| It turns the lights out, that clock. When it does, don\'t [look] for the moment. Listen to what it does, and then do it back.\ngribble| Up the blanket, far corner. Mind the bunnies.'); w.free();
}
export function* bearLook(w) { yield* w.talk('| A bear, dropped behind the bed some time ago. He has the look of someone who is sure it was an accident.'); }

const dawn = s => s.flags.b6;
export function* dot(w, s) { yield* w.talk(dawn(s) ? '| Dot is asleep, with one arm round a bear and the other one round the end of the book.\n| She is smiling about something in it.' : 'dot| One more.'); }
export function* nod(w, s) { yield* w.talk(dawn(s) ? 'nod.happy| Best of all is when they drop off before the good part. It means you get to read it again tomorrow.' : 'nod.shut| …and they all lived… zzz…'); }

export function* hours(w, s) {
  if (s.flags.b6 || w.f.busy) return; w.f.busy = 1; w.f.staged = true; w.cam([7.6, 4.6]); yield* w.gather([7.4, 7], [['wren', 0, 0, 'n'], ...team(w).map((q, i) => [q, i ? 1.4 : -1.4, 0.4, 'n'])]);
  yield* w.talk(`nod| …and so the moth went home, and had some cabbage, and they all lived… lived… zzz…\ndot| He always stops there. He's only resting his eyes.\ndot| [One more.]\nwren| Hello. I'm from the library. It's about the book.\ndot.angry| It's not FINISHED.\nwren| It looks finished. He's on the last page.\ndot.sad| That's why.`);
  yield* w.talk(`dot.sad| If he reads the last page, then it's the end. And then he puts the light out. And then it's just [dark], and nobody's talking.\nwren.sad| Oh.\nwren| Have you told him that?\ndot| He says there's nothing to be frightened of. But he says it with the light ON.`);
  w.tune(null); w.shake(1); w.sfx('dong'); yield* wait(0.9); w.sfx('dong'); w.shake(1); yield* wait(0.9); w.sfx('dong'); w.shake(1.3); yield* wait(0.6);
  yield* w.talk(`hours.angry| IT IS THREE O'CLOCK. IT IS ALWAYS THREE O'CLOCK.${by(w, 'marrow', '| Nothing good ever happened at three o\'clock, kid. I\'d know. I only made it to twelve past midnight.')}\nhours.angry| NOBODY WAS USING THE MORNING. WE HAVE HAD IT. IT WAS DELICIOUS.\nhours.angry| NOW [GO. TO. SLEEP.]\ndot.angry| I CAN'T! YOU'RE TOO [LOUD]!\nwren.angry| You heard her. Budge up.`);
  yield* w.fight(['hours'], { arena: 'night', intro: function* (b) { yield* b.talkOver(`wren| It strikes the hour, and every hour it strikes [one more]. If somebody could [Shh!] it, it might lose count.\ndot| When it goes dark it does a [rhythm]. You have to do the same one back.`); } });
  w.remove('hours'); w.tune('sad'); const a = [['hour1', [6.2, 4.6]], ['hour2', [7.5, 4.2]], ['hour3', [8.8, 4.6]]].map(([k, at]) => w.place({ foe: k, who: k, at, dir: 's', thin: 1 })); for (const q of a) w.f.puff(q.x, q.y, q.z, 8);
  yield* w.talk(`| Bong. Bing. Ting.\n| The Small Hours run down, and come apart. One. Two. Three. They really are very small.\nhour1.sad| we only wanted somebody to stay up with\nhour2.sad| everybody is always asleep when it is us\nhour3.sad| nobody likes us we are the worst ones\nwren| You're not the worst ones. You're just the ones people don't talk about.\nwren| Give her back the morning. And I'll see that you get [read] to.\nhour1| what NOW\nwren| At a sensible hour.`);
  for (const q of a) { yield* w.hop(q.who, 0.5, 0.25); q.gone = true; w.f.puff(q.x, q.y, q.z, 8); w.sfx('chime'); }
  yield* w.talk(`dot.sad| Is it going to be the end now?\nwren| Only of that one. Budge up. Do you know what comes after the last page?\ndot| Nothing.\nwren.happy| Shows what you know. Look. Inside the back cover. There's a little pocket, and in the pocket there's a [card].\nwren| That's everybody who ever took this book out. Every one of them was read to the end of it, and every one of them had the light put out.\nwren| Edie. Tomas. Little Mr Dabb, look, he's a grocer now. Nineteen of them.\ndot| Did they all wake up?\nwren.happy| Every single one. They brought it back.`);
  yield* w.talk(`dot| …\ndot| So when it's dark, they're all still there.\nwren| They're all still there. It's only that nobody's talking, because everybody's [asleep].\ndot| …All right.\ndot.happy| He can do the page.`); w.pose('nod', 'read', 'ok'); yield* wait(0.5);
  yield* w.talk(`nod.shock| Hm? What? Where was I?\nnod| …and they all lived happily, and quietly, and quite a long time. [The end.]\ndot.shut| …\nnod.happy| Well, I never. She's gone.\n| Old Nod turns the lamp down. Not off. Just down.`); yield* w.fade(0.72, 1.2); yield* w.talk(`gribble| (Goodnight, Dot.)\ndot.shut| …night, Gribble…\ngribble.shock| !\ngribble.happy| (She knows my NAME.)`); w.flag('b6'); yield* w.fade(1, 0.6); w.f.repaint(); yield* wait(0.5); w.tune('night'); yield* w.fade(0, 1.4);
  w.pose('wren', 'win', 'happy'); w.g.audio.jingle('book'); yield* wait(0.4); yield* w.talk(`| Got back [The Long Goodnight]!\n| Fine owed: nothing at all. It is a day early.`); w.pose('wren', 'idle', 'ok'); healAll(s); yield* w.gift('eiderdown');
  yield* w.talk(`wren.happy| Look. It's getting light.${by(w, 'tilda', '.happy| That is my favourite part, dear. I used to turn myself off for it.')}${by(w, 'crumb', '| BREAKFAST! …I mean, what a pity, breakfast.')}`); w.f.busy = 0; w.free(); void tween;
}

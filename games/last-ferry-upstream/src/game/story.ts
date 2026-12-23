// What happens, and what people say about it.
import type { Who } from '../art/cast';
import type { Mood } from '../art/people';
import type { EraId } from '../world/map';
import type { Flags } from '../world/places';
import type { Field, StoryHooks } from './field';
import { POST, TREES, delivered } from './deeds';
import { FISH, Fishing } from './fish';
import { KEEPS, ago, becomes, keepName, keepText, kept } from './hollow';
import { SEA_BEAT, SEA_ENTER, SEA_LOOT, SEA_SPOT, SEA_TALK } from './sea';
import { Pick, Shop, type Letter } from './menu';
import { ITEMS } from './rules';
import { River } from './river';
import { reel, type Frame } from './reel';
import { gainXp, give, healAll, join, type State } from './state';
import { Wake } from './wake';

export type Line = [Who, string, Mood?];
export const run = async (g: Field, ...l: Line[]) => { for (const [w, t, m] of l) await g.say(w, t, m ?? 'calm'); };
const f = (g: Field) => g.st.f;
const has = (g: Field, id: string) => g.st.party.includes(id as never);

/** Do a thing that changes what comes after, and watch it go. */
export async function deed(g: Field, id: string, val: number | string = 1) {
  const was: Flags = { ...f(g) }; f(g)[id] = val; const now: Flags = { ...f(g) };
  await g.a.fade(1, 0.35, '#1f5a6c'); g.refresh(); const w = new Wake(g.a, id, was, now); g.a.push(w); await g.a.until(() => w.ready); await g.a.fade(0, 0.35, '#1f5a6c'); await g.a.until(() => w.finished); await g.a.fade(1, 0.3, '#1f5a6c'); g.a.pop(w); g.a.snd.music(g.p.music); await g.a.fade(0, 0.35, '#1f5a6c'); g.keep();
}
export async function shop(g: Field, name: string, who: Who, stock: string[]) { const s = new Shop(g.a, g.st, name, stock, who); g.a.push(s); await g.a.until(() => s.done); g.a.pop(s); }

export function goal(s: State): string {
  const q = s.f;
  if (!q.go1) return 'Talk to Marl.'; if (!q.still) return 'Marl is down at the boat, on the landing.';
  if (!q.hild) return 'The Bell Age. Find somebody who can tell you about that bell. There is a foundry by the river.';
  if (!q.bridge) return s.items.keystone ? 'Take the keystone to Wat Mason, by the half-built bridge.' : q.watmet ? 'Wat’s keystone was last seen in Eelmarsh, south of the town.' : 'The abbey gate is shut to you. The back way is over the river, and the bridge is not built. Ask Wat Mason.';
  if (!q.bell) return 'Cross the bridge, go up through the coppice to Hermit’s Leap, over the falls, and down to the back of the abbey.';
  if (!q.toReed) return 'Speak to Prior Severin, in front of the abbey.';
  if (!q.oru) return 'Row upstream, to the Reed Age. Somebody there set the first stone.';
  if (!q.day) return 'Go under the Ring of Nine with Oru, and count.';
  if (!q.toQuiet) return 'Go back to the ferry.';
  if (!q.tree) return 'There is a seed-keeper in the Deep Wood, across the ford, who plants for the lost. After that, downstream, past home.';
  if (!q.ambrose) return q.postseen ? (q.post ? 'Go back down to the Quiet Age, and see if anybody is at the counter.' : 'Home, to the post office in Osselby. Write to whoever will be there.') : 'Row downstream, past home, to see what becomes of it.';
  if (!q.nobody) return 'Walk up the dry riverbed from the hill, to the foot of the great weir.';
  if (!q.drain) return q.sevdrain ? 'Tell Brother Ditcher in Eelmarsh to start digging.' : 'If the Iron Weir breaks now, Osselby drowns. The water needs somewhere to go. Talk to Prior Severin, in the Bell Age.';
  if (!q.dam) return q.nanok ? 'Into Crake’s mill, and find the engine.' : 'Home. Talk to Nan Tully outside the mill.';
  if (!q.head) return 'Marl is awake. Go and find her on the landing.';
  if (!q.won) return q.seaseen ? 'Row as far upstream as there is. Before you do, there may still be letters to deliver.' : 'Row as far upstream as there is. First, if you like: letters, and a river that reaches the sea now.';
  return 'The river runs. Go where you like.';
}
export function letters(s: State): Letter[] {
  const q = s.f; if (!q.ambrose) return [];
  return [
    { id: 'fever', to: 'the physician at Osselminster', from: 'Mrs Pym’s book of receipts', txt: '“For the marsh fever: willow bark, boiled.” Eight hundred years late.', hint: 'It wants a willow in the glade, a bottle from Mrs Pym, and the house with the shutters closed.', done: !!q.fever },
    { id: 'charter', to: 'Nan Tully', from: 'Nan Tully', txt: '“Find somewhere big enough that the overlookers can’t see into.”', hint: 'An oak would do, if somebody had planted one in time.', done: !!q.charter },
    { id: 'orchard', to: 'whoever comes after', from: 'the cider stall', txt: 'An envelope that rattles.', hint: 'Apple pips. The Reed Age for the tree, the stall at home for the pips, the first people back to plant them.', done: !!q.orchard },
    { id: 'heron', to: 'Tam, about the bird', from: 'nobody', txt: 'A drawing of a knot, by a child.', hint: 'Tam is in the Deep Wood. Kit, at home, is always playing with string.', done: !!q.heron },
    { id: 'book', to: 'Brother Lammas', from: 'the Reed Age', txt: '“You asked for songs. Nobody told you, so nobody sent any.”', hint: 'Somebody at Reedfoot will know one. Brother Lammas is up at the abbey.', done: !!q.book },
    { id: 'lamps', to: 'Miss Juno Finch', from: 'the lamps', txt: 'Just a receipt: one lamp glass, returned to maker.', hint: 'The dead street lamps of the Quiet have good glass in them.', done: !!q.lamps },
    { id: 'cat', to: 'the cat, Hermit’s Leap', from: 'Goodwife Tibb', txt: '“Come down. There is a fire, and there are rats, and nobody will say a word about your ear.”', hint: 'She is up by the falls in the Bell Age. She won’t come for a letter. She might come for a fish, or a pie.', done: !!q.cat },
    { id: 'read', to: 'Kit, Osselby Mills', from: 'Brother Lammas', txt: '“A is for abbot.” The other twenty-five have got damp and stuck together.', hint: 'Brother Lammas, at the abbey, could draw it again. Somebody would have to carry it.', done: !!q.read },
    ...(q.cord || s.items.cord || q.seaseen ? [{ id: 'cord', to: 'Esk, and the small one', from: 'round the bend', txt: 'No writing at all. A cord, with knots in it.', hint: s.items.cord ? 'Old Oda, at Reedfoot, would know whose hands tied it.' : 'It never got as far as the post. It must have come down with everything else.', done: !!q.cord }] : []),
  ];
}

// ---------------------------------------------------------------------------
export async function opening(g: Field) {
  await reel(g.a, [
    { at: ['reed:town', 24, 17], f: {}, t: 'The river Ossel has only ever run one way.' },
    { at: ['bell:town', 24, 17], f: {}, t: 'What you drop in at the top comes out at the bottom. Everybody in the valley knows that.' },
    { at: ['mill:town', 24, 17], f: {}, t: 'Lately, at the bottom, there has been less and less of it coming out.' },
  ]);
  await g.go('mill:ferryhouse', 6, 8, 3, false); await g.a.fade(0, 0.7);
}

const ENTER: Record<string, (g: Field) => Promise<void>> = {
  'bell:town': async (g) => {
    if (f(g).b1) return; f(g).b1 = 1; g.busy++; await g.a.wait(0.6); g.a.snd.play('bell'); g.a.shake = 2; await g.a.wait(0.9);
    await run(g, ['teal', 'That’s our landing. That’s our boulder. That is not our town.', 'awed'], ['teal', 'It smells of pigs and bread. There’s no smoke. And whatever that bell is, somebody ought to stop it.']);
    g.a.snd.play('bell'); await g.tell('The bell on the hill strikes again. Nobody in the street looks up. Several of them are asleep on their feet.'); g.busy--;
  },
  'bell:gorge': async (g) => { if (f(g).g1) return; f(g).g1 = 1; await run(g, ['hild', 'Hermit’s Leap. There’s planks over the top. Don’t look at the water, it makes you want to go with it.'], ['teal', 'I’m a ferryman. It always does.']); },
  'bell:undercroft': async (g) => { if (f(g).u1) return; f(g).u1 = 1; await run(g, ['hild', 'The undercroft. They keep the old handbells down here, and the old monks.'], ['teal', 'Buried?'], ['hild', 'I’d assumed.']); },
  'bell:hill': async (g) => { if (f(g).bell && !f(g).nap) { f(g).nap = 1; } },
  'reed:town': async (g) => {
    if (f(g).r1) { if (f(g).day && !f(g).r2 && !f(g).night) { f(g).r2 = 1; await g.tell('It is morning. It has rained in the night. Everybody at Reedfoot is very quiet, and somebody has left a small reed boat on the jetty.'); } return; }
    f(g).r1 = 1; await run(g, ['hild', 'No abbey. No hill, hardly. How far up did you row us?', 'awed'], ['teal', 'Until it stopped feeling like a river and started feeling like a stream.'], ['hild', 'It’s a lovely afternoon, whenever it is.']);
  },
  'reed:barrow': async (g) => { if (f(g).ba1) return; f(g).ba1 = 1; await run(g, ['oru', 'Every way on comes back to this room, unless you count. I marked the stones. Take the one with one mark. Then two. Then three. Then four.'], ['hild', 'And if we lose count?'], ['oru', 'Then you will see this room again. I have seen it a great many times.']); },
  'quiet:town': async (g) => {
    if (f(g).dam) { if (!f(g).q2) { f(g).q2 = 1; await run(g, ['ambrose', 'There’s grass. Miss Teal, there is grass on my round.', 'awed'], ['ambrose', 'And people. I shall have to start knocking again.', 'glad']); } return; }
    if (f(g).q1) return; f(g).q1 = 1; g.busy++; await g.a.wait(0.8); await run(g, ['teal', 'The boat’s aground. There’s no river.', 'awed'], ['oru', 'There is no sound, either. Listen.'], ['teal', 'I know that boulder.', 'sad'], ['hild', 'Then we’re home, girl. This is what’s left of it.', 'sad'], ['teal', 'There’s the post office. It’s still got its sign.']); g.busy--;
  },
  'quiet:gorge': async (g) => { if (f(g).dam || f(g).qg) return; f(g).qg = 1; await run(g, ['oru', 'That is not a wall. A wall stops.', 'awed'], ['ambrose', 'It was a dam when I was a boy. Then it was a bigger dam. Then there was nobody to build it any bigger, and it went on getting bigger.']); },
  'weir:steps': async (g) => { if (f(g).ws) return; f(g).ws = 1; await run(g, ['teal', 'This is above everything. Listen to it.'], ['oru', 'It is all still here. Every day there has been. It is only that no one is letting it past.', 'awed']); },
  'weir:rooms': async (g) => { if (f(g).wr) return; f(g).wr = 1; await run(g, ['ambrose', 'This room is two rooms. Mind the join.'], ['teal', 'Those cold places, where the air ripples. I think the ages are leaking into each other. We could lean on one.']); },
  'weir:last': async (g) => { if (f(g).wl) return; f(g).wl = 1; await run(g, ['oru', 'It is the afternoon. It is my afternoon.', 'awed'], ['teal', 'The one I took off him. He’s kept a piece of it.', 'sad']); },
};

// ---- what people say -------------------------------------------------------
const TALK: Record<string, (g: Field, id: string) => Promise<void>> = {
  // ---- Osselby Mills
  'mill:marl': async (g) => {
    const q = f(g);
    if (!q.go1) {
      await run(g, ['marl', 'There you are. Kettle’s on, and the river’s down another inch.'], ['teal', 'It was down an inch last night.'], ['marl', 'It’ll be down one tomorrow, if there’s a tomorrow. Sit. No, don’t sit. I’ve something of yours.']);
      await g.give('letterq');
      await run(g, ['marl', 'Came for you fourteen years ago, before you could read. I was told to hold on to it till the last ferry. I think that’s tonight.'], ['teal', '“Dear Miss Teal, thank you for your letter. The kettle is on. You will be told that the river only goes one way. The river has been told this too.”'], ['teal', '“Yours, A. Quill, Postman, Osselby.” We haven’t got a postman called Quill.'], ['marl', 'No. Not yet. Come down to the boat.', 'sad']);
      q.go1 = 1; const m = g.npc('marl'); if (m) { await g.walk(m, 6, 9); m.alpha = 0; g.npcs = g.npcs.filter((n) => n !== m); g.a.snd.play('door'); } g.keep(); return;
    }
    if (!q.still) { await stillness(g); return; }
    if (!q.dam) return;
    if (!q.head) { await reunion(g); return; }
    await run(g, ['marl', q.won ? 'River’s up. Boat’s dry. I’ve no complaints, and I’ve looked.' : 'I’ll mind the landing. You go and see to your father.', q.won ? 'glad' : 'calm']); if (!q.won) await run(g, ['marl', 'And if there’s anybody downstream still waiting on a letter, I’d take it first. You’ll want them with you.']);
  },
  'mill:esk-home': async (g) => { const n = Number(f(g).eskhome ?? 0); f(g).eskhome = n + 1; await run(g, ...([[['esk', 'It is tomorrow! It was tomorrow yesterday as well! They just keep coming!', 'glad'], ['teal', 'You get used to it, Papa.', 'glad']], [['esk', 'This Marl. She has a kettle, and she shouts at it. I like her very much.', 'glad']], [['esk', 'I made you a boat. It’s for going round the bend in.', 'calm'], ['teal', 'I’m nineteen.'], ['esk', 'It’s a big one.', 'glad']]] as Line[][])[n % 3]!); },
  'mill:marl-still': async (g) => { await g.say('marl', '…'); await g.tell('She has one foot on the jetty and her hand flat against nothing, where the boat was when she pushed it. She is quite warm. She is not breathing, and she is not dead. It is just that nothing is happening to her.'); if (f(g).bell && !f(g).day) await run(g, ['teal', 'One stone out, Marl. I’m going as fast as I can.', 'sad']); },
  'mill:kit': async (g) => {
    const q = f(g); if (!q.still) { await run(g, ['kit', 'Teal! My shadow stopped. I kept walking and it stopped and I had to go back for it.', 'awed']); return; }
    if (g.st.items.abc && !q.read) { await run(g, ['teal', 'This is for you. It’s taken a while.'], ['kit', 'It’s pictures. A man with no hair. A… is that a bean? What are the squiggles?'], ['ambrose', 'The squiggle is the noise the picture starts with, young Kit. That’s the whole trick of it. There’s only twenty-six.'], ['kit', 'Abbot. Bean. Cat. C-A-T. That says CAT. That’s been written on the coal shed all my LIFE.', 'awed'], ['kit', 'It says things. Everything says things. Shut up a minute, I’ve got to go and look at the whole street.', 'glad']); give(g.st, 'abc', -1); await deed(g, 'read'); await g.give('c-chalk'); return; }
    if (q.ambrose && !q.heron && !g.st.items.knot) { await run(g, ['kit', 'Look. It goes over, under, and then you sort of tell it a secret, and it comes undone. My gran’s gran’s gran’s knot.', 'glad'], ['oru', 'That is a Reedfoot net-knot. That is how you open a net without cutting it.', 'awed']); await g.give('knot'); await run(g, ['kit', 'You can have it. I know it now.']); return; }
    await run(g, ['kit', q.read && !q.kitr ? 'I do lessons Tuesdays. There’s eleven of them and one’s my gran. She did the word GIN first.' : q.dam ? 'There’s fish! There’s actual fish! I named one!' : q.book ? '“Little boat, little boat, who’s that in you?” It’s for skipping. Everybody knows it.' : q.day ? 'It’s Reed Boat Day soon. You make a little one and let it go and you’re not allowed to be sad. I don’t know why. It’s just the rule.' : 'I’m doing cat’s cradle. I’m the best in the street. It’s a short street.', q.dam ? 'glad' : 'calm']);
  },
  'mill:pym': async (g) => { const q = f(g), w = q.tree === 'willow'; if (w && !q.fever && !q.pymtold) { q.pymtold = 1; await run(g, ['pym', 'Pym’s Willow Tonic. My mother’s receipt, and hers, and so on back. There’s a tree in Stumpfield nobody will let them fell.']); } else await run(g, ['pym', w ? 'It’s the bark that does it. I shouldn’t say so. It’s supposed to be a secret.' : 'Coughs, colds, and nerves. It’s mostly nerves, lately.']); await shop(g, 'Mrs Pym, Apothecary', 'pym', [...(w ? ['tonic'] : []), 'bread', 'pie', 'mint', 'salts', 'broth', 'coat3']); },
  'mill:clerk': async (g) => { const q = f(g); if (q.bank === 1) { await run(g, ['clerk', 'Teal, Teal… there’s an account in that name. It was opened by the monks. With interest over eight hundred years, less charges, less more charges…', 'awed'], ['clerk', 'Eight hundred pence. We would be very grateful if you would close it.']); g.st.coins += 800; q.bank = 2; g.a.snd.play('coin'); g.note('800 pence'); return; } await run(g, ['clerk', q.bank ? 'I still dream about that ledger.' : 'The Osselby Savings Bank. Founded by the abbey almoner, in a bucket. Any account opened then would be worth a fortune by now.']); },
  'mill:hand1': async (g) => { const q = f(g); await run(g, ['hand', q.dam ? 'Mill’s stopped. Funny thing is, we haven’t.' : q.charter ? 'Ten hours, and home while it’s light. We had it out under the oak. All two hundred and eleven of us.' : q.bell ? 'There’s no bell at the mill. Crake has a man with a stick.' : 'Bell goes at five and we go in. Bell goes at nine and we come out. It’s the same bell the monks had. I hate it like a person.', q.dam ? 'glad' : 'calm']); },
  'mill:handw1': async (g) => { await run(g, ['handw', f(g).dam ? 'I woke up standing at the loom, and I thought: what was I in the middle of?' : 'My sister went quiet on Tuesday. Just stopped, on the stair. We put a blanket round her.', f(g).dam ? 'calm' : 'sad']); },
  'mill:juno': async (g) => {
    const q = f(g); if (g.st.items.glass && !q.lamps) { await run(g, ['juno', 'Where did you get that? No, don’t tell me. Look at the maker’s mark.', 'awed'], ['juno', 'That’s my mark. I haven’t got a mark. I was going to have one like that.'], ['teal', 'It’s lasted three hundred years. I thought you’d want to see how you did it.'], ['juno', 'Give me ten minutes. Give me a river and ten minutes.', 'glad']); give(g.st, 'glass', -1); await deed(g, 'lamps'); await g.give('c-lens'); return; }
    await run(g, ['juno', q.lamps ? 'River goes round, light goes on. It’s so simple I could cry. I did cry.' : 'Electric light! All I need is a glass that doesn’t crack. I’ve cracked four hundred and six.', q.lamps ? 'glad' : 'calm']);
  },
  'mill:toll': async (g) => { await run(g, ['clerk', 'Lovely bridge. Eight hundred years old. I understand it took the ferry trade something cruel.'], ['teal', 'I put myself out of work before I was born. That’s got to be a record.']); },
  'mill:cider': async (g) => { const q = f(g); if (q.ambrose && !q.orchard && !g.st.items.pips) { await run(g, ['farmw', 'Osselby Reds, off the great tree. You want the pips? What for?'], ['ambrose', 'For the post, madam.']); await g.give('pips'); } else await run(g, ['farmw', 'Sharp or sweet? It’s all sharp.', 'glad']); await shop(g, 'The cider stall', 'farmw', ['apple', 'pie', 'mint']); },
  'mill:smith-m': async (g) => { const q = f(g); if (!q.dot) { q.dot = 1; await run(g, ['handw', 'Brazier and Daughters. Since the year of the fever. We don’t know why it says “thank the ferryman” over the door.'], ['hild', 'Let me see your hands. Let me see that hammer. Oh, look at the balance on that.', 'awed'], ['handw', 'Take it. I don’t know why. It feels like it’s yours.']); await g.give('hild-t4'); return; } await run(g, ['handw', 'Mind the sparks. What can I do you for?', 'glad']); await shop(g, 'Brazier and Daughters', 'handw', ['teal-t3', 'oru-t3', 'ambrose-t3', 'coat3', ...(q.dam ? ['teal-t4', 'oru-t4', 'ambrose-t4', 'coat4'] : [])]); },
  'mill:postmistress': async (g) => { await run(g, ['handw', 'Stamps, parcels, and the poor box. Letters go in the slot. If there’s no address, you have to write one. That’s the only rule there is.']); if (f(g).postseen && !f(g).post) await SPOT['mill:postcounter']!(g, ''); },
  'mill:nan': async (g) => {
    const q = f(g);
    if (q.dam) { await run(g, ['nan', 'He built it to keep us running. It turns out we run all right.', 'glad']); return; }
    if (q.tree === 'oak' && !q.charter && q.ambrose) { await run(g, ['nan', 'I got a letter this morning, in my own handwriting. “Find somewhere big enough that the overlookers can’t see into.”', 'awed'], ['teal', 'There’s an oak just down the hill. It’s hollow. You could get two hundred people round it and not see one of them from the mill.'], ['nan', 'I’ve walked past that tree every day of my life.'], ['teal', 'It’s been there for… well. I’m glad it’s been there.']); await deed(g, 'charter'); await g.give('c-acorn'); return; }
    if (q.nobody && q.drain && !q.nanok) { await run(g, ['nan', 'You’re the ferry girl. You look like you’ve walked a long way.'], ['teal', 'Tomorrow Crake shuts the gates on the Iron Weir, and they don’t open again. I’ve seen what it looks like after.'], ['nan', 'He says the river’s wasted on just going past. I said, that’s what it’s for.', 'cross'], ['nan', q.charter ? 'Go in. There’s hands on every floor who’ll look the other way, and a few who’ll look the right one. Steam’s off.' : 'I can leave the door on the latch. I can’t do anything about the steam, or what’s living in the looms.']); q.nanok = 1; if (q.charter) q.steam = 1; g.keep(); return; }
    if (q.nobody && !q.drain) { await run(g, ['nan', 'Say you did break it. All that water. It’d come down the street like a train.'], ['ambrose', 'It did, miss. I’ve sorted the mourning cards.', 'sad'], ['teal', 'Then it needs somewhere else to go. Somebody would have to have dug it already. Long ago.'], ['oru', 'You have a boat.']); return; }
    await run(g, ['nan', q.nanok ? 'Door’s on the latch. Go on.' : q.charter ? 'Every name on that list came. Every one.' : 'Fourteen hours, and he docks you for blinking. If there was one place in this town we could all stand and talk, he’d not last a week.', q.charter ? 'glad' : 'cross']);
  },
  'mill:hand2': async (g) => { await run(g, ['hand', f(g).dam ? 'Engine’s in bits. I kept a bit.' : 'The engine’s started talking. It says “more”. It’s only got the one word.']); },
  'mill:hand3': async (g) => { await run(g, ['handw', f(g).dam ? 'I’m going to see the sea. It’s only down the canal. I never knew.' : 'Mind the looms on the floor. They bite.']); },
  'mill:crake': async (g) => { await run(g, ['crake', 'Tomorrow, young woman, not one drop of that river will leave this valley without my leave.', 'cross'], ['teal', 'And the day after?'], ['crake', 'There’ll be no need for one. I have it on excellent authority. A gentleman in grey.'], ['teal', 'What did he promise you?'], ['crake', 'That I should never have to be any older than I am.', 'calm']); },
  'mill:navvy': async (g) => { const t = f(g).tree; await run(g, ['hand', t === 'oak' ? 'We’ve had orders to fell that oak since my granddad’s day. Nobody’ll swing first.' : t === 'willow' ? 'That willow drinks like a brewer. Ground’s dry as a bone all round it.' : t === 'apple' ? 'Can’t fell an apple tree in fruit. It’s always in fruit.' : 'It was all trees, once. We’re very thorough.']); },
  'mill:squatter': async (g) => { await run(g, ['hand', 'The Flats. It’s not land and it’s not water, and it smells like both. They tried to drain it once, in the monks’ day. Somebody never said yes.']); },
  'mill:bargee': async (g) => { await run(g, ['handw', 'Long Drain runs straight to the sea. Seven miles, dug with spades, by monks. You’d want to have a very good reason.']); },
  'mill:farmer-m': async (g) => { await run(g, ['farmer', 'Best barley in the county, this. My people have had it since it was a bog.']); },
  'mill:engineer': async (g) => { await run(g, ['hand', f(g).dam ? 'Eleven years I built that. I’ve not stopped grinning since.' : 'Gates shut tomorrow. I put them in myself. Thing is, I look at the drawings and there’s more dam up there than I drew.', f(g).dam ? 'glad' : 'sad']); },
  'mill:skip1': async (g) => { await run(g, ['child', '“Little boat, little boat, who’s that in you?” Go on. You have to say it back.', 'glad'], ['teal', '“Nobody, nobody. Only the blue.”', 'glad']); }, 'mill:skip2': async (g) => { await run(g, ['child', 'It’s in the big book at the abbey. It’s the only page that’s worn out.']); },
  'mill:hand4': async (g) => { await run(g, ['hand', 'Never saw you. Engine’s straight up the middle.']); }, 'mill:hand5': async (g) => { await run(g, ['handw', 'We turned the steam off. Oops.', 'glad']); }, 'mill:hand6': async (g) => { await run(g, ['handw', 'Give it one from my sister.']); },

  // ---- Osselminster
  'bell:hild': async (g) => {
    await run(g, ['hild', 'If it’s about the noise, it isn’t me. I’m not allowed to make any.', 'cross'], ['teal', 'It’s about the bell. The big one.'], ['hild', 'Great Maud. I could weep. Listen to her: there’s a stone in her. She was cast round it, like a pip in a plum. A bell like that can’t ring true. It can only ring.'], ['hild', 'I told the Prior. I offered to cast him a good one. He had me shut out of the abbey, and he had this one cracked.', 'sad']);
    await run(g, ['teal', 'Where I come from, everything’s stopping. People. The river. The last thing Marl said was, row up. And up is here.'], ['hild', 'People, stopping. Grey, are they? Like something left on a windowsill?', 'awed'], ['hild', 'There’s monks up there like that. I’ve seen them at the window at night, ringing. Same ones since I was a girl.']);
    await run(g, ['hild', 'Right. I’ve a hammer, and I’ve had enough. Hild Brazier. Bells, pots, and grievances.', 'glad']); join(g.st, 'hild', 0); g.st.f.hild = 1; g.a.snd.play('join'); g.note('Hild joins you'); g.refresh();
    await run(g, ['hild', 'They’ll never open the front gate to me. But we’d best go and be told so.']);
    await g.tell('When Hild and Teal are next to each other on the river of turns, with no foe between them, they can act together. Watch for the third choice to light up. Eddy is good for pushing a foe out from between you.');
    g.keep();
  },
  'bell:prentice': async (g) => { await run(g, ['kit', 'Mistress said mind the fire. She didn’t say till when.']); await shop(g, 'The Foundry', 'kit', ['teal-t1', 'hild-t1', 'coat1', ...(f(g).toReed ? ['hild-t2', 'teal-t2', 'coat2'] : [])]); },
  'bell:wat': async (g) => {
    const q = f(g);
    if (q.bridge) { await run(g, ['wat', q.day ? 'Every spring somebody puts little boats along my parapet. I’ve stopped sweeping them off.' : 'She’ll stand. Eight hundred years, I shouldn’t wonder.', 'glad']); return; }
    if (g.st.items.keystone) {
      await run(g, ['wat', 'That’s her. That’s my keystone. Where was she?', 'glad'], ['teal', 'A monk was sitting on it.'], ['wat', 'They will do that. Hold my hat.']); give(g.st, 'keystone', -1); await deed(g, 'bridge');
      await run(g, ['teal', 'There’s going to be a bridge at Osselby. There’s always been a bridge at Osselby.', 'awed'], ['hild', 'That’s good, isn’t it?'], ['teal', 'I run the ferry.', 'sad']); return;
    }
    q.watmet = 1; await run(g, ['wat', 'Two halves of a bridge. You know what that is? That’s two piers and a grudge.', 'cross'], ['wat', 'All I want is the keystone. Cut it myself. It went off the cart somewhere in Eelmarsh, down south of the town, and I’ll not go in after it. There’s leeches the size of a dog.']);
  },
  'bell:tibb': async (g) => { const q = f(g); if (q.cat && !q.tibbc) { q.tibbc = 1; await run(g, ['tibb', 'She walked in this morning as if she’d only been out for milk. I’d a letter half written to her. I felt that foolish.', 'glad'], ['tibb', 'Not a rat in the place. She’s put four of them on my pillow.']); } await run(g, ['tibb', q.bell ? 'I slept eleven hours. I didn’t know you could. I got up and I liked my husband.' : 'Every quarter hour, day and night, since my mother’s time. I’ve not had a dream longer than fifteen minutes.', q.bell ? 'glad' : 'sad']); const o = await g.ask('A bed’s twopence, and there’s soup in it.', ['Rest here (2 pence)', 'What have you got to sell?', 'Not today'], 'tibb'); if (o === 0) { if (g.st.coins >= 2) { g.st.coins -= 2; await g.rest('You feel a good deal better.'); } else await run(g, ['tibb', 'Oh, go on. You look dreadful.'], ['tibb', 'Sit.']), healAll(g.st); } else if (o === 1) await shop(g, 'Goodwife Tibb', 'tibb', ['bread', 'pie', 'mint', 'salts']); },
  'bell:stallkeeper': async (g) => { await run(g, ['farmw', f(g).tree === 'apple' ? 'Apples from the Prior’s glade. The brothers have started singing on Tuesdays.' : 'Turnips. Turnips, and also turnips.']); await shop(g, 'Market stall', 'farmw', ['bread', 'pie', ...(f(g).tree === 'apple' ? ['apple'] : []), 'mint', 'coat1']); },
  'bell:fever1': async (g) => {
    const q = f(g);
    if (q.fever) { await run(g, ['farmer', 'We’ve a girl. We’ve called her Teal. It’s a duck, I know. She’s a good loud one.', 'glad']); return; }
    if (g.st.items.tonic) { const o = await g.ask('The shutters are closed. It’s the marsh fever, down the whole row. Don’t come close.', ['Give him the willow tonic', 'Leave him be'], 'farmer', 'sad'); if (o === 1) return; await run(g, ['teal', 'A spoonful each, morning and night. It’s only willow bark. There’s a tree in the coppice. You can make it yourselves.'], ['farmer', 'Who told you that?'], ['teal', 'You did. More or less.', 'glad']); give(g.st, 'tonic', -1); await deed(g, 'fever'); await g.give('c-bark'); if (has(g, 'hild')) await run(g, ['hild', 'That’s my cousin’s house. That’s all my cousins’ houses.', 'sad'], ['hild', 'I had thought I was going to be the last of us.', 'glad']); return; }
    await run(g, ['farmer', 'Don’t come close. It’s the marsh fever, down the whole row. We’ve tried prayer and we’ve tried onions.', 'sad']);
  },
  'bell:villager-b': async (g) => { await run(g, ['farmer', f(g).bell ? 'It’s so quiet I can hear my own opinions.' : 'What? Oh. I was asleep. Was I walking?']); },
  'bell:almoner': async (g) => { const q = f(g); if (q.bank) { await run(g, ['monk', 'Your money is quite safe. It’s in the good bucket.']); return; } const o = await g.ask('Alms for the poor? Or we’ll keep it for you. It’s a new idea. You give us a hundred pence, and we give you a bit more, later.', ['Put in 100 pence', 'How much later?', 'No thank you'], 'monk'); if (o === 1) { await run(g, ['monk', 'We hadn’t settled on that.']); return; } if (o === 0) { if (g.st.coins < 100) { await run(g, ['monk', 'You haven’t got a hundred pence. You’ve got a kind face.']); return; } g.st.coins -= 100; q.bank = 1; g.a.snd.play('coin'); await run(g, ['monk', 'T, E, A, L. There. We’ll keep it as long as we’re here. After that I expect somebody will.', 'glad']); } },
  'bell:porter': async (g) => { const q = f(g); if (q.bell) { await run(g, ['monk', 'Come in, come in. Everybody’s asleep, but come in.', 'glad']); return; } if (!q.hild) { await run(g, ['monk', 'The abbey is closed on account of the ringing.']); return; } q.porter = 1; await run(g, ['monk', 'Hild Brazier is not to come in. It’s written on a board. There’s a drawing.'], ['hild', 'That’s quite a good likeness.', 'cross'], ['monk', 'There’s the back way, but you’d have to go over the river and up round Hermit’s Leap, and there’s no bridge. So I don’t mind telling you.', 'glad']); },
  'bell:gardener': async (g) => { await run(g, ['monk', f(g).heron ? 'Herons on the roof, frogs in the cabbages. I’ve asked them to come to an arrangement.' : 'I grow beans. It’s the only quiet job there is.']); },
  'bell:scribe': async (g) => {
    const q = f(g);
    if (q.song && !q.book) { await run(g, ['scribe', 'A song? From before the abbey? Before writing?', 'awed'], ['oru', 'I will say it. You will write it. If you add a saint I will know.'], ['scribe', '“Little boat, little boat, who’s that in you? Nobody, nobody, only the blue. Where are you going to? Down with the day. Who’ll come and fetch you? The river knows the way.”'], ['teal', 'Marl used to sing me that.', 'sad'], ['hild', 'Everybody’s gran sings that.'], ['teal', 'It hasn’t been written down yet. How could everybody’s gran sing it?']); await deed(g, 'book'); await g.give('song'); return; }
    if (q.ambrose && !q.read && !g.st.items.abc) { await run(g, ['ambrose', 'Brother Lammas? I’ve a letter from you, sir. I’m afraid the damp’s had most of it.'], ['scribe', 'My letters! I drew them for the novices. The novices said they had managed quite well without. So I sent them down the river, to whoever could use them.', 'sad'], ['teal', 'I know somebody. He’s eight. He’s eight hundred years off, but he’s quick.'], ['scribe', 'Then I shall do it again, and better. The G was never right. It looks like a pig that has heard something.', 'glad']); await g.give('abc'); return; }
    await run(g, ['scribe', q.book ? 'I put it between the lives of two rather dull martyrs. It cheers them up.' : 'I’m writing down everything there is. I’m up to turnips. I would so like a song or two, but nobody sends any.', q.book ? 'glad' : 'calm']);
  },
  'bell:severin': async (g) => {
    const q = f(g);
    if (!q.toReed) {
      await run(g, ['severin', 'You are the people who let him stop.', 'sad'], ['teal', 'He’d been ringing for eighty years.'], ['severin', 'I know. I was a novice when he began. Each of us thought somebody else would relieve him.', 'sad'], ['severin', 'It is in our oldest book. A man came up out of the river, all in grey, and asked us for a favour. Ring this, he said, and do not leave off. As long as you ring, nobody need ever lose anything.']);
      await run(g, ['hild', 'And you put his stone in my bell.', 'cross'], ['severin', 'We put it in the bell because he asked, and we were frightened, and it was a very small stone. He had taken it from a ring of nine, he said. Far upstream.'], ['severin', 'I think you had better go and ask what he lost.']);
      q.toReed = 1; g.a.snd.play('join'); g.note('You can row further upstream'); g.keep(); return;
    }
    if (q.nobody && !q.sevdrain) { await run(g, ['teal', 'There’s going to be a flood. Not here. Eight hundred years from here. We need a ditch.'], ['severin', 'How large a ditch?'], ['oru', 'Seven miles. To the sea. I have worked it out.'], ['severin', 'The brothers have wanted to drain Eelmarsh since before I was born. I have always said no. It is God’s bog, I said.'], ['severin', 'I have spent forty years holding a river back. I believe I should like to try letting one out. Tell Brother Ditcher I said yes.', 'glad']); q.sevdrain = 1; g.keep(); return; }
    await run(g, ['severin', q.drain ? 'They sing while they dig. I had not known they could sing.' : q.day ? 'So it was a child. All this, and it was a child.' : 'I keep waking at the quarter hours. Then I remember, and go back to sleep.', q.day && !q.drain ? 'sad' : 'calm']);
  },
  'bell:scribe2': async (g) => { await run(g, ['monk', 'The old record’s on the shelf there. I dust it. I don’t read it.']); },
  'bell:charcoal': async (g) => { const t = f(g).tree; await run(g, ['farmer', t ? `I burn anything, me. Not that one, though. ${TREES[String(t)]!.bell}` : 'Slow fire, wet turf, and nobody talking to you. That’s charcoal.']); },
  'bell:digger': async (g) => {
    const q = f(g);
    if (q.sevdrain && !q.drain) { await run(g, ['monk', 'He said yes? He said yes?', 'awed'], ['monk', 'Forty of us, and forty spades, and I drew the line of it when I was nineteen. It’s in my sleeve. It’s always been in my sleeve.', 'glad']); await deed(g, 'drain'); await run(g, ['teal', 'Now there’s somewhere for it to go.'], ['oru', 'Now we can break it.']); return; }
    if (q.drain) { await run(g, ['monk', 'Straight as a psalm.', 'glad']); return; }
    if (q.bridge || g.st.items.keystone) { await run(g, ['monk', 'I’d drain this whole bog, if the Prior would only let me. I’ve got drawings.']); return; }
    await run(g, ['monk', q.watmet ? 'A keystone? Wedge-shaped? Heavy? Is it… this one? The one I’m sitting on?' : 'Mind the ditch. It isn’t a ditch yet. It’s an ambition.']); if (!q.watmet) return;
    await run(g, ['monk', 'You can have it, and welcome, if you’ll do something about the leeches. They’ve got my other boot.']); const r = await g.fight('leeches'); if (r !== 'won') return; await run(g, ['monk', 'There’s my boot! There’s… most of my boot. Here’s your stone.', 'glad']); await g.give('keystone'); g.keep();
  },
  'bell:farmer-b': async (g) => { await run(g, ['farmer', 'Barley! In Eelmarsh! My dad would have a fit. He’d have it knee-deep in barley.', 'glad']); },
  'bell:hermit': async (g) => { await run(g, ['reedman', f(g).bell ? 'It stopped. I came up here to get away from it, thirty years ago. I suppose I could go home.' : 'Once in a hundred years a man in grey walks up these falls. Up them. I’ve only seen him the once. He looked like he’d forgotten something.']); if (await g.ask('There’s a fire, if you want it.', ['Rest', 'Thank you, no'], 'reedman') === 0) await g.rest(); },

  // ---- Reedfoot
  'reed:esk': async (g) => {
    const q = f(g); if (!q.esk1) { q.esk1 = 1; await run(g, ['esk', 'Travellers! And in a boat! What a good square ugly boat.', 'glad'], ['esk', 'I am Esk. I take people over the water. This is Ibb. She takes the credit.'], ['teal', 'I’m… I’m in the same line of work.'], ['esk', 'Then you will eat with us. It’s going to be a fine evening. We always say so.', 'glad']); return; }
    await run(g, ['esk', q.oru ? 'Travellers! What a good square ugly boat. You must eat with us. It’s going to be a fine evening.' : 'Do we know each other? I had the oddest feeling I’d just said all this.', 'glad']); if (q.oru && !q.eskod) { q.eskod = 1; await run(g, ['oru', 'You see? He has asked four hundred thousand people to supper. It is always the first time. It is never supper.', 'sad']); }
  },
  'reed:ibb': async (g) => {
    const q = f(g), n = Number(q.ibb1 ?? 0); q.ibb1 = n + 1;
    if (!n) await run(g, ['ibb', 'I’ve made a boat. It’s for going round the bend in. Papa says tomorrow.', 'glad'], ['teal', 'What’s round the bend?'], ['ibb', 'I don’t KNOW. That’s why.', 'cross']);
    else if (n === 1) await run(g, ['ibb', '“Little boat, little boat, who’s that in you?” You have to say, nobody.'], ['teal', 'Nobody, nobody. Only the blue.'], ['ibb', 'You know it!', 'awed'], ['teal', 'I don’t know how I know it.', 'awed']);
    else await run(g, ['ibb', 'I like your scarf. It’s the best colour. Papa says tomorrow.', 'glad']);
  },
  'reed:oda': async (g) => { const q = f(g); if (g.st.items.cord && !q.cord && q.day) { await cordHome(g); return; } await run(g, ['oda', q.day ? 'We have had weather. We have had a night. I had forgotten how the cold gets in your knees. I am glad of it, and I am sorry, and it is both.' : 'Such a day! I was just saying. Was I just saying?', q.day ? 'sad' : 'glad']); if (q.day && !q.tree) await run(g, ['oda', 'When we lose somebody, we plant. The seed-keeper is in the Deep Wood, over the ford. I think it should be you who chooses.']); },
  'reed:bram': async (g) => { await run(g, ['bram', f(g).day ? 'Esk’s boat is gone. He went up. Nobody goes up.' : 'Biting well today. Same fish, I sometimes think.', f(g).day ? 'sad' : 'glad']); },
  'reed:child1': async (g) => { await run(g, ['child', f(g).day ? 'I grew! Look! I’m taller than the mark!' : 'I’ve got a wobbly tooth. It’s been wobbly for AGES.', f(g).day ? 'glad' : 'cross']); },
  'reed:weaver': async (g) => { const q = f(g); if (q.day && q.ambrose && !q.song) { await run(g, ['reedwoman', 'She was always singing it. “Little boat, little boat.” I can’t get it out of the reeds. I weave, and it’s in there.', 'sad'], ['oru', 'Tell it to me. All of it. I will keep it in knots until we find somebody with ink.']); q.song = 1; g.a.snd.play('get'); g.note('Oru has the song, in knots'); return; } await run(g, ['reedwoman', q.day ? 'I finished it. The mat. I’d been on the same row, I think, for a while.' : 'I’ll just finish this row.']); },
  'reed:trader-r': async (g) => { await run(g, ['reedman', f(g).day ? 'New day, new prices. Same prices.' : 'Good things for good stones. Oh, you’ve money. How funny. I’ll take it, it’s pretty.']); await shop(g, 'The Reedfoot trader', 'reedman', ['teal-t2', 'hild-t2', 'oru-t2', 'coat2', 'bread', 'pie', 'mint', 'salts']); },
  'reed:oru': async (g) => {
    await run(g, ['oru', 'Say something.'], ['teal', 'Hello?'], ['oru', 'You did not say that yesterday. You were not here yesterday. There has not been a yesterday.', 'awed'], ['oru', 'I am Oru. I keep the tally: one mark for each day. Each evening nearly comes, and then it is the middle of the afternoon, and my mark is gone. So I began to make them under the hill, where the light does not reach. They stay.'], ['teal', 'How many?'], ['oru', 'Seven hundred and thirty thousand.', 'calm']);
    await run(g, ['hild', 'That’s two thousand years, lad.', 'awed'], ['oru', 'Yes. I am sixteen.'], ['teal', 'There’s a man in grey who took a stone from here. Do you know who he was?'], ['oru', 'No one has taken a stone. Nine were raised. Esk raised the ninth this morning. It is always this morning.'], ['oru', 'I can show you the way underneath. I have never gone all the way in alone. I counted, and there was only one of me.']);
    join(g.st, 'oru', Math.max(1, 1)); f(g).oru = 1; g.a.snd.play('join'); g.note('Oru joins you'); g.refresh(); g.keep();
  },
  'reed:watcher': async (g) => { await run(g, ['reedwoman', f(g).day ? 'The stones are only stones now. I sat with them a bit, so they wouldn’t mind.' : 'The Ring is finished! Nine, all standing. Esk says it will hold the good days in.', f(g).day ? 'calm' : 'glad']); },
  'reed:keeper': async (g) => {
    const q = f(g); if (!q.day) { await run(g, ['reedman', 'I have seeds, and no one to plant for. It’s the best sort of day.', 'glad']); return; }
    if (q.tree) { const o = await g.ask(`${TREES[String(q.tree)]!.name}, wasn’t it. It’s hardly taken. You could still change your mind, if you’ve come back up to do it.`, ['Oak', 'Willow', 'Apple', 'Leave it as it is'], 'reedman'); const k = ['oak', 'willow', 'apple'][o]; if (!k || k === q.tree) { await run(g, ['reedman', 'Then it stays.']); return; } await deed(g, 'tree', k); await run(g, ['teal', 'She’s called the Second Thought, our boat. I never knew why Marl laughed.']); return; }
    await run(g, ['reedman', 'For Esk’s little one. Yes. There’s three that would grow here, in the glade. You choose, and then it will always have been there.', 'sad']); const o = await g.ask('Which shall it be?', ['Oak. Big enough to stand under.', 'Willow. Good for fevers, and finds water.', 'Apple. Everybody likes an apple.'], 'reedman');
    await deed(g, 'tree', ['oak', 'willow', 'apple'][o]!); await run(g, ['reedman', 'If you find you’ve chosen wrong, come back up and tell me. That’s what upstream is for.'], ['oru', 'I put the first mark beside it. Day one.', 'sad']);
  },
  'reed:chick': async (g) => {
    const q = f(g); if (g.st.items.knot && !q.heron) { await run(g, ['child', 'It’s a heron! It’s in Papa’s net! If I cut the net we don’t eat, and if I don’t, it…', 'sad'], ['teal', 'Hold still, bird. Over, under, and tell it a secret.'], ['child', 'It came undone! It just came undone!', 'glad']); give(g.st, 'knot', -1); await deed(g, 'heron'); await g.give('c-feather'); await run(g, ['child', 'Show me. Show me the knot. I’m going to show everybody, for ever.', 'glad'], ['teal', 'I know. I’ve met them.', 'glad']); return; }
    await run(g, ['child', q.heron ? 'She comes back! She stands on one leg, and so do I!' : q.day ? 'There’s a heron in Papa’s net, and I don’t know how to get it out without spoiling the net. It’s looking at me.' : 'There’s a bird in the net. It’s been there all day. It’s always been there all day.', q.heron ? 'glad' : 'sad']);
  },
  'reed:eeler': async (g) => { await run(g, ['bram', 'Eels know when it’s evening. They’ve been waiting, down there, ever so patient.']); },

  // ---- the Quiet
  'quiet:ambrose': async (g) => {
    const w = Number(f(g).wrote ?? 0);
    await run(g, ['ambrose', 'Counter’s open. Counter’s been open thirty-one years. Good afternoon.'], ['ambrose', 'You’ll be Miss Teal. I was told to expect you, by you. I thought you’d be taller.', 'glad']);
    await run(g, ['ambrose', ['“To whoever is at this counter in three hundred years. I am sorry it is so quiet. I am trying to fix it. Is there anything you need?” Nobody had asked me that in some time.', '“To whoever is at this counter in three hundred years. Please put the kettle on.” So I did.', '“To whoever is at this counter in three hundred years. If you are there, prove it.” I’ve been looking forward to this.'][w]!], ['teal', 'You wrote back. I’ve got it here. It came before I sent mine.'], ['ambrose', 'Did it? I haven’t posted it yet. I’d better give it to somebody who’s going your way.']);
    await run(g, ['hild', 'What happened here?'], ['ambrose', 'Nothing. That’s what happened. It got a little bit quieter every day. People stood still, a while longer each time, and then they didn’t stop standing still. I kept walking. It’s a job where you keep walking.', 'sad'], ['ambrose', 'It comes from the weir. I do the round up to the foot of it, Tuesdays. There’s an address on the door, and nobody’s ever in. I have the key.']);
    join(g.st, 'ambrose', 2); f(g).ambrose = 1; g.a.snd.play('join'); g.note('Ambrose joins you'); g.refresh(); await run(g, ['ambrose', 'I’ll bring the undelivered. There’s a few that never found anybody. You seem to get about.']); await g.tell('Ambrose has a bag of letters that never arrived. They are in the menu, under Post. Nobody has to deliver them. They might be glad if you did, and so might you.'); g.keep();
  },
  'quiet:settler6': async (g) => { await run(g, ['settlerw', 'There was a note on the counter. “Back Tuesday.” So I’m holding the fort.']); await shop(g, 'Osselby Post Office', 'settlerw', ['pie', 'mint', 'salts', 'broth', 'teal-t3', 'hild-t3', 'oru-t3', 'ambrose-t3', 'coat3', 'teal-t4', 'oru-t4', 'ambrose-t4', 'coat4']); },
  'quiet:settler1': async (g) => { const q = f(g); if (g.st.items.pips && !q.orchard) { await run(g, ['settler', 'We’ve seed corn and we’ve goats. We’ve nothing that’ll take ten years. You don’t think of it, when you’re walking.'], ['ambrose', 'Parcel for you, sir. “To whoever comes after.” I believe that’s you.', 'glad'], ['settler', 'Apple pips.', 'awed']); give(g.st, 'pips', -1); await deed(g, 'orchard'); await g.give('c-pip'); return; } await run(g, ['settler', q.orchard ? 'I shan’t see the best of them. That’s rather the point of an apple tree.' : 'We followed the water. We thought it’d just be water. There’s a whole town, with a letterbox.', 'glad']); },
  'quiet:settler2': async (g) => { await run(g, ['settlerw', f(g).lamps ? 'They came on at dusk. All of them. We just stood there. My youngest thinks we did it.' : 'Bit dark at night. We’ll manage.', f(g).lamps ? 'awed' : 'calm']); },
  'quiet:settler3': async (g) => { await run(g, ['child', f(g).book ? '“Little boat, little boat!” It was in a book! It was the ONLY good bit!' : 'I found a boulder! I’m king of it!', 'glad']); },
  'quiet:settler4': async (g) => { await run(g, ['settler', 'It must have been enormous. What did they make here?'], ['hild', 'Noise.']); }, 'quiet:settler5': async (g) => { await run(g, ['settlerw', 'Somebody dug this channel dead straight for seven miles, and I’d like to shake their hand.']); },

  // ---- the kept hour
  'weir:h2b': async (g) => { await run(g, ['weirkeeper', '…']); }, 'weir:h3b': async (g) => { await run(g, ['weirkeeper', '…']); },
};

// ---- things you look at ----------------------------------------------------
const LOOT: Record<string, [string, number]> = {
  'r-wood': ['pie', 2], 'b-wood': ['teal-t1', 1], 'm-wood': ['broth', 1], 'q-wood': ['c-stamp', 1], 'q-hill': ['salts', 2], 'r-fen': ['coat1', 1], 'b-fen': ['salts', 1], 'm-fen': ['pie', 3], 'q-fen': ['broth', 2], 'r-gorge': ['c-bell', 1], 'b-gorge': ['hild-t1', 1], 'm-gorge': ['mint', 3], 'q-gorge': ['broth', 1],
  'b-uc1': ['coat1', 1], 'b-uc2': ['salts', 2], 'b-nave': ['pie', 2], 'r-bar1': ['coat2', 1], 'r-bar2': ['oru-t2', 1], 'q-dw1': ['ambrose-t3', 1], 'q-dw2': ['broth', 1], 'm-mf1': ['teal-t3', 1], 'm-mf2': ['coat3', 1], 'w-1': ['broth', 2], 'w-2': ['mint', 4], 'w-3': ['coat4', 1], 'w-4': ['c-boat', 1],
};
const SPOT: Record<string, (g: Field, id: string) => Promise<void>> = {
  ferry: async (g) => {
    const q = f(g), era = g.p.era; if (!q.still) { await g.tell('The Second Thought. She is square, patient, and very slightly damp.'); return; }
    if (q.oru && !q.day && era === 'reed') { await run(g, ['oru', 'If we go, it will be this afternoon again when we come back. I would rather finish.']); }
    const r = new River(g.a, g.st, era); await g.a.fade(1, 0.3); g.a.push(r); await g.a.fade(0, 0.3); await g.a.until(() => r.choice !== undefined); const c = r.choice; await g.a.fade(1, 0.35); g.a.pop(r);
    if (c === null || c === undefined || c === era) { g.a.snd.music(g.p.music); void g.a.fade(0, 0.3); return; }
    g.a.snd.play('ripple'); if (c === 'head') await g.go('weir:steps', 19, 33, 3, false); else await g.go(`${c}:town`, 32, 19, 1, false); void g.a.fade(0, 0.4);
  },
  boulder: async (g) => {
    const t: Record<EraId, string> = { reed: 'A boulder, with a curl scratched into it. Children have been sliding down it for years, or for one afternoon.', bell: 'The boulder. Somebody has stood a market cross behind it, and nobody has moved it. The curl is still there.', mill: 'The boulder. The council has written to itself about having it removed, eleven times.', quiet: 'The boulder. The curl is worn nearly smooth. You put your finger in it, and it fits.', sea: 'The boulder. There is a brass plate on it: “MOORING STONE, OR POSSIBLY ALTAR. DO NOT SLIDE.” There is a groove down one side where people have slid.' };
    const q = f(g), era = g.p.era; if (!q[`bo${era}`] || !q.still) { q[`bo${era}`] = 1; await g.tell(t[era]); } if (!q.still) return; await hollow(g);
  },
  rod: async (g) => { await fishing(g); },
  puss: async (g) => {
    const q = f(g), s = g.st, has = s.items.fish ? 'fish' : s.items.pie ? 'pie' : ''; if (!q.ambrose) { g.a.snd.play('mew'); await g.tell('A grey cat with a torn ear, on the warm side of a rock. She is looking at a spot just past you, where somebody more interesting might be.'); return; }
    await run(g, ['ambrose', '“To the cat, Hermit’s Leap.” That’ll be you, madam.']); await g.tell('The cat smells the letter, both sides, and then sits on it.'); if (!has) { await run(g, ['hild', 'You’ll not shift her with paper. My aunt had one like that. You want fish.']); return; }
    const o = await g.ask('She has noticed your bag. She has noticed one thing in your bag.', [has === 'fish' ? 'Give her a fried fish' : 'Give her an eel pie', 'Not today']); if (o !== 0) return; give(s, has, -1); g.a.snd.play('purr'); await g.tell('It goes down in four bites. She washes one paw, thinks it over, and sets off down the mountain with her tail straight up. She doesn’t look back to see if you’re coming.'); await deed(g, 'cat'); await g.give('c-whisker'); await run(g, ['oru', 'She walked in front the whole way. I do not think we delivered her. I think she delivered us.', 'glad']);
  },
  chalk: async (g) => { await g.tell('Chalk, on the last dry wall, in a big round hand. “TUESDAY. No wind. Mr Ames stood still at the corner and did not finish his sentence. I have written it down here in case he wants it: AND ANOTHER THING.”'); if (!f(g).chalkr) { f(g).chalkr = 1; await g.tell('It goes on all the way round. The last line is lower down, where somebody was sitting. “If you can read this, then that’s all right.”'); await run(g, ['ambrose', 'I used to read a bit every morning. I never knew who taught them.', 'sad']); } },
  shrine: async (g) => { const t: Record<EraId, string> = { reed: 'A small reed boat.', bell: '“Saint Ibb of the Landing.” The boats are fresh. Nobody can say who she was. They say you must let one go, and not be sad.', mill: 'Paper boats, tin boats, one very good one with a funnel. Tomorrow they all go in the river, if there is enough of it.', quiet: 'The boats have turned to stone, or the ash has set on them. Somebody still came here, right up to the end.', sea: '“SAINT IBB, PATRON OF PEOPLE WHO ARE JUST GOING TO SEE.” The boats are fresh. They still do it. Of course they still do it.' }; await g.tell(t[g.p.era]); },
  bed: async (g) => { if (await g.ask('Your own bed. It is exactly as you left it.', ['Sleep a bit', 'No time']) === 0) await g.rest('You slept in your own bed.'); },
  reedboat: async (g) => { await g.tell('On the shelf, between the tide tables and the tea: a little boat made of reeds, very old, very light. Marl says you came with it.'); },
  gate: async (g) => { await g.tell('The abbey gate. There is a board with a drawing of Hild on it, and the word NO.'); },
  hildbell: async (g) => { await g.tell('A good bell, with a crack from lip to shoulder. Somebody did that with a wedge, and took their time.'); },
  heron: async (g) => { await g.tell('The heron looks at you with one eye, and then, to be fair, the other.'); },
  record: async (g) => { await g.tell('“In the third year came a man up out of the water, grey as a stone and wet as a fish, and he was weeping, and he had been weeping some while. He gave us the hours.”'); },
  greattree: async (g) => { await g.tell(`The oak outside the gate. ${f(g).charter ? '“Here they met.” Two hundred and eleven names are cut in it, small and neat.' : 'It must have seeded from the one in the glade. You could hide a whole shift behind it.'}`); },
  glade: async (g) => { const t = f(g).tree as string | undefined; if (!t) { await g.tell(g.p.era === 'reed' ? 'A clearing, with good dark soil. Something ought to grow here.' : 'A clearing. Nothing has ever grown here, and you cannot think why not.'); return; } await g.tell(`Ibb’s tree. ${g.p.era === 'reed' ? 'It comes up to your knee.' : TREES[t]![g.p.era as 'bell' | 'mill' | 'quiet']}`); if (g.p.era === 'quiet' && t === 'willow' && !f(g).spring) { f(g).spring = 1; await g.tell('There is a pool at its feet. It is the only water you have seen in this whole age. You all drink some.'); healAll(g.st); g.a.snd.play('rest'); g.st.items.tonic = (g.st.items.tonic ?? 0) + 2; g.note('Willow tonic × 2'); } if (g.p.era === 'quiet' && t === 'apple' && !f(g).windfall) { f(g).windfall = 1; await g.give('apple', 4); } if (g.p.era === 'quiet' && t === 'oak' && !f(g).hollow) { f(g).hollow = 1; await g.tell('Somebody has kept a box in the hollow of it. Somebody meant it to be found.'); g.st.coins += 300; g.note('300 pence'); g.a.snd.play('coin'); } },
  net: async (g) => TALK['reed:chick']!(g, ''),
  again: async (g) => { if (await g.ask('The water by the jetty is very still. That night is just under it. You could go back up, and choose again.', ['Go back to that night', 'Leave it be']) === 0) await choice(g); },
  ring: async (g) => { await g.tell(f(g).day ? 'Nine stones. The ninth is cracked from top to bottom. It is getting on for evening, and it will go on getting on.' : 'Nine stones, warm as loaves. Your shadow does not move at all.'); },
  weirstones: async (g) => { await g.tell(f(g).day ? 'Stones across the top of the falls. There is a grey footprint on the last one, pointing up.' : 'Six stones set across the water, humming. It would take very little more to make a wall of it.'); },
  sluice: async (g) => { await g.tell(f(g).drain ? 'The Long Drain. It goes and goes.' : 'A notch in the bank, and a peg with a bit of string. Seven miles to go.'); },
  milldoor: async (g) => { if (!f(g).nanok && !f(g).dam) await g.tell('Crake’s Mill. The door is locked, and it is warm.'); },
  damplate: async (g) => { await g.tell('“THE IRON WEIR. S. Crake. Raised that nothing should be lost.” Under it, much older, in the same hand as the marks under the Ring: “TOMORROW.”'); },
  postcounter: async (g) => SPOT['mill:postcounter']!(g, ''),
  'mill:postcounter': async (g) => {
    const q = f(g); if (!q.postseen || q.post) { await g.tell(q.post ? 'The slot where you posted it. It made a very small noise.' : 'The counter. Stamps, scales, a pen on a chain.'); return; }
    await run(g, ['teal', 'There’s a pigeonhole with my name on it, three hundred years off, and it’s empty. I think it’s empty because I haven’t written yet.']); const o = await g.ask('To whoever is at this counter in three hundred years…', ['I’m sorry it is so quiet. What do you need?', 'Please put the kettle on.', 'If you are there, prove it.'], 'teal'); q.wrote = o; g.a.snd.play('get'); await deed(g, 'post');
  },
  qpostcounter: async (g) => { const q = f(g); if (q.post) { await g.tell('The counter is worn into a dip, where one pair of elbows has been.'); return; } q.postseen = 1; await g.tell('Rows of pigeonholes, all empty, all labelled. One says: MISS TEAL, FERRY HOUSE. REPLIES ONLY.'); await run(g, ['teal', 'Replies only.'], ['oru', 'Then you must have written.'], ['teal', 'I haven’t.'], ['oru', 'Yet.', 'glad']); g.keep(); },
  deadletters: async (g) => { await g.tell(f(g).ambrose ? 'The undelivered. Ambrose has the bag.' : 'A shelf of letters with no one left to open them. Each has been dusted.'); },
  lampglass: async (g) => { const q = f(g); if (q.ambrose && !q.lamps && !g.st.items.glass) { await run(g, ['ambrose', 'They’ve not been lit in my time. Lovely glass, though. It has “J. Finch” on the rim.']); await g.give('glass'); } },
  bellverse: async (g) => { await g.tell('Cut into the step: “Lowest first, as the river starts. Then the highest, where it falls. Then the middle, where we are.”'); },
  bell: async (g, id) => {
    const q = f(g), k = id.slice(5), want = ['low', 'high', 'mid']; g.a.snd.play('bell', { low: 0.62, mid: 0.85, high: 1.25 }[k]); g.a.shake = 1; await g.a.wait(0.5); if (q.ucgate) return; const n = Number(q.rung ?? 0); if (want[n] === k) { q.rung = n + 1; if (n === 2) { await g.a.wait(0.4); q.ucgate = 1; g.a.snd.play('gate'); g.a.shake = 3; g.refresh(); await g.tell('Somewhere above you, a grate goes up.'); } else g.note(['The note hangs in the air.', 'Two notes, waiting for a third.'][n]!); } else { q.rung = k === 'low' ? 1 : 0; g.note('The notes jangle, and die.'); }
  },
  save: async (g) => { if (await g.ask('A fire somebody left burning. It seems friendly.', ['Rest here', 'Go on']) === 0) await g.rest('You rested. Your place is kept.'); },
  greatbell: async (g) => { if (f(g).bell) await g.tell('Great Maud, with a crack in her you could put your hand in. She looks relieved.'); },
  tally: async (g, id) => { const n = Number(id.slice(6)); await g.tell(`${['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][n] ?? n} mark${n === 1 ? '' : 's'}, cut in the stone beside this way through.`); },
  barrowverse: async (g) => { const n = Number(f(g).tally ?? 0); await run(g, ['oru', n ? `We have counted ${n}. So now, ${n + 1}.` : 'One mark first. Then two.']); },
  wheel: async (g, id) => { const q = f(g), i = Number(id.slice(6)), b = [0b101, 0b110, 0b011][i]!; q.sluice = Number(q.sluice ?? 0) ^ b; g.a.snd.play('gate'); g.a.shake = 2; g.refresh(); g.note('Two of the gates move'); if (!q.whl) { q.whl = 1; await run(g, ['hild', 'Each wheel’s geared to two gates. Badly. I’d have been ashamed.']); } },
  plans: async (g) => { await g.tell('Drawings, thousands of them. The oldest is signed S. Crake. After that nobody signs them, and they are all in the same hand.'); },
  keeperdesk: async (g) => { await g.tell('A table, laid for supper, for two. The bread has been here so long that it is a sort of stone.'); },
  steam: async (g) => { if (f(g).steam) return; g.a.snd.play('steam'); g.a.shake = 3; g.wash = 0.7; for (const id of g.st.party) { const h = g.st.heroes[id]; h.hp = Math.max(1, Math.round(h.hp * 0.86)); } g.note('Scalded'); await g.a.wait(0.3); if (!f(g).scald) { f(g).scald = 1; await run(g, ['hild', 'Steam. If somebody on the inside had shut the valves, we’d have walked through that.']); } },
  weirwheel: async (g) => { const q = f(g); if (q.leak) { await g.tell('A sluice wheel, rusted to a lump. It will never turn again. It might once have.'); return; } if (q.washed) { await g.tell('Water runs down the channel towards the grate in the middle. Give it long enough.'); return; } q.washed = 1; g.a.snd.play('gate'); g.refresh(); await g.tell('The wheel turns, stiff but willing. Water begins to run along the channel, against the foot of the iron grate. It is only a trickle.'); await run(g, ['oru', 'A trickle is enough. If you wait.']); },
  leak: async (g) => { const q = f(g); g.a.snd.play('ripple'); g.busy++; g.wash = 1.2; g.washCol = '#bff4f0'; await g.a.wait(0.25); q.leak = q.leak ? 0 : 1; g.refresh(); g.wash = 1; g.busy--; if (!q.leak1) { q.leak1 = 1; await run(g, ['teal', 'Same room. Much later.', 'awed'], ['ambrose', 'Dry rot, look. In the door. You could walk through it.']); } },
  hour: async (g, id) => {
    const i = Number(id.slice(5)), q = f(g); if (q[`hr${i}`]) return; q[`hr${i}`] = 1; g.look(9, [34, 27, 20, 13][i]!); await g.a.wait(0.5);
    await g.tell(['A man is laughing. A small girl is showing him a boat. It is held behind something like glass, and it has been looked at so often that the colours have worn.', 'The same man, on his knees, asking an old woman something. She is shaking her head. She is crying too.', 'A grey man hands a small stone to a frightened monk. He is being very gentle about it.', 'A grey man shows a rich one a drawing. The rich one is delighted. The grey man looks only tired.'][i]!);
    if (i === 0) await run(g, ['oru', 'It’s Esk.', 'sad']); if (i === 1) await run(g, ['teal', 'That’s the night I broke the stone. That’s what I did.', 'sad'], ['hild', 'You let the day end, girl. The river did the rest.']); if (i === 3) await run(g, ['ambrose', 'All that way. Every age. Asking everybody he met for just a little longer.', 'sad']); g.cam.to = null;
  },
};

// ---- small occupations ----------------------------------------------------
/** Put a thing in, go downstream, take out what has become of it. */
async function hollow(g: Field) {
  const q = f(g), s = g.st, k = kept(q, g.p.era);
  if (!k) {
    if (!q.hol1) { q.hol1 = 1; await g.tell('Round the back, near the bottom, there is a dry hollow about the size of a loaf. It is in the same place in every age.'); await run(g, ['teal', 'I used to keep things in there. Marl always said, if you want something good, put something ordinary somewhere safe and go away for a while.']); }
    const own = Object.keys(KEEPS).filter((i) => s.items[i]); if (await g.ask('The hollow under the boulder is empty.', [own.length ? 'Put something in it' : 'You have nothing to put in it', 'Leave it be']) !== 0 || !own.length) return;
    const p = new Pick(g.a, 'Leave what?', own.map((i) => ({ id: i, label: ITEMS[i]!.name, right: `${s.items[i]}`, tip: 'It will keep. What it keeps as is another matter.' }))); g.a.push(p); await g.a.until(() => p.done !== undefined); g.a.pop(p); if (!p.done) return;
    give(s, p.done, -1); q.hol = `${p.done}@${g.p.era}`; g.a.snd.play('chest'); await g.tell('You push it well to the back, where it’s dry. Now all it needs is somebody to come along in a few hundred years.'); g.keep(); return;
  }
  const n = ITEMS[k.item]!.name;
  if (k.steps < 0) { await g.tell(`Empty. Of course it is. You haven’t put it in yet, and won’t for another ${ago(-k.years)}.`); return; }
  if (k.steps === 0) { if (await g.ask(`${n}, right at the back, where you left it. It hasn’t had time to become anything.`, ['Leave it there', 'Take it back']) === 1) { delete q.hol; await g.give(k.item); g.keep(); } return; }
  const r = becomes(k.item, k.steps, s.charms); delete q.hol; g.a.snd.play('chest'); await g.tell(`You reach in. You left it here a minute ago, and ${ago(k.years)} ago.`); await g.tell(keepText(r)); if (!s.book.aged.includes(r)) s.book.aged.push(r);
  if (r === 'soup') { await run(g, ['hild', 'Teal. What did you leave in there?'], ['teal', 'Broth.'], ['hild', 'Behind you.', 'awed']); if (await g.fight('soup', { noFlee: true, music: 'boss' }) !== 'won') return; await run(g, ['ambrose', 'I’ve had worse. In canteens.']); await g.give('c-ladle'); } else await g.give(r);
  void keepName; g.keep();
}
/** A line in the water, in whichever century. */
async function fishing(g: Field) {
  const q = f(g), s = g.st, era = g.p.era; if (!q.rod1) { q.rod1 = 1; await g.tell('A rod, a float, and a bucket. They belong to the landing, not to anybody. There seems to have been one here in every age.'); }
  await g.a.fade(1, 0.25, '#0f2a3a', true); let on = true, seen = false;
  while (on) {
    const w = new Fishing(g.a, era, q, g.p.theme, s.book.fish); g.a.push(w); if (!seen) { void g.a.fade(0, 0.25, '#0f2a3a', true); seen = true; } await g.a.until(() => w.done !== undefined); const d = w.done; if (!d) { await g.a.fade(1, 0.25, '#0f2a3a', true); g.a.pop(w); break; }
    const c = d.fish; s.book.fish[c.id] = Math.max(s.book.fish[c.id] ?? 0, d.size);
    if (c.id === 'gold') { const o = await g.ask('He is about as long as your finger, and he has every intention of being bigger.', ['Put him back', 'Sell him (40 pence)']); if (o === 0) { g.a.snd.play('splash'); g.a.pop(w); await deed(g, 'pike'); await run(g, ['teal', 'Go on, then. Get enormous.', 'glad']); return; } s.coins += 40; g.a.snd.play('coin'); }
    else if (c.id === 'old') { g.a.snd.play('splash'); await g.tell('Nobody says anything about selling him. You hold him in the shallows until he has got his breath, and he goes, without hurrying, like a barge.'); if (!s.charms.includes('c-scale')) await g.give('c-scale'); }
    else {
      const junk = ['shape' in c.look && ['boot', 'spoon', 'bones', 'buttons', 'kettle'].includes(c.look.shape ?? '')][0], o = await g.ask(d.best && !junk ? 'What will you do with it?' : junk ? 'Well. It’s something.' : 'Another one.', junk ? [`Sell it (${c.pence} pence)`, 'Throw it back'] : ['Fry it for later', `Sell it (${c.pence} pence)`, 'Put it back']);
      if (junk ? o === 0 : o === 1) { s.coins += c.pence; g.a.snd.play('coin'); g.note(`${c.pence} pence`); } else if (!junk && o === 0) { give(s, 'fish'); g.a.snd.play('get'); g.note('Fried fish'); } else g.a.snd.play('plop');
    }
    const n = FISH.filter((k) => s.book.fish[k.id]).length; if (n === 1 && !q.fish1) { q.fish1 = 1; g.note('It’s in the notebook'); } g.a.pop(w); g.keep();
  }
  g.a.snd.music(g.p.music); void g.a.fade(0, 0.3, '#0f2a3a', true); g.keep();
}
async function cordHome(g: Field) {
  await run(g, ['oru', 'Oda. Read this. Tell me I have it wrong.'], ['oda', 'Where did you…', 'awed']); await g.tell('She runs it through her fingers once, quickly, and then again, very slowly.');
  await run(g, ['oda', 'This is Mara’s hand. Esk’s Mara. Look, she never would tuck the ends in.', 'sad'], ['oda', 'She went down to see where it goes. Before any of this. Ibb was just walking. She said she’d send word, and no word came, and we planted for her.', 'sad'], ['oru', '“To Esk, and the small one. It is very big. Come and see.”'], ['teal', 'That’s my mother.', 'awed'], ['oda', 'Yes. You put your foot in the boat the same way.', 'glad'], ['teal', 'He said tomorrow because she’d gone round the bend and not come back.', 'sad'], ['oda', 'He did. And there it was, all that time, in the water, on its way.', 'sad']);
  await g.tell('Oda takes a new cord out of her sleeve, and sits down, and begins to tie. After a while somebody else sits down next to her.'); g.st.f.cordkept = 1; await deed(g, 'cord'); await run(g, ['oda', 'Keep hers. You’ll be seeing him before I do.']);
}

// ---- the big scenes --------------------------------------------------------
async function stillness(g: Field) {
  const q = f(g), m = g.npc('marl')!; g.busy++;
  await run(g, ['marl', 'In you get. Mind the pole, it’s got a mind.'], ['teal', 'Who’s the fare?'], ['marl', 'You are.']);
  g.a.snd.music(''); const t0 = g.a.t; void g.a.until(() => { g.grey = Math.min(1, (g.a.t - t0) / 1.6); return g.grey >= 1; }); g.a.snd.play('stop'); await g.a.wait(1.9);
  await run(g, ['teal', 'What was that? What’s wrong with everybody?', 'awed'], ['marl', 'It’s only taken the ones on dry land. It never could do much with water. Behind you!', 'cross']);
  const b = g.mk('b', undefined, g.me.x - 60, g.me.y, 2); b.foe = { id: 'b', group: 'first', look: 'breath', x: 0, y: 0 }; g.foes.push(b); g.face(g.me, b.x, b.y); g.bubble(b, '…'); await g.walk(b, 28, 19, 40);
  g.grey = 0.9; await g.fight('first', { lesson: true, noFlee: true, music: 'battle' }); g.foes = []; healAll(g.st);
  await run(g, ['teal', 'It’s Mr Ames. It’s only Mr Ames, from the bakery.', 'sad'], ['marl', 'And it’ll be all of us by morning. Now listen. Everybody thinks a ferry goes across.'], ['marl', 'Don’t row across, girl. Row up.']);
  await g.walk(m, 32, 19, 50); await g.walk(g.me, 33, 20, 60); g.a.snd.play('push'); g.a.shake = 2; await run(g, ['marl', 'Go on. I’ll be right he', 'glad']);
  m.still = true; g.a.snd.play('stop'); await g.a.wait(1.2); await run(g, ['teal', 'Marl?', 'awed']); await g.tell('She has her hand out, flat, where the boat was. She doesn’t put it down.');
  q.still = 1; delete q.eve; await g.a.fade(1, 1); g.grey = 0; g.busy--; await g.tell('So she rowed up. It was hard going, for a while. Then the banks began to change.'); await g.go('bell:town', 32, 19, 1, false); void g.a.fade(0, 0.8);
}
async function ringer(g: Field) {
  await g.tell('A huge man in a grey habit, with his back to you. Down goes the rope. Up goes the rope. He has worn two hollows in the floor.'); await run(g, ['hild', 'Brother? You can stop. You can stop now.']); await g.tell('He turns his head, very slowly, as if it had been a long time since anybody asked. He does not stop.');
  const r = await g.fight('ringer', { noFlee: true, music: 'boss' }); if (r !== 'won') return;
  g.busy++; g.a.snd.play('bell'); g.a.shake = 8; g.wash = 1; await g.a.wait(1); await g.tell('Great Maud cracks from lip to crown, and something small and warm and very old falls out of her, and is only a stone.'); await g.tell('The big man sits down on the floor. He looks at his hands. Then he lies down, and he is asleep before he gets there.'); await run(g, ['hild', 'Hark at that.'], ['teal', 'I can’t hear anything.'], ['hild', 'No. Isn’t it lovely?', 'glad']); g.busy--;
  await deed(g, 'bell'); healAll(g.st); f(g).nap = 1; await g.go('bell:hill', 24, 21, 0);
  await run(g, ['teal', 'That’s one. If the bell was holding something shut, it’s holding a bit less of it.']);
}
async function ninth(g: Field) {
  const q = f(g); await run(g, ['oru', 'Here. This is where all the light is.', 'awed']); await g.tell('The ninth stone is the colour of four o’clock. It is so warm, and so golden, that for a moment nobody can think why anybody would want it to be later.');
  g.busy++; const e = g.mk('esk2', 'esk', g.me.x, g.me.y + 60, 3); g.npcs.push(e); await g.walk(e, 11, 15, 60); await run(g, ['esk', 'Friends? What are you doing down here? It’s nearly supper.'], ['oru', 'It has been nearly supper for two thousand years, Esk.'], ['esk', 'I only asked it for one good day.', 'sad'], ['teal', 'It gave you one. It hasn’t got any others. It’s been taking them from everybody downstream.'], ['esk', 'Please. She wants to go round the bend, and I said tomorrow.', 'sad']); g.busy--;
  const r = await g.fight('ninth', { noFlee: true, music: 'boss' }); if (r !== 'won') return;
  g.busy++; g.a.snd.play('boom'); g.a.shake = 8; g.wash = 1.4; g.washCol = '#ffe0a0'; await g.a.wait(1); await g.tell('The stone splits. All over the valley the shadows, which had been waiting a very long time, begin to move.'); await run(g, ['oru', 'It’s getting dark.', 'awed'], ['oru', 'It’s getting dark! Look at it! Look at it go!', 'glad']); await g.a.fade(1, 0.8); g.busy--;
  // the night
  q.night = 1; q.nightgo = 1; await g.go('reed:town', 8, 15, 2, false); g.busy++; mourners(g); await g.a.fade(0, 0.8); await g.a.wait(0.4); await run(g, ['hild', 'There’s people at the landing. Something’s wrong.', 'awed']); g.busy--;
}
function mourners(g: Field) { if (g.npc('esk3')) return; for (const [w, x, y] of [['oda', 26, 18], ['bram', 28, 20], ['reedwoman', 27, 16]] as const) g.npcs.push(g.mk(`n${w}`, w, x * 16 + 8, y * 16 + 12, 2)); g.npcs.push(g.mk('esk3', 'esk', 32 * 16 + 8, 19 * 16 + 12, 2)); }
/** A save made in the middle of one of the big scenes picks the scene up again. */
export async function resume(g: Field) { const q = f(g); if (q.nightgo) { mourners(g); return; } if (q.night) { await choice(g); return; } if (q.dam && !q.head && g.p.id === 'mill:engine') await g.go('mill:town', 20, 20, 2); }
async function night(g: Field) {
  const q = f(g); delete q.nightgo; mourners(g); healAll(g.st); g.busy++; g.look(31, 18); await g.a.wait(0.6);
  await run(g, ['oda', 'The storm came up so fast. We’d forgotten there were storms.', 'sad'], ['bram', 'The little boat’s gone. She was going to see round the bend. She said it was tomorrow now.', 'sad'], ['esk', 'I turned round to light the lamp. I haven’t had to light a lamp in so long.', 'sad']); const e = g.npc('esk3')!; g.face(e, g.me.x, g.me.y);
  await run(g, ['esk', 'It was you. You broke the day.', 'cross']); const o = await g.ask('He is not shouting. It would be easier if he were.', ['It was me.', 'We didn’t know.', 'Say nothing.']); q.told = o; await run(g, ...(o === 0 ? [['teal', 'It was me. I’m sorry. I’m so sorry.', 'sad'], ['esk', 'Then you know what one day is worth.', 'sad']] : o === 1 ? [['teal', 'We didn’t know. We didn’t know about her.', 'sad'], ['esk', 'No. Nobody ever knows. That is why you must never, never let it be tomorrow.', 'sad']] : [['esk', 'No. There isn’t anything, is there?', 'sad']]) as Line[]);
  await run(g, ['esk', 'There’s water at the top that hasn’t come down yet. If I went up. If I held it. All of it. She’d still be on the landing.']); await g.walk(e, 33, 19, 40); await g.tell('He steps off the end of the jetty, on to the river, and walks upstream. As he goes the rain stops touching him. He gets greyer, and smaller, and does not look round.'); const t0 = g.a.t; await g.a.until(() => { e.y -= 0.8; e.alpha = Math.max(0, 1 - (g.a.t - t0) / 2.4); e.walking = true; e.dir = 3; return e.alpha <= 0; });
  await run(g, ['hild', 'That’s him. That’s the man in grey.', 'awed'], ['teal', 'He wasn’t anybody, till I came. I made him. I made all of it.', 'sad'], ['oru', 'He raised the ninth stone before you came. I counted. It was never going to be you who started it.'], ['oru', 'I am coming with you. I have two thousand years of afternoons, and I should like to spend them.']);
  delete q.night; g.cam.to = null; await g.a.fade(1, 0.8); g.busy--; q.toQuiet = 1; f(g).r2 = 1; await deed(g, 'day'); await g.go('reed:town', 30, 19, 0); await run(g, ['oru', 'With two stones out, the river will run further. Past your home. I would like to see what is there.'], ['oda', 'Before you go: when we lose somebody, we plant. The seed-keeper is in the Deep Wood, over the ford. I think it should be you who chooses.', 'sad']); g.keep();
}
async function nobody(g: Field) {
  const q = f(g); g.busy++; const w = g.mk('wk', 'weirkeeper', 12 * 16 + 8, 8 * 16 + 8, 0); w.alpha = 0; g.npcs.push(w); const t0 = g.a.t; await g.a.until(() => (w.alpha = Math.min(1, g.a.t - t0)) >= 1); g.face(g.me, w.x, w.y);
  await run(g, ['weirkeeper', 'You have come a long way down. I am sorry there is not more to see.'], ['teal', 'Esk.', 'awed'], ['weirkeeper', 'I was. I keep the weir now. Everybody helps. The one with the ring, the one with the bell. The one with the mill shuts the last gate tomorrow, and then it is done.']);
  await run(g, ['ambrose', 'Sir, I have walked this valley for thirty-one years, and I have not had one person to say good morning to. What’s it for?', 'cross'], ['weirkeeper', 'One day. I only ever wanted the one. All the rest of the river, stacked up behind it, so that it need never be the next.', 'sad'], ['weirkeeper', 'She’s on the landing. She has a boat. I have never told her no.'], ['teal', 'You’ve never told her yes, either!', 'cross']);
  await g.tell('He looks at her for a long time, as though she reminds him of something. Then he looks at the scarf, and away.'); await run(g, ['weirkeeper', 'Everybody who waited to see what would happen is still here. They will see you out.']); const t1 = g.a.t; await g.a.until(() => (w.alpha = Math.max(0, 1 - (g.a.t - t1))) <= 0); g.npcs = g.npcs.filter((n) => n !== w); g.busy--;
  const r = await g.fight('nobody', { noFlee: true, music: 'boss' }); if (r !== 'won') return; q.nobody = 1; q.quietseen = 1; g.refresh();
  await g.tell('It comes apart into people. They stand about for a moment, holding their hats. Then they lie down in the ash, one at a time, like people who have been let off something.'); await run(g, ['ambrose', 'Good night, Mrs Ames. Good night, sir. Good night, all.', 'sad'], ['oru', 'Look at this. It is a list. “The Osselby flood. The Iron Weir, broken by persons unknown, the day after it was shut. Two hundred and eleven drowned.”', 'awed'], ['teal', 'Broken by persons unknown.'], ['hild', 'That’s us, that is. That’s us, doing it wrong.'], ['teal', 'Then we do it right. The water needs somewhere to go that isn’t Osselby. Seven miles of ditch, and no time to dig it.'], ['oru', 'We have eight hundred years.', 'glad']); healAll(g.st); g.keep();
}
async function engine(g: Field) {
  await run(g, ['crake', 'It’s quite safe! It’s perfectly safe! It only wants a little more!', 'awed']); await g.tell('The engine has got Crake’s hat on. It is not clear where Crake is. The voice is coming from the firebox.'); const r = await g.fight('engine', { noFlee: true, music: 'boss' }); if (r !== 'won') return;
  g.busy++; g.a.snd.play('boom'); g.a.shake = 9; g.wash = 1; await g.a.wait(0.9); await g.tell('The firebox door falls off. Silas Crake crawls out, very black, a good deal older, and holding a teaspoon.'); await run(g, ['crake', 'What year is it?', 'sad'], ['nan' as Who, 'It’s today, Mr Crake. Mind your head.', 'calm'], ['teal', 'The gate wheel. Everybody on it. All of you. Pull!', 'cross']); g.a.snd.play('gate'); g.a.shake = 10; await g.a.wait(0.8); g.a.snd.play('boom'); await g.a.fade(1, 0.6, '#dff4f6'); await g.tell('It goes all at once. The whole river that had been owed to the valley comes down past the hill, and turns, and finds the Long Drain waiting for it, and goes down that singing.'); g.busy--;
  await deed(g, 'dam'); healAll(g.st); await g.go('mill:town', 20, 20, 2); await run(g, ['teal', 'The landing. Marl.', 'awed']);
}
async function reunion(g: Field) {
  const q = f(g);
  await run(g, ['marl', '…re when you get back.', 'glad'], ['marl', 'You’ve got taller. How long was I?'], ['teal', 'About two thousand years. There and back.', 'sad'], ['marl', 'I left the kettle on.', 'awed']);
  await run(g, ['marl', 'Who’s this? Never mind, they’re all too thin. Come here.', 'glad'], ['teal', 'Marl. There’s a man at the top of the river. He lost a little girl off our landing. He’s stopped the whole world sooner than have it be the next day.', 'sad'], ['marl', 'How little?'], ['teal', 'Five. She had a boat made of reeds.']);
  await g.tell('Marl doesn’t say anything for a bit. Then she goes into the ferry house, and comes back with something from the shelf, between the tide tables and the tea.');
  await run(g, ['marl', 'Fourteen years ago, in a storm, something came down the river that wasn’t from here. It was singing. It was about five.', 'sad'], ['marl', 'You were soaked through. You had this in your hand, and you would not let go of it. You didn’t have one word I knew, except the song.'], ['marl', 'I called you Teal, for the reeds I found you in. I didn’t know whose you were. I did look.', 'sad']);
  await run(g, ['teal', 'He told me tomorrow.', 'awed'], ['teal', 'She wanted to see round the bend. And I did. I did see round it. It’s here.', 'awed'], ['oru', 'He is holding back the whole river so that you will not be lost in it. And you were never lost in it.'], ['ambrose', 'It’s only that nobody’s told him. That’s not a tragedy, miss. That’s an undelivered letter.', 'glad']);
  q.head = 1; g.a.snd.play('join'); g.note('You can row to the Headwater'); await run(g, ['marl', 'Then row up. All the way up. And, Teal? Take your scarf.']); g.keep();
}
async function last(g: Field) {
  const q = f(g);
  await run(g, ['weirkeeper', 'You again. It is a fine evening. We always say so.'], ['teal', 'Esk. It’s me. It’s Ibb.', 'sad'], ['weirkeeper', 'Ibb is on the landing. She is five. She has a boat.'], ['teal', 'She went round the bend. It took her a long way. She got looked after. She’s nineteen. She’s got your job.', 'sad'], ['weirkeeper', 'I have had a great many people at this door, in two thousand years, telling me whatever they thought would open it.', 'cross'], ['weirkeeper', 'If you are lying, I lose her. If you are telling the truth, I lose her. Do you see? There isn’t a tomorrow I can afford.', 'sad']);
  let r = await g.fight('weirkeeper', { noFlee: true, music: 'final' }); if (r !== 'won') return; q.keeper = 1; healAll(g.st);
  g.busy++; g.a.shake = 8; g.a.snd.play('boom'); if (q.cord) await run(g, ['teal', 'She sent word, Papa. Mara did. It only took the long way round.', 'sad'], ['weirkeeper', 'That is her knot. She never would tuck the ends in.', 'awed'], ['oru', '“To Esk, and the small one. It is very big. Come and see.”']); await run(g, ['weirkeeper', 'No. No, don’t. If I put it down now it will all come at once. I can’t. I don’t know how to put it down!', 'awed'], ['teal', 'Then let us take an end.']); g.busy--;
  const h = [q.fever && 'Dot Brazier, and forty daughters of Braziers', q.charter && 'two hundred and eleven mill hands', q.orchard && 'somebody with an apple tree they planted themselves', q.heron && 'herons, a whole sky of them', q.book && 'every child who ever skipped to that song', q.lamps && 'a long line of white lights, coming on one at a time', q.cat && 'cats, who do not haul on ropes, but have come to see it done properly', q.read && 'a whole street who can read the word HEAVE', q.cord && 'everybody who ever tied a knot and hoped', q.light && 'people off the boats, with their sleeves already rolled up'].filter(Boolean) as string[];
  if (h.length) { await g.tell('And there are people behind you. They have come up the bank from every age there is, because somebody once did them a good turn, and it ran downstream.'); await g.tell(h.map((s, i) => (i === 0 ? s[0]!.toUpperCase() + s.slice(1) : s)).join('; ') + '. They all take hold.'); }
  r = await g.fight('flood', { noFlee: true, music: 'final', cut: Math.min(0.45, h.length * 0.06) }); if (r !== 'won') return; q.flood = 1;
  await choice(g);
}
async function choice(g: Field) {
  const q = f(g); g.busy++; await g.a.fade(1, 1, '#eafcfc'); await g.tell('The weir comes down. It doesn’t break. It is more that it stops being held.'); await g.tell('And because all of it is loose at once, for as long as it takes to say so, you could be anywhere on the river that you liked.');
  q.night = 1; await g.go('reed:town', 27, 19, 2, false); g.busy++; g.npcs = []; g.crew = []; const i = g.mk('ib', 'ibb', 33 * 16 + 4, 19 * 16 + 12, 2); g.npcs.push(i); g.look(31, 18); await g.a.fade(0, 1);
  await g.tell('It is the night of the storm. There is nobody on the landing but a small girl with a boat. Her father has turned round, just for a moment, to light a lamp.'); await run(g, ['ibb', 'It’s tomorrow. He said tomorrow, and it’s tomorrow.', 'glad']); await g.walk(g.me, 30, 19, 40); await g.tell('You could reach her from here. You remember this. You remember somebody standing behind you, in the rain, in an orange scarf.');
  const opts = ['Catch her.', 'Let her go.']; if (q.book) opts.push('Sing to her.'); const o = await g.ask('She puts one foot in the boat.', opts); q.end = ['catch', 'let', 'sing'][o]!; q.won = 1; delete q.night;
  if (o === 0) { await g.walk(g.me, 32, 19, 90); await g.tell('You catch her by the back of her dress. She is furious. She weighs nothing at all.'); await run(g, ['ibb', 'I wanted to SEE!', 'cross'], ['teal', 'I know. It’s good. It’s so good. I’ll tell you all about it.', 'sad']); const t0 = g.a.t; await g.a.until(() => (g.me.alpha = Math.max(0, 1 - (g.a.t - t0) / 2.6)) <= 0); await g.tell('When Esk turns back with the lamp lit, his daughter is sitting on the jetty, very cross, with an orange scarf round her neck.'); }
  else if (o === 1) { await run(g, ['ibb', 'Are you a grown-up? Are you going to say no?'], ['teal', 'No. I’m not going to say no.', 'sad'], ['teal', 'It’ll be dark, and it’ll be cold. Hold on to the boat. There’s somebody at the other end. She’s got a kettle.', 'glad']); await off(g, i); await g.tell('She goes round the bend. You hear her, for a little while, being delighted.'); }
  else { await run(g, ['teal', '“Little boat, little boat, who’s that in you?”', 'glad'], ['ibb', '“Nobody, nobody. Only the blue!”', 'glad'], ['teal', '“Where are you going to?”'], ['ibb', '“Down with the day!”', 'glad']); await off(g, i); g.busy++; const e = g.mk('ef', 'esk', 26 * 16 + 8, 19 * 16 + 12, 2); g.npcs.push(e); await g.walk(e, 29, 19, 90); await run(g, ['esk', 'Ibb? IBB!', 'awed'], ['teal', '“Who’ll come and fetch you?”', 'sad'], ['esk', '…“The river knows the way.” There’s no one knows that. We made that up. We made that up on this jetty.', 'awed'], ['teal', 'She’s all right. She gets there. She learns to row. Papa, she’s got your ears.', 'sad']); await g.tell('He holds up the lamp, and looks at her properly.'); await run(g, ['teal', 'I’ve a boat. It’s square, and it’s ugly. Come and see round the bend.', 'glad']); g.busy--; }
  await g.a.wait(0.8); await g.a.fade(1, 1.4); g.busy--; g.busy--; await ending(g);
}
async function off(g: Field, i: ReturnType<Field['mk']>) { g.a.snd.play('ripple'); const t0 = g.a.t; await g.a.until(() => { i.y += 0.7; i.x += 0.35; i.alpha = Math.max(0, 1 - (g.a.t - t0) / 2.6); return i.alpha <= 0; }); }
async function ending(g: Field) {
  const q = f(g), F = { ...q }, e = q.end, S: Frame[] = [], add = (at: [string, number, number], t: string, fl: Flags = F) => { S.push({ at, f: fl, t }); };
  g.a.snd.music('ending');
  if (e === 'catch') { add(['reed:town', 26, 18], 'Ibb of Reedfoot saw round the bend in the end. She walked, with her father, the next morning. There was another bend.', { ...F, day: undefined, oru: 1 }); add(['reed:wood', 24, 19], 'She was a ferryman, and then an old ferryman. She wore an orange scarf until it was mostly holes, and never could say where she got it.'); }
  if (e === 'let') { add(['reed:town', 28, 18], 'Esk lit the lamp every night after that. He wasn’t waiting. It’s only that a landing ought to have a light on it.'); add(['reed:town', 24, 17], 'Every year he made a small boat out of reeds and let it go. People began to do it with him. That is how that started.'); }
  if (e === 'sing') { add(['reed:town', 28, 18], 'Reedfoot never found out where Esk went. The boat was gone, and the lamp was lit, and there was singing. They decided that it was probably all right.'); }
  add(['bell:town', 30, 13], `The bridge at Osselminster stood. ${q.fever ? 'So did the row of houses by the marsh, and everybody in them.' : 'The bell did not ring, and people got up when they were ready.'}`);
  add(['bell:hill', 26, 17], 'Hild cast the abbey a new bell. It rings once a year, for fun. She put her name on it in letters a foot high.');
  if (q.tree) add([`${q.tree === 'oak' ? 'mill:wood' : 'mill:wood'}`, 24, 18], `There is a tree in Stumpfield that nobody would cut. ${q.charter && q.tree === 'oak' ? 'Two hundred and eleven people once stood round it, and went home at five o’clock.' : q.tree === 'apple' ? 'You can hear the cider stall from there.' : q.tree === 'willow' ? 'The bark is off as high as a person can reach. It doesn’t seem to mind.' : 'It has a good deal of shade in it.'}`);
  add(['mill:town', 28, 19], e === 'catch' ? 'In Osselby an old woman named Marl runs a ferry, next to a bridge, for no reason she can give. She keeps two cups out. She has taken on a lad called Kit.' : e === 'sing' ? 'In Osselby there is a bridge, and beside it, for people who are not in a hurry, a ferry. It has three ferrymen. One of them makes boats out of reeds, and asks everybody to supper.' : 'In Osselby there is a bridge, and beside it, for people who are not in a hurry, a ferry. Teal runs it. It goes across. If you ask nicely, it goes up.');
  add(['quiet:town', 22, 20], `And three hundred years on there is a town by the water. ${q.orchard ? 'It has apple trees. ' : ''}${q.lamps ? 'It has lights. ' : ''}It has a letterbox, and a postman with sore feet, who is late, because everybody will stop and talk.`);
  if (q.light) add(['sea:strand', 34, 9], `And past that, where the river stops being one, there is a light. ${q.cord ? 'Under it, all along the wall, people have tied cords, and other people have answered them.' : 'It comes round every nine seconds. You can set your heart by it.'}`);
  if (q.pike) add(['mill:town', 34, 22], 'Nobody ever landed Old Gold. A great many people nearly did, and have told a great many other people about it.');
  add(['quiet:fen', 24, 17], 'Oru keeps the tally. One mark for each day. He has started to run out of wall, and is extremely pleased about it.');
  add(['quiet:gorge', 22, 20], e === 'catch' ? 'The river Ossel has only ever run one way. Somebody must have told it otherwise, once.' : 'The river Ossel has only ever run one way. It has been told otherwise. It was very nice about it.');
  await reel(g.a, S); g.a.dark = 1; q.day = 1; await g.tell(`The end. You delivered ${delivered(q)} of ${POST.length} letters.${e !== 'sing' ? ' There is another way for it to end.' : ''}`); await g.tell('You are back on the landing. The river is yours to wander, and the boat is called what she is called: you can always go up again, and choose differently.');
  g.st.seen = [...new Set([...g.st.seen, `end:${e}`])]; healAll(g.st); g.me.alpha = 1; await g.go('mill:town', 28, 20, 2, false); void g.a.fade(0, 1);
}
Object.assign(ENTER, SEA_ENTER); Object.assign(TALK, SEA_TALK); Object.assign(SPOT, SEA_SPOT); Object.assign(LOOT, SEA_LOOT);
const BEAT: Record<string, (g: Field) => Promise<void>> = { ...SEA_BEAT, ringer, ninth, nobody, engine, weirkeeper: async (g) => (f(g).flood ? choice(g) : last(g)) };

export const STORY: StoryHooks = {
  goal,
  async enter(g) { const s = ENTER[g.st.place]; if (s) await s(g); },
  async talk(g, id, who) {
    if (f(g).nightgo) { await night(g); return; }
    const e = g.p.id.split(':')[0]!, h = TALK[`${e}:${id}`]; if (h) { await h(g, id); return; }
    if (g.p.id === 'mill:town' && !f(g).still && f(g).eve) { await g.say(who, 'Evening. River’s low.'); return; } await g.say(who, '…');
  },
  async spot(g, id) {
    if (id.startsWith('chest:')) { const c = id.slice(6), [it, n] = LOOT[c] ?? ['bread', 1]; await g.give(it, n); return; }
    if (f(g).nightgo) { await night(g); return; }
    const k = SPOT[id] ? id : id.split(':')[0]!; if (SPOT[k]) await SPOT[k]!(g, id);
  },
  async beat(g, group) { await BEAT[group]?.(g); },
  async exit(g, to) {
    const q = f(g);
    if (q.nightgo) { g.me.x += (g.p.w * 8 - g.me.x) * 0.08; await night(g); return false; }
    if (to === 'river') { g.me.y -= 18; await SPOT.ferry!(g, ''); return false; }
    if (to.startsWith('loop:')) { const n = Number(q.tally ?? 0), ok = to === 'loop:on'; q.tally = ok ? n + 1 : 0; if (ok && n === 3) { q.tally = 0; await g.go('reed:heart', 11, 24, 3); } else { await g.go('reed:barrow', 20, 30, 3); g.note(ok ? `${['One', 'Two', 'Three'][n]}.` : 'You are back where you came in.'); if (!ok) g.a.snd.play('no'); } return false; }
    const back = (x: number, y: number) => { g.me.x += x; g.me.y += y; g.camSnap(); };
    if (!q.still) { if (g.p.id === 'mill:ferryhouse' && !q.go1) { back(0, -14); await run(g, ['marl', 'Not before you’ve had this.']); return false; } if (g.p.id === 'mill:town' && to !== 'mill:ferryhouse' && to !== 'mill:post') { back(to.endsWith('hill') ? 16 : 0, to.endsWith('fen') ? -16 : 0); await run(g, ['teal', 'Not tonight. Marl’s waiting at the boat.']); return false; } }
    if (to === 'reed:barrow' && !q.oru) { back(0, 14); await g.tell('It is very dark, and it goes a long way down. You would want somebody who knew the way.'); return false; }
    if (to === 'reed:barrow' && q.day) { if (true) await g.go('reed:heart', 11, 24, 3); return false; }
    if (to === 'quiet:damworks' && !q.ambrose) { back(0, 14); await g.tell('A door in the foot of the weir. It is locked. There is a letterbox in it.'); return false; }
    if (to === 'mill:floor' && !q.nanok && !q.dam) { back(0, 14); await g.tell('Crake’s Mill. The door is locked, and it is warm.'); return false; }
    return true;
  },
};
void gainXp;

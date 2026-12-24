// The Sea Age: Osselmouth, its museum, and what came down the river when the river came down.
import { FISH } from './fish';
import type { Field } from './field';
import { healAll } from './state';
import { run, shop, type Line } from './story';

type Do = (g: Field, id: string) => Promise<void>;
const f = (g: Field) => g.st.f;

export const SEA_ENTER: Record<string, (g: Field) => Promise<void>> = {
  'sea:town': async (g) => {
    const q = f(g); if (q.seaseen) return; q.seaseen = 1; g.busy++; g.look(40, 24); await g.a.wait(1.6);
    await run(g, ['teal', 'It hasn’t got another side.', 'awed'], ['hild', 'Somebody’s let the river out.'], ['oru', 'I have been trying to count the waves. I think I shall stop. I think that is what it is for.', 'awed'], ['teal', 'It’s round the bend. This is what’s round the bend. It just keeps being this.', 'awed']); g.cam.to = null; await g.a.wait(0.5);
    await run(g, ['ambrose', 'A thousand years on, near enough. There’s a letterbox, look. I should like to shake somebody’s hand.', 'glad'], ['teal', 'And our boulder. They’ve put a sign on it.']); g.busy--; g.keep();
  },
  'sea:strand': async (g) => { const q = f(g); if (q.strand1) return; q.strand1 = 1; await run(g, ['hild', 'What a lot of old rubbish.'], ['ambrose', 'It isn’t rubbish, miss. It’s mislaid. That’s a boot, and that’s a hat, and that’s… I had a kettle like that.', 'awed'], ['teal', 'Everything anybody ever dropped in the river. It’s been stuck behind the weir with all the rest.'], ['oru', 'And then we let it go. All of it, on one afternoon.']); },
  'sea:light': async (g) => { const q = f(g); if (q.light1) return; q.light1 = 1; await run(g, ['teal', 'It’s knee deep, and it’s going up and down like something breathing.'], ['hild', 'That’s a tide wheel. My heart. Somebody’s let the sea run the machinery. Tide in, tide out, whichever you turn it to.', 'glad'], ['oru', 'When it is in, things float. When it is out, there are holes to walk through. We will want both.']); },
};

const CASES: ((g: Field) => [string, string, string?])[] = [
  () => ['“HELMET, CEREMONIAL. The spout allows the wearer to be heard.”', 'It is a kettle. It has a dent in it that you put there.'],
  () => ['“SCEPTRE of KING S. C., who is thought to have ruled the valley by stirring it.”', 'It is a teaspoon.'],
  (g) => (f(g).bell ? ['“COOKING VESSEL, COMMUNAL. The large crack lets the steam out. The people of the Bell Age were very fond of soup.”', 'It is a model of Great Maud. She has geraniums painted on.', 'hild'] : ['“BOOT, LEFT. The people of the Bell Age had one leg each.”', 'There is a very old leech in it.']),
  () => ['“HAT, INFANT’S. Reed Age. Worn at sea.”', 'It is a little reed boat. It isn’t yours. It is one of the ones they made afterwards, for you.', 'teal'],
  (g) => (f(g).tree ? ['“THE TREE. Descended from a tree, which was descended from a tree. Every town in the valley claims it.”', 'It comes up to your knee.', 'oru'] : ['“LOG. Donated.”', 'It is a log.']),
  (g) => (f(g).lamps ? ['“IDOL of J. FINCH, goddess of the evening. Offerings of lamp oil were made to her, in error, for two hundred years.”', 'It is one of Juno’s lamps. It is on.'] : ['“CANDLES. People used to set fire to these on purpose.”', 'So they did.']),
];
export const SEA_SPOT: Record<string, Do> = {
  case: async (g, id) => {
    const q = f(g), i = Number(id.slice(5)), [label, truth, who] = CASES[i]!(g); q[`cs${i}`] = 1;
    if (q.pelldone) { await g.tell(`${label} Somebody has added, in pencil: “DISPUTED.”`); return; } await g.tell(label); await g.tell(truth);
    if (who === 'hild' && !q.csh) { q.csh = 1; await run(g, ['hild', 'SOUP?', 'cross']); } if (who === 'teal' && !q.cst) { q.cst = 1; await run(g, ['teal', 'It would fit. If you had a very small head.', 'sad']); } if (who === 'oru' && !q.cso) { q.cso = 1; await run(g, ['oru', 'I put the first mark beside that. They have dusted round it.', 'awed']); }
    if ([0, 1, 2, 3, 4, 5].every((k) => q[`cs${k}`])) g.note('Pell Ames looks as if she would like to be asked');
  },
  museumstatue: async (g) => { const q = f(g); await g.tell(q.charter ? '“UNKNOWN WOMAN, ASKING FOR THE BILL.” It is Nan. She has one arm up, the way she did under the oak.' : q.heron ? '“THE FOUNDER OF OSSELBY. Believed to be a good likeness.” It is a heron.' : '“S. CRAKE, INVENTOR OF THE HAT.”'); },
  strandpile: async (g) => { const q = f(g); if (q.pile1) { await g.tell('One boot, one oar, half a chess set, somebody’s good spoons. None of it is yours. You check anyway.'); return; } q.pile1 = 1; await g.tell('One boot. One oar. A tin with a picture of a dog on it, and in the tin somebody’s savings, and a note: “For the seaside.”'); await run(g, ['teal', 'It got here, then.'], ['ambrose', 'They did say “for the seaside”. I think we’d be within the rules, if we had an ice.', 'glad']); g.st.coins += 180; g.a.snd.play('coin'); g.note('180 pence'); },
  tidewheel: async (g) => { const q = f(g); q.tide = q.tide ? 0 : 1; g.a.snd.play('gate'); g.a.shake = 2; g.wash = 0.7; g.washCol = '#9fe8e8'; await g.a.wait(0.3); g.a.snd.play(q.tide ? 'reel' : 'splash'); g.refresh(); g.note(q.tide ? 'The tide goes out' : 'The tide comes in'); if (!q.tide1) { q.tide1 = 1; await run(g, ['oru', 'Out: the low ways are dry, and the rafts sit on the bottom. In: the rafts float, and the low ways are full.']); } },
  tideverse: async (g) => { await g.tell('Painted on the wall, by somebody practical: “IN for the rafts. OUT for the culverts. Mind which side you are on when you turn it. This means you, Father.”'); },
  greatlens: async (g) => { await g.tell(f(g).light ? 'The great lens, going round. There is a small “J. Finch” ground into the edge of it.' : 'The great lens, dark. Somebody has hung a hat on it.'); },
};

export const SEA_TALK: Record<string, Do> = {
  'sea:sula': async (g) => {
    const q = f(g); if (q.light) { await run(g, ['sula', q.sulathanks ? 'Every nine seconds. I counted all night. I didn’t have to. I just liked it.' : 'It’s going round! I could see my own hands! I could see boats, and I could see that they could see me!', 'glad']); if (!q.sulathanks) { q.sulathanks = 1; await run(g, ['sula', 'People are coming down off the coast road to look through the piles. A man found his grandmother’s hat. He’s been wearing it since breakfast.', 'glad'], ['sula', 'Here. It’s the light’s own money. It’s only been waiting for somebody to earn it.']); g.st.coins += 600; g.a.snd.play('coin'); g.note('600 pence'); } return; }
    if (!q.sula1) {
      q.sula1 = 1; await run(g, ['sula', 'That’s a square boat.'], ['teal', 'She’s patient.'], ['sula', 'You’ll have come down in daylight, then, or you’d not have come at all. Sula Finch. I keep the light. I don’t, at the moment. It’s out.', 'sad'], ['ambrose', 'Finch? With a J?'], ['sula', 'There’s always been a J. There’s a J on the lens.']);
      await run(g, ['sula', 'Three weeks back the river came down with a thousand years of odds and ends in it. All at once, like somebody had tipped up a drawer. It went up my light like water up a straw, and it’s in there now. And at night it calls out.', 'awed'], ['hild', 'What does it say?'], ['sula', '“Does anybody want this?”', 'sad'], ['teal', 'I think that was us. The drawer.'], ['sula', 'Then you’ll be wanting to go south along the strand, and mind the gulls.']); g.keep(); return;
    }
    await run(g, ['sula', 'South, along the strand. The door’s open. It’s been open since it all went in. The tide wheels still turn, if you’re not proud about your boots.']);
  },
  'sea:sula2': async (g) => { await run(g, ['sula', 'I came down to see it from the outside. I never have. I’m always in it.', 'glad']); },
  'sea:mudge': async (g) => {
    const q = f(g), s = g.st, n = FISH.filter((k) => s.book.fish[k.id]).length;
    if (!q.mudge1) { q.mudge1 = 1; await run(g, ['mudge', 'Sixty years I’ve fished off this jetty. My father sixty before. We’ve kept a book. There’s twenty-one things to be had out of the Ossel, if you don’t mind when.'], ['teal', 'When?'], ['mudge', 'Fish are only in the one time. That’s what’s the matter with them. You look like somebody who gets about.', 'glad'], ['mudge', 'Show me five, and I’ll stand you something. Show me ten, and I’ll be civil. Show me sixteen and I’ll give you what I’m leaning on.']); }
    if (n >= 5 && !q.mud5) { q.mud5 = 1; await run(g, ['mudge', 'Five. That’s a start. That’s what I had when I was four.']); await g.give('bigmint'); await g.give('cider', 2); }
    if (n >= 10 && !q.mud10) { q.mud10 = 1; await run(g, ['mudge', 'Ten. Good afternoon to you. That’s me being civil. Have my second-best float.']); await g.give('c-cork'); }
    if (n >= 16 && !q.mud16) { q.mud16 = 1; await run(g, ['mudge', 'Sixteen.', 'awed'], ['mudge', 'I never had but fourteen. Two of those was boots. Here. Take it. It’s a rod and it’s a pole and it’s kept me upright since my knees went.'], ['teal', 'What’ll you lean on?'], ['mudge', 'The wall, girl. It’s what it’s there for.', 'glad']); await g.give('teal-t5'); return; }
    const o = s.book.fish.old; await run(g, ['mudge', o ? `Old Gold. ${o} inches. You had your hand on him, and you put him back. Sit down. No, sit down, you’re one of us.` : n >= FISH.length ? 'That’s the book done. I don’t know what we’ll do now. Start again, I expect.' : `${n} in your book${n < 5 ? '. Five, I said.' : n < 10 ? '. Ten’s next.' : n < 16 ? '. Sixteen, for the stick.' : '. There’s always the other ones.'}${f(g).pike ? ' And there’s one out there as long as your boat, that somebody was once kind to.' : ' Funny thing: they say there was a golden one, once. A little one. Somebody ate him.'}`, o ? 'glad' : 'calm']);
  },
  'sea:jory': async (g) => { const q = f(g), n = Number(q.jory1 ?? 0); q.jory1 = n + 1; await run(g, ...([[['jory', 'I’m king of the boulder. You have to say.', 'cross'], ['teal', 'I was king of it once.'], ['jory', 'Everybody SAYS that.', 'cross']], [['jory', q.book ? '“Little boat, little boat, who’s that in you?” You have to say, nobody.' : 'There’s a skipping song, but nobody knows the end.'], ['teal', q.book ? '“Nobody, nobody. Only the blue.”' : '“The river knows the way.”', 'glad'], ['jory', 'How do YOU know?', 'awed']], [['jory', 'What’s round there? Past the point?'], ['teal', 'I don’t know.', 'glad'], ['jory', 'I’m going to find out. I’ve got a BOAT.', 'glad'], ['teal', 'Take a coat. And tell somebody first. And then go.', 'glad']]] as Line[][])[Math.min(2, n)]!); },
  'sea:salter1': async (g) => { await run(g, ['salterw', 'Everything’s fresh, bar the ironmongery.', 'glad']); await shop(g, 'The harbour stall', 'salterw', ['pie', 'broth', 'mint', 'salts', 'tonic', 'teal-t4', 'hild-t5', 'oru-t4', 'ambrose-t4', 'coat4', 'coat5']); },
  'sea:salter2': async (g) => { const q = f(g); await run(g, ['salter', q.light ? 'First night’s fishing in a month. I came home by the light and I shouted at it. Nice things.' : q.lamps ? 'We’ve the street lamps, at least. Nobody knows who makes them go. Dad says it’s the river.' : 'Black as a boot at night, this town. You learn where the edges are. Mostly the once.', q.light ? 'glad' : 'calm']); },
  'sea:salter3': async (g) => { const q = f(g); await run(g, ['salterw', q.cord ? 'I tied one for my brother. He went out on the big boats. It says, “We’ve moved. Same street. Come and see.”' : 'My brother went out on the big boats. I’d write, but where to? You can’t send a letter to a direction.', q.cord ? 'glad' : 'sad'], ...(!q.cord && !g.st.items.cord ? [['ambrose', 'I’ve seen it done, miss.']] as Line[] : [])); },
  'sea:lost1': async (g) => { await run(g, ['settler', 'I lost a glove here when I was nine. I found it in the pile this morning. It doesn’t fit.', 'glad']); },
  'sea:finder1': async (g) => { await run(g, ['salter', 'I don’t know what I’m looking for. I’ll know when I’ve got it. Everybody says that and then everybody does.']); }, 'sea:finder2': async (g) => { await run(g, ['salterw', 'Somebody’s good spoons. Look at that. Somebody turned the house upside down for these.', 'glad']); },
  'sea:pell': async (g) => {
    const q = f(g), all = [0, 1, 2, 3, 4, 5].every((k) => q[`cs${k}`]);
    if (q.pelldone) { await run(g, ['pell', 'I’ve written “disputed” on everything. Attendance has doubled. People love an argument.', 'glad']); return; }
    if (!q.pell1) { q.pell1 = 1; await run(g, ['pell', 'Welcome to the Osselmouth Museum. Two thousand years of the valley, in six cases. Please don’t lean on the past.', 'glad'], ['pell', 'Pell Ames, curator. My family have been bakers since records began. I’m the first one to ask what the records were for.'], ['teal', 'Ames? I know a Mr Ames. He’s a baker.'], ['pell', 'There’s always one.', 'glad']); if (!all) return; }
    if (!all) { await run(g, ['pell', 'Do look round. Six cases. I did all the labels myself.', 'glad']); return; }
    await run(g, ['pell', 'Well? You’ve read them all. Hardly anybody does. Is there anything you’d… query?']); const o = await g.ask('She has a pencil ready. She looks as if she has waited years for somebody to be difficult.', ['All of them.', 'Tell her about the kettle.', 'They’re perfect.'], 'pell');
    if (o === 2) { await run(g, ['pell', 'Oh. Good. That’s… good.', 'sad'], ['hild', 'We’re coming back to this.', 'cross']); return; } q.pelldone = 1;
    if (o === 1) await run(g, ['teal', 'It’s a kettle. You put it on when somebody comes in.'], ['pell', 'And then what?'], ['teal', 'And then they’ve come in.'], ['pell', 'That isn’t what it’s for. That’s what it MEANS.', 'awed']); else await run(g, ['teal', 'It’s a kettle. It’s a spoon. That’s a boat, it’s not a hat. And there wasn’t a king.'], ['hild', 'And NOBODY made SOUP in her.', 'cross'], ['pell', 'Slower. Slower! How do you spell “geraniums”?', 'awed']);
    await run(g, ['pell', 'I can’t prove a word of it. I’ll have to put “disputed”. Do you know, that’s the best word there is? It means it isn’t finished.', 'glad'], ['pell', 'There’s a fee for experts. It’s been in that drawer since my grandmother.']); g.st.coins += 400; g.a.snd.play('coin'); g.note('400 pence'); g.keep();
  },
};
export const SEA_LOOT: Record<string, [string, number]> = { 's-str1': ['aspic', 1], 's-str2': ['strongsalts', 2], 's-l1': ['broth', 2], 's-l2': ['mintrock', 2], 's-l3': ['coat5', 1] };

export const SEA_BEAT: Record<string, (g: Field) => Promise<void>> = {
  letgo: async (g) => {
    const q = f(g); await g.tell('The lamp room is full to the ceiling. Hats, boots, bells, buttons, letters gone to pulp, a thousand years of teaspoons. As you come in, it turns round.');
    await g.tell('“Does anybody want this?” it says. It is holding out a glove. “Is this yours? Is this? It must be somebody’s. Everything was somebody’s.”'); await run(g, ['oru', 'He would not let go of anything. This is the other end of that.', 'sad'], ['teal', 'It’s not mine. I’m sorry. I don’t think you’ll fit, all at once. You’ll have to let us take you a bit at a time.', 'sad'], ['ambrose', 'It’s getting up, miss.', 'awed']);
    const r = await g.fight('letgo', { noFlee: true, music: 'boss' }); if (r !== 'won') return;
    g.busy++; g.a.snd.play('boom'); g.a.shake = 7; g.wash = 1.2; g.washCol = '#fff4d0'; await g.a.wait(0.9); await g.tell('It sits down, all at once, and is a very large heap of things that belong to people.'); await run(g, ['ambrose', 'Right. Sorting. Boots on the left. Anything with a name in it, to me.', 'glad'], ['hild', 'There’s a lens under here. There’s a WHEEL under here. Somebody give me a hand with this hat.', 'glad']); g.busy--;
    q.light = 1; g.refresh(); await g.tell('The great lens coughs, and turns over, and catches. Somewhere a long way out, a very small bell rings twice. Somebody has seen it.');
    await g.give('c-tide'); await g.tell('At the bottom of the heap, where it must have been since the beginning, there is a bit of knotted reed cord. Oru picks it up. He goes very still.');
    await run(g, ['oru', 'This is Reedfoot. This is how we send a word. Each knot is a sound.', 'awed'], ['oru', '“To Esk, and the small one.”'], ['teal', 'To who?', 'awed'], ['oru', '“It is very big. Come and see.”', 'sad'], ['teal', 'Who’s it from? Oru. Who’s it from?', 'sad'], ['oru', 'It does not say. It would not need to. Whoever had it in their hand would know whose hands had tied it. Old Oda would know.']);
    await g.give('cord'); healAll(g.st); g.busy++; await g.a.fade(1, 0.6); g.busy--; await g.go('sea:strand', 36, 15, 0, false); g.look(37, 9); void g.a.fade(0, 0.8); await g.a.wait(1.6); await run(g, ['sula', 'Look at it. LOOK at it!', 'glad']); g.cam.to = null; g.keep();
  },
};

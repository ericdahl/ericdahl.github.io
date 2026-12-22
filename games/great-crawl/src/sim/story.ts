import type { Game } from './game';

export type Who = 'moss' | 'flop' | 'six' | 'squeak' | 'alex' | 'gus' | 'snake';
export const NAMES: Record<Who, string> = { moss: 'Moss', flop: 'Flop', six: 'Quartermaster Six', squeak: 'Commodore Squeak', alex: 'Alex', gus: 'Gus', snake: 'The draft snake' };
export interface Step { text: string; at?: string | ((g: Game) => { x: number; y: number; z: number } | null); count?: (g: Game) => [number, number][]; done?: (g: Game) => boolean; grow: number }

const has = (g: Game, id: string) => g.s.tools.includes(id as never);
const piece = (g: Game, id: string) => g.s.built.some((p) => p.id === id);
const nest = (g: Game) => g.nestAt();

export const STEPS: Step[] = [
  { text: 'Crawl over and say hello to the turtle', at: 'moss', grow: 10 },
  { text: 'Gather sticks and buttons', count: (g) => [[g.s.inv.stick, 2], [g.s.inv.button, 1]], done: (g) => has(g, 'rattle') || (g.s.inv.stick >= 2 && g.s.inv.button >= 1), grow: 10 },
  { text: 'Open your bag and make a rattle', done: (g) => has(g, 'rattle'), grow: 15 },
  { text: 'Bonk two dust bunnies', count: (g) => [[g.s.n, 2]], done: (g) => g.s.n >= 2, at: (g) => g.nearFoe(), grow: 20 },
  { text: 'Build a nap nest somewhere you like', count: (g) => [[g.s.inv.fluff, 4], [g.s.inv.block, 2]], done: (g) => piece(g, 'nest'), grow: 25 },
  { text: 'Build block steps in front of the drawers', at: 'shelf', count: (g) => [[g.s.inv.block, 3]], done: (g) => piece(g, 'steps') || g.p.y > 4.5, grow: 15 },
  { text: 'Climb the drawers to the first star point', at: 'star1', grow: 50 },
  { text: 'Get over the sleeping draft snake (block steps will do it)', at: 'snake', done: (g) => g.p.z > 112.5 && g.p.y < 3, grow: 25 },
  { text: 'Something is rumbling. Get up on the green book!', at: 'hallbook', grow: 25 },
  { text: 'Cross the hall to the Rug Lands', at: () => ({ x: 60, y: 0, z: 156 }), done: (g) => g.room.id === 'living', grow: 15 },
  { text: 'Someone is shouting under the sofa', at: 'flop', grow: 40 },
  { text: "Tug the star point off Marble's collar. Hold still when she stirs", at: 'marble', grow: 60 },
  { text: 'Find the ants in the kitchen', at: 'six', grow: 20 },
  { text: 'Climb the tablecloth and shove the Great Cookie off the table', at: (g) => (g.p.y > 15 ? g.h.spots.cookie : g.h.spots.table), grow: 50 },
  { text: 'See the Quartermaster about that star point', at: 'six', grow: 60 },
  { text: 'Make a flinger', count: (g) => [[g.s.inv.stick, 3], [g.s.inv.strand, 4], [g.s.inv.button, 2]], done: (g) => has(g, 'flinger'), grow: 20 },
  { text: 'Climb the towel into the Great Flood and find the Commodore', at: 'squeak', grow: 20 },
  { text: 'Sail to the sponge, climb the soap, and pop the bubble with your flinger', at: (g) => (g.p.y > 7 ? g.h.spots.bubble : g.p.z > 90 ? g.duck : g.h.spots.soap), grow: 60 },
  { text: 'Hold up the star at the wall of lint', at: 'lint', grow: 30 },
  { text: 'Trick Gus into the sock piles, then hop on and press his button', at: (g) => g.gus, grow: 90 },
  { text: 'Pick up the last star point', at: (g) => g.star5, grow: 60 },
  { text: 'Build the Night Star stand inside your fort', at: nest, count: (g) => [[g.s.inv.block, 6], [g.s.inv.button, 3], [g.s.inv.spark, 2]], done: (g) => piece(g, 'stand'), grow: 40 },
  { text: 'Make the fort strong. When you are ready, light the star', at: (g) => g.standAt(), grow: 20 },
  { text: 'Keep the dust off the star until it is full', at: (g) => g.standAt(), grow: 200 },
  { text: 'The house is yours. Find the odd socks, finish the baby book, ride Gus', grow: 0 },
];

type Line = string | [Who, string];
export const TALK: Record<string, Line[]> = {
  open: [['alex', '…ba?'], ['moss', 'Ah. Awake. Or rather, very much asleep.'], ['moss', 'Over here, small one. By the rug. I would come to you, but I am a turtle, and it is only Tuesday.']],
  hello: ['There you are. I am Moss. Knitted. Mostly wool, partly opinions.', 'You are having your nap. You are also four centimeters tall. Both of these will pass.', 'But the Night Star has been knocked off its shelf. Five points, scattered all over the house, and without it every night gets longer.', 'Somebody must crawl out and bring them back. Somebody who is good at crawling.', 'You will want something to hold first. Find me two sticks and a button.'],
  gathered: ['Sticks. Button. You see where this is going. Open your bag and put them together.'],
  rattle: ['A rattle! A classic.', 'Now, the dust bunnies. They are not wicked, but they have no manners and they are getting bolder. Give a couple of them a good bonk.', 'They come apart into fluff. It does not hurt them. They told me so.'],
  bonked: ['Beautifully bonked. Now for the most important thing in any great journey.', 'A place to nap. Four fluff and two blocks make a nest. Build it anywhere you like, and that is where your fort begins.'],
  nest: ['Oh, that is a good nest. When it gets dark, nap in it. When you are upset, you will wake up in it.', 'Look up there, on the dresser. See it shining? The first point.', 'The drawers make a fair staircase, but the bottom one is too high to hop. Block steps should do it.'],
  star1: [['alex', 'Oooh!'], ['moss', 'One point! I felt that all the way down here.'], ['moss', 'And you have learned to ROLL OVER. That is a proper milestone. Roll, and nothing can bump you.'], ['moss', 'The rest are out past the door. The draft snake sleeps across it. Do not wake him. In fact I do not think you can. Just go over the top.']],
  snake: [['snake', 'Zzzzzz. Mmf. Drafts. Zzz.']],
  hall: [['alex', '…?'], ['moss', "I am shouting from the nursery, so listen. That rumble is GUS. He does the floors, eleven and four, every day."], ['moss', 'He is not cruel. He is thorough. Anything on the floor goes in the bag. So do not be on the floor!']],
  gusgone: [['moss', 'Gone? Good. Any book, shoe or cushion will do, just get up off the floor.'], ['moss', 'The next point went into the Rug Lands, across the hall. I heard shouting from there. Polite shouting.']],
  flopstart: [['flop', 'I SAY! Under here! I am being nibbled!']],
  flop: ['Thank goodness. Flop is the name. I am a rabbit. Those were dust bunnies. We are NO RELATION.', 'You are after a star point? Then I have good news and terrible news.', 'The good news: it is hanging right there on a collar. The terrible news: the collar has a cat in it.', 'When you are close to a cat you want PEEKABOO. Cover your eyes. If you cannot see her, she cannot see you. It is simple science.', 'Creep up to her bed, hold on and tug. When her ear flicks, stop. If her eyes are open, do not be tugging.'],
  star2: [['flop', 'You did it! From a CAT! I watched the whole thing through my ears!'], ['flop', 'And look at those arms. That is PULLING UP, that is. You can climb anything knitted now. Blankets, scarves, towels.'], ['flop', 'There are ants through the arch, in the kitchen. Tidy sort of people. I expect they tidied up a star.'], ['flop', 'I shall go and live in your fort now, if it is all the same to you.']],
  six: ['Halt. State your business. Quartermaster Six, Fourth Floorboard Company.', 'A star point? We have one. Found, logged and stored. Regulations say it can be released in exchange for goods of equal value.', 'We value ONE thing. Look up. On the table. The Great Cookie.', 'Forty of us have tried to shift it. The cloth on the far side is knitted, if you are a climber. Shove it off and we will do the rest.'],
  cookie: [['six', 'IT FALLS! COMPANY, TO THE COOKIE! LEFT, LEFT, LEFT LEFT LEFT LEFT!'], ['six', 'Come and see me, crawler. A deal is a deal.']],
  star3: ['One star point, signed for. The Company salutes you with all available legs.', 'You laughed when it landed. Do that again some time. A good GIGGLE knocks dust bunnies flat.', 'The next one blew into the bathroom. It is flooded in there. You will want something that throws, for the bubbles. Three sticks, four strands, two buttons.', 'My stores are open to you now. Crumbs only. No credit.'],
  flinger: [['moss', 'A flinger. I do not approve, and I would like one.'], ['moss', 'Up the rolled towel at the bathroom door, then ask for the Commodore.']],
  squeak: ['AHOY! Commodore Squeak, of the good ship Me.', 'The bath ran over in the night and now I have an ocean. Best week of my life.', 'Your star is in the big bubble over the tub. No reaching it from the water. Sponge, soap, towel, stool: that is the way up. Hold HOP on anything squashy and you go higher. Then give it a pop.', 'Climb aboard. Do try not to fall in. Everyone falls in. I will come back for you.'],
  star4: [['squeak', 'POP! What a shot! Permission to be proud!'], ['squeak', 'Four points! It is glowing right through your pocket. Dust cannot abide that glow.'], ['squeak', 'And the laundry door is stopped up with nothing BUT dust. Hold the star up to it. Mind who you wake.']],
  lint: [['gus', 'BZZT. WHO. HAS. CLEANED. MY. DOOR.'], ['gus', 'CLEANING IS. MY. JOB.'], ['moss', "He has the last point stuck in his brushes! It has made him very cross. Get him to charge at you and jam him in the socks. Then up on top and press the button!"]],
  gusoff: [['gus', 'Bzzt. …Oh. Oh, that is so much better. Something has been stuck in me for DAYS.'], ['gus', 'I was very loud. I am sorry. I will do quieter floors.'], ['gus', 'If you ever need to get somewhere, hop on. I go everywhere.']],
  star5: [['moss', 'Five! That is all five! I am waving my legs, but you will have to take my word for it.'], ['moss', 'Come home. Build a stand for the star, inside your fort. It must fill with light, and that takes a whole night.'], ['moss', 'And every bit of dust in this house will come to put it out. Even the old one. So: walls. Lamps. Poppers. Take your time.']],
  stand: [['moss', 'That is the place. When you light it, the long night starts, and it does not stop until morning. Are we ready? Build more if not. Nobody is timing you.']],
  long: [['moss', 'It is lit. Here they come. Stay by the star!']],
  old: [['moss', 'The old one. GRANDFATHER DUST. He has been under the big wardrobe since before I was knitted.'], ['moss', 'Bonk him when he is out of breath, and giggle, giggle for all you are worth!']],
  cavalry: [['gus', 'DID SOMEBODY SAY. DUST.']],
  dawn: [['moss', 'It is full. Look at it, small one. It is FULL.'], ['flop', 'The bunnies are going white. They were only grey because nobody ever turned a light on for them!'], ['moss', 'Every bit of dust in the house, and all it wanted was a night-light.'], ['moss', 'I think you are waking up. You have been a very great crawler. But I have a feeling about today.'], ['moss', 'Go on. Up you get.']],
  back: [['moss', 'Back again? It must be nap time. The house is all yours now.'], ['moss', 'There are socks to find, and Gus keeps asking after you.']],
  pet: [['alex', 'Bun!']],
};
export const CHAT: Record<string, string[]> = {
  moss: ['Slow is smooth. Smooth is also slow. I like slow.', 'A roof hides you from the cat. She cannot pounce what she cannot see.', 'A fort with many different things in it is cozier than a fort with many of the same thing.', 'If you find an odd sock, keep it. Socks turn into outfits. I do not make the rules.', 'I was knitted by someone who loved you before they met you.'],
  flop: ['If you see a dust bunny, I do not know him.', 'Bring crumbs to a dizzy bunny and he will follow you about forever. Not that I would know.', 'Make a yarn ball for Marble. It is the only language she speaks.', 'I have counted your walls. More walls.', 'Fizzles come out on the thick rug in the evening. Good for sparks. Bad for ears.'],
  six: ['Crumbs in, goods out. That is civilisation.', 'We carry fifty times our own weight and never mention it. I mention it only now.'],
  squeak: ['The sea is calm. Because I am in it.', 'Red sky at night, somebody has left the lamp on.', 'I have never once been lost. I have been going round in circles on purpose.'],
  gus: ['Bzzt. Hop on.', 'I like corners. Nobody else likes corners.'],
  snake: ['Zzzzz.', 'Zzz. Five more years. Zzz.'],
};

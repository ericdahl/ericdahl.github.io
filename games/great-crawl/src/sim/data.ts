export type Res = 'fluff' | 'strand' | 'block' | 'stick' | 'button' | 'crumb' | 'spark' | 'loop';
export const RES: { id: Res; name: string; tip: string }[] = [
  { id: 'fluff', name: 'Fluff', tip: 'From fluff clumps and dust bunnies.' },
  { id: 'strand', name: 'Strands', tip: 'Loose threads, or tall rug tufts cut with the snips.' },
  { id: 'block', name: 'Blocks', tip: 'Little wooden bricks. Knock over a stack for more.' },
  { id: 'stick', name: 'Sticks', tip: 'popsicle sticks, or crayons broken with the rattle.' },
  { id: 'button', name: 'Buttons', tip: 'They roll into corners. The ants sell them.' },
  { id: 'crumb', name: 'Crumbs', tip: 'Ant money. Dig up mounds with the scoop.' },
  { id: 'spark', name: 'Sparks', tip: 'Fizzles drop them. They live on thick rugs.' },
  { id: 'loop', name: 'Cereal loops', tip: 'Eat one to fill your tummy and calm down.' },
];
export type Cost = Partial<Record<Res, number>>;

export type ToolId = 'rattle' | 'snips' | 'scoop' | 'flinger' | 'maraca' | 'lantern' | 'booties' | 'cape';
export interface Recipe { id: string; name: string; tip: string; cost: Cost; from: number; once: boolean; give?: Cost; yarn?: number }
/** `from` is the story step that teaches it. */
export const RECIPES: Recipe[] = [
  { id: 'rattle', name: 'Rattle', tip: 'Bonks dust bunnies. Breaks crayons and block stacks.', cost: { stick: 2, button: 1 }, from: 1, once: true },
  { id: 'snips', name: 'Snips', tip: 'Round-ended scissors. Cuts tall rug tufts for strands.', cost: { stick: 2, button: 2, strand: 2 }, from: 4, once: true },
  { id: 'scoop', name: 'Scoop', tip: 'A baby spoon. Digs up mounds: crumbs, buttons, surprises.', cost: { stick: 3, block: 2, strand: 2 }, from: 7, once: true },
  { id: 'yarn', name: 'Yarn ball', tip: 'Toss it. No cat has ever ignored one.', cost: { strand: 4, fluff: 1 }, from: 10, once: false, yarn: 1 },
  { id: 'cape', name: 'Bib cape', tip: 'Hold hop in the air to glide.', cost: { strand: 10, fluff: 6, stick: 2 }, from: 11, once: true },
  { id: 'flinger', name: 'Flinger', tip: 'Tosses balls of fluff a long way.', cost: { stick: 3, strand: 4, button: 2 }, from: 15, once: true },
  { id: 'lantern', name: 'Lantern', tip: 'Lights itself when it gets dark.', cost: { spark: 2, button: 1, strand: 2 }, from: 11, once: true },
  { id: 'booties', name: 'Bouncy booties', tip: 'Hop a good bit higher.', cost: { fluff: 10, strand: 8, button: 2 }, from: 12, once: true },
  { id: 'maraca', name: 'Maraca', tip: 'A rattle that has been working out. Bonks twice as hard.', cost: { stick: 5, button: 5, spark: 3 }, from: 12, once: true },
  { id: 'snack', name: 'Snack mix', tip: 'Turns crumbs into two cereal loops. Nobody knows how.', cost: { crumb: 6 }, from: 4, once: false, give: { loop: 2 } },
];

export type PieceId = 'nest' | 'steps' | 'wall' | 'door' | 'window' | 'fence' | 'floor' | 'roof' | 'lamp' | 'bowl' | 'springer' | 'popper' | 'rug' | 'bunting' | 'picture' | 'flag' | 'mobile' | 'stand';
export interface PieceDef { id: PieceId; name: string; tip: string; cost: Cost; from: number; kind: 'edge' | 'slab' | 'body' | 'roof'; hp: number; cozy: number }
export const PIECES: PieceDef[] = [
  { id: 'nest', name: 'Nap nest', tip: 'The heart of a fort. Nap here to heal, save and skip the night.', cost: { fluff: 4, block: 2 }, from: 4, kind: 'body', hp: 99, cozy: 3 },
  { id: 'steps', name: 'Block steps', tip: 'Up you go. One storey.', cost: { block: 3 }, from: 5, kind: 'body', hp: 12, cozy: 1 },
  { id: 'wall', name: 'Pillow wall', tip: 'Soft, thick, bunny-proof for a while.', cost: { fluff: 2, strand: 1 }, from: 5, kind: 'edge', hp: 10, cozy: 1 },
  { id: 'door', name: 'Blanket door', tip: 'You fit through. Bunnies do not.', cost: { strand: 2, stick: 1 }, from: 5, kind: 'edge', hp: 8, cozy: 2 },
  { id: 'window', name: 'Window wall', tip: 'For keeping an eye on things.', cost: { fluff: 2, stick: 1 }, from: 5, kind: 'edge', hp: 8, cozy: 2 },
  { id: 'roof', name: 'Blanket roof', tip: 'Rests on a wall. Hides you from the cat, and you can stand on it.', cost: { strand: 2, fluff: 1 }, from: 5, kind: 'roof', hp: 8, cozy: 1 },
  { id: 'fence', name: 'Crayon fence', tip: 'Low, cheap and cheerful.', cost: { stick: 2 }, from: 5, kind: 'edge', hp: 7, cozy: 1 },
  { id: 'floor', name: 'Block floor', tip: 'A tidy floor.', cost: { block: 2 }, from: 5, kind: 'slab', hp: 12, cozy: 1 },
  { id: 'rug', name: 'Little rug', tip: 'Ties the room together.', cost: { strand: 3 }, from: 7, kind: 'slab', hp: 9, cozy: 3 },
  { id: 'bowl', name: 'Snack bowl', tip: 'Three fresh cereal loops each morning.', cost: { block: 2, button: 1 }, from: 7, kind: 'body', hp: 9, cozy: 3 },
  { id: 'lamp', name: 'Jar lamp', tip: 'Dust bunnies hate the light and slow right down.', cost: { button: 1, stick: 1, fluff: 1 }, from: 7, kind: 'body', hp: 8, cozy: 3 },
  { id: 'bunting', name: 'Bunting', tip: 'Every fort should look like a party.', cost: { strand: 2, button: 1 }, from: 10, kind: 'edge', hp: 5, cozy: 3 },
  { id: 'picture', name: 'Crayon picture', tip: 'It is a horse. Obviously.', cost: { stick: 2 }, from: 10, kind: 'edge', hp: 5, cozy: 3 },
  { id: 'flag', name: 'Flag', tip: 'Shows on the map.', cost: { stick: 2, strand: 1 }, from: 10, kind: 'body', hp: 6, cozy: 2 },
  { id: 'springer', name: 'Sponge springer', tip: 'Boing. Two and a half storeys up.', cost: { fluff: 3, block: 2, button: 1 }, from: 12, kind: 'body', hp: 12, cozy: 2 },
  { id: 'popper', name: 'Pompom popper', tip: 'Pops at any bunny it can see.', cost: { stick: 3, button: 2, spark: 1 }, from: 12, kind: 'body', hp: 14, cozy: 1 },
  { id: 'mobile', name: 'Mobile', tip: 'Goes round. Very calming.', cost: { stick: 2, strand: 2, spark: 1 }, from: 15, kind: 'body', hp: 8, cozy: 4 },
  { id: 'stand', name: 'Night Star stand', tip: 'Where the star belongs. Build it where you can defend it.', cost: { block: 6, button: 3, spark: 2 }, from: 21, kind: 'body', hp: 999, cozy: 6 },
];
export const PIECE = Object.fromEntries(PIECES.map((p) => [p.id, p])) as Record<PieceId, PieceDef>;

export type MileId = 'arms' | 'knees' | 'tummy' | 'heart' | 'magpie' | 'bottom' | 'laugh' | 'quiet' | 'peekable' | 'pat';
export const MILES: { id: MileId; name: string; tip: string; max: number; lvl: number }[] = [
  { id: 'arms', name: 'Strong arms', tip: 'Bonks land harder.', max: 2, lvl: 1 },
  { id: 'knees', name: 'Speedy knees', tip: 'Crawl and scoot faster.', max: 3, lvl: 1 },
  { id: 'heart', name: 'Brave heart', tip: 'One more heart of calm.', max: 3, lvl: 1 },
  { id: 'magpie', name: 'Magpie fingers', tip: 'Things come to you from further off.', max: 2, lvl: 1 },
  { id: 'tummy', name: 'Big tummy', tip: 'Get hungry more slowly.', max: 2, lvl: 1 },
  { id: 'pat', name: "Builder's pat", tip: 'Fort pieces cost a third less.', max: 1, lvl: 3 },
  { id: 'quiet', name: 'Quiet diaper', tip: 'The cat hears you from less far away.', max: 2, lvl: 3 },
  { id: 'peekable', name: 'Long peekaboo', tip: 'Peekaboo uses half the energy.', max: 1, lvl: 4 },
  { id: 'laugh', name: 'Belly laugh', tip: 'Giggles reach further and come back sooner.', max: 2, lvl: 4 },
  { id: 'bottom', name: 'Bottom bounce', tip: 'Hop a second time in the air.', max: 1, lvl: 5 },
];
export const growth = (lvl: number) => 50 + lvl * 35;

export const FIRSTS: Record<string, string> = {
  crawl: 'First crawl', craft: 'First tool', bonk: 'First bunny bonked', nest: 'First nest', star: 'First star point', roll: 'First roll over', gus: 'First time meeting Gus',
  peek: 'First peekaboo', climb: 'First big climb', glide: 'First flight', cookie: 'First cookie', giggle: 'First giggle', boat: 'First boat trip', splash: 'First bath by accident',
  sock: 'First odd sock', pet: 'First pet', night: 'First night in the fort', raid: 'First raid seen off', high: 'First time near the ceiling', ride: 'First drive', cry: 'First good cry',
  legend: 'First legendary fort', cat: 'First tickle of a cat', step: 'First step',
  seek: 'First hide and seek', race: 'First grand tour', lullaby: 'First lullaby', wish: 'First wish granted',
};

export interface Outfit { id: string; name: string; socks: number; a: number; b: number; ears?: 'bear' | 'dino' | 'bee' | 'bunny' | 'fox' | 'helmet' | 'crown' | 'hood' }
export const OUTFITS: Outfit[] = [
  { id: 'sleep', name: 'Sleepsuit', socks: 0, a: 0x7fb7c9, b: 0xfdf6e6 },
  { id: 'stripe', name: 'Sunny stripes', socks: 1, a: 0xf3b843, b: 0xfdf6e6 },
  { id: 'bear', name: 'Little bear', socks: 4, a: 0xb98254, b: 0xf0d3a8, ears: 'bear' },
  { id: 'dino', name: 'Dinosaur', socks: 7, a: 0x7fae58, b: 0xe8d98a, ears: 'dino' },
  { id: 'bee', name: 'Bumblebee', socks: 10, a: 0xf5c33c, b: 0x3b3330, ears: 'bee' },
  { id: 'fox', name: 'Fox cub', socks: 13, a: 0xe07b3f, b: 0xfff3e2, ears: 'fox' },
  { id: 'astro', name: 'Spaceman', socks: 17, a: 0xeceff3, b: 0xe8745c, ears: 'helmet' },
  { id: 'king', name: 'King of the house', socks: 21, a: 0x8b3f63, b: 0xf6e6c0, ears: 'crown' },
];
export const HAIR = [0x2b211d, 0x5b3a26, 0x93643c, 0xd9a95c, 0xb5532f, 0x1a1a22];
export const SKIN = [0xffdcc2, 0xf6c9a4, 0xe2a97c, 0xc68a5e, 0x96613f, 0x6b432d];

export const TRADES: { name: string; pay: number; give: Cost }[] = [
  { name: '2 buttons', pay: 5, give: { button: 2 } },
  { name: '5 strands', pay: 5, give: { strand: 5 } },
  { name: '4 blocks', pay: 5, give: { block: 4 } },
  { name: '1 spark', pay: 7, give: { spark: 1 } },
  { name: '3 cereal loops', pay: 6, give: { loop: 3 } },
];

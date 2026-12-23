// What was done upstream, and what it did downstream. The wake, in other words.
import type { EraId } from '../world/map';
import type { Flags } from '../world/places';

export interface Effect { era: EraId; at: [string, number, number]; t: string }
export interface Deed { id: string; name: string; era: EraId; line: string; eff: Effect[]; small?: boolean }
const E = (era: EraId, place: string, x: number, y: number, t: string): Effect => ({ era, at: [`${era}:${place}`, x, y], t });

export const DEEDS: Deed[] = [
  { id: 'bridge', name: 'The keystone', era: 'bell', line: 'You brought Wat Mason his keystone.', eff: [E('bell', 'town', 34, 11, 'The bridge is finished by dinner time.'), E('mill', 'town', 34, 11, 'Osselby has a bridge. It does not need a ferry quite so much.'), E('quiet', 'town', 34, 11, 'One arch still stands, over nothing.')] },
  { id: 'bell', name: 'Great Maud', era: 'bell', line: 'You let the Ringer put down the rope.', eff: [E('bell', 'hill', 26, 16, 'The tower is empty, and the valley sleeps in.'), E('mill', 'town', 19, 19, 'With no bell to drive the shifts, Great Maud holds geraniums.')] },
  { id: 'day', name: 'The long afternoon', era: 'reed', line: 'You broke the Ninth Stone, and let the evening come.', eff: [E('reed', 'hill', 23, 13, 'The stones have gone dark. The day goes on.'), E('bell', 'town', 28, 18, 'People leave reed boats at the landing. Nobody remembers who for.'), E('mill', 'town', 24, 17, 'Reed Boat Day, and bunting for it.'), E('quiet', 'town', 28, 18, 'Stone boats, under the ash.')] },
  { id: 'tree', name: 'Ibb’s tree', era: 'reed', line: 'You planted a tree in the glade.', eff: [E('bell', 'wood', 24, 17, ''), E('mill', 'wood', 24, 17, ''), E('quiet', 'wood', 24, 17, '')] },
  { id: 'post', name: 'A letter to nobody', era: 'mill', line: 'You posted a letter to a counter three hundred years off.', eff: [E('quiet', 'post', 7, 6, 'There is a light on. There is a kettle on.')] },
  { id: 'drain', name: 'The Long Drain', era: 'bell', line: 'You had the Long Drain dug across Eelmarsh.', eff: [E('bell', 'fen', 24, 17, 'The fen has a way out, and barley.'), E('mill', 'fen', 26, 17, 'Barges to the sea, and dry feet.'), E('quiet', 'fen', 24, 17, 'A long straight line in the dust, waiting for water.')] },
  { id: 'dam', name: 'The Iron Weir', era: 'mill', line: 'You broke the Iron Weir, and gave the river back.', eff: [E('mill', 'gorge', 22, 17, 'The river comes home.'), E('quiet', 'town', 30, 18, 'It rains. Then it stops raining. Then there is grass.'), E('quiet', 'hill', 24, 19, 'People are walking up the valley, with carts.')] },
  { id: 'fever', name: 'Willow tonic', era: 'bell', small: true, line: 'You brought willow tonic to a town with the fever.', eff: [E('bell', 'town', 10, 27, 'Everybody who was going to die that winter, didn’t.'), E('mill', 'town', 9, 28, 'Another street. A forge on the corner: Brazier and Daughters.'), E('quiet', 'town', 11, 29, 'The forge is the best-built thing left standing.')] },
  { id: 'charter', name: 'The Oak Meeting', era: 'mill', small: true, line: 'You gave the hands somewhere to meet.', eff: [E('mill', 'town', 22, 16, 'Ten hours, and no children under twelve. They put up a statue.'), E('quiet', 'town', 22, 16, 'The statue has lasted. It would.')] },
  { id: 'orchard', name: 'Apple pips', era: 'quiet', small: true, line: 'You gave the first people back something to plant.', eff: [E('quiet', 'town', 25, 28, 'Four small trees, and somebody to water them.')] },
  { id: 'heron', name: 'Tam’s bird', era: 'reed', small: true, line: 'You let a heron out of a net without breaking the net.', eff: [E('bell', 'hill', 13, 13, 'Herons on the abbey roof. The brothers call it luck.'), E('mill', 'town', 22, 16, 'The town keeps a heron where another town would keep a lord.'), E('quiet', 'town', 30, 23, 'One heron, standing in the ash as if there were a river.')] },
  { id: 'book', name: 'Ibb’s song', era: 'bell', small: true, line: 'You had the song written down.', eff: [E('bell', 'nave', 9, 8, 'One page of the big book has no saints in it at all.'), E('mill', 'town', 19, 20, 'Every child in Osselby knows it. They skip to it.')] },
  { id: 'lamps', name: 'Juno’s lamps', era: 'mill', small: true, line: 'You gave Juno a lamp glass that had not been invented yet.', eff: [E('mill', 'town', 14, 20, 'White light, all night, from the river.'), E('quiet', 'town', 14, 20, 'Three hundred years on, they come on at dusk. There is nobody there. They come on.')] },
  { id: 'cat', name: 'Tibb’s cat', era: 'bell', small: true, line: 'You talked a cat down off a mountain.', eff: [E('bell', 'town', 13, 13, 'She has a bowl, and a windowsill, and opinions.'), E('mill', 'town', 21, 14, 'Every cat in Osselby has the same torn ear. They are all very sure of themselves.'), E('quiet', 'town', 16, 13, 'A saucer outside the post office, put out fresh.')] },
  { id: 'read', name: 'A is for abbot', era: 'mill', small: true, line: 'You brought Kit the alphabet, from the man who drew it.', eff: [E('mill', 'town', 8, 18, 'Kit learned. Then Kit taught the street.'), E('quiet', 'town', 8, 18, 'Somebody kept a diary, in chalk, on the last dry wall.')] },
  { id: 'pike', name: 'A small golden pike', era: 'reed', small: true, line: 'You put a very small fish back.', eff: [E('bell', 'town', 27, 13, 'There is an inn named after him. He is four feet long.'), E('mill', 'town', 24, 13, 'There is a society named after him. He is five feet long, and nobody has ever landed him.'), E('quiet', 'town', 33, 21, 'He waited for the river as long as he could.')] },
  { id: 'cord', name: 'A knotted cord', era: 'reed', small: true, line: 'You carried a letter home, two thousand years up the river.', eff: [E('reed', 'town', 25, 19, 'Oda tied an answer. Then everybody wanted to tie one.'), E('sea', 'town', 27, 19, 'All along the harbour wall, cords. People come down to read them. Some of them are new.')] },
];
export const TREES: Record<string, { name: string; bell: string; mill: string; quiet: string; use: string }> = {
  oak: { name: 'An oak', bell: 'The brothers will not let it be cut.', mill: 'A great oak, and its daughter outside the mill gate.', quiet: 'Bare, and vast, and not dead.', use: 'Oak. Good for standing under.' },
  willow: { name: 'A willow', bell: 'Its roots hold the bank. They peel its bark for headaches.', mill: 'Mrs Pym boils the bark for her Willow Tonic.', quiet: 'It has found water. Nobody else has.', use: 'Willow. Good for fevers.' },
  apple: { name: 'An apple tree', bell: 'The brothers are making cider, and are a good deal nicer.', mill: 'Osselby Reds. There is a stall in the square.', quiet: 'Bare branches, and pips in the cold ground.', use: 'Apple. Good for everybody, in small ways.' },
};
export const deed = (id: string) => DEEDS.find((d) => d.id === id)!;
export const done = (f: Flags) => DEEDS.filter((d) => f[d.id]);
export const effText = (d: Deed, e: Effect, f: Flags) => (d.id === 'tree' ? (TREES[String(f.tree)]?.[e.era as 'bell'] ?? '') : d.id === 'pike' && e.era === 'quiet' && f.dam ? 'He is still going. He is as long as the ferry.' : e.t);
/** The letters that never arrived, in the order Ambrose has them. */
export const POST = ['fever', 'charter', 'orchard', 'heron', 'book', 'lamps', 'cat', 'read', 'cord'] as const;
export const delivered = (f: Flags) => POST.filter((k) => f[k]).length;

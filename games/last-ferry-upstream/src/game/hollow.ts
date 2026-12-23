// The hollow under the boulder. Put something in; go downstream; take out what has become of it.
import type { EraId } from '../world/map';
import type { Flags } from '../world/places';
import { GEAR, ITEMS } from './rules';

/** The ages in the order the river has them, so that how far apart two are is how long a thing has waited. */
export const ORDER: EraId[] = ['reed', 'bell', 'mill', 'quiet', 'sea'];
const YEARS: Record<EraId, number> = { reed: -2000, bell: -800, mill: 0, quiet: 300, sea: 1000 };
/** What each thing turns into after one age, two, and three or more. `soup` is a fight. */
export const KEEPS: Record<string, [string, string, string]> = {
  bread: ['biscuit', 'brick', 'c-loaf'], pie: ['oldpie', 'wrongpie', 'c-eel'], apple: ['cider', 'oldcider', 'reserve'], mint: ['bigmint', 'mintrock', 'c-mint'],
  broth: ['aspic', 'potthing', 'soup'], salts: ['strongsalts', 'fiercesalts', 'c-salt'], tonic: ['bitters', 'oldbitters', 'oldbitters'], fish: ['brick', 'wrongpie', 'potthing'],
};
export const RESULTS = [...new Set(Object.entries(KEEPS).filter(([k]) => k !== 'fish').flatMap(([, v]) => v))];
export interface Kept { item: string; from: EraId; steps: number; years: number }
export function kept(f: Flags, now: EraId): Kept | null {
  if (typeof f.hol !== 'string' || !f.hol) return null; const [item, from] = f.hol.split('@') as [string, EraId];
  return { item, from, steps: ORDER.indexOf(now) - ORDER.indexOf(from), years: YEARS[now] - YEARS[from] };
}
/** What comes out after so many ages. Nobody needs two of the same keepsake, so the second time you get the last useful thing instead. */
export function becomes(item: string, steps: number, have: string[]): string {
  if (steps <= 0) return item; const k = KEEPS[item]!, r = k[Math.min(3, steps) - 1]!; const lucky = r === 'soup' ? 'c-ladle' : r; return GEAR[lucky] && have.includes(lucky) ? k[1] : r;
}
export const keepName = (id: string) => (id === 'soup' ? 'The soup' : GEAR[id]?.name ?? ITEMS[id]!.name);
const SAID: Record<string, string> = {
  biscuit: 'The bread has dried to a biscuit you could shoe a horse with. It smells all right.', brick: 'It rings when you knock on it. You would not eat it. You would throw it.', 'c-loaf': 'It is still, just, a loaf. There is something almost holy about it. It fits in a pocket.',
  oldpie: 'The crust has gone to leather and the leather has kept the eel. It is the best thing you have ever smelt.', wrongpie: 'It has been a pie for a very long time and it is tired of it. Something inside moves over.', 'c-eel': 'There is a little stone box round it. There is a candle stub, and a label: SAINT EEL. Somebody found your pie and was moved.',
  cider: 'It has gone soft, and then it has gone further. Somebody, not you, has kindly put it in a bottle.', oldcider: 'A jug, sealed with wax. You did not leave a jug. People have been looking after it.', reserve: 'Eleven jugs, in straw, with a ledger. It seems there has been a society.',
  bigmint: 'They have all melted together, and are now one peppermint.', mintrock: 'One peppermint, the size of a fist, and as hard as the boulder.', 'c-mint': 'It has worn down to one small clear bead. It is still cold.',
  aspic: 'It has set. It has set very firmly.', potthing: 'The pot is warm. The lid is on, and somebody has put a stone on top of the lid. There is a note: DON’T.', soup: 'The pot is gone. In its place are some footprints. They come back.',
  strongsalts: 'The cork has gone hard. You ease it out from arm’s length.', fiercesalts: 'It has eaten the cork. It has started on the bottle.', 'c-salt': 'All that is left is one crystal, about the size of a tooth. You can hear it.',
  bitters: 'It has gone dark, and thick, and there is a hand-written label on it now: PYM’S.', oldbitters: 'It pours like tar. It smells of every tree there has ever been.',
};
export const keepText = (id: string) => SAID[id] ?? '';
export const ago = (y: number) => `${y.toLocaleString('en-GB')} years`;

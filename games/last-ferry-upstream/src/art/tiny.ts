// Small animals and scraps, drawn by hand, a letter to a pixel.
import { ctxOf, makeCanvas } from './px';

const cache = new Map<string, HTMLCanvasElement>();
/** `rows` is the picture; `pal` says what colour each letter is. Anything not in `pal` is left clear. */
export function tiny(key: string, rows: readonly string[], pal: Record<string, string>, flip = false): HTMLCanvasElement {
  const k = `${key}${flip ? '<' : ''}`; let c = cache.get(k); if (c) return c;
  const w = Math.max(...rows.map((r) => r.length)); c = makeCanvas(w, rows.length); const g = ctxOf(c);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const q = pal[r[x]!]; if (q) { g.fillStyle = q; g.fillRect(flip ? w - 1 - x : x, y, 1, 1); } } });
  cache.set(k, c); return c;
}
const BIRD: Record<string, string[]> = {
  stand: ['....ooo..', '...ohhho.', '...oheho.', '..obhhhyy', '.oobbbbo.', 'owwwbbbo.', 'oowwwbo..', '..ookko..', '...k.k...'],
  peck: ['.........', '.oo......', 'owwooo...', 'owwwbboo.', '.owwbbhho', '..obbhheo', '...ookhho', '...k.kyo.', '......y..'],
  up: ['.oo...oo.', '.owo.owo.', '.owwowwo.', '..owwwoo.', '.oobbhhho', 'obbbbhheh', '.oobbbooy', '...ooo...'],
  down: ['.........', '......oo.', '.ooobhhho', 'obbbbhheh', '.owwwbooy', '.owwoo...', '.owo.....', '.oo......'],
};
const BIRDS: Record<string, Record<string, string>> = {
  sparrow: { o: '#2c2030', b: '#c9a27a', h: '#9a6444', e: '#120c18', y: '#e8c070', w: '#7a5440', k: '#5a3a30' },
  robin: { o: '#2c2030', b: '#d2603a', h: '#7a6a58', e: '#120c18', y: '#4a3a30', w: '#6a5a4a', k: '#5a3a30' },
  pigeon: { o: '#262238', b: '#8a92a8', h: '#5f7a86', e: '#e07a3c', y: '#c9b8b0', w: '#6a7288', k: '#b05a5a' },
  gull: { o: '#3a4258', b: '#f0f2f4', h: '#ffffff', e: '#1c1a28', y: '#f0a83c', w: '#aab6c4', k: '#e09040' },
};
export const bird = (kind: string, pose: string, flip: boolean) => tiny(`bird-${kind}-${pose}`, BIRD[pose]!, BIRDS[kind] ?? BIRDS.sparrow!, flip);
const DUCK = [['...oooo.......', '..ogggo.......', '..ogeggo......', 'yyygggo.......', '.yyowwo....oo.', '...obbbooooobo', '..obbbdddbbbbo', '..obbdddddbbo.', '...obbbbbbbo..', '....ooooooo...'], ['..............', '...oooo.......', '..ogggo.......', '..ogeggo...oo.', 'yyygggo...obbo', '.yyowwoooobbbo', '..obbbdddbbbo.', '..obbdddddbbo.', '...obbbbbbbo..', '....ooooooo...']];
export const duck = (f: number, hen: boolean, flip: boolean) => tiny(`duck${f}${hen}`, DUCK[f]!, hen ? { o: '#33241f', g: '#9a7450', e: '#120c18', y: '#d9a040', w: '#9a7450', b: '#8a6444', d: '#6a4a34' } : { o: '#26222e', g: '#2f7a6a', e: '#120c18', y: '#e8c04a', w: '#f0ece0', b: '#b8b0a8', d: '#8a8088' }, !flip);
const FLY = [['a.a', 'aka', '.k.', 'a.a'], ['.a.', '.k.', '.k.', '.a.']];
export const butterfly = (f: number, c: string) => tiny(`fly${f}${c}`, FLY[f]!, { a: c, k: '#2c2030' });
const CAT: Record<string, string[]> = {
  sit: ['..o....o.......', '..oo..oo.......', '..oaooao.......', '..oaaaaao......', '..oeaaeao......', '..oawwaao......', '...oaaao....oo.', '...oaabaoo.oaao', '..oaaabaaao.oao', '..oawaabaaaooao', '..oawaaabaaaao.', '..oaoaaaaaaao..', '..owowwooooo...'],
  loaf: ['...............', '...............', '...............', '..o....o.......', '..oo..oo.......', '..oaooaoooo....', '..oaaaaababao..', '..oeaaeaababao.', '..oawwaaababaoo', '..ooaaaaaaaaaao', '...owwaaaaaaaao', '....ooooooooooo'],
  walk0: ['...............', '..o....o....oo.', '..oo..oo...oao.', '..oaooao...oao.', '..oaaaaao...oao', '..oeaaeaooooao.', '..oawwaaababao.', '...ooaaababaao.', '....oaaaaaaaao.', '....oaooooaoao.', '...oao...oaoao.', '...ow.....owow.'],
  walk1: ['...............', '..o....o..oo...', '..oo..oo.oao...', '..oaooao..oao..', '..oaaaaao..oao.', '..oeaaeaoooao..', '..oawwaaababao.', '...ooaaababaao.', '....oaaaaaaaao.', '.....oaooaoao..', '.....oaooaoao..', '.....owoowow...'],
};
const COATS: Record<string, Record<string, string>> = { ginger: { o: '#3a2028', a: '#e0924a', b: '#b8642e', e: '#2c4a2c', w: '#f4e8d4' }, black: { o: '#120e1a', a: '#3a344a', b: '#282238', e: '#d8d060', w: '#d8d4dc' }, grey: { o: '#262432', a: '#8f93a4', b: '#666a7e', e: '#4a7a3a', w: '#e8e8ee' }, patch: { o: '#33262a', a: '#efe6d8', b: '#c9803e', e: '#3a5a7a', w: '#ffffff' } };
export const cat = (coat: string, pose: string, flip: boolean) => tiny(`cat-${coat}-${pose}`, CAT[pose]!, COATS[coat]!, flip);
export const coats = Object.keys(COATS);
/** A soft round puff, for smoke, dust and spray. */
export function puff(r: number, col: string): HTMLCanvasElement {
  const k = `puff${r}${col}`; let c = cache.get(k); if (c) return c;
  c = makeCanvas(r * 2 + 1, r * 2 + 1); const g = ctxOf(c); g.fillStyle = col;
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y) / (r + 0.3); if (d < 0.72 || (d < 1 && (x + y) & 1)) g.fillRect(x + r, y + r, 1, 1); }
  cache.set(k, c); return c;
}
const DRIFT: Record<string, [string[], Record<string, string>]> = {
  cider: [['...ooooooo...', '..obbbbbbbo..', '.obwbbbbbwbo.', 'okkkkkkkkkkko', 'obbbbbbbbbbbo', 'obbbdddddbbbo', 'obbbbbbbbbbbo', 'okkkkkkkkkkko', '.obwbbbbbwbo.', '..obbbbbbbo..', '...ooooooo...'], { o: '#2a1a1c', b: '#b0703a', w: '#d89a5a', k: '#6a7288', d: '#7a4428' }],
  lantern: [['....ooo....', '...o...o...', '..ooooooo..', '..oyyyyyo..', '..oywwwyo..', '..oywwwyo..', '..oywwwyo..', '..oyyyyyo..', '..ooooooo..', '...ooooo...'], { o: '#2a1a1c', y: '#ffb24a', w: '#fff2b8' }],
  bottle: [['.........oo.', '........occo', '.......oggo.', '..ooooogggo.', '.oggwwgggo..', 'oggwwwwggo..', 'oggwrwwggo..', '.oggwwggo...', '..oooooo....'], { o: '#16302e', c: '#c98a5a', g: '#5fae8c', w: '#f2e8d2', r: '#b8383c' }],
  weed: [['..o....o....', '.ogo..ogo.o.', '.oggo.ogoogo', '..oggoggoggo', 'o..ogggggoo.', 'gooogggggo..', '.oggggggggo.', '..ooggoggggo', '...oggooooo.', '....oo......'], { o: '#14281e', g: '#4f8f4a' }],
  log: [['..............', '..oooooooooo..', '.obbdbbbdbwwo.', 'obbbbbbbbwddwo', 'obdbbbdbbwdwwo', 'obbbbbbbbwddwo', '.obbdbbbbbwwo.', '..oooooooooo..'], { o: '#241616', b: '#7a5038', d: '#54362a', w: '#d8b07a' }],
};
export const driftPic = (id: string) => tiny(`drift-${id}`, DRIFT[id]![0], DRIFT[id]![1]);

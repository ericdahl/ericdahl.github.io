import { STATUS } from '../data/statuses';
import type { Element, Item, StatusId } from '../sim/types';
import type { Ctx } from '../render/canvas';

type D = (g: Ctx) => void;
const path = (g: Ctx, p: number[][], close = true) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
const fill = (c: string, p: number[][]): D => (g) => { path(g, p); g.fillStyle = c; g.fill(); g.stroke(); };
const circ = (g: Ctx, x: number, y: number, r: number, c?: string) => { g.beginPath(); g.arc(x, y, r, 0, 7); if (c) { g.fillStyle = c; g.fill(); } g.stroke(); };

/** Small pictures drawn in a box from -10 to 10. */
const I: Record<string, D> = {
  sword: (g) => { fill('#dfe4ee', [[7, -9], [9, -7], [-1, 4], [-4, 1]])(g); fill('#d9a441', [[-7, 0], [-5, -2], [2, 5], [0, 7]])(g); fill('#7a5236', [[-4, 4], [-8, 8], [-9, 6], [-6, 2]])(g); },
  great: (g) => { fill('#dfe4ee', [[6, -10], [10, -6], [-1, 5], [-5, 1]])(g); fill('#d9a441', [[-9, 0], [-6, -3], [3, 6], [0, 9]])(g); },
  knife: (g) => { fill('#dfe4ee', [[8, -8], [2, 3], [-3, -2]])(g); fill('#7a5236', [[-1, 0], [1, 2], [-6, 8], [-8, 6]])(g); },
  axe: (g) => { fill('#7a5236', [[-7, 9], [-9, 7], [5, -8], [7, -6]])(g); fill('#c9cfdb', [[0, -8], [8, -9], [9, 2], [3, 0]])(g); },
  spear: (g) => { fill('#7a5236', [[-9, 9], [-8, 7], [5, -5], [6, -4]])(g); fill('#dfe4ee', [[9, -9], [7, -1], [1, -7]])(g); },
  bow: (g) => { g.lineWidth = 3.4; g.beginPath(); g.arc(-3, 0, 9, -1.3, 1.3); g.stroke(); g.lineWidth = 2; g.strokeStyle = '#c98a4a'; g.stroke(); g.strokeStyle = '#efe8d8'; g.lineWidth = 0.9; path(g, [[-0.6, -8.6], [-0.6, 8.6]], false); g.stroke(); path(g, [[-9, 0], [8, 0]], false); g.stroke(); },
  crossbow: (g) => { fill('#7a5236', [[-1.6, -6], [1.6, -6], [1.6, 9], [-1.6, 9]])(g); fill('#c9cfdb', [[-9, -3], [0, -8], [9, -3], [8, -1], [0, -5], [-8, -1]])(g); },
  staff: (g) => { fill('#8a6038', [[-6, 9], [-8, 8], [2, -4], [4, -3]])(g); circ(g, 4.5, -5.5, 4, '#ffd27a'); },
  rod: (g) => { fill('#6d4b6a', [[-7, 9], [-9, 7], [1, -2], [3, 0]])(g); fill('#bfe6ff', [[5, -9], [9, -5], [5, -0.6], [1, -5]])(g); },
  fist: (g) => { fill('#e4c8a4', [[-7, -3], [-5, -6], [6, -6], [8, -2], [7, 5], [-4, 7], [-8, 3]])(g); for (const x of [-2, 1.6, 5]) { path(g, [[x, -6], [x, -0.5]], false); g.stroke(); } },
  shield: (g) => { fill('#5a78a8', [[0, -9], [8, -6], [7, 3], [0, 9], [-7, 3], [-8, -6]])(g); fill('#d9a441', [[0, -5], [3.4, -1], [0, 5], [-3.4, -1]])(g); },
  head: (g) => { fill('#a9b0bd', [[-8, 5], [-7, -4], [0, -9], [7, -4], [8, 5], [3, 5], [2, -1], [-2, -1], [-3, 5]])(g); },
  body: (g) => fill('#8a6a4a', [[-4, -8], [4, -8], [9, -4], [7, 0], [5, -1], [5, 9], [-5, 9], [-5, -1], [-7, 0], [-9, -4]])(g),
  acc: (g) => { circ(g, 0, 2, 6); g.lineWidth = 2.4; g.strokeStyle = '#d9a441'; g.stroke(); g.lineWidth = 1.2; g.strokeStyle = '#17121c'; fill('#8fd0ff', [[0, -9], [4, -5], [0, -1], [-4, -5]])(g); },
  use: (g) => { fill('#8fdc9a', [[-3, -3], [3, -3], [7, 5], [5, 9], [-5, 9], [-7, 5]])(g); fill('#c9a06a', [[-3, -8], [3, -8], [3, -3], [-3, -3]])(g); },
  fire: (g) => { fill('#f0803c', [[0, -10], [6, -2], [6, 5], [0, 9], [-6, 5], [-7, 0], [-3, -2]])(g); fill('#ffd45a', [[0, -1], [3, 4], [0, 8], [-3, 4]])(g); },
  frost: (g) => { g.lineWidth = 3.4; const s = () => { for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; path(g, [[Math.cos(a) * 9, Math.sin(a) * 9], [-Math.cos(a) * 9, -Math.sin(a) * 9]], false); g.stroke(); } }; s(); g.lineWidth = 1.7; g.strokeStyle = '#bfe8ff'; s(); },
  storm: (g) => fill('#ffe05a', [[2, -10], [-6, 1], [-1, 1], [-3, 10], [6, -2], [1, -2], [5, -10]])(g),
  stone: (g) => fill('#a39a90', [[-8, 6], [-6, -3], [-1, -7], [6, -4], [9, 4], [5, 8], [-4, 8]])(g),
  light: (g) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; fill('#ffe9a8', [[Math.cos(a - 0.2) * 4, Math.sin(a - 0.2) * 4], [Math.cos(a) * 10, Math.sin(a) * 10], [Math.cos(a + 0.2) * 4, Math.sin(a + 0.2) * 4]])(g); } circ(g, 0, 0, 4, '#fff6d8'); },
  dark: (g) => { circ(g, 0, 0, 8, '#5a3478'); circ(g, 3, -2, 6, '#241433'); },
  marks: (g) => { circ(g, 0, 0, 8, '#e8b04a'); circ(g, 0, 0, 5.4, '#f3cc7a'); path(g, [[-3, 3], [3, -3]], false); g.stroke(); },
  heart: (g) => { g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(-13, -1, -7, -10, 0, -4); g.bezierCurveTo(7, -10, 13, -1, 0, 8); g.fillStyle = '#e0605a'; g.fill(); g.stroke(); },
  clock: (g) => { circ(g, 0, 0, 8.4, '#f3ead2'); path(g, [[0, 0], [0, -5]], false); g.stroke(); path(g, [[0, 0], [4, 2]], false); g.stroke(); },
  eye: (g) => { g.beginPath(); g.moveTo(-9, 0); g.quadraticCurveTo(0, -9, 9, 0); g.quadraticCurveTo(0, 9, -9, 0); g.fillStyle = '#f3ead2'; g.fill(); g.stroke(); circ(g, 0, 0, 3.2, '#3a2c46'); },
  move: (g) => fill('#8a5c3a', [[-5, -9], [1, -9], [1, 2], [8, 5], [8, 9], [-5, 9]])(g),
  wait: (g) => fill('#b9c4d6', [[-6, -9], [6, -9], [6, -7], [1, 0], [6, 7], [6, 9], [-6, 9], [-6, 7], [-1, 0], [-6, -7]])(g),
  book: (g) => { fill('#8e3a3a', [[-8, -7], [0, -5], [8, -7], [8, 7], [0, 9], [-8, 7]])(g); path(g, [[0, -5], [0, 9]], false); g.stroke(); },
  star: (g) => { const p: number[][] = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 - 1.57, r = i % 2 ? 4 : 9.5; p.push([Math.cos(a) * r, Math.sin(a) * r]); } fill('#f0c56a', p)(g); },
  skull: (g) => { circ(g, 0, -1.6, 7, '#e8e0cc'); fill('#e8e0cc', [[-4, 3], [4, 3], [3.4, 9], [-3.4, 9]])(g); g.fillStyle = '#17121c'; g.fillRect(-4.4, -3, 3.2, 3.6); g.fillRect(1.2, -3, 3.2, 3.6); },
  song: (g) => { circ(g, -4, 6, 3, '#f0c56a'); circ(g, 5, 4, 3, '#f0c56a'); g.lineWidth = 1.8; path(g, [[-1.6, 6], [-1.6, -7], [7.6, -9], [7.6, 4]], false); g.stroke(); },
  turnL: (g) => { g.lineWidth = 2.6; g.strokeStyle = '#f0c56a'; g.beginPath(); g.arc(0, 1, 6.5, -0.4, 3.6); g.stroke(); path(g, [[9.4, -1.5], [6, -5.5], [2.4, -0.6]]); g.fillStyle = '#f0c56a'; g.fill(); },
  turnR: (g) => { g.save(); g.scale(-1, 1); I.turnL(g); g.restore(); },
  gear: (g) => { g.lineWidth = 2; g.strokeStyle = '#f0c56a'; for (let i = 0; i < 3; i++) { path(g, [[-7, -5 + i * 5], [7, -5 + i * 5]], false); g.stroke(); } },
  person: (g) => { circ(g, 0, -4.4, 3.8, '#f0c56a'); g.beginPath(); g.arc(0, 9, 7.4, 3.14, 6.283); g.closePath(); g.fillStyle = '#f0c56a'; g.fill(); g.stroke(); },
  tent: (g) => { fill('#7a92c0', [[0, -8], [10, 8], [-10, 8]])(g); fill('#241c2a', [[0, -1], [3.4, 8], [-3.4, 8]])(g); },
  flag: (g) => { fill('#c8504a', [[-5, -9], [8, -6], [-5, -1]])(g); g.lineWidth = 2; path(g, [[-6, -10], [-6, 10]], false); g.stroke(); },
};

export function icon(g: Ctx, id: string, x: number, y: number, s: number): void {
  const d = I[id];
  if (!d) return;
  g.save(); g.translate(x, y); g.scale(s / 10, s / 10);
  g.lineWidth = 1.3; g.strokeStyle = '#17121c'; g.lineJoin = 'round'; g.lineCap = 'round';
  d(g); g.restore();
}
export const iconOf = (i: Item) => (i.slot === 'weapon' ? (i.kind as string) : i.slot === 'off' ? 'shield' : i.slot);
export const elementIcon = (e?: Element) => e;

const GLYPH: Partial<Record<StatusId, string>> = { haste: '»', slow: '«', stop: '■', sleep: 'z', poison: '☠', burn: '♨', bleed: '✚', blind: '◉', silence: '…', root: '⚓', daze: '✶', regen: '♥', guard: '⛨', ward: '✦', veil: '◌', rise: '↑', doom: '†', fury: '!', charm: '♡', taunt: '⚑', exposed: '▽' };
const SHORT: Record<StatusId, string> = { haste: 'Ha', slow: 'Sl', stop: 'St', sleep: 'Zz', poison: 'Po', burn: 'Bu', bleed: 'Bl', blind: 'Bd', silence: 'Si', root: 'Ro', daze: 'Dz', regen: 'Re', guard: 'Gu', ward: 'Wa', veil: 'Ve', rise: '2W', doom: 'Do', fury: 'Fu', charm: 'Ch', taunt: 'Ta', exposed: 'Ex' };
void GLYPH;
/** A round token for a status: warm rim for a blessing, cold for an ailment. */
export function statusChip(g: Ctx, id: StatusId, x: number, y: number, r: number, left?: number): void {
  const s = STATUS[id];
  g.save();
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = s.color; g.fill(); g.lineWidth = r * 0.2; g.strokeStyle = s.good ? '#fff0c0' : '#2a1420'; g.stroke();
  g.fillStyle = '#1b1220'; g.font = `800 ${r * 1.08}px "Alegreya Sans", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SHORT[id], x, y + r * 0.08);
  if (left !== undefined && left < 90) { g.beginPath(); g.arc(x + r * 0.75, y + r * 0.75, r * 0.52, 0, 7); g.fillStyle = '#12152a'; g.fill(); g.fillStyle = '#fff'; g.font = `700 ${r * 0.85}px "Alegreya Sans", sans-serif`; g.fillText(String(left), x + r * 0.75, y + r * 0.8); }
  g.restore();
}

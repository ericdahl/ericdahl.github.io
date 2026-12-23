import type { Dir } from '../../sim/types';
import type { Mood } from '../../ui/portraits';

export type Beat =
  | { t: 'say'; who: string; mood: Mood; text: string }
  | { t: 'tell'; text: string }
  | { t: 'map'; id: string; sky?: string; f?: string }
  | { t: 'put'; who: string; x: number; y: number; dir: Dir; job?: string; as?: string }
  | { t: 'walk'; who: string; path: [number, number][]; bg: boolean }
  | { t: 'face'; who: string; dir?: Dir; at?: string }
  | { t: 'anim'; who: string; anim: string; hold: boolean }
  | { t: 'gone'; who: string }
  | { t: 'fall'; who: string }
  | { t: 'look'; x: number; y: number; zoom?: number }
  | { t: 'wait'; s: number }
  | { t: 'music'; id: string }
  | { t: 'sfx'; id: string }
  | { t: 'fx'; id: string; x: number; y: number; fx?: number; fy?: number }
  | { t: 'shake'; n: number }
  | { t: 'flash' }
  | { t: 'turn'; n: number }
  | { t: 'dark'; on: boolean }
  | { t: 'choice'; key: string; opts: string[]; ask?: string }
  | { t: 'if'; key: string; is: number[]; not: boolean }
  | { t: 'else' }
  | { t: 'end' }
  | Deed;

/** A lasting change to the company, made in the middle of a scene. */
export type Deed =
  | { t: 'marks'; n: number }
  | { t: 'item'; id: string; n: number }
  | { t: 'join'; id: string }
  | { t: 'bond'; a: string; b: string }
  | { t: 'nerve'; who: string; n: number }
  | { t: 'kindle'; who: string; n: number }
  | { t: 'learn'; who: string; id: string };

/** What has been decided so far, by name. Anything never asked counts as the first answer. */
export type Flags = Record<string, number>;
export type Cond = Record<string, number | number[]>;
export const holds = (f: Flags, c?: Cond): boolean => !c || Object.entries(c).every(([k, v]) => (Array.isArray(v) ? v : [v]).includes(f[k] ?? 0));

/** The beats that apply, asking about each condition only when it is reached, so a scene can answer itself. */
export function* flow(beats: Beat[], flags: Flags): Generator<Beat> {
  const stack: boolean[] = [];
  for (const b of beats) {
    if (b.t === 'if') { stack.push(stack.every(Boolean) && b.is.includes(flags[b.key] ?? 0) !== b.not); continue; }
    if (b.t === 'else') { const was = stack.pop(); stack.push(stack.every(Boolean) && was === false); continue; }
    if (b.t === 'end') { stack.pop(); continue; }
    if (stack.every(Boolean)) yield b;
  }
}

const DIRS: Record<string, Dir> = { s: 0, w: 1, n: 2, e: 3 };
const xy = (s: string): [number, number] => { const [x, y] = s.split(',').map(Number); if (Number.isNaN(x) || Number.isNaN(y)) throw new Error(`Not a tile: ${s}`); return [x, y]; };

/**
 * Scenes are written as plain lines:
 *   name/mood: words      someone speaks (mood is optional)
 *   > words               the narrator
 *   @command ...          staging; see the switch below
 *   @if key=1,2 ... @else ... @end     only for some of the choices already made
 *   @choice key? The question | First: more about it | Second
 */
export function parse(src: string): Beat[] {
  const out: Beat[] = [];
  for (const raw of src.split('\n')) {
    const l = raw.trim();
    if (!l || l.startsWith('#')) continue;
    if (l.startsWith('>')) { out.push({ t: 'tell', text: l.slice(1).trim() }); continue; }
    if (!l.startsWith('@')) {
      const m = /^([a-z][a-z0-9]*)(?:\/(\w+))?:\s*(.+)$/.exec(l);
      if (!m) throw new Error(`Cannot read the line: ${l}`);
      out.push({ t: 'say', who: m[1], mood: (m[2] ?? 'calm') as Mood, text: m[3] });
      continue;
    }
    const [cmd, ...a] = l.slice(1).split(/\s+/);
    switch (cmd) {
      case 'map': out.push({ t: 'map', id: a[0], sky: a[1] === '-' ? undefined : a[1], f: a[2] }); break;
      case 'put': out.push({ t: 'put', who: a[0], x: xy(a[1])[0], y: xy(a[1])[1], dir: DIRS[a[2] ?? 's'], job: a[3] }); break;
      case 'walk': case 'walk&': out.push({ t: 'walk', who: a[0], path: a.slice(1).map(xy), bg: cmd === 'walk&' }); break;
      case 'face': out.push(a[1] in DIRS ? { t: 'face', who: a[0], dir: DIRS[a[1]] } : { t: 'face', who: a[0], at: a[1] }); break;
      case 'anim': case 'hold': out.push({ t: 'anim', who: a[0], anim: a[1], hold: cmd === 'hold' }); break;
      case 'gone': out.push({ t: 'gone', who: a[0] }); break;
      case 'fall': out.push({ t: 'fall', who: a[0] }); break;
      case 'look': out.push({ t: 'look', x: xy(a[0])[0], y: xy(a[0])[1], zoom: a[1] ? +a[1] : undefined }); break;
      case 'wait': out.push({ t: 'wait', s: +a[0] }); break;
      case 'music': out.push({ t: 'music', id: a[0] }); break;
      case 'sfx': out.push({ t: 'sfx', id: a[0] }); break;
      case 'fx': { const p = xy(a[1]), q = a[2] ? xy(a[2]) : undefined; out.push({ t: 'fx', id: a[0], x: p[0], y: p[1], fx: q?.[0], fy: q?.[1] }); break; }
      case 'shake': out.push({ t: 'shake', n: +(a[0] ?? 1) }); break;
      case 'flash': out.push({ t: 'flash' }); break;
      case 'turn': out.push({ t: 'turn', n: +(a[0] ?? 1) }); break;
      case 'dark': out.push({ t: 'dark', on: a[0] !== 'off' }); break;
      case 'choice': { const [head, ...o] = l.slice(8).split('|').map((q) => q.trim()), k = head.indexOf(' '); out.push({ t: 'choice', key: k < 0 ? head : head.slice(0, k), opts: o, ...(k < 0 ? {} : { ask: head.slice(k + 1) }) }); break; }
      case 'if': { const m = /^(\w+)(!?=)([\d,]+)$/.exec(a[0] ?? ''); if (!m) throw new Error(`Cannot read the condition: ${l}`); out.push({ t: 'if', key: m[1], not: m[2] === '!=', is: m[3].split(',').map(Number) }); break; }
      case 'else': out.push({ t: 'else' }); break;
      case 'end': out.push({ t: 'end' }); break;
      case 'marks': out.push({ t: 'marks', n: +a[0] }); break;
      case 'item': out.push({ t: 'item', id: a[0], n: +(a[1] ?? 1) }); break;
      case 'join': out.push({ t: 'join', id: a[0] }); break;
      case 'bond': out.push({ t: 'bond', a: a[0], b: a[1] }); break;
      case 'nerve': case 'kindle': out.push({ t: cmd, who: a[0], n: +a[1] }); break;
      case 'learn': out.push({ t: 'learn', who: a[0], id: a[1] }); break;
      default: throw new Error(`No stage direction @${cmd}`);
    }
  }
  return out;
}

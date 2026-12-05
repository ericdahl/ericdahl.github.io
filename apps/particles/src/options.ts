// URL options: ?renderer=webgl|webgpu, ?count=200000, ?preset=aurora, ?stats

import { PRESETS, type PresetId } from './presets';

export interface Options {
  renderer: 'auto' | 'webgpu' | 'webgl';
  count: number | null; // fixed starting count (still stepped down if slow)
  preset: PresetId | null;
  stats: boolean | null;
}

export function parseOptions(search: string): Options {
  const q = new URLSearchParams(search);
  const r = (q.get('renderer') ?? '').toLowerCase();
  const renderer = r === 'webgl' || r === 'webgl2' ? 'webgl' : r === 'webgpu' ? 'webgpu' : 'auto';
  const c = Number(q.get('count'));
  const count = q.has('count') && Number.isFinite(c) && c >= 1 ? Math.min(Math.round(c), 1 << 22) : null;
  const p = q.get('preset');
  const preset = PRESETS.some((x) => x.id === p) ? (p as PresetId) : null;
  const stats = q.has('stats') ? q.get('stats') !== '0' : null;
  return { renderer, count, preset, stats };
}

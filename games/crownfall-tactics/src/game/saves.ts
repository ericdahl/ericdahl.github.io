import { STORY } from '../data/story';
import type { Store } from './app';
import type { Mid, Save } from './company';

const KEY = (slot: string) => `crownfall.save.${slot}`;
export const SLOTS_ = ['auto', '1', '2', '3'] as const;
export interface Card { slot: string; save: Save; label: string; sub: string; when: number }

export function read(store: Store, slot: string): { save: Save; when: number } | null {
  try {
    const raw = store.get(KEY(slot));
    if (!raw) return null;
    const o = JSON.parse(raw) as { when: number; save: Save };
    if (!o.save || o.save.v !== 1 || !Array.isArray(o.save.chars) || !o.save.chars.length) return null;
    return o;
  } catch { return null; }
}
export function write(store: Store, slot: string, save: Save, mid?: Mid): boolean {
  const s: Save = { ...save }; if (mid) s.mid = mid; else delete s.mid;
  return store.set(KEY(slot), JSON.stringify({ when: Date.now(), save: s }));
}
export const clear = (store: Store, slot: string) => store.del(KEY(slot));
export function cards(store: Store): (Card | null)[] {
  return SLOTS_.map((slot) => {
    const r = read(store, slot);
    if (!r) return null;
    const e = STORY[r.save.won], h = Math.floor(r.save.time / 3600), m = Math.floor((r.save.time % 3600) / 60);
    return { slot, save: r.save, when: r.when, label: r.save.ended !== undefined ? 'Afterwards' : e ? e.title : 'The end', sub: `Level ${r.save.chars[0].level}, ${r.save.chars.length} strong, ${h ? `${h} h ` : ''}${m} min${r.save.mid ? ', mid-battle' : ''}` };
  });
}

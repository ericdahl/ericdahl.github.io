import type { Char, Look } from '../../sim/types';
import { COLORS, type Faction } from '../people';

export interface Person { id: string; name: string; short: string; look: Look; job: string; f: Faction }

const P = (id: string, name: string, f: Faction, job: string, look: Partial<Look>, short?: string): [string, Person] => {
  const c = COLORS[f];
  return [id, { id, name, short: short ?? name.split(' ')[0], f, job, look: { body: 'human', skin: '#e8b890', hair: '#4a2f1f', style: 'short', c1: c.c1, c2: c.c2, c3: c.c3, ...look } }];
};

export const CAST: Readonly<Record<string, Person>> = Object.fromEntries([
  // The company
  P('wren', 'Wren Talloway', 'penny', 'captain', { fem: true, hair: '#b5532a', style: 'tail', skin: '#f0c6a0', eyes: '#4d7a5a', cape: '#274a63' }),
  P('bastian', 'Bastian Orrow', 'penny', 'oldguard', { hair: '#9a9a9e', style: 'bald', beard: 'full', skin: '#b87a4e', age: 'old', scar: true, eyes: '#5b4a2e' }),
  P('pim', 'Pim Sedge', 'penny', 'apothecary', { hair: '#d8a24a', style: 'curly', skin: '#f3cfae', age: 'young', eyes: '#4a6b8a' }),
  P('ilse', 'Ilse Fenn', 'thornwald', 'poacher', { fem: true, hair: '#2a1d18', style: 'braid', skin: '#d69c70', c1: '#5a7050', c2: '#c4a77a', eyes: '#4d6b46' }),
  P('osric', 'Osric Lull', 'vigil', 'apostate', { hair: '#5a4632', style: 'long', beard: 'stubble', skin: '#e8b890', c1: '#8a7f74', c2: '#e2813a', eyes: '#3a2c26' }),
  P('wick', 'Wick', 'vigil', 'lampchild', { fem: true, hair: '#e8dcc0', style: 'bob', skin: '#f6dcc4', c1: '#cfc6b4', c2: '#e2813a', age: 'young', eyes: '#c98a2e' }),
  P('lucan', 'Lucan Morcant', 'morcant', 'blackblade', { hair: '#1d1820', style: 'short', skin: '#f0c6a0', eyes: '#7a2f3e', cape: '#2a2230' }),
  P('sable', 'Sable', 'vigil', 'nightwarden', { fem: true, hair: '#1d1820', style: 'short', skin: '#8c5636', c1: '#2b2a38', c2: '#e6dfcf', eyes: '#c0a040' }),
  P('marrick', 'Captain Marrick', 'penny', 'duelist', { hair: '#8a8a8c', style: 'long', beard: 'moustache', skin: '#e8b890', age: 'old', eyes: '#4a6b8a' }, 'Marrick'),
  P('hob', 'Hob Tanner', 'brigand', 'recruit', { hair: '#4a2f1f', style: 'spiky', beard: 'full', skin: '#d69c70', scar: true }),
  // Rivals and lords
  P('jory', 'Jory Kessel', 'ledger', 'envoy', { hair: '#7a2f1e', style: 'spiky', beard: 'stubble', skin: '#f3cfae', eyes: '#4d6b46', cape: '#7a2e2a' }),
  P('ysolde', 'Duchess Ysolde Vessaly', 'vessaly', 'invoker', { fem: true, hair: '#c99a4a', style: 'long', skin: '#e8b890', eyes: '#4a6b8a' }, 'Ysolde'),
  P('harrod', 'Duke Harrod Thornwald', 'thornwald', 'vanguard', { hair: '#d8d2c4', style: 'short', beard: 'full', skin: '#e8b890', age: 'old', scale: 1.12, cape: '#2c4d2a' }, 'Harrod'),
  P('aldous', 'Ser Aldous Thornwald', 'thornwald', 'vanguard', { hair: '#a8692f', style: 'short', beard: 'moustache', skin: '#f3cfae', cape: '#2c4d2a' }, 'Aldous'),
  P('cassian', 'Lord Cassian Morcant', 'morcant', 'kindler', { hair: '#d8d2c4', style: 'long', skin: '#f0c6a0', age: 'old', eyes: '#ffb050', scale: 1.1, cape: '#2a2230', beard: 'moustache' }, 'Cassian'),
  P('ismene', 'First Keeper Ismene', 'vigil', 'keeper', { body: 'ismene', fem: true, hair: '#e8e0d0', style: 'long', skin: '#f3cfae', c1: '#efe6d2', c2: '#e2813a', age: 'old', eyes: '#a8692f' }, 'Ismene'),
  P('halewyn', 'Inquisitor Halewyn', 'vigil', 'lampwright', { hair: '#2a1d18', style: 'bald', beard: 'moustache', skin: '#f3cfae', eyes: '#7a2f1e', scale: 1.06 }, 'Halewyn'),
  P('dunstan', 'Assayer Dunstan', 'vigil', 'waywarden', { hair: '#7a4a26', style: 'bald', beard: 'full', skin: '#d69c70', scale: 1.14 }, 'Dunstan'),
  P('gatecap', 'Gate Captain Roe', 'vigil', 'lancer', { fem: true, hair: '#c99a4a', style: 'bob', skin: '#b87a4e' }, 'Roe'),
  // Smaller parts
  P('reeve', 'Toll Reeve', 'vessaly', 'recruit', { hair: '#4a2f1f', beard: 'moustache', skin: '#e8b890' }),
  P('brigand', 'Brigand', 'brigand', 'recruit', { hair: '#4a2f1f', style: 'spiky', beard: 'full', skin: '#d69c70', scar: true }),
  P('miller', 'Goody Fennick', 'folk', 'apothecary', { fem: true, hair: '#d8d2c4', style: 'bun', skin: '#f3cfae', age: 'old' }, 'Goody Fennick'),
  P('marshal', 'Vessaly Marshal', 'vessaly', 'vanguard', { fem: true, hair: '#7a4a26', style: 'bun', skin: '#8c5636' }),
  P('prioress', 'Prioress Aude', 'vigil', 'lampwright', { fem: true, hair: '#8a8a8c', style: 'bun', skin: '#d69c70', age: 'old' }, 'Aude'),
  P('baker', 'Tam Cobb', 'folk', 'recruit', { hair: '#c99a4a', style: 'curly', skin: '#f3cfae' }),
  P('ringer', 'Old Nettles', 'folk', 'recruit', { hair: '#d8d2c4', style: 'bald', beard: 'full', skin: '#e8b890', age: 'old' }, 'Nettles'),
  P('girl', 'Dilly Cobb', 'folk', 'recruit', { fem: true, hair: '#c99a4a', style: 'braid', skin: '#f3cfae', age: 'young' }),
  P('vigilant', 'Vigilant', 'vigil', 'lampwright', { hair: '#2a1d18', skin: '#e8b890' }),
  P('voices', 'The Lamp', 'vigil', 'lampchild', { body: 'wisp', c1: '#ffcf6a', c2: '#ff8a3a', c3: '#fff3c8' }, 'The Lamp'),
]);
export const person = (id: string): Person => {
  const p = CAST[id];
  if (!p) throw new Error(`No one called ${id}`);
  return p;
};

/** Named companions as they join. Levels are set to match the company when they do. */
export function companion(id: string, level: number): Char {
  const p = person(id);
  const kit: Record<string, Partial<Char>> = {
    wren: { known: ['rally', 'penny'], nerve: 70, kindle: 55, seed: [6, 2, 0.3, 0.2], eq: { weapon: 'sword1', off: 'shield1', head: 'cap1', body: 'jack1' } },
    marrick: { known: ['vein', 'crescent', 'mercy'], nerve: 76, kindle: 40, seed: [12, 0, 0.6, 0], eq: { weapon: 'sword2', off: 'sword1', head: 'cap2', body: 'jack2' }, reaction: 'catch' },
    bastian: { known: ['shieldslam', 'behind'], nerve: 74, kindle: 38, seed: [10, -2, 0.4, -0.4], eq: { weapon: 'sword1', off: 'shield1', head: 'helm1', body: 'mail1' } },
    pim: { known: ['salve', 'salts'], nerve: 48, kindle: 62, seed: [-2, 3, -0.2, 0.4], eq: { weapon: 'knife1', head: 'hood1', body: 'jack1' }, base: undefined },
    ilse: { known: ['snare', 'skin'], nerve: 62, kindle: 44, seed: [0, 0, 0.4, 0], eq: { weapon: 'bow1', head: 'cap1', body: 'jack1' } },
    osric: { known: ['snuff', 'grace', 'carry', 'mend', 'relight'], second: 'lampwright', nerve: 52, kindle: 72, seed: [2, 6, 0, 0.5], eq: { weapon: 'staff2', head: 'hood1', body: 'robe1' } },
    wick: { known: ['wisp', 'borrow', 'hushnow'], nerve: 58, kindle: 84, seed: [-6, 10, -0.4, 1], eq: { weapon: 'rod1', head: 'hood2', body: 'robe2' } },
    lucan: { known: ['ember', 'courtesy', 'due'], nerve: 66, kindle: 58, seed: [6, 4, 0.7, 0.4], eq: { weapon: 'sword2', off: 'shield2', head: 'helm2', body: 'mail2' } },
    sable: { known: ['shadow', 'venom', 'remember', 'smoke'], nerve: 68, kindle: 50, seed: [4, 4, 0.8, 0.4], eq: { weapon: 'knife3', off: 'knife3', head: 'cap3', body: 'jack3' } },
    hob: { named: false, known: ['barge', 'stone', 'breath'], nerve: 66, kindle: 40, seed: [8, -2, 0.5, -0.4], eq: { weapon: 'axe1', head: 'cap1', body: 'jack1' }, base: undefined, jp: { recruit: 80 }, jpTotal: { recruit: 120 } },
    jory: { known: ['rouse', 'unnerve', 'insult', 'word', 'pick', 'cheap', 'soothe'], reaction: 'soothe', second: 'cutpurse', nerve: 72, kindle: 46, seed: [6, 2, 0.6, 0.2], eq: { weapon: 'xbow3', head: 'cap3', body: 'jack3', acc: 'cloak2' }, base: undefined, jp: { envoy: 200 }, jpTotal: { recruit: 460, apothecary: 120, envoy: 460, vanguard: 120, ranger: 260, cutpurse: 260 } },
  };
  const k = kit[id] ?? {};
  return { id, name: p.name, named: true, look: p.look, job: p.job, base: p.job === 'apothecary' ? undefined : p.job, level, xp: 0, seed: [0, 0, 0, 0], nerve: 55, kindle: 55, jp: { [p.job]: 80 }, jpTotal: { [p.job]: 80 }, known: [], eq: {}, ...structuredClone(k) };
}

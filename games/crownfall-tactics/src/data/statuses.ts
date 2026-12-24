import type { StatusId } from '../sim/types';

export interface StatusInfo { name: string; good: boolean; turns: number; desc: string; color: string }

export const STATUS: Record<StatusId, StatusInfo> = {
  haste: { name: 'Haste', good: true, turns: 4, color: '#f3c14b', desc: 'Clock fills half again as fast.' },
  slow: { name: 'Slow', good: false, turns: 3, color: '#7c8fb5', desc: 'Clock fills at two thirds speed.' },
  stop: { name: 'Stop', good: false, turns: 1, color: '#9aa7c9', desc: 'Loses its next turn and cannot dodge.' },
  sleep: { name: 'Sleep', good: false, turns: 2, color: '#8a7bd0', desc: 'Skips turns until hurt.' },
  poison: { name: 'Poison', good: false, turns: 4, color: '#7fb04a', desc: 'Loses 8% of max HP each turn.' },
  burn: { name: 'Burning', good: false, turns: 2, color: '#f0803c', desc: 'Loses 10% of max HP each turn.' },
  bleed: { name: 'Bleeding', good: false, turns: 3, color: '#d1434b', desc: 'Loses HP each turn, more after moving.' },
  blind: { name: 'Blind', good: false, turns: 3, color: '#5d5a66', desc: 'Physical attacks hit half as often.' },
  silence: { name: 'Silence', good: false, turns: 3, color: '#7fa3a8', desc: 'Cannot cast spells or sing.' },
  root: { name: 'Rooted', good: false, turns: 2, color: '#8a6a3f', desc: 'Cannot move.' },
  daze: { name: 'Dazed', good: false, turns: 1, color: '#e0c36b', desc: 'Cannot act.' },
  regen: { name: 'Regen', good: true, turns: 4, color: '#6fc98b', desc: 'Regains 10% of max HP each turn.' },
  guard: { name: 'Guard', good: true, turns: 3, color: '#d9a35a', desc: 'Physical damage cut by a third.' },
  ward: { name: 'Ward', good: true, turns: 3, color: '#7db6e8', desc: 'Magic damage cut by a third.' },
  veil: { name: 'Veiled', good: true, turns: 2, color: '#a9b4c2', desc: 'Foes cannot pick it out. Ends when it attacks or is hurt.' },
  rise: { name: 'Second Wind', good: true, turns: 99, color: '#ffe08a', desc: 'Gets up once by itself after falling.' },
  doom: { name: 'Doom', good: false, turns: 3, color: '#a35bb5', desc: 'Falls when the count runs out.' },
  fury: { name: 'Fury', good: false, turns: 3, color: '#e0503a', desc: 'Attacks the nearest foe, hitting 25% harder.' },
  charm: { name: 'Charmed', good: false, turns: 2, color: '#e88ab0', desc: 'Fights for the other side until hurt.' },
  taunt: { name: 'Taunted', good: false, turns: 1, color: '#d9763f', desc: 'Must go for whoever taunted it.' },
  exposed: { name: 'Exposed', good: false, turns: 2, color: '#d98a8a', desc: 'Takes 25% more damage.' },
};

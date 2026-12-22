import { CH1 } from './one';
import { CH2 } from './two';
import { CH3 } from './three';
import { CH4 } from './four';
import type { Encounter } from './types';
export { ENDINGS, EPILOGUE } from './four';
export type { Cue, Encounter, Guest } from './types';

export const STORY: readonly Encounter[] = [...CH1, ...CH2, ...CH3, ...CH4];
export const CHAPTERS: Record<number, { name: string; line: string }> = {
  1: { name: 'The King Is Dead', line: 'In which a company is paid' },
  2: { name: 'Three Banners', line: 'In which somebody turns over a coin' },
  3: { name: 'The Quiet Flame', line: 'In which the dead are asked to budge up' },
  4: { name: 'A Year and a Day', line: 'In which there is only one bank' },
};
export const storyOf = (id: string) => STORY.find((e) => e.id === id);

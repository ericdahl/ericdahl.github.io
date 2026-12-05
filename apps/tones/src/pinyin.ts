// Numbered pinyin ("ni3 hao3") to tone marks ("nǐ hǎo"), and the tone changes Mandarin speakers make.

export type Tone = 1 | 2 | 3 | 4 | 5;

export const TONE_NAMES: Record<Tone, string> = {
  1: 'high level',
  2: 'rising',
  3: 'dipping',
  4: 'falling',
  5: 'neutral',
};

/** Chao tone letters for each tone in isolation. */
export const CHAO: Record<Tone, string> = { 1: '55', 2: '35', 3: '214', 4: '51', 5: '' };

const MARKED: Record<string, string> = {
  a: 'āáǎà',
  e: 'ēéěè',
  i: 'īíǐì',
  o: 'ōóǒò',
  u: 'ūúǔù',
  ü: 'ǖǘǚǜ',
  A: 'ĀÁǍÀ',
  E: 'ĒÉĚÈ',
  I: 'ĪÍǏÌ',
  O: 'ŌÓǑÒ',
  U: 'ŪÚǓÙ',
  Ü: 'ǕǗǙǛ',
};

/** Puts a tone mark on one syllable: mark('hao', 3) → 'hǎo'. Accepts v or u: for ü. */
export function mark(syllable: string, tone: Tone): string {
  const s = syllable.replace(/u:|v/g, 'ü').replace(/U:|V/g, 'Ü');
  if (tone === 5) return s;
  const lower = s.toLowerCase();
  // a or e takes the mark; in "ou" the o does; otherwise the last vowel.
  let at = lower.search(/[ae]/);
  if (at < 0) at = lower.indexOf('ou');
  if (at < 0) {
    for (let i = lower.length - 1; i >= 0; i--) {
      if ('iouü'.includes(lower[i])) {
        at = i;
        break;
      }
    }
  }
  if (at < 0) return s;
  return s.slice(0, at) + MARKED[s[at]][tone - 1] + s.slice(at + 1);
}

export interface Syllable {
  /** without tone: "hao" */
  base: string;
  /** as written in the dictionary */
  tone: Tone;
}

const SYLLABLE = /([A-Za-zÜüvV:]+?)([1-5])/g;

/** Splits numbered pinyin into its syllables. */
export function syllables(numbered: string): Syllable[] {
  return [...numbered.matchAll(SYLLABLE)].map((m) => ({ base: m[1], tone: Number(m[2]) as Tone }));
}

/**
 * Renders numbered pinyin with tone marks, keeping spaces and punctuation.
 * `tones` overrides each syllable's tone (to show what is actually said).
 */
export function render(numbered: string, tones?: Tone[]): string {
  let i = 0;
  return numbered.replace(SYLLABLE, (_, base: string, t: string) => {
    const tone = tones ? tones[i] : (Number(t) as Tone);
    i++;
    return mark(base, tone);
  });
}

/** Each syllable of numbered pinyin rendered on its own, for per-syllable colouring. */
export function renderParts(numbered: string): { text: string; syllable: number }[] {
  const parts: { text: string; syllable: number }[] = [];
  let last = 0;
  let i = 0;
  for (const m of numbered.matchAll(SYLLABLE)) {
    if (m.index! > last) parts.push({ text: numbered.slice(last, m.index), syllable: -1 });
    parts.push({ text: mark(m[1], Number(m[2]) as Tone), syllable: i++ });
    last = m.index! + m[0].length;
  }
  if (last < numbered.length) parts.push({ text: numbered.slice(last), syllable: -1 });
  return parts;
}

/**
 * The tones as spoken. Third-tone sandhi: a third tone before another third tone is said
 * as a second tone (你好 nǐ hǎo → ní hǎo). In a run of three or more, all but the last
 * change in a quick phrase (我很好 → wó hén hǎo), which is how learners are usually taught.
 */
export function spokenTones(tones: Tone[]): Tone[] {
  const out = [...tones];
  for (let i = 0; i < tones.length - 1; i++) {
    if (tones[i] === 3 && tones[i + 1] === 3) out[i] = 2;
  }
  return out;
}

/** What the voice actually does for each syllable: the contour target used for drawing and scoring. */
export type Shape = 'high' | 'rise' | 'dip' | 'half3' | 'fall' | 'neutral';

export interface Target {
  /** tone as written */
  written: Tone;
  /** tone as said, after sandhi */
  said: Tone;
  shape: Shape;
  /** Chao letters for the shape in this position, e.g. "21" for a half third */
  chao: string;
  /** the tone before (said), for the neutral tone's pitch */
  prev: Tone | 0;
}

const NEUTRAL_AFTER: Record<number, string> = { 0: '33', 1: '21', 2: '32', 3: '44', 4: '21', 5: '22' };

export function targets(tones: Tone[]): Target[] {
  const said = spokenTones(tones);
  return said.map((s, i) => {
    const prev = (i > 0 ? said[i - 1] : 0) as Tone | 0;
    const last = i === said.length - 1;
    let shape: Shape;
    let chao: string;
    switch (s) {
      case 1:
        shape = 'high';
        chao = '55';
        break;
      case 2:
        shape = 'rise';
        chao = '35';
        break;
      case 3:
        // A third tone that isn't last is a "half third": low and falling, no rise.
        shape = last ? 'dip' : 'half3';
        chao = last ? '214' : '21';
        break;
      case 4:
        shape = 'fall';
        chao = '51';
        break;
      default:
        shape = 'neutral';
        chao = NEUTRAL_AFTER[prev];
    }
    return { written: tones[i], said: s, shape, chao, prev };
  });
}

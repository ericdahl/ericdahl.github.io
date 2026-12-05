import { describe, expect, it } from 'vitest';
import { byId, hanziChars, itemsIn, ITEMS, pairKey, tonesOf } from '../src/content';
import { mark, render, renderParts, spokenTones, targets } from '../src/pinyin';

describe('tone marks', () => {
  it('puts the mark on the right vowel', () => {
    expect(mark('hao', 3)).toBe('hǎo');
    expect(mark('xie', 4)).toBe('xiè');
    expect(mark('gou', 3)).toBe('gǒu');
    expect(mark('liu', 2)).toBe('liú');
    expect(mark('gui', 4)).toBe('guì');
    expect(mark('lv', 3)).toBe('lǚ');
    expect(mark('nu:', 3)).toBe('nǚ');
    expect(mark('Mei', 3)).toBe('Měi');
    expect(mark('er', 2)).toBe('ér');
    expect(mark('ma', 5)).toBe('ma');
  });

  it('renders words and phrases, keeping spacing and punctuation', () => {
    expect(render('Ni3 hao3 ma5?')).toBe('Nǐ hǎo ma?');
    expect(render('peng2you5')).toBe('péngyou');
    expect(render('ni3hao3', [2, 3])).toBe('níhǎo');
    expect(renderParts('dong1xi5').map((p) => p.text)).toEqual(['dōng', 'xi']);
  });
});

describe('sandhi', () => {
  it('turns a third tone before a third tone into a second', () => {
    expect(spokenTones([3, 3])).toEqual([2, 3]);
    expect(spokenTones([3, 3, 3])).toEqual([2, 2, 3]);
    expect(spokenTones([3, 1])).toEqual([3, 1]);
  });

  it('uses a half third before other tones and the full dip at the end', () => {
    expect(targets([3, 1]).map((t) => t.chao)).toEqual(['21', '55']);
    expect(targets([4, 3]).map((t) => t.chao)).toEqual(['51', '214']);
    expect(targets([3, 3]).map((t) => t.shape)).toEqual(['rise', 'dip']);
  });
});

describe('content', () => {
  it('has one syllable per character in every item', () => {
    for (const item of ITEMS) expect(tonesOf(item).length, item.id).toBe(hanziChars(item).length);
  });

  it('covers all 20 tone pairs', () => {
    const keys = new Set(itemsIn('pairs').map((i) => {
      const [a, b] = tonesOf(i);
      return pairKey(a, b);
    }));
    expect(keys.size).toBe(20);
  });

  it('has unique ids and the sandhi example', () => {
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    const nihao = byId('p-ni3hao3')!;
    expect(render(nihao.py, spokenTones(tonesOf(nihao)))).toBe('níhǎo');
  });
});

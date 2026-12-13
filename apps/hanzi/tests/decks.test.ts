import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  buildData,
  hskDecks,
  joinPinyin,
  parseGlossary,
  parseHsk,
  parseStory,
  pinyinPro,
  readStories,
  storyDecks,
  wordPinyin,
} from '../scripts/decks.mjs';

const root = new URL('..', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), 'utf8');

const STORY = `title: 小狗的新家
en: The Puppy's New Home
level: 2                      # 1-3
voice: zh-CN-XiaoxiaoNeural
fix: 长大=zhǎng dà
---
小狗长大了。
The puppy grew up.
它有新家！
It has a new home!

小狗很高兴。
The puppy is happy.
`;

describe('story files', () => {
  it('reads the header, fixes and line pairs', () => {
    const s = parseStory('x', STORY);
    expect(s).toMatchObject({ id: 'x', title: '小狗的新家', en: "The Puppy's New Home", level: 2, kind: 'story', fix: { 长大: 'zhǎng dà' } });
    expect(s.lines).toEqual([
      { zh: '小狗长大了。', en: 'The puppy grew up.' },
      { zh: '它有新家！', en: 'It has a new home!' },
      { zh: '小狗很高兴。', en: 'The puppy is happy.' },
    ]);
  });

  it('rejects a paragraph missing its English line', () => {
    expect(() => parseStory('x', 'title: a\n---\n一。\n二。\nTwo.\n')).toThrow(/odd number/);
  });

  it('gives each story the characters new to it, title first, without punctuation', () => {
    const a = parseStory('a', 'title: 小狗\nen: A\n---\n小狗跑。\nRun.\n');
    const b = parseStory('b', 'title: 小猫\nen: B\n---\n小猫和小狗跑！\nRun!\n');
    const [da, db] = storyDecks([a, b]);
    expect(da).toMatchObject({ id: 'a', chars: '小狗跑', all: '小狗跑' });
    expect(db).toMatchObject({ id: 'b', chars: '猫和', all: '小猫和狗跑' });
  });

  it('covers every character of the real Tīngdú stories exactly once', () => {
    const stories = readStories();
    expect(stories.length).toBeGreaterThanOrEqual(14);
    const decks = storyDecks(stories);
    const text = stories.map((s) => s.title + s.lines.map((l) => l.zh).join('')).join('');
    const expected = new Set([...text].filter((c) => /\p{Script=Han}/u.test(c)));
    const seen = decks.flatMap((d) => [...d.chars]);
    expect(new Set(seen).size).toBe(seen.length);
    expect(new Set(seen)).toEqual(expected);
    expect(decks[0]).toMatchObject({ id: '01-my-family', title: '我的一家', level: 1 });
    expect(decks[0].chars.startsWith('我的一家叫乐')).toBe(true);
    expect(decks.find((d) => d.id.startsWith('p1'))).toMatchObject({ kind: 'poem' });
  });
});

describe('HSK lists', () => {
  const words = parseHsk(read('data/hsk.txt'));

  it('has about 150 words per level, none repeated', () => {
    for (const level of [1, 2]) {
      const n = words.filter((w) => w.level === level).length;
      expect(n).toBeGreaterThanOrEqual(148);
      expect(n).toBeLessThanOrEqual(152);
    }
    expect(new Set(words.map((w) => w.word)).size).toBe(words.length);
    expect(words.find((w) => w.word === '朋友')).toEqual({ level: 1, word: '朋友', en: 'friend' });
  });

  it('HSK 2 only adds characters HSK 1 lacks', () => {
    const [h1, h2] = hskDecks(words);
    expect([...h2.chars].filter((c) => h1.chars.includes(c))).toEqual([]);
    expect(h1.chars.startsWith('爱八爸杯子')).toBe(true);
  });
});

describe('glossary', () => {
  it('reads readings, glosses and example words', () => {
    const g = parseGlossary('# comment\n长 =cháng,zhǎng long; to grow | 长大 to grow up · 很长 very long\n我 I; me\n');
    expect(g.get('长')).toEqual({
      readings: ['cháng', 'zhǎng'],
      gloss: 'long; to grow',
      words: [
        { w: '长大', en: 'to grow up' },
        { w: '很长', en: 'very long' },
      ],
    });
    expect(g.get('我')).toEqual({ readings: null, gloss: 'I; me', words: [] });
  });

  it('refuses duplicates', () => {
    expect(() => parseGlossary('我 I\n我 me\n')).toThrow(/twice/);
  });

  it('has an entry for every character in every deck', async () => {
    const data = buildData({
      stories: readStories(),
      hsk: parseHsk(read('data/hsk.txt')),
      glossary: parseGlossary(read('data/glossary.txt')),
      pinyin: await pinyinPro(),
    });
    expect(data.missing).toEqual([]);
    expect(Object.keys(data.chars).length).toBeGreaterThan(600);
  });
});

describe('pinyin', () => {
  it('fixes neutral tones, final 子 and 儿', async () => {
    const py = await pinyinPro();
    expect(wordPinyin('朋友', py)).toEqual(['péng', 'you']);
    expect(wordPinyin('饺子', py)).toEqual(['jiǎo', 'zi']);
    expect(joinPinyin('哪儿', wordPinyin('哪儿', py))).toBe('nǎr');
    expect(joinPinyin('女儿', wordPinyin('女儿', py))).toBe('nǚ ér');
  });

  it('takes a character’s reading from its first example word unless that is toneless', () => {
    const stub = (t: string) => [...t].map((c) => ({ 杯: 'bēi', 子: 'zǐ', 很: 'hěn', 长: 'cháng', 乐: 'lè' })[c] ?? '?');
    const data = buildData({
      stories: [parseStory('s', 'title: 快乐\nen: Happy\n---\n很长。\nLong.\n')],
      hsk: [{ level: 1, word: '杯子', en: 'cup' }],
      glossary: parseGlossary('快 fast\n乐 =lè,yuè happy\n很 very | 很长 very long\n长 =cháng,zhǎng long\n杯 cup\n子 child\n'),
      pinyin: stub,
    });
    expect(data.chars['子']).toMatchObject({ py: 'zǐ', words: [{ w: '杯子', py: 'bēi zi', en: 'cup' }] });
    expect(data.chars['杯'].py).toBe('bēi');
    expect(data.chars['乐']).toMatchObject({ py: 'lè', alt: ['yuè'] });
    expect(data.chars['很'].line).toEqual({ story: 's', zh: '很长。', en: 'Long.' });
  });
});

describe('the generated file', () => {
  it('is up to date with the sources (run npm run decks)', async () => {
    const data = buildData({
      stories: readStories(),
      hsk: parseHsk(read('data/hsk.txt')),
      glossary: parseGlossary(read('data/glossary.txt')),
      pinyin: await pinyinPro(),
    });
    const committed = JSON.parse(read('src/generated/decks.json'));
    expect(committed.decks).toEqual(JSON.parse(JSON.stringify(data.decks)));
    expect(committed.chars).toEqual(JSON.parse(JSON.stringify(data.chars)));
  });
});

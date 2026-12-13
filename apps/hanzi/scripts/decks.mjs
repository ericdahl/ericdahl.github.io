// Builds src/generated/decks.json: the character decks and everything shown about each character.
//
//   - Tīngdú decks: the characters in each story and poem of apps/tingdu/content/stories, read
//     from the story files (title and text; the English lines are kept for example sentences).
//   - HSK 1 and HSK 2 decks: the characters of the words in data/hsk.txt.
//   - Glosses and example words: data/glossary.txt.
//   - Pinyin: pinyin-pro, plus the story files' own `fix:` corrections.
//
// Run: node scripts/decks.mjs        (also run by `npm run build`)
//      node scripts/decks.mjs --check  (exit 1 if a character has no gloss, without writing)
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const HAN = /\p{Script=Han}/u;

/** The Han characters of a string, in order, with repeats. */
export function hanChars(s) {
  return [...s].filter((c) => HAN.test(c));
}

/** Unique values, first occurrence first. */
function unique(list) {
  return [...new Set(list)];
}

/**
 * A Tīngdú story file: `key: value` header lines, `---`, then paragraphs of alternating Chinese
 * and English lines (the same format apps/tingdu/scripts/build_content.py reads).
 */
export function parseStory(id, text) {
  const cut = text.indexOf('\n---\n');
  if (cut < 0) throw new Error(`${id}: no --- line`);
  const meta = { fix: {} };
  for (const raw of text.slice(0, cut).split('\n')) {
    const line = raw.replace(/\s+#.*$/, '');
    if (!line.trim()) continue;
    const i = line.indexOf(':');
    if (i < 0) continue;
    const key = line.slice(0, i).trim();
    const value = line.slice(i + 1).trim();
    if (key === 'fix') {
      const [word, py] = value.split('=').map((x) => x.trim());
      meta.fix[word] = py;
    } else meta[key] = value;
  }
  const lines = [];
  for (const block of text.slice(cut + 5).trim().split(/\n\s*\n/)) {
    const ls = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (ls.length % 2) throw new Error(`${id}: a paragraph has an odd number of lines`);
    for (let i = 0; i < ls.length; i += 2) lines.push({ zh: ls[i], en: ls[i + 1] });
  }
  return {
    id,
    title: meta.title,
    en: meta.en,
    level: Number(meta.level) || 1,
    kind: meta.kind === 'poem' ? 'poem' : 'story',
    fix: meta.fix,
    lines,
  };
}

/**
 * One deck per story, in file order. `chars` are the characters met for the first time in that
 * story (so working through the decks in order covers every character once); `all` is every
 * character in it. Both are in reading order, title first.
 */
export function storyDecks(stories) {
  const seen = new Set();
  return stories.map((s) => {
    const all = unique(hanChars(s.title + s.lines.map((l) => l.zh).join('')));
    const chars = all.filter((c) => !seen.has(c));
    for (const c of all) seen.add(c);
    return { id: s.id, kind: s.kind, level: s.level, title: s.title, en: s.en, chars: chars.join(''), all: all.join('') };
  });
}

/** data/hsk.txt: `level word English` per line; # starts a comment. */
export function parseHsk(text) {
  const words = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^(\d)\s+(\S+)\s+(.+)$/.exec(line);
    if (!m) throw new Error(`hsk.txt: can't read "${line}"`);
    words.push({ level: Number(m[1]), word: m[2], en: m[3] });
  }
  return words;
}

/** HSK 1 is the characters of the level-1 words; HSK 2 the characters the level-2 words add. */
export function hskDecks(words) {
  const decks = [];
  const seen = new Set();
  for (const level of [1, 2]) {
    const all = unique(words.filter((w) => w.level === level).flatMap((w) => hanChars(w.word)));
    const chars = all.filter((c) => !seen.has(c));
    for (const c of all) seen.add(c);
    decks.push({ id: `hsk${level}`, kind: 'hsk', level, title: `HSK ${level}`, en: `HSK ${level}`, chars: chars.join(''), all: all.join('') });
  }
  return decks;
}

/**
 * data/glossary.txt, one character per line:
 *
 *   长 =cháng,zhǎng long; to grow | 长大 to grow up · 很长 very long
 *
 * The character, optional readings after `=` (the first is the main one), the gloss, and after
 * `|` example words separated by `·`, each a word followed by its English.
 */
export function parseGlossary(text) {
  const out = new Map();
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const [head, ex = ''] = line.split('|').map((x) => x.trim());
    const m = /^(\S)\s+(?:=(\S+)\s+)?(.+)$/u.exec(head);
    if (!m) throw new Error(`glossary.txt: can't read "${line}"`);
    const words = ex
      ? ex.split('·').map((part) => {
          const w = /^(\S+)\s+(.+)$/.exec(part.trim());
          if (!w || !hanChars(w[1]).length) throw new Error(`glossary.txt: bad example "${part}" in "${line}"`);
          return { w: w[1], en: w[2].trim() };
        })
      : [];
    if (out.has(m[1])) throw new Error(`glossary.txt: ${m[1]} is listed twice`);
    out.set(m[1], { readings: m[2] ? m[2].split(',') : null, gloss: m[3].trim(), words });
  }
  return out;
}

const TONE_MARK = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/;

/**
 * Example words whose dictionary reading differs from pinyin-pro's: mostly neutral tones, plus
 * a few polyphones it reads the other way. The story files' own `fix:` lines are added to these.
 */
export const WORD_FIXES = {
  朋友: 'péng you', 新朋友: 'xīn péng you', 交朋友: 'jiāo péng you', 东西: 'dōng xi', 买东西: 'mǎi dōng xi',
  告诉: 'gào su', 事情: 'shì qing', 清楚: 'qīng chu', 时候: 'shí hou', 意思: 'yì si', 消息: 'xiāo xi',
  先生: 'xiān sheng', 学生: 'xué sheng', 地方: 'dì fang', 多少: 'duō shao', 多少钱: 'duō shao qián',
  早上: 'zǎo shang', 晚上: 'wǎn shang', 眼睛: 'yǎn jing', 葡萄: 'pú tao', 窗户: 'chuāng hu', 下巴: 'xià ba',
  谢谢: 'xiè xie', 星星: 'xīng xing', 想想: 'xiǎng xiang', 等等: 'děng deng', 闻一闻: 'wén yi wén',
  哗啦: 'huā la', 好啦: 'hǎo la', 是谁: 'shì shéi', 舍不得: 'shě bu de', 曲项: 'qū xiàng',
  教书: 'jiāo shū', 种田: 'zhòng tián', 倒水: 'dào shuǐ', 没关系: 'méi guān xi',
};

/**
 * pinyin-pro's reading of an example word, one syllable per character, corrected: the fixes
 * above, and 子 at the end of a word is neutral (饺子 jiǎo zi).
 */
export function wordPinyin(word, pinyin, fixes = WORD_FIXES) {
  if (fixes[word]) return fixes[word].split(' ');
  const py = [...pinyin(word)];
  if (py.length > 1 && word.endsWith('子')) py[py.length - 1] = 'zi';
  return py;
}

/** Syllables joined for display; 儿 after another character joins it (哪儿 nǎr), except in 女儿. */
export function joinPinyin(word, syllables) {
  const chars = [...word];
  const out = [];
  syllables.forEach((s, i) => {
    if (i > 0 && chars[i] === '儿' && word !== '女儿') out[out.length - 1] += 'r';
    else out.push(s);
  });
  return out.join(' ');
}

/**
 * Everything the app needs, as plain JSON.
 *   decks: story decks, then HSK 1 and 2
 *   chars: { [char]: { py, alt?, gloss, words: [{w, py, en}], line?: {story, zh, en} } }
 * `pinyin(text)` returns one syllable per character, with tone marks.
 */
export function buildData({ stories, hsk, glossary, pinyin }) {
  const decks = [...storyDecks(stories), ...hskDecks(hsk)];
  const fixes = { ...Object.assign({}, ...stories.map((s) => s.fix)), ...WORD_FIXES };
  for (const d of decks) if (d.kind !== 'hsk') d.titlePy = wordPinyin(d.title, pinyin, fixes).join(' ');
  const chars = {};
  const missing = [];
  for (const c of unique(decks.flatMap((d) => [...d.all]))) {
    const g = glossary.get(c);
    if (!g) {
      missing.push(c);
      continue;
    }
    // example words: the glossary's own, else HSK words that contain the character
    let words = g.words;
    if (!words.length) {
      words = hsk
        .filter((h) => h.word !== c && h.word.includes(c))
        .sort((a, b) => a.word.length - b.word.length)
        .slice(0, 3)
        .map((h) => ({ w: h.word, en: h.en }));
    }
    const syllables = words.map((x) => wordPinyin(x.w, pinyin, fixes));
    const wordsPy = words.map((x, i) => ({ w: x.w, py: joinPinyin(x.w, syllables[i]), en: x.en }));
    // reading: the glossary's, else the character's syllable in its first example word, unless
    // that is a neutral tone (子 in 杯子), then the character's own reading
    let py = g.readings?.[0];
    if (!py) {
      const at = words.length ? [...words[0].w].indexOf(c) : -1;
      const inWord = at >= 0 ? syllables[0][at] : undefined;
      py = inWord && TONE_MARK.test(inWord) ? inWord : pinyin(c)[0];
    }
    const entry = { py, gloss: g.gloss, words: wordsPy };
    if (g.readings && g.readings.length > 1) entry.alt = g.readings.slice(1);
    // a sentence from Tīngdú: the shortest line containing it, in the earliest story that has it
    for (const s of stories) {
      const hits = s.lines.filter((l) => l.zh.includes(c));
      if (hits.length) {
        const best = hits.reduce((a, b) => (hanChars(b.zh).length < hanChars(a.zh).length ? b : a));
        entry.line = { story: s.id, zh: best.zh, en: best.en };
        break;
      }
    }
    chars[c] = entry;
  }
  return { decks, chars, missing };
}

// ------------------------------------------------------------------------------------- main

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

export function readStories(dir = join(root, '..', 'tingdu', 'content', 'stories')) {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.txt'))
    .sort()
    .map((f) => parseStory(f.replace(/\.txt$/, ''), readFileSync(join(dir, f), 'utf8')));
}

export async function pinyinPro() {
  const { pinyin } = await import('pinyin-pro');
  return (text) => pinyin(text, { type: 'array', toneSandhi: true });
}

async function main() {
  const stories = readStories();
  const hsk = parseHsk(readFileSync(join(root, 'data', 'hsk.txt'), 'utf8'));
  const glossary = parseGlossary(readFileSync(join(root, 'data', 'glossary.txt'), 'utf8'));
  const data = buildData({ stories, hsk, glossary, pinyin: await pinyinPro() });
  if (data.missing.length) {
    console.error(`No gloss in data/glossary.txt for ${data.missing.length} characters:\n${data.missing.join('')}`);
    process.exit(1);
  }
  if (process.argv.includes('--check')) return;
  const { missing: _, ...out } = data;
  mkdirSync(join(root, 'src', 'generated'), { recursive: true });
  // one deck or character per line keeps diffs readable
  const json =
    '{\n"decks": [\n' +
    out.decks.map((d) => JSON.stringify(d)).join(',\n') +
    '\n],\n"chars": {\n' +
    Object.entries(out.chars)
      .map(([c, e]) => `${JSON.stringify(c)}: ${JSON.stringify(e)}`)
      .join(',\n') +
    '\n}\n}\n';
  writeFileSync(join(root, 'src', 'generated', 'decks.json'), json);
  console.log(`decks.json: ${out.decks.length} decks, ${Object.keys(out.chars).length} characters`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();

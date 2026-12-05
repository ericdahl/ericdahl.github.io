// What there is to practise: single syllables, the 20 two-syllable tone pairs, and short phrases.
import { syllables, type Tone } from './pinyin';

export type Deck = 'syllables' | 'pairs' | 'phrases';

export interface Item {
  id: string;
  deck: Deck;
  /** heading in the picker */
  group: string;
  hanzi: string;
  /** numbered pinyin, e.g. "ni3 hao3"; 5 is the neutral tone */
  py: string;
  en: string;
}

export const DECKS: { id: Deck; label: string }[] = [
  { id: 'syllables', label: 'Syllables' },
  { id: 'pairs', label: 'Tone pairs' },
  { id: 'phrases', label: 'Phrases' },
];

// Each row is one syllable said with all four tones.
const SETS: [string, [string, string][]][] = [
  ['ma', [['妈', 'mother'], ['麻', 'numb'], ['马', 'horse'], ['骂', 'to scold']]],
  ['shi', [['诗', 'poem'], ['十', 'ten'], ['史', 'history'], ['是', 'to be']]],
  ['ba', [['八', 'eight'], ['拔', 'to pull out'], ['把', 'to hold'], ['爸', 'dad']]],
  ['yi', [['衣', 'clothes'], ['姨', 'aunt'], ['椅', 'chair'], ['意', 'meaning']]],
  ['tang', [['汤', 'soup'], ['糖', 'sugar'], ['躺', 'to lie down'], ['烫', 'scalding']]],
  ['wen', [['温', 'warm'], ['文', 'writing'], ['稳', 'steady'], ['问', 'to ask']]],
  ['tu', [['秃', 'bald'], ['图', 'picture'], ['土', 'soil'], ['兔', 'rabbit']]],
  ['xiang', [['香', 'fragrant'], ['详', 'detailed'], ['想', 'to think'], ['向', 'towards']]],
  ['mai', [['埋', 'to bury'], ['买', 'to buy'], ['卖', 'to sell']]],
];

// The 20 combinations of a first tone (1-4) and a second tone (1-4 or neutral), two words each.
const PAIRS: [string, string, string][] = [
  ['飞机', 'fei1ji1', 'airplane'],
  ['星期', 'xing1qi1', 'week'],
  ['中国', 'Zhong1guo2', 'China'],
  ['欢迎', 'huan1ying2', 'welcome'],
  ['铅笔', 'qian1bi3', 'pencil'],
  ['开始', 'kai1shi3', 'to begin'],
  ['音乐', 'yin1yue4', 'music'],
  ['工作', 'gong1zuo4', 'work'],
  ['东西', 'dong1xi5', 'thing'],
  ['妈妈', 'ma1ma5', 'mum'],
  ['昨天', 'zuo2tian1', 'yesterday'],
  ['明天', 'ming2tian1', 'tomorrow'],
  ['学习', 'xue2xi2', 'to study'],
  ['银行', 'yin2hang2', 'bank'],
  ['苹果', 'ping2guo3', 'apple'],
  ['牛奶', 'niu2nai3', 'milk'],
  ['学校', 'xue2xiao4', 'school'],
  ['颜色', 'yan2se4', 'colour'],
  ['朋友', 'peng2you5', 'friend'],
  ['什么', 'shen2me5', 'what'],
  ['老师', 'lao3shi1', 'teacher'],
  ['北京', 'Bei3jing1', 'Beijing'],
  ['美国', 'Mei3guo2', 'America'],
  ['旅游', 'lv3you2', 'to travel'],
  ['你好', 'ni3hao3', 'hello'],
  ['水果', 'shui3guo3', 'fruit'],
  ['考试', 'kao3shi4', 'exam'],
  ['好看', 'hao3kan4', 'good-looking'],
  ['喜欢', 'xi3huan5', 'to like'],
  ['姐姐', 'jie3jie5', 'older sister'],
  ['面包', 'mian4bao1', 'bread'],
  ['上班', 'shang4ban1', 'to go to work'],
  ['问题', 'wen4ti2', 'question'],
  ['练习', 'lian4xi2', 'to practise'],
  ['电脑', 'dian4nao3', 'computer'],
  ['下雨', 'xia4yu3', 'to rain'],
  ['再见', 'zai4jian4', 'goodbye'],
  ['电视', 'dian4shi4', 'television'],
  ['谢谢', 'xie4xie5', 'thank you'],
  ['爸爸', 'ba4ba5', 'dad'],
];

const PHRASES: [string, string, string][] = [
  ['你好吗？', 'Ni3 hao3 ma5?', 'How are you?'],
  ['我很好。', 'Wo3 hen3 hao3.', "I'm fine."],
  ['谢谢你。', 'Xie4xie5 ni3.', 'Thank you.'],
  ['多少钱？', 'Duo1shao5 qian2?', 'How much is it?'],
  ['今天很热。', 'Jin1tian1 hen3 re4.', "It's hot today."],
  ['我喜欢喝茶。', 'Wo3 xi3huan5 he1 cha2.', 'I like drinking tea.'],
  ['我是美国人。', 'Wo3 shi4 Mei3guo2ren2.', "I'm American."],
  ['你叫什么名字？', 'Ni3 jiao4 shen2me5 ming2zi5?', "What's your name?"],
];

function build(): Item[] {
  const items: Item[] = [];
  for (const [base, words] of SETS) {
    // "mai" has no common first-tone word, so its three words are tones 2-4.
    const first = words.length === 4 ? 1 : 2;
    words.forEach(([hanzi, en], i) => {
      const tone = first + i;
      items.push({ id: `s-${base}${tone}`, deck: 'syllables', group: base, hanzi, py: `${base}${tone}`, en });
    });
  }
  for (const [hanzi, py, en] of PAIRS) {
    const [a, b] = syllables(py).map((s) => s.tone);
    items.push({ id: `p-${py.toLowerCase()}`, deck: 'pairs', group: pairLabel(a, b), hanzi, py, en });
  }
  PHRASES.forEach(([hanzi, py, en], i) => items.push({ id: `x-${i + 1}`, deck: 'phrases', group: 'Phrases', hanzi, py, en }));
  return items;
}

export function pairLabel(a: Tone, b: Tone): string {
  return `${a} + ${b === 5 ? 'neutral' : b}`;
}

export function pairKey(a: Tone, b: Tone): string {
  return `${a}-${b}`;
}

export const ITEMS: Item[] = build();

export function itemsIn(deck: Deck): Item[] {
  return ITEMS.filter((i) => i.deck === deck);
}

export function byId(id: string): Item | undefined {
  return ITEMS.find((i) => i.id === id);
}

export function tonesOf(item: Item): Tone[] {
  return syllables(item.py).map((s) => s.tone);
}

/** The characters that are spoken (no punctuation), one per syllable. */
export function hanziChars(item: Item): string[] {
  return [...item.hanzi].filter((c) => /\p{Script=Han}/u.test(c));
}

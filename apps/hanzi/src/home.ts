import { deck, decks } from './decks';
import { due, localDate, streak, TOP_BOX } from './schedule';
import { cards, getData } from './store';
import type { Deck } from './types';
import { h, icon, kids, pinyinEl } from './ui';

const LEVELS: Record<number, { zh: string; en: string }> = {
  1: { zh: '第一级', en: 'Level 1 · First steps' },
  2: { zh: '第二级', en: 'Level 2 · Getting going' },
  3: { zh: '第三级', en: 'Level 3 · Longer stories' },
};

/** Characters of a deck that are in the schedule, and how many of those are well known (box 4+). */
export function deckProgress(d: Deck, list: string = d.chars): { started: number; known: number; total: number } {
  const all = cards();
  let started = 0;
  let known = 0;
  for (const c of list) {
    const cd = all.get(c);
    if (!cd) continue;
    started++;
    if (cd.box >= 4) known++;
  }
  return { started, known, total: [...list].length };
}

export function practiseHref(chars: string[] | string, back = '#/'): string {
  const s = typeof chars === 'string' ? chars : chars.join('');
  return `#/practise/${encodeURIComponent(s)}?back=${encodeURIComponent(back)}`;
}

function deckCard(d: Deck): HTMLElement {
  const p = deckProgress(d);
  const sample = [...d.chars][0] ?? '';
  const pct = p.total ? (p.started / p.total) * 100 : 0;
  const pctKnown = p.total ? (p.known / p.total) * 100 : 0;
  return h(
    'a',
    { class: `deck-card kind-${d.kind}`, href: `#/deck/${d.id}` },
    h('div', { class: 'deck-sample', lang: 'zh', 'aria-hidden': 'true' }, sample),
    h(
      'div',
      { class: 'deck-text' },
      d.kind === 'hsk' ? h('div', { class: 'deck-title' }, d.title) : h('div', { class: 'deck-title', lang: 'zh' }, d.title),
      h('div', { class: 'deck-en' }, d.kind === 'hsk' ? `${d.level === 1 ? 'The first 150 words' : 'The next 150 words'}` : d.en),
      h('div', { class: 'deck-foot' }, `${p.total} 字${d.kind === 'story' || d.kind === 'poem' ? ' new' : ''}`, p.started ? ` · ${p.started} started` : ''),
    ),
    h('div', { class: 'meter', 'aria-hidden': 'true' }, h('span', { class: 'meter-started', style: `width:${pct}%` }), h('span', { class: 'meter-known', style: `width:${pctKnown}%` })),
  );
}

export function openHome(container: HTMLElement): () => void {
  const today = localDate();
  const all = cards();
  const queue = due(all.values(), today);
  const reviewsDue = queue.filter((c) => c.box > 0);
  const newWaiting = queue.filter((c) => c.box === 0);
  const st = streak(getData().reviews, today);
  const learned = [...all.values()].filter((c) => c.box > 0).length;

  // "Today" panel
  const todayPanel = h('section', { class: 'today' });
  const stats = h(
    'div',
    { class: 'today-stats' },
    h('div', { class: 'stat' }, h('b', {}, String(queue.length)), h('span', {}, 'due today')),
    h('div', { class: `stat streak ${st.today ? 'lit' : ''}` }, h('b', {}, icon('flame'), String(st.days)), h('span', {}, 'day streak')),
    h('div', { class: 'stat' }, h('b', {}, String(learned)), h('span', {}, 'learning')),
  );
  const lastDeck = deck(getData().lastDeck ?? '') ?? decks[0];
  const nextNew = [...lastDeck.chars].filter((c) => !all.has(c));
  let cta: HTMLElement;
  if (queue.length) {
    const parts = [reviewsDue.length ? `${reviewsDue.length} to review` : '', newWaiting.length ? `${newWaiting.length} new` : ''].filter(Boolean).join(' · ');
    cta = h('a', { class: 'btn primary big', href: practiseHref(queue.slice(0, 30).map((c) => c.char)) }, icon('brush'), h('span', {}, '开始练习 Start', h('small', {}, parts)));
  } else if (nextNew.length) {
    cta = h(
      'a',
      { class: 'btn primary big', href: `#/deck/${lastDeck.id}` },
      icon('plus'),
      h('span', {}, all.size ? '学新字 Learn new characters' : '从这里开始 Start here', h('small', {}, `${lastDeck.kind === 'hsk' ? lastDeck.title : lastDeck.title + ' · ' + lastDeck.en}`)),
    );
  } else {
    cta = h('p', { class: 'all-done' }, 'Nothing due today. Pick a deck below to learn more.');
  }
  todayPanel.append(...kids(
    h('h2', {}, h('span', { lang: 'zh' }, '今天'), h('small', {}, st.today ? 'Today · done for the streak' : 'Today')),
    stats,
    cta,
    queue.length > 30 ? h('p', { class: 'fine' }, `The first 30 of ${queue.length}; the rest stay due.`) : null,
  ));

  // decks
  const sections: HTMLElement[] = [];
  for (const level of [1, 2, 3]) {
    const list = decks.filter((d) => d.kind === 'story' && d.level === level);
    if (list.length) sections.push(h('section', {}, h('h2', {}, h('span', { lang: 'zh' }, `听读 · ${LEVELS[level].zh}`), h('small', {}, `Tīngdú stories · ${LEVELS[level].en}`)), h('div', { class: 'decks' }, ...list.map(deckCard))));
  }
  const poems = decks.filter((d) => d.kind === 'poem');
  sections.push(h('section', {}, h('h2', {}, h('span', { lang: 'zh' }, '古诗'), h('small', {}, 'Tang poems from Tīngdú')), h('div', { class: 'decks' }, ...poems.map(deckCard))));
  sections.push(h('section', {}, h('h2', {}, h('span', {}, 'HSK'), h('small', {}, 'The standard word lists, levels 1 and 2')), h('div', { class: 'decks' }, ...decks.filter((d) => d.kind === 'hsk').map(deckCard))));
  sections.push(
    h(
      'section',
      {},
      h('h2', {}, h('span', { lang: 'zh' }, '自由练习'), h('small', {}, 'Free practice')),
      h('div', { class: 'decks' }, h('a', { class: 'deck-card free', href: '#/free' }, h('div', { class: 'deck-sample', lang: 'zh', 'aria-hidden': 'true' }, '＋'), h('div', { class: 'deck-text' }, h('div', { class: 'deck-title' }, 'Any characters'), h('div', { class: 'deck-en' }, 'Type or paste them: a name, a word from a menu, a line from a message')))),
    ),
  );

  const screen = h(
    'div',
    { class: 'screen home' },
    h(
      'header',
      { class: 'hero' },
      h(
        'div',
        { class: 'brand' },
        h('div', { class: 'logo', lang: 'zh' }, h('span', { class: 'c' }, pinyinEl('xiě', 'py'), h('span', { class: 'hz' }, '写')), h('span', { class: 'c' }, pinyinEl('zì', 'py'), h('span', { class: 'hz' }, '字'))),
        h('div', { class: 'tagline' }, h('div', { lang: 'zh' }, '一笔一画'), h('div', { class: 'en' }, 'Write Chinese characters, stroke by stroke')),
      ),
      h('a', { class: 'icon-btn', href: '#/data', 'aria-label': 'Your data: export, import, settings', title: 'Data and settings' }, icon('data')),
    ),
    todayPanel,
    ...sections,
    h(
      'footer',
      { class: 'about' },
      h('p', {}, 'Characters from ', h('a', { href: '../tingdu/' }, '听读 Tīngdú'), '’s stories and poems, and HSK 1–2. Stroke data from Make Me a Hanzi via hanzi-writer, downloaded as you go and kept for offline use.'),
      h('p', {}, `Leitner boxes 1–${TOP_BOX}. Everything stays on this device. `, h('a', { href: '#/data' }, 'Export or import')),
    ),
  );
  container.replaceChildren(screen);
  return () => {};
}

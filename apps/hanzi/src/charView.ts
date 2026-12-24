import { Board } from './board';
import { decksWith, describe, lookupPinyin } from './decks';
import { practiseHref } from './home';
import { RESULT_LABEL, tingduLine } from './practice';
import { INTERVALS, localDate, relativeDay, TOP_BOX } from './schedule';
import { addChars, card, forget, reviewsOf } from './store';
import { loadStrokes } from './strokes';
import { canSpeak, h, icon, pinyinEl, speak } from './ui';

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** One character: stroke order, meaning, where it stands in the schedule, and every attempt. */
export async function openChar(container: HTMLElement, char: string, back: string): Promise<() => void> {
  await lookupPinyin([char]).catch(() => {});
  const inf = describe(char);
  const board = new Board();
  const today = localDate();
  const here = `#/char/${encodeURIComponent(char)}`;

  const schedule = h('section', { class: 'sched' });
  const history = h('section', { class: 'history' });

  function drawSchedule(): void {
    const cd = card(char);
    const list = reviewsOf(char);
    if (!cd) {
      schedule.replaceChildren(
        h('h3', {}, '复习 Review'),
        h('p', {}, 'Not in your reviews yet.'),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => { addChars([char]); location.hash = practiseHref([char], here); } }, icon('plus'), 'Learn it now')),
      );
      history.replaceChildren();
      return;
    }
    const boxes = h('div', { class: 'boxes', 'aria-label': `Box ${cd.box} of ${TOP_BOX}` }, ...Array.from({ length: TOP_BOX }, (_, i) => h('span', { class: i < cd.box ? 'on' : '' })));
    schedule.replaceChildren(
      h('h3', {}, '复习 Review'),
      boxes,
      h(
        'dl',
        { class: 'facts' },
        h('dt', {}, 'Box'),
        h('dd', {}, cd.box ? `${cd.box} of ${TOP_BOX} · every ${INTERVALS[cd.box]} day${INTERVALS[cd.box] === 1 ? '' : 's'}` : 'New: not written from memory yet'),
        h('dt', {}, 'Next review'),
        h('dd', { 'data-due': cd.due }, cd.due <= today ? 'Due now' : `${relativeDay(cd.due, today)} (${cd.due})`),
        h('dt', {}, 'Written'),
        h('dd', {}, `${cd.reviews} time${cd.reviews === 1 ? '' : 's'}${cd.lapses ? ` · forgotten ${cd.lapses}×` : ''}`),
        h('dt', {}, 'Added'),
        h('dd', {}, cd.added),
      ),
      h(
        'div',
        { class: 'row' },
        h('a', { class: 'btn primary', href: practiseHref([char], here) }, icon('brush'), 'Practise'),
        h(
          'button',
          {
            class: 'btn ghost danger',
            onclick: () => {
              if (!confirm(`Take ${char} out of your reviews? Its history is deleted too.`)) return;
              forget(char);
              drawSchedule();
            },
          },
          icon('trash'),
          'Stop reviewing',
        ),
      ),
    );
    history.replaceChildren(
      h('h3', {}, '记录 History'),
      list.length
        ? h(
            'table',
            { class: 'hist' },
            h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Result'), h('th', {}, 'Wrong'), h('th', {}, 'Shown'))),
            h(
              'tbody',
              {},
              ...list.map((r) =>
                h('tr', {}, h('td', {}, shortDate(r.at)), h('td', {}, h('span', { class: `chip r-${r.result}` }, RESULT_LABEL[r.result].en)), h('td', {}, String(r.misses)), h('td', {}, `${r.shown}/${r.strokes}`)),
              ),
            ),
          )
        : h('p', { class: 'fine' }, 'No attempts yet.'),
    );
  }

  const head = h('div', { class: 'char-head' }, inf.py ? pinyinEl(inf.py, 'pinyin big') : null);
  if (canSpeak()) head.append(h('button', { class: 'icon-btn say', 'aria-label': 'Say it', onclick: () => speak(char) }, icon('sound')));
  const inDecks = decksWith(char);
  const replay = h('button', { class: 'btn ghost', onclick: () => void board.watch() }, icon('play'), 'Stroke order');

  container.replaceChildren(
    h(
      'div',
      { class: 'screen char' },
      h('header', { class: 'topbar' }, h('a', { class: 'icon-btn', href: back, 'aria-label': 'Back' }, icon('back')), h('div', { class: 'top-title' }, h('span', { class: 'zh', lang: 'zh' }, char), h('span', { class: 'en' }, inf.gloss || 'Character')), h('span', { class: 'icon-btn placeholder' })),
      h(
        'main',
        { class: 'char-main' },
        h('div', { class: 'char-board' }, h('div', { class: 'board-wrap small' }, board.el), h('div', { class: 'row center' }, replay)),
        h(
          'div',
          { class: 'char-info' },
          head,
          h('p', { class: 'gloss' }, inf.gloss || 'Not in the built-in word list.'),
          inf.alt?.length ? h('p', { class: 'also' }, 'Also read ', ...inf.alt.flatMap((a, i) => [i ? ', ' : '', pinyinEl(a)])) : null,
          inf.words.length ? h('ul', { class: 'words' }, ...inf.words.map((w) => h('li', {}, h('span', { lang: 'zh', class: 'zh' }, w.w), ' ', pinyinEl(w.py, 'pinyin small'), h('span', { class: 'en' }, w.en)))) : null,
          inf.line ? tingduLine(inf.line) : null,
          inDecks.length ? h('p', { class: 'fine' }, 'In ', ...inDecks.flatMap((d, i) => [i ? ', ' : '', h('a', { href: `#/deck/${d.id}`, lang: d.kind === 'hsk' ? undefined : 'zh' }, d.title)])) : null,
          schedule,
          history,
        ),
      ),
    ),
  );
  drawSchedule();

  loadStrokes(char)
    .then(async (data) => {
      await board.load(char, data);
      await board.showAll();
    })
    .catch((err) => {
      board.el.replaceChildren(h('p', { class: 'board-error' }, String((err as Error).message ?? err)));
      replay.remove();
    });

  return () => board.destroy();
}

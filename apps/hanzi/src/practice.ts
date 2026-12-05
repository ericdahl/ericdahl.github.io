import { Board, type QuizReport } from './board';
import { deck, describe, lookupPinyin } from './decks';
import { grade, INTERVALS, localDate, relativeDay, streak, TOP_BOX } from './schedule';
import { card, getData, recordReview, settings, updateSettings } from './store';
import { loadStrokes, NoStrokeData } from './strokes';
import type { CharInfo, Result } from './types';
import { canSpeak, h, icon, kids, pinyinEl, speak } from './ui';

type Step = 'watch' | 'trace' | 'write';

const STEPS: { id: Step; zh: string; en: string }[] = [
  { id: 'watch', zh: '看', en: 'Watch' },
  { id: 'trace', zh: '描', en: 'Trace' },
  { id: 'write', zh: '写', en: 'Write' },
];

export const RESULT_LABEL: Record<Result, { zh: string; en: string }> = {
  clean: { zh: '写对了', en: 'Clean' },
  hints: { zh: '差一点', en: 'With hints' },
  failed: { zh: '再练练', en: 'Not yet' },
};

/** The example sentence from Tīngdú, with a link to the story there. */
export function tingduLine(line: NonNullable<CharInfo['line']>, text: (zh: string) => HTMLElement = (zh) => h('span', { lang: 'zh', class: 'zh' }, zh)): HTMLElement {
  const d = deck(line.story);
  return h(
    'figure',
    { class: 'line' },
    h('blockquote', {}, text(line.zh), h('span', { class: 'en' }, line.en)),
    h('figcaption', {}, '— ', h('a', { href: `../tingdu/#/read/${line.story}` }, h('span', { lang: 'zh' }, d?.title ?? ''), ` ${d?.en ?? ''}`), ', in Tīngdú'),
  );
}

export interface SessionOptions {
  chars: string[];
  /** where × and Done go */
  back: string;
}

/**
 * A practice session: each character in turn. New characters start at Watch, then Trace, then
 * Write from memory; characters already learned start at Write. The first write-from-memory of
 * each character in a session is graded and recorded; writing it again is just practice.
 */
export function openPractice(container: HTMLElement, opts: SessionOptions): () => void {
  const chars = opts.chars;
  const results = new Map<string, Result>();
  let index = 0;
  let step: Step = 'watch';
  let loadToken = 0;
  let wroteOnce = false;

  const board = new Board();
  board.numbers = settings().numbers;

  const progressText = h('span', { class: 'progress-text' });
  const progressBar = h('span', { class: 'progress-fill' });
  const numbersBtn = h('button', { class: 'icon-btn', 'aria-label': 'Stroke numbers', 'aria-pressed': String(board.numbers), title: 'Stroke numbers' }, h('span', { class: 'num-icon' }, '①'));
  const topbar = h(
    'header',
    { class: 'topbar' },
    h('a', { class: 'icon-btn', href: opts.back, 'aria-label': 'End practice' }, icon('close')),
    h('div', { class: 'progress' }, progressText, h('span', { class: 'progress-track' }, progressBar)),
    numbersBtn,
  );

  const prompt = h('section', { class: 'prompt' });
  const tabs = h('div', { class: 'steps', role: 'tablist', 'aria-label': 'Step' });
  const tabBtns = new Map<Step, HTMLButtonElement>();
  STEPS.forEach((s, i) => {
    const b = h('button', { class: 'step', role: 'tab', 'data-step': s.id }, h('span', { class: 'step-n' }, String(i + 1)), h('span', { lang: 'zh', class: 'step-zh' }, s.zh), h('span', { class: 'step-en' }, s.en));
    b.addEventListener('click', () => go(s.id));
    tabBtns.set(s.id, b);
    tabs.append(b);
  });
  const status = h('p', { class: 'status', 'aria-live': 'polite' });
  const actions = h('div', { class: 'actions' });
  const examples = h('section', { class: 'examples' });
  const boardWrap = h('div', { class: 'board-wrap' }, board.el);

  const screen = h(
    'div',
    { class: 'screen practice' },
    topbar,
    h('main', { class: 'practice-main' }, h('div', { class: 'practice-board' }, boardWrap, status), h('div', { class: 'practice-side' }, prompt, tabs, actions, examples)),
  );
  container.replaceChildren(screen);

  numbersBtn.addEventListener('click', () => {
    const on = !board.numbers;
    board.setNumbers(on);
    numbersBtn.setAttribute('aria-pressed', String(on));
    updateSettings({ numbers: on });
  });

  const char = () => chars[index];

  function button(label: Node | string, ico: string | null, onclick: () => void, cls = 'btn'): HTMLButtonElement {
    return h('button', { class: cls, onclick }, ico ? icon(ico) : null, label);
  }

  function renderPrompt(): void {
    const c = char();
    const inf = describe(c);
    const masked = step === 'write' && !wroteOnce;
    const head = h('div', { class: 'prompt-head' }, inf.py ? pinyinEl(inf.py, 'pinyin big') : h('span', { class: 'pinyin big' }, '—'));
    if (canSpeak()) head.append(h('button', { class: 'icon-btn say', 'aria-label': 'Say it', title: 'Say it', onclick: () => speak(c) }, icon('sound')));
    prompt.replaceChildren(...kids(
      head,
      h('p', { class: 'gloss' }, inf.gloss || 'Not in the built-in word list.'),
      inf.alt?.length ? h('p', { class: 'also' }, 'Also read ', ...inf.alt.flatMap((a, i) => [i ? ', ' : '', pinyinEl(a)])) : null,
    ));
    // example words and the Tīngdú sentence, with the character blanked out while writing from memory
    const mask = (text: string) => {
      const frag = h('span', { lang: 'zh', class: 'zh' });
      for (const ch of text) frag.append(ch === c && masked ? h('span', { class: 'blank', 'aria-label': 'this character' }, '口') : ch);
      return frag;
    };
    const items: HTMLElement[] = inf.words.map((w) => h('li', {}, mask(w.w), ' ', pinyinEl(w.py, 'pinyin small'), h('span', { class: 'en' }, w.en)));
    examples.replaceChildren(...kids(
      items.length ? h('h3', {}, '例词 Example words') : null,
      items.length ? h('ul', { class: 'words' }, ...items) : null,
      inf.line ? tingduLine(inf.line, mask) : null,
    ));
  }

  function renderProgress(): void {
    progressText.textContent = `${index + 1} / ${chars.length}`;
    progressBar.style.width = `${((index + (results.has(char()) ? 1 : 0)) / chars.length) * 100}%`;
  }

  function renderTabs(): void {
    for (const [id, b] of tabBtns) {
      b.setAttribute('aria-selected', String(id === step));
      b.classList.toggle('on', id === step);
    }
  }

  function strokeStatus(): string {
    const n = board.strokeCount;
    const k = Math.min(board.currentStroke + 1, n);
    return `Stroke ${k} of ${n}`;
  }

  function renderResult(result: Result, report: QuizReport, recorded: boolean, gaveUp: boolean): void {
    const c = char();
    const label = RESULT_LABEL[result];
    const cd = card(c);
    const detail: string[] = [];
    if (report.misses) detail.push(`${report.misses} wrong stroke${report.misses === 1 ? '' : 's'}`);
    if (report.shown) detail.push(`${report.shown} shown`);
    let when = '';
    if (recorded && cd) when = cd.box >= TOP_BOX && result === 'clean' ? `Next review ${relativeDay(cd.due, localDate())} · top box` : `Next review ${relativeDay(cd.due, localDate())}`;
    const last = index === chars.length - 1;
    actions.replaceChildren(
      h(
        'div',
        { class: `result r-${result}`, 'data-result': result },
        h('div', { class: 'result-head' }, result === 'clean' ? icon('check') : null, h('span', { lang: 'zh' }, label.zh), h('span', {}, label.en)),
        h('p', {}, gaveUp ? 'Shown stroke by stroke' : detail.length ? detail.join(' · ') : `All ${report.strokes} strokes, none wrong`),
        recorded ? h('p', { class: 'when' }, when) : h('p', { class: 'when' }, 'Practice only: the first try counts'),
      ),
      h(
        'div',
        { class: 'row' },
        button('Write again', 'replay', () => go('write'), 'btn ghost'),
        button(last ? 'Finish' : 'Next', 'next', () => advance(), 'btn primary'),
      ),
    );
    renderProgress();
  }

  function finishWrite(report: QuizReport, gaveUp = false): void {
    const c = char();
    const result = grade(report.misses, report.shown, report.strokes, gaveUp);
    let recorded = false;
    if (!results.has(c)) {
      results.set(c, result);
      const now = new Date();
      recordReview({ char: c, at: now.toISOString(), date: localDate(now), result, misses: report.misses, shown: report.shown, strokes: report.strokes });
      recorded = true;
    }
    wroteOnce = true;
    renderPrompt();
    status.textContent = '';
    renderResult(result, report, recorded, gaveUp);
  }

  function go(next: Step): void {
    step = next;
    renderTabs();
    renderPrompt();
    board.stop();
    status.textContent = '';
    if (step === 'watch') {
      actions.replaceChildren(
        h(
          'div',
          { class: 'row' },
          button('Replay', 'replay', () => void board.watch(), 'btn ghost'),
          button('One stroke', 'step', () => void board.step(), 'btn ghost'),
          button('Trace it', 'next', () => go('trace'), 'btn primary'),
        ),
      );
      status.textContent = `${board.strokeCount} stroke${board.strokeCount === 1 ? '' : 's'}`;
      void board.watch();
    } else if (step === 'trace') {
      const restart = () => go('trace');
      actions.replaceChildren(h('div', { class: 'row' }, button('Start over', 'replay', restart, 'btn ghost'), button('Watch again', 'play', () => go('watch'), 'btn ghost')));
      status.textContent = strokeStatus();
      board.quiz('trace', {
        onStroke: () => (status.textContent = strokeStatus()),
        onMiss: (revealed) => (status.textContent = revealed ? `${strokeStatus()} · follow the highlighted stroke` : `${strokeStatus()} · try that stroke again`),
        onDone: () => {
          status.textContent = 'Traced!';
          actions.replaceChildren(
            h('div', { class: 'row' }, button('Trace again', 'replay', restart, 'btn ghost'), button('Write from memory', 'next', () => go('write'), 'btn primary')),
          );
        },
      });
    } else {
      const counts = h('span', { class: 'misses' });
      const hintBtn = button('Hint', 'hint', () => {
        board.hint();
        update();
      }, 'btn ghost');
      const update = (extra = '') => {
        status.textContent = strokeStatus() + extra;
        counts.textContent = board.shownCount ? `${board.shownCount} shown` : '';
      };
      actions.replaceChildren(
        h(
          'div',
          { class: 'row' },
          hintBtn,
          button('Show me', 'eye', () => {
            const report = { misses: 0, shown: board.strokeCount, strokes: board.strokeCount };
            void board.watch();
            finishWrite(report, true);
          }, 'btn ghost'),
          counts,
        ),
      );
      update();
      board.quiz('write', {
        onStroke: () => update(),
        onMiss: (revealed) => update(revealed ? ' · here it is' : ' · not quite'),
        onDone: (report) => finishWrite(report),
      });
    }
  }

  async function show(i: number): Promise<void> {
    index = i;
    wroteOnce = false;
    const c = char();
    const token = ++loadToken;
    renderProgress();
    board.stop();
    board.el.classList.add('loading');
    status.textContent = 'Loading strokes…';
    actions.replaceChildren();
    await lookupPinyin([c]).catch(() => {});
    step = card(c)?.box ? 'write' : 'watch';
    renderTabs();
    renderPrompt();
    try {
      const data = await loadStrokes(c);
      if (token !== loadToken) return;
      await board.load(c, data, settings().leniency);
      board.el.classList.remove('loading');
      go(step);
    } catch (err) {
      if (token !== loadToken) return;
      board.el.classList.remove('loading');
      status.textContent = err instanceof NoStrokeData ? `There's no stroke data for ${c}.` : String((err as Error).message ?? err);
      actions.replaceChildren(h('div', { class: 'row' }, button('Try again', 'replay', () => void show(index), 'btn ghost'), button('Skip', 'next', () => advance(), 'btn primary')));
    }
  }

  function advance(): void {
    if (index < chars.length - 1) void show(index + 1);
    else summary();
  }

  function summary(): void {
    board.stop();
    const today = localDate();
    const st = streak(getData().reviews, today);
    const again = chars.filter((c) => results.get(c) && results.get(c) !== 'clean');
    const rows = chars.map((c) => {
      const r = results.get(c);
      const cd = card(c);
      return h(
        'li',
        {},
        h('a', { class: 'sum-char', lang: 'zh', href: `#/char/${encodeURIComponent(c)}` }, c),
        h('span', { class: `chip ${r ? `r-${r}` : ''}` }, r ? RESULT_LABEL[r].en : 'Skipped'),
        h('span', { class: 'sum-when' }, cd && r ? `next ${relativeDay(cd.due, today)}` : ''),
      );
    });
    const clean = [...results.values()].filter((r) => r === 'clean').length;
    container.replaceChildren(
      h(
        'div',
        { class: 'screen summary' },
        h('header', { class: 'topbar' }, h('a', { class: 'icon-btn', href: opts.back, 'aria-label': 'Close' }, icon('close')), h('div', { class: 'top-title' }, h('span', { class: 'zh', lang: 'zh' }, '练完了'), h('span', { class: 'en' }, 'Session done')), h('span', { class: 'icon-btn placeholder' })),
        h(
          'main',
          { class: 'summary-main' },
          h('p', { class: 'summary-big' }, `${clean} of ${results.size} clean`),
          st.days ? h('p', { class: 'streak-line' }, icon('flame'), `${st.days}-day streak`) : null,
          h('ul', { class: 'summary-list' }, ...rows),
          h(
            'div',
            { class: 'row' },
            again.length ? h('a', { class: 'btn ghost', href: `#/practise/${encodeURIComponent(again.join(''))}?back=${encodeURIComponent(opts.back)}` }, icon('replay'), 'Practise the misses') : null,
            h('a', { class: 'btn primary', href: opts.back }, 'Done'),
          ),
          h('p', { class: 'fine' }, `Review intervals: ${INTERVALS.slice(1).join(', ')} days. Misses can be practised again now, but only the first try is graded.`),
        ),
      ),
    );
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '1') go('watch');
    else if (e.key === '2') go('trace');
    else if (e.key === '3') go('write');
    else if (e.key === 'Enter' && results.has(char()) && actions.querySelector('.result')) advance();
  };
  document.addEventListener('keydown', onKey);

  if (chars.length) void show(0);
  else container.replaceChildren(h('div', { class: 'screen empty' }, h('p', {}, 'Nothing to practise.'), h('a', { class: 'btn', href: opts.back }, 'Back')));

  return () => {
    loadToken++;
    document.removeEventListener('keydown', onKey);
    board.destroy();
  };
}

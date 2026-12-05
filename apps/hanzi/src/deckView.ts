import { deck as findDeck, info } from './decks';
import { deckProgress, practiseHref } from './home';
import { due, localDate } from './schedule';
import { addChars, cards, setLastDeck, settings } from './store';
import { prefetch, savedChars } from './strokes';
import { h, icon, kids, pinyinEl } from './ui';

/** Box → tile colour class: new, learning (1–3), known (4–5), solid (6). */
export function boxClass(box: number | undefined): string {
  if (box == null) return 'b-none';
  if (box === 0) return 'b-new';
  if (box <= 3) return 'b-learning';
  if (box <= 5) return 'b-known';
  return 'b-solid';
}

export function openDeck(container: HTMLElement, id: string): () => void {
  const d = findDeck(id);
  if (!d) {
    location.hash = '#/';
    return () => {};
  }
  setLastDeck(d.id);
  const back = `#/deck/${d.id}`;
  let showAll = false;

  const grid = h('div', { class: 'tiles' });
  const buttons = h('div', { class: 'deck-actions' });
  const summary = h('p', { class: 'deck-summary' });
  const offline = h('p', { class: 'fine offline' });

  const toggle =
    d.chars !== d.all
      ? h(
          'div',
          { class: 'seg', role: 'group', 'aria-label': 'Which characters' },
          h('button', { class: 'on', 'data-v': 'new', onclick: () => setAll(false) }, `New here (${[...d.chars].length})`),
          h('button', { 'data-v': 'all', onclick: () => setAll(true) }, `Whole ${d.kind === 'poem' ? 'poem' : d.kind === 'hsk' ? 'level' : 'story'} (${[...d.all].length})`),
        )
      : null;

  function setAll(v: boolean): void {
    showAll = v;
    toggle?.querySelectorAll('button').forEach((b) => b.classList.toggle('on', (b.dataset.v === 'all') === v));
    draw();
  }

  function draw(): void {
    const list = [...(showAll ? d!.all : d!.chars)];
    const all = cards();
    const today = localDate();
    grid.replaceChildren(
      ...list.map((c) => {
        const cd = all.get(c);
        const inf = info(c);
        const isDue = cd && cd.due <= today;
        return h(
          'a',
          { class: `tile ${boxClass(cd?.box)}${isDue ? ' due' : ''}`, href: `#/char/${encodeURIComponent(c)}`, title: inf ? `${inf.py} · ${inf.gloss}` : c, 'data-char': c },
          h('span', { class: 'tile-py' }, inf?.py ?? ''),
          h('span', { class: 'tile-hz', lang: 'zh' }, c),
        );
      }),
    );
    const fresh = list.filter((c) => !all.has(c));
    const dueHere = due(
      list.map((c) => all.get(c)!).filter(Boolean),
      today,
    ).map((c) => c.char);
    const started = list.filter((c) => all.has(c));
    const n = settings().batch;
    const p = deckProgress(d!, list.join(''));
    summary.textContent = `${p.total} characters · ${p.started} started · ${p.known} known well`;
    buttons.replaceChildren(...kids(
      fresh.length
        ? h(
            'button',
            {
              class: 'btn primary',
              onclick: () => {
                const batch = fresh.slice(0, n);
                addChars(batch);
                location.hash = practiseHref(batch, back);
              },
            },
            icon('plus'),
            `Learn ${Math.min(n, fresh.length)} new`,
            h('span', { class: 'btn-sub', lang: 'zh' }, fresh.slice(0, n).join('')),
          )
        : null,
      dueHere.length ? h('a', { class: 'btn', href: practiseHref(dueHere, back) }, icon('brush'), `Review ${dueHere.length} due`) : null,
      started.length ? h('a', { class: 'btn ghost', href: practiseHref(started, back) }, icon('replay'), `Write all ${started.length} started`) : null,
    ));
  }

  const legend = h(
    'div',
    { class: 'legend', 'aria-hidden': 'true' },
    h('span', { class: 'b-none' }, 'not started'),
    h('span', { class: 'b-learning' }, 'learning'),
    h('span', { class: 'b-known' }, 'known'),
    h('span', { class: 'b-solid' }, 'solid'),
    h('span', { class: 'due-key' }, 'due'),
  );

  const title =
    d.kind === 'hsk'
      ? h('div', { class: 'top-title' }, h('span', { class: 'zh' }, d.title), h('span', { class: 'en' }, d.level === 1 ? 'HSK 1 · 150 words' : 'HSK 2 · 150 more words'))
      : h('div', { class: 'top-title' }, h('span', { class: 'zh', lang: 'zh' }, d.title), h('span', { class: 'en' }, d.en));

  container.replaceChildren(
    h(
      'div',
      { class: 'screen deck' },
      h('header', { class: 'topbar' }, h('a', { class: 'icon-btn', href: '#/', 'aria-label': 'Home' }, icon('back')), title, h('span', { class: 'icon-btn placeholder' })),
      h(
        'main',
        { class: 'deck-main' },
        d.titlePy ? h('p', { class: 'deck-py' }, pinyinEl(d.titlePy)) : null,
        d.kind !== 'hsk' ? h('p', { class: 'fine' }, h('a', { href: `../tingdu/#/read/${d.id}` }, 'Read it in Tīngdú'), d.chars !== d.all ? ' · “New here” leaves out characters from earlier stories.' : '') : null,
        summary,
        buttons,
        toggle,
        grid,
        legend,
        offline,
      ),
    ),
  );
  draw();

  // offline status, and a way to fetch the whole deck's strokes in one go
  void savedChars().then((saved) => {
    const list = [...d.all];
    const have = list.filter((c) => saved.has(c)).length;
    if (have === list.length) {
      offline.textContent = 'All of this deck’s stroke data is saved for offline use.';
      return;
    }
    const btn = h('button', { class: 'link' }, 'Save the rest for offline');
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const missing = list.filter((c) => !saved.has(c));
      const failed = await prefetch(missing, (k) => (btn.textContent = `Saving… ${k}/${missing.length}`));
      offline.textContent = failed ? `Saved ${missing.length - failed}; ${failed} couldn’t be downloaded.` : 'All of this deck’s stroke data is saved for offline use.';
    });
    offline.replaceChildren(`Stroke data saved offline for ${have} of ${list.length}. `, btn);
  });

  return () => {};
}

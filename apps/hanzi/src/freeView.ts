import { describe, hanzi, info, lookupPinyin } from './decks';
import { practiseHref } from './home';
import { addChars } from './store';
import { load, save } from './storage';
import { h, icon } from './ui';

const RECENT = 'hanzi.free';
const MAX_CHARS = 40;

/** Free practice: any characters, typed or pasted. */
export function openFree(container: HTMLElement): () => void {
  const input = h('textarea', {
    class: 'free-input',
    lang: 'zh',
    rows: 3,
    placeholder: '输入汉字 · type or paste characters',
    'aria-label': 'Characters to practise',
    autocapitalize: 'off',
    autocomplete: 'off',
    spellcheck: 'false',
  });
  const preview = h('div', { class: 'tiles small' });
  const note = h('p', { class: 'fine' });
  const go = h('button', { class: 'btn primary', disabled: true }, icon('brush'), 'Practise');
  const recent = h('div', { class: 'recent' });

  let chars: string[] = [];
  let token = 0;

  async function refresh(): Promise<void> {
    const t = ++token;
    chars = hanzi(input.value).slice(0, MAX_CHARS);
    go.disabled = !chars.length;
    go.lastChild!.textContent = chars.length ? `Practise ${chars.length}` : 'Practise';
    const outside = chars.filter((c) => !info(c));
    if (outside.length) await lookupPinyin(outside).catch(() => {});
    if (t !== token) return;
    preview.replaceChildren(
      ...chars.map((c) => {
        const d = describe(c);
        return h('span', { class: 'tile b-none', title: d.gloss }, h('span', { class: 'tile-py' }, d.py), h('span', { class: 'tile-hz', lang: 'zh' }, c));
      }),
    );
    note.textContent = hanzi(input.value).length > MAX_CHARS ? `Only the first ${MAX_CHARS} distinct characters are used.` : outside.length ? `${outside.join('')}: not in the built-in decks, so pinyin only, no gloss.` : '';
  }

  function start(list: string[]): void {
    const text = list.join('');
    const prev = load<string[]>(RECENT, []).filter((s) => s !== text);
    save(RECENT, [text, ...prev].slice(0, 8));
    addChars(list);
    location.hash = practiseHref(list, '#/free');
  }

  input.addEventListener('input', () => void refresh());
  go.addEventListener('click', () => chars.length && start(chars));

  const prev = load<string[]>(RECENT, []);
  if (prev.length) {
    recent.append(h('h3', {}, 'Recent'), ...prev.map((s) => h('button', { class: 'pill', lang: 'zh', onclick: () => start([...s]) }, s)));
  }

  container.replaceChildren(
    h(
      'div',
      { class: 'screen free' },
      h('header', { class: 'topbar' }, h('a', { class: 'icon-btn', href: '#/', 'aria-label': 'Home' }, icon('back')), h('div', { class: 'top-title' }, h('span', { class: 'zh', lang: 'zh' }, '自由练习'), h('span', { class: 'en' }, 'Free practice')), h('span', { class: 'icon-btn placeholder' })),
      h(
        'main',
        { class: 'free-main' },
        h('p', {}, 'Any Chinese characters: your name, a word you saw today, a line from a message. Each one is watched, traced and written, then joins your reviews.'),
        input,
        preview,
        note,
        h('div', { class: 'row' }, go),
        recent,
      ),
    ),
  );
  input.focus();
  return () => {};
}

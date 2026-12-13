import './style.css';
import { openChar } from './charView';
import { openData } from './dataView';
import { hanzi } from './decks';
import { openDeck } from './deckView';
import { openFree } from './freeView';
import { openHome } from './home';
import { openPractice } from './practice';
import { h } from './ui';

const app = document.getElementById('app')!;
let cleanup: () => void = () => {};
const scrolls = new Map<string, number>();
let current = '';

/** Routes: #/  #/deck/<id>  #/char/<字>?back=…  #/practise/<字字>?back=…  #/free  #/data */
async function route(): Promise<void> {
  if (current) scrolls.set(current, window.scrollY);
  cleanup();
  cleanup = () => {};
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const params = new URLSearchParams(query);
  const [page, arg] = path.split('/').map((s) => decodeURIComponent(s));
  const back = params.get('back') || '#/';
  current = location.hash;
  document.documentElement.classList.toggle('drawing', page === 'practise');
  try {
    if (page === 'deck' && arg) {
      cleanup = openDeck(app, arg);
      document.title = '写字 Hanzi';
    } else if (page === 'char' && arg) {
      cleanup = await openChar(app, [...arg][0], back);
      document.title = `${[...arg][0]} · 写字`;
    } else if (page === 'practise' && arg) {
      cleanup = openPractice(app, { chars: hanzi(arg), back });
      document.title = '练习 · 写字';
    } else if (page === 'free') {
      cleanup = openFree(app);
      document.title = '自由练习 · 写字';
    } else if (page === 'data') {
      cleanup = openData(app);
      document.title = '数据 · 写字';
    } else {
      cleanup = openHome(app);
      document.title = '写字 Hanzi';
    }
  } catch (err) {
    app.replaceChildren(h('div', { class: 'screen empty' }, h('p', {}, `Something went wrong: ${String(err)}`), h('a', { href: '#/', class: 'btn' }, 'Home')));
  }
  window.scrollTo(0, scrolls.get(location.hash) ?? 0);
}

window.addEventListener('hashchange', () => void route());
void route();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

import './style.css';
import { openList } from './listView';
import { openNote } from './noteView';
import { openSettings } from './settingsView';
import * as store from './store';
import { h } from './ui';

const app = document.getElementById('app')!;
const view = h('main', { class: 'view' });
app.append(view);

let cleanup = () => {};

function route(): void {
  cleanup();
  document.querySelectorAll('dialog.sheet').forEach((d) => d.remove());
  const [path] = location.hash.replace(/^#\/?/, '').split('?');
  const [page, arg] = path.split('/').map(decodeURIComponent);
  view.dataset.page = page || 'list';
  if (page === 'note' && arg) cleanup = openNote(view, arg);
  else if (page === 'settings') cleanup = openSettings(view);
  else cleanup = openList(view);
  window.scrollTo(0, 0);
}

store
  .init()
  .then(() => {
    window.addEventListener('hashchange', route);
    route();
  })
  .catch((e) => {
    view.replaceChildren(
      h('div', { class: 'empty' },
        h('h2', {}, 'Storage unavailable'),
        h('p', {}, 'This browser won’t let the page use IndexedDB, which holds the notes. Private browsing modes sometimes block it.'),
        h('p', { class: 'muted small' }, String((e as Error)?.message ?? e))),
    );
  });

import './style.css';
import { Practice } from './practice';
import { renderProgress } from './progressView';
import { h } from './ui';

const app = document.getElementById('app')!;
const main = h('main', {});
const tabs = {
  practice: h('a', { href: '#/' }, 'Practice'),
  progress: h('a', { href: '#/progress' }, 'Progress'),
};
const header = h(
  'header',
  { class: 'top' },
  h('a', { class: 'brand', href: '#/' }, h('span', { class: 'brand-zh', lang: 'zh-CN' }, '声调'), h('span', {}, 'Tones')),
  h('nav', {}, tabs.practice, tabs.progress),
);
app.append(header, main);

const practice = new Practice(() => (location.hash = '#/progress'));

function route(): void {
  const page = location.hash.startsWith('#/progress') ? 'progress' : 'practice';
  for (const [k, a] of Object.entries(tabs)) {
    if (k === page) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  document.documentElement.dataset.page = page;
  if (page === 'progress') {
    practice.release(true);
    main.replaceChildren(
      renderProgress((item) => {
        practice.show(item);
        location.hash = '#/';
      }),
    );
  } else {
    main.replaceChildren(practice.el);
  }
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
route();

document.addEventListener('keydown', (e) => document.documentElement.dataset.page === 'practice' && practice.key(e, true));
document.addEventListener('keyup', (e) => document.documentElement.dataset.page === 'practice' && practice.key(e, false));

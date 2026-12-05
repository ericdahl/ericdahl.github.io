import './style.css';
import { Coach } from './device';
import { openHistory } from './historyView';
import { openWorkout } from './session';
import { openSetup } from './setupView';
import * as store from './store';
import { h, icon } from './ui';
import type { Plan } from './workout';

const app = document.getElementById('app')!;
const view = h('main', { class: 'view' });
const tabs = [
  { id: 'train', href: '#/', label: 'Train', icon: 'train' },
  { id: 'history', href: '#/history', label: 'History', icon: 'chart' },
];
const nav = h('nav', { class: 'tabs' }, tabs.map((t) => h('a', { href: t.href, 'data-tab': t.id }, icon(t.icon), h('span', {}, t.label))));
app.append(view, nav);

const coach = new Coach();
let cleanup = () => {};

function start(plan: Plan, demo: boolean, speed = 1): void {
  const s = store.settings();
  openWorkout({
    plan,
    demo,
    speed,
    facing: s.facing,
    coach,
    onClose: (next) => {
      if (next === 'demo') {
        startDemo();
      } else if (next === 'history') {
        if (location.hash === '#/history') route();
        else location.hash = '#/history';
      } else route();
    },
  });
}

/** The demo is one open-ended set; ?reps=2&sets=2&rest=20 shows the set and rest flow instead. */
function startDemo(speed = 1, opts: { reps?: number; sets?: number; rest?: number } = {}): void {
  const s = store.settings();
  coach.voice = s.voice;
  coach.beepOn = s.beep;
  const goal: Plan['goal'] = opts.reps ? { kind: 'reps', reps: opts.reps } : { kind: 'open' };
  start({ exercise: 'squat', goal, sets: opts.sets ?? 1, restSec: opts.rest ?? 30 }, true, speed);
}

function route(): void {
  cleanup();
  document.querySelectorAll('dialog.sheet').forEach((d) => d.remove());
  const page = location.hash.replace(/^#\/?/, '').split('?')[0];
  let tab = 'train';
  if (page === 'history') {
    tab = 'history';
    cleanup = openHistory(view);
  } else {
    cleanup = openSetup(view, coach, (plan, demo) => start(plan, demo));
  }
  for (const a of nav.querySelectorAll('a')) a.classList.toggle('on', a.dataset.tab === tab);
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
route();

// ?demo (or #/?demo) plays the demo straight away; ?speed=4 plays it faster.
const params = new URLSearchParams(location.search || location.hash.split('?')[1] || '');
if (params.has('demo')) {
  // once: a reload afterwards shouldn't replay it
  history.replaceState(null, '', location.pathname + location.hash.split('?')[0]);
  const n = (k: string) => Math.max(0, Math.round(Number(params.get(k)))) || undefined;
  startDemo(Math.min(20, Math.max(0.25, Number(params.get('speed')) || 1)), { reps: n('reps'), sets: n('sets'), rest: n('rest') });
}

import { cameraUnsupported, type Coach } from './device';
import { pictogram } from './draw';
import { EXERCISES, exercise, type ExerciseId } from './exercises';
import { fmtDuration } from './stats';
import * as store from './store';
import { h, icon, stepper } from './ui';
import type { Plan } from './workout';

/** The start screen: pick an exercise and a goal, then start the camera or the demo. */
export function openSetup(view: HTMLElement, coach: Coach, start: (plan: Plan, demo: boolean) => void): () => void {
  let s = store.settings();
  const update = (p: Partial<store.Settings>) => {
    s = store.saveSettings(p);
  };

  const grid = h('div', { class: 'ex-grid', role: 'radiogroup', 'aria-label': 'Exercise' });
  const tip = h('p', { class: 'tip' });
  const startLabel = h('span', {});
  const drawGrid = () => {
    grid.replaceChildren(
      ...EXERCISES.map((ex) => {
        const on = ex.id === s.exercise;
        const b = h(
          'button',
          {
            class: `ex${on ? ' on' : ''}`,
            role: 'radio',
            'aria-checked': String(on),
            'data-ex': ex.id,
            onclick: () => {
              update({ exercise: ex.id as ExerciseId });
              drawGrid();
            },
          },
          h('span', { class: 'ex-name' }, ex.name),
          h('span', { class: 'ex-cam' }, ex.camera === 'side' ? 'side-on' : 'facing'),
        );
        b.insertAdjacentHTML('afterbegin', pictogram(ex.id));
        return b;
      }),
    );
    const ex = exercise(s.exercise);
    tip.replaceChildren(icon('camera'), h('span', {}, ex.cameraTip));
    startLabel.textContent = `Start ${ex.name.toLowerCase()}`;
  };

  // goal
  const goalSeg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Goal' });
  const goalBox = h('div', { class: 'goal-box' });
  const drawGoal = () => {
    goalSeg.replaceChildren(
      ...([
        ['reps', 'Reps'],
        ['time', 'Timer'],
        ['open', 'Just count'],
      ] as const).map(([k, label]) =>
        h('button', { class: s.goalKind === k ? 'on' : '', role: 'radio', 'aria-checked': String(s.goalKind === k), onclick: () => { update({ goalKind: k }); drawGoal(); } }, label),
      ),
    );
    const parts: HTMLElement[] = [];
    if (s.goalKind === 'reps') parts.push(stepper('Reps per set', s.reps, { min: 1, max: 100, step: 1, onchange: (v) => update({ reps: v }) }));
    if (s.goalKind === 'time') parts.push(stepper('Seconds per set', s.seconds, { min: 10, max: 600, step: 5, format: fmtDuration, onchange: (v) => update({ seconds: v }) }));
    parts.push(stepper('Sets', s.sets, { min: 1, max: 10, step: 1, onchange: (v) => { update({ sets: v }); restRow.hidden = v <= 1; } }));
    const restRow = stepper('Rest between sets', s.restSec, { min: 0, max: 300, step: 15, format: fmtDuration, onchange: (v) => update({ restSec: v }) });
    restRow.hidden = s.sets <= 1;
    parts.push(restRow);
    goalBox.replaceChildren(...parts);
  };

  // options
  const toggle = (label: string, key: 'voice' | 'beep') =>
    h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: s[key], onchange: (e) => update({ [key]: (e.target as HTMLInputElement).checked }) }), h('span', { class: 'track', 'aria-hidden': 'true' }), label);
  const camSeg = h('div', { class: 'seg small', role: 'radiogroup', 'aria-label': 'Camera' });
  const drawCam = () =>
    camSeg.replaceChildren(
      ...([
        ['user', 'Front'],
        ['environment', 'Back'],
      ] as const).map(([k, label]) => h('button', { class: s.facing === k ? 'on' : '', role: 'radio', 'aria-checked': String(s.facing === k), onclick: () => { update({ facing: k }); drawCam(); } }, label)),
    );

  const errorEl = h('p', { class: 'error', role: 'alert', hidden: true });
  const unsupported = cameraUnsupported();
  if (unsupported) {
    errorEl.hidden = false;
    errorEl.textContent = `${unsupported} The demo still works.`;
  }

  const plan = (demo: boolean): Plan =>
    demo
      ? { exercise: 'squat', goal: { kind: 'open' }, sets: 1, restSec: 0 }
      : {
          exercise: s.exercise,
          goal: s.goalKind === 'reps' ? { kind: 'reps', reps: s.reps } : s.goalKind === 'time' ? { kind: 'time', seconds: s.seconds } : { kind: 'open' },
          sets: s.sets,
          restSec: s.restSec,
        };

  const go = (demo: boolean) => {
    coach.voice = s.voice;
    coach.beepOn = s.beep;
    coach.unlock(); // inside the tap, for iOS
    start(plan(demo), demo);
  };

  const startBtn = h('button', { class: 'btn primary big', disabled: !!unsupported, onclick: () => go(false) }, icon('camera'), startLabel);
  const demoBtn = h('button', { class: 'btn', onclick: () => go(true) }, icon('play'), 'Watch the demo');

  view.replaceChildren(
    h('header', { class: 'top' }, h('h1', {}, h('img', { class: 'logo', src: './icon.svg', alt: '', width: 30, height: 30 }), 'Reps'), h('a', { class: 'icon-btn', href: '#/history', 'aria-label': 'History' }, icon('chart'))),
    h('p', { class: 'lede' }, 'Prop up your phone, pick an exercise, and the camera counts your reps and watches your form. Video stays on this device.'),
    h('section', { class: 'card stack' }, h('h2', { class: 'section' }, 'Exercise'), grid, tip),
    h('section', { class: 'card stack' }, h('h2', { class: 'section' }, 'Goal'), goalSeg, goalBox),
    h('section', { class: 'card stack' }, h('h2', { class: 'section' }, 'Coach'), h('div', { class: 'row wrap opts' }, toggle('Count out loud', 'voice'), toggle('Beep each rep', 'beep')), h('div', { class: 'row opt-row' }, h('span', {}, 'Camera'), camSeg)),
    errorEl,
    h('div', { class: 'start' }, startBtn),
    demoBtn,
  );
  drawGrid();
  drawGoal();
  drawCam();
  return () => {};
}

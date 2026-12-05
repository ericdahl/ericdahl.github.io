import { pictogram } from './draw';
import { EXERCISES, exercise } from './exercises';
import { exportJsonl, parseJsonl } from './jsonl';
import { flagText } from './session';
import { fmtDuration, localDate, weeklyTotals } from './stats';
import * as store from './store';
import { copyText, download, h, icon, sheet, toast } from './ui';
import { totalFlags, totalReps, type Session } from './workout';

const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const shortFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

function parseDate(d: string): Date {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day);
}

/** History: this week, the last 8 weeks, every session, and export/import. */
export function openHistory(view: HTMLElement): () => void {
  const render = () => {
    const list = store.sessions();
    const weeks = weeklyTotals(list, 8);
    const week = weeks[weeks.length - 1];
    const max = Math.max(10, ...weeks.map((w) => w.reps));

    const thisWeek = h(
      'section',
      { class: 'card stack', 'data-testid': 'week' },
      h('h2', { class: 'section' }, 'This week'),
      h(
        'div',
        { class: 'week-head' },
        h('div', { class: 'big-num' }, h('b', {}, String(week.reps)), h('span', {}, 'reps')),
        h('div', { class: 'week-facts' }, h('span', {}, `${week.sessions} workout${week.sessions === 1 ? '' : 's'}`), h('span', {}, fmtDuration(week.seconds))),
      ),
      Object.keys(week.byExercise).length
        ? h(
            'div',
            { class: 'row wrap' },
            EXERCISES.filter((e) => week.byExercise[e.id] != null).map((e) => h('span', { class: 'chip' }, h('b', {}, String(week.byExercise[e.id])), ` ${e.name.toLowerCase()}`)),
          )
        : null,
      h(
        'div',
        { class: 'bars', role: 'img', 'aria-label': `Reps per week, last 8 weeks: ${weeks.map((w) => w.reps).join(', ')}` },
        weeks.map((w, i) =>
          h(
            'div',
            { class: `bar${i === weeks.length - 1 ? ' now' : ''}` },
            h(
              'div',
              { class: 'bar-track', style: `--h:${Math.max(w.reps ? 4 : 2, (w.reps / max) * 100).toFixed(1)}%` },
              h('div', { class: 'bar-area' }, h('i'), h('span', { class: 'bar-val' }, w.reps ? String(w.reps) : '')),
            ),
            h('span', { class: 'bar-label' }, shortFmt.format(parseDate(w.start))),
          ),
        ),
      ),
    );

    // sessions, grouped by day
    const byDay = new Map<string, Session[]>();
    for (const s of list) {
      const d = localDate(new Date(s.startedAt));
      byDay.set(d, [...(byDay.get(d) ?? []), s]);
    }
    const sessionsCard = h(
      'section',
      { class: 'card stack tight', 'data-testid': 'sessions' },
      h('h2', { class: 'section' }, 'Workouts'),
      list.length
        ? [...byDay.entries()].map(([d, ss]) =>
            h('div', { class: 'day' }, h('h3', { class: 'day-label' }, d === localDate() ? 'Today' : dayFmt.format(parseDate(d))), ss.map((s) => sessionRow(s, render))),
          )
        : h('p', { class: 'empty' }, 'No workouts yet. Finish a set and it shows up here, or watch the demo and save it.'),
    );

    const fileInput = h('input', {
      type: 'file',
      accept: '.jsonl,.json,.txt,application/x-ndjson,text/plain',
      hidden: true,
      onchange: async () => {
        const f = fileInput.files?.[0];
        if (!f) return;
        const { sessions, skipped } = parseJsonl(await f.text());
        const added = store.importSessions(sessions);
        toast(`Imported ${added} workout${added === 1 ? '' : 's'}${skipped ? `, skipped ${skipped} line${skipped === 1 ? '' : 's'}` : ''}`);
        render();
      },
    });
    const exportCard = h(
      'section',
      { class: 'card stack' },
      h('h2', { class: 'section' }, 'Export'),
      h('p', { class: 'muted small' }, 'JSON Lines: one workout per line, with weekly totals, ready for a spreadsheet, jq or an AI.'),
      h(
        'div',
        { class: 'row wrap' },
        h('button', { class: 'btn', disabled: !list.length, onclick: () => download(`reps-${localDate()}.jsonl`, exportJsonl(store.sessions())) }, icon('download'), 'Download .jsonl'),
        h('button', { class: 'btn', disabled: !list.length, onclick: async () => toast((await copyText(exportJsonl(store.sessions()))) ? 'Copied' : "Couldn't copy") }, icon('copy'), 'Copy'),
        'share' in navigator && list.length
          ? h('button', {
              class: 'btn',
              onclick: () => {
                const text = exportJsonl(store.sessions());
                const file = new File([text], `reps-${localDate()}.jsonl`, { type: 'text/plain' });
                const data: ShareData = navigator.canShare?.({ files: [file] }) ? { files: [file] } : { text };
                navigator.share(data).catch(() => {});
              },
            }, icon('share'), 'Share…')
          : null,
        h('button', { class: 'btn ghost', onclick: () => fileInput.click() }, icon('upload'), 'Import'),
        fileInput,
      ),
    );

    view.replaceChildren(h('header', { class: 'top' }, h('h1', {}, 'History')), thisWeek, sessionsCard, exportCard);
  };
  render();
  return () => {};
}

function sessionRow(s: Session, refresh: () => void): HTMLElement {
  const ex = exercise(s.exercise);
  const reps = totalReps(s);
  const flags = Object.entries(totalFlags(s));
  const b = h(
    'button',
    { class: 'session', onclick: () => details(s, refresh) },
    h('span', { class: 'session-main' }, h('b', {}, ex.name), h('span', { class: 'muted small' }, `${s.sets.map((x) => x.reps).join(' · ')}${s.sets.length > 1 ? ` (${s.sets.length} sets)` : ''} · ${fmtDuration(s.durationSec)}${s.demo ? ' · demo' : ''}`), flags.length ? h('span', { class: 'flags small' }, flags.map(([k, n]) => flagText(k, n, ex)).join(', ')) : null),
    h('span', { class: 'session-reps' }, h('b', {}, String(reps)), h('span', { class: 'muted small' }, 'reps')),
  );
  b.insertAdjacentHTML('afterbegin', pictogram(ex.id));
  return b;
}

function details(s: Session, refresh: () => void): void {
  const ex = exercise(s.exercise);
  sheet(ex.name, (close) => [
    h('p', { class: 'muted' }, `${dayFmt.format(new Date(s.startedAt))}, ${timeFmt.format(new Date(s.startedAt))} · ${fmtDuration(s.durationSec)}`),
    h(
      'table',
      { class: 'sets' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Set'), h('th', {}, 'Reps'), h('th', {}, 'Half'), h('th', {}, 'Time'), h('th', {}, 'Form'))),
      h(
        'tbody',
        {},
        s.sets.map((x, i) =>
          h(
            'tr',
            {},
            h('td', {}, String(i + 1)),
            h('td', {}, h('b', {}, String(x.reps))),
            h('td', {}, String(x.half)),
            h('td', {}, fmtDuration(x.durationSec)),
            h('td', { class: 'small' }, Object.entries(x.flags).filter(([k]) => k !== 'shallow').map(([k, n]) => flagText(k, n, ex)).join(', ') || '–'),
          ),
        ),
      ),
    ),
    h(
      'div',
      { class: 'row end' },
      h('button', {
        class: 'btn danger',
        onclick: () => {
          store.deleteSession(s.id);
          close();
          refresh();
          toast('Workout deleted', {
            label: 'Undo',
            run: () => {
              store.saveSession(s);
              refresh();
            },
          });
        },
      }, icon('trash'), 'Delete'),
    ),
  ]);
}

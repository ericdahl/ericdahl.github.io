// The progress page: per-tone averages over time, the tone-pair grid, and the voice range.
import { itemsIn, pairKey, pairLabel, tonesOf, type Item } from './content';
import { render, TONE_NAMES, type Tone } from './pinyin';
import { toneLabel } from './practice';
import { pairStats, practiceDays, toneStats, weakestPair } from './progress';
import { hz, learnedRange, noteName, CALIBRATION_RECORDINGS } from './range';
import { store } from './store';
import { h, svg } from './ui';


function toneName(t: Tone): string {
  return t === 5 ? 'Neutral' : `${toneLabel(t)[0].toUpperCase()}${toneLabel(t).slice(1)}`;
}

/** Daily averages per tone over the last 14 practice days: one line per tone, 0-100. */
function chart(stats: ReturnType<typeof toneStats>, days: string[]): Element {
  // Drawn at about its on-screen size, so the axis text stays readable on a phone.
  const W = Math.round(Math.min(700, Math.max(300, window.innerWidth - 64)));
  const H = W < 500 ? 200 : 230;
  const L = 34;
  const R = 12;
  const T = 12;
  const B = 26;
  const x = (i: number) => (days.length === 1 ? L + (W - L - R) / 2 : L + (i * (W - L - R)) / (days.length - 1));
  const y = (v: number) => T + (1 - v / 100) * (H - T - B);
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': 'Average score per tone, by day' });
  for (const v of [0, 50, 100]) {
    root.append(svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }));
    root.append(svg('text', { x: L - 8, y: y(v) + 4, class: 'axis', 'text-anchor': 'end' }, String(v)));
  }
  const fmt = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const labelAt = days.length <= 4 ? days.map((_, i) => i) : [0, Math.floor((days.length - 1) / 2), days.length - 1];
  for (const i of labelAt) root.append(svg('text', { x: x(i), y: H - 6, class: 'axis', 'text-anchor': days.length === 1 ? 'middle' : i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle' }, fmt(days[i])));
  for (const s of stats) {
    const pts = s.days.filter((d) => days.includes(d.day)).map((d) => ({ i: days.indexOf(d.day), ...d }));
    if (!pts.length) continue;
    const g = svg('g', { class: `series t${s.tone}` });
    if (pts.length > 1) g.append(svg('polyline', { points: pts.map((p) => `${x(p.i)},${y(p.avg)}`).join(' ') }));
    for (const p of pts) {
      // a bigger invisible target for the tooltip than the dot itself
      g.append(svg('circle', { cx: x(p.i), cy: y(p.avg), r: 4 }));
      g.append(svg('circle', { cx: x(p.i), cy: y(p.avg), r: 12, class: 'hit' }, svg('title', {}, `${toneName(s.tone)}, ${fmt(p.day)}: ${p.avg} (${p.n} syllables)`)));
    }
    root.append(g);
  }
  return root;
}

export function renderProgress(practise: (item: Item) => void): HTMLElement {
  const attempts = store.attempts();
  const stats = toneStats(attempts);
  const days = practiceDays(attempts).slice(-14);
  const pairs = pairStats(attempts);
  const weak = weakestPair(attempts);
  const pairItems = itemsIn('pairs');
  const itemsFor = (a: Tone, b: Tone) =>
    pairItems.filter((i) => {
      const [x, y] = tonesOf(i);
      return x === a && y === b;
    });

  const cards = h(
    'div',
    { class: 'tone-cards' },
    stats.map((s) =>
      h(
        'div',
        { class: `card tone-card t${s.tone}` },
        h('div', { class: 'tc-head' }, h('span', { class: 'swatch' }), h('span', {}, toneName(s.tone))),
        h('div', { class: 'tc-num' }, s.recent === null ? '–' : String(s.recent)),
        h('div', { class: 'tc-sub' }, TONE_NAMES[s.tone]),
        h('div', { class: 'tc-sub' }, `${s.n} syllable${s.n === 1 ? '' : 's'}`),
      ),
    ),
  );

  const legend = h(
    'div',
    { class: 'legend' },
    stats.filter((s) => s.n).map((s) => h('span', { class: `lg t${s.tone}` }, h('span', { class: 'swatch' }), toneName(s.tone))),
  );

  const grid = h(
    'table',
    { class: 'pairs' },
    h('caption', {}, 'Average score for each pair of tones (first tone down the side, second across the top). Tap one to practise it.'),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, ''), ([1, 2, 3, 4, 5] as Tone[]).map((b) => h('th', { scope: 'col', class: `t${b}` }, b === 5 ? '·' : String(b))))),
    h(
      'tbody',
      {},
      ([1, 2, 3, 4] as Tone[]).map((a) =>
        h(
          'tr',
          {},
          h('th', { scope: 'row', class: `t${a}` }, String(a)),
          ([1, 2, 3, 4, 5] as Tone[]).map((b) => {
            const p = pairs.get(pairKey(a, b));
            const words = itemsFor(a, b);
            const label = `${pairLabel(a, b)}: ${words.map((w) => w.hanzi).join(', ')}${p ? `, average ${p.avg} over ${p.n}` : ', not tried yet'}`;
            return h(
              'td',
              {},
              h(
                'button',
                {
                  class: `cell${p ? '' : ' empty'}${weak && weak.key === pairKey(a, b) ? ' weakest' : ''}`,
                  style: p ? `--v:${p.avg}` : null,
                  title: label,
                  'aria-label': label,
                  onclick: () => practise(words[0]),
                },
                h('span', { class: 'cell-num' }, p ? String(p.avg) : '–'),
                h('span', { class: 'cell-word', lang: 'zh-CN' }, words[0]?.hanzi ?? ''),
              ),
            );
          }),
        ),
      ),
    ),
  );

  let weakEl: HTMLElement;
  if (weak) {
    const words = itemsFor(weak.a, weak.b);
    weakEl = h(
      'div',
      { class: 'card weak' },
      h('div', { class: 'weak-label' }, 'Weakest pair'),
      h('div', { class: 'weak-pair' }, h('span', { class: `t${weak.a}` }, String(weak.a)), ' + ', h('span', { class: `t${weak.b}` }, weak.b === 5 ? 'neutral' : String(weak.b))),
      h('div', { class: 'weak-words', lang: 'zh-CN' }, words.map((w) => h('span', {}, w.hanzi, ' ', h('i', {}, render(w.py))))),
      h('div', { class: 'tc-sub' }, `Average ${weak.avg} over the last ${Math.min(10, weak.n)} tr${weak.n === 1 ? 'y' : 'ies'}`),
      h('button', { class: 'primary', onclick: () => practise(words[0]) }, `Practise ${pairLabel(weak.a, weak.b)}`),
    );
  } else {
    weakEl = h('p', { class: 'muted' }, 'Say a few tone pairs and the weakest one shows up here.');
  }

  const v = store.voice();
  const r = learnedRange(v);
  const rangeText = r
    ? `${noteName(r.lo)}–${noteName(r.hi)} · ${Math.round(hz(r.lo))}–${Math.round(hz(r.hi))} Hz, from your last ${v.recordings} recording${v.recordings === 1 ? '' : 's'}.`
    : `Still learning: ${Math.min(v.recordings, CALIBRATION_RECORDINGS)} of ${CALIBRATION_RECORDINGS} recordings so far.`;

  const el = h(
    'section',
    { class: 'progress' },
    h('h2', {}, 'By tone'),
    h('p', { class: 'muted' }, attempts.length ? `Average of the last 30 syllables of each tone. ${attempts.length} recording${attempts.length === 1 ? '' : 's'} over ${practiceDays(attempts).length} day${practiceDays(attempts).length === 1 ? '' : 's'}.` : 'Nothing recorded yet. Scores appear here after you practise.'),
    cards,
    days.length ? h('div', { class: 'card chart-card' }, h('h3', {}, 'Average score by day'), legend, chart(stats, days)) : null,
    h('h2', {}, 'Tone pairs'),
    weakEl,
    h('div', { class: 'card grid-card' }, grid),
    h('h2', {}, 'Your voice'),
    h(
      'div',
      { class: 'card voice-card' },
      h('p', {}, 'The plot’s levels 1–5 span your own range: the 5th to 95th percentile of the pitches in your recent recordings.'),
      h('p', { class: 'range' }, rangeText),
      h(
        'div',
        { class: 'row' },
        h(
          'button',
          {
            onclick: () => {
              if (confirm('Forget your voice range? It is learned again from your next few recordings.')) {
                store.resetVoice();
                el.replaceWith(renderProgress(practise));
              }
            },
          },
          'Reset voice range',
        ),
        h(
          'button',
          {
            class: 'danger',
            onclick: () => {
              if (confirm('Delete all scores? This can’t be undone.')) {
                store.clearAttempts();
                el.replaceWith(renderProgress(practise));
              }
            },
          },
          'Clear scores',
        ),
      ),
    ),
    h(
      'details',
      { class: 'card about' },
      h('summary', {}, 'How scoring works'),
      h('p', {}, 'Your voice’s pitch is measured about 100 times a second, on this device. The voiced part of what you said is split into syllables and each one is converted into semitones within your range, trimmed at the edges and stretched to a common length.'),
      h('p', {}, 'Each syllable is then compared with all four tone shapes, mostly by shape and direction, plus how high it sits once your range is known. The score is how close it came to the target shape; “sounded like” is the closest shape.'),
      h('p', {}, 'Third tones are scored forgivingly: in normal speech a third tone often only dips low without rising again, and before another tone that “half third” is correct. A third tone before another third tone is said as a second tone (你好 ní hǎo).'),
    ),
  );
  return el;
}

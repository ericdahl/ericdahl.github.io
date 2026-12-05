// The practice screen: the word, the plot, hear-it buttons and the hold-to-speak button.
import { analyse, type Analysis } from './analyse';
import { audioSupported, context, hum, Mic, MicError, now, plannedDuration } from './audio';
import { byId, DECKS, hanziChars, itemsIn, tonesOf, type Deck, type Item } from './content';
import { voicedLive } from './contour';
import { mark, render, renderParts, spokenTones, syllables, targets, type Shape, type Target, type Tone } from './pinyin';
import { Plot } from './plot';
import { addRecording, CALIBRATION_RECORDINGS, learnedRange, midi, provisionalRange, toLevel, type Range } from './range';
import { mandarinVoice, speak, speechAvailable } from './speech';
import { store } from './store';
import { h, icon } from './ui';
import type { PitchFrame } from './yin';

type State = 'idle' | 'starting' | 'recording' | 'analysing';

const TAP_MS = 300;
const MAX_SECONDS = 8;

const ORD = ['', '1st', '2nd', '3rd', '4th', 'neutral'];

const SHAPE_NAMES: Record<Shape, string> = { high: 'high', rise: 'rising', dip: 'dipping', half3: 'low', fall: 'falling', neutral: 'neutral' };

export function toneLabel(t: Tone): string {
  return t === 5 ? 'neutral' : `${ORD[t]} tone`;
}

function verdict(score: number): string {
  if (score >= 85) return 'Excellent';
  if (score >= 70) return 'Good';
  if (score >= 50) return 'Close';
  return 'Try again';
}

/** The range to hum in: learned, or a guess from what's been heard so far, or a middle voice. */
function humRange(): Range {
  const v = store.voice();
  return learnedRange(v) ?? (v.samples.length >= 20 ? provisionalRange(v.samples) : { lo: 50, hi: 61 });
}

export class Practice {
  readonly el: HTMLElement;
  private readonly mic = new Mic();
  private plot!: Plot;
  private state: State = 'idle';
  private item!: Item;
  private tgts: Target[] = [];
  private frames: PitchFrame[] = [];
  private held = false;
  private pressedAt = 0;
  private tapMode = false;
  private armed = true;
  private quietRun = 0;
  private lastVoiced = -1;
  private raf = 0;
  private stopHum: (() => void) | null = null;
  private timer = 0;

  private deckTabs!: HTMLElement;
  private select!: HTMLSelectElement;
  private card!: HTMLElement;
  private resultEl!: HTMLElement;
  private msg!: HTMLElement;
  private recBtn!: HTMLButtonElement;
  private recLabel!: HTMLElement;
  private voiceBtn!: HTMLButtonElement;
  private humBtn!: HTMLButtonElement;
  private status!: HTMLElement;

  constructor(private readonly goProgress: () => void) {
    this.el = this.build();
    this.mic.onFrames = (f) => this.onFrames(f);
    const prefs = store.prefs();
    this.show(byId(prefs.item[prefs.deck] ?? '') ?? itemsIn(prefs.deck)[0]);
    document.addEventListener('visibilitychange', () => {
      // Let go of the microphone in the background; the next press asks for it again.
      if (document.hidden) {
        this.release(true);
        this.mic.stop();
      }
    });
    if (!audioSupported()) this.notice('This browser doesn’t support Web Audio, so it can’t hum the tones or track your pitch.');
  }

  private build(): HTMLElement {
    this.deckTabs = h(
      'div',
      { class: 'decks', role: 'tablist', 'aria-label': 'What to practise' },
      DECKS.map((d) => h('button', { role: 'tab', 'data-deck': d.id, onclick: () => this.switchDeck(d.id) }, d.label)),
    );
    this.select = h('select', { 'aria-label': 'Choose what to say', onchange: () => this.show(byId(this.select.value)!) });
    const picker = h(
      'div',
      { class: 'picker' },
      h('button', { class: 'icon-btn', 'aria-label': 'Previous', onclick: () => this.step(-1) }, icon('prev')),
      this.select,
      h('button', { class: 'icon-btn', 'aria-label': 'Next', onclick: () => this.step(1) }, icon('next')),
    );
    this.card = h('div', { class: 'card word' });
    const canvas = h('canvas', { class: 'plot', role: 'img', 'aria-label': 'Pitch plot: the target tone contour, and your voice' });
    this.msg = h('div', { class: 'plot-msg', 'aria-live': 'polite' });
    const plotWrap = h('div', { class: 'card plot-card' }, canvas, this.msg);
    this.resultEl = h('div', { class: 'result', 'aria-live': 'polite' });

    this.humBtn = h('button', { class: 'side-btn', onclick: () => this.playHum() }, icon('hum'), h('span', {}, 'Hum it'));
    this.voiceBtn = h('button', { class: 'side-btn', onclick: () => this.say(), hidden: true }, icon('speaker'), h('span', {}, 'Voice'));
    this.recLabel = h('span', { class: 'rec-label' }, 'Hold to speak');
    this.recBtn = h('button', { class: 'rec', 'aria-label': 'Hold to speak', 'aria-pressed': 'false' }, icon('mic'));
    const rec = h('div', { class: 'rec-wrap' }, this.recBtn, this.recLabel);
    const controls = h('div', { class: 'controls' }, this.humBtn, rec, h('div', { class: 'side-slot' }, this.voiceBtn));
    this.status = h('p', { class: 'status' });

    const b = this.recBtn;
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      try {
        b.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic events */
      }
      void this.press();
    });
    b.addEventListener('pointerup', () => this.release());
    b.addEventListener('pointercancel', () => this.release());
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('keydown', (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault();
        void this.press();
      }
    });
    b.addEventListener('keyup', (e) => {
      if (e.key === ' ' || e.key === 'Enter') this.release();
    });

    // Two columns on wide screens; on phones the columns dissolve and CSS orders the parts.
    const el = h(
      'section',
      { class: 'practice' },
      h('div', { class: 'col col-a' }, this.deckTabs, picker, this.card, this.resultEl),
      h('div', { class: 'col col-b' }, plotWrap, h('div', { class: 'dock' }, controls, this.status)),
    );
    this.plot = new Plot(canvas);

    if (speechAvailable()) {
      const update = () => (this.voiceBtn.hidden = !mandarinVoice(update));
      update();
    }
    return el;
  }

  /** Keyboard shortcuts while this page is showing. */
  key(e: KeyboardEvent, down: boolean): void {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'SELECT' || tag === 'INPUT' || tag === 'BUTTON' || tag === 'SUMMARY' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ') {
      e.preventDefault();
      if (down && !e.repeat) void this.press();
      if (!down) this.release();
    } else if (down && e.key === 'ArrowRight') this.step(1);
    else if (down && e.key === 'ArrowLeft') this.step(-1);
    else if (down && e.key.toLowerCase() === 'h') this.playHum();
  }

  private switchDeck(deck: Deck): void {
    const id = store.prefs().item[deck];
    this.show(byId(id ?? '') ?? itemsIn(deck)[0]);
  }

  private step(d: number): void {
    const list = itemsIn(this.item.deck);
    const i = list.findIndex((x) => x.id === this.item.id);
    this.show(list[(i + d + list.length) % list.length]);
  }

  /** Shows an item (also used by the progress page's "practise" links). */
  show(item: Item): void {
    if (this.state === 'recording') this.release(true);
    this.stopHum?.();
    this.item = item;
    const tones = tonesOf(item);
    this.tgts = targets(tones);
    const prefs = store.prefs();
    store.setPrefs({ deck: item.deck, item: { ...prefs.item, [item.deck]: item.id } });

    for (const b of this.deckTabs.querySelectorAll('button')) b.setAttribute('aria-selected', String(b.dataset.deck === item.deck));
    this.select.replaceChildren();
    const groups = new Map<string, HTMLOptGroupElement>();
    for (const it of itemsIn(item.deck)) {
      let g = groups.get(it.group);
      if (!g) {
        g = h('optgroup', { label: it.deck === 'pairs' ? `Tones ${it.group}` : it.group });
        groups.set(it.group, g);
        this.select.append(g);
      }
      g.append(h('option', { value: it.id }, `${it.hanzi.replace(/[。？！，]/g, '')}  ${render(it.py)} · ${it.en}`));
    }
    if (item.deck === 'phrases') this.select.replaceChildren(...[...this.select.querySelectorAll('option')]);
    this.select.value = item.id;

    const said = spokenTones(tones);
    const changed = said.some((t, i) => t !== tones[i]);
    let ci = 0;
    const hanzi = h(
      'div',
      { class: 'hanzi', lang: 'zh-CN' },
      [...item.hanzi].map((c) => (/\p{Script=Han}/u.test(c) ? h('span', { class: `t${tones[ci++]}` }, c) : h('span', { class: 'punct' }, c))),
    );
    const py = h(
      'div',
      { class: 'pinyin' },
      renderParts(item.py).map((p) => (p.syllable >= 0 ? h('span', { class: `t${tones[p.syllable]}` }, p.text) : p.text)),
    );
    const tonesLine = h(
      'div',
      { class: 'tone-line' },
      this.tgts.map((t) =>
        h(
          'span',
          { class: `tone-tag t${t.said}`, title: t.said === 5 ? 'neutral tone' : `Chao tone letters ${t.chao}: start and end height on a 1-5 scale` },
          h('b', {}, t.said === 5 ? '·' : String(t.said)),
          ` ${SHAPE_NAMES[t.shape]}${t.said === 5 ? '' : ` ${t.chao}`}`,
        ),
      ),
    );
    const saidLine = h('div', { class: 'said', hidden: !changed }, 'said ', h('b', {}, render(item.py, said)), ' · a 3rd tone before a 3rd becomes a 2nd');
    this.card.replaceChildren(hanzi, py, saidLine, h('div', { class: 'en' }, item.en), tonesLine);
    this.plot.setTargets(this.tgts);
    this.showTip();
    this.message('');
    this.updateStatus();
  }

  private updateStatus(): void {
    const v = store.voice();
    const r = learnedRange(v);
    this.status.replaceChildren(
      r
        ? h('span', {}, 'Scaled to your voice range. ', h('a', { href: '#/progress', onclick: (e: Event) => (e.preventDefault(), this.goProgress()) }, 'Progress'))
        : h('span', {}, `Learning your voice range: ${Math.min(v.recordings, CALIBRATION_RECORDINGS)} of ${CALIBRATION_RECORDINGS} recordings.`),
    );
  }

  private message(text: string, kind: 'info' | 'error' = 'info'): void {
    this.msg.textContent = text;
    this.msg.className = `plot-msg ${kind}`;
    this.msg.hidden = !text;
  }

  private showTip(): void {
    this.resultEl.replaceChildren(
      h(
        'div',
        { class: 'card tip' },
        h('p', {}, h('b', {}, 'Hold the mic button'), ' and say it, then let go. Or tap once: it listens until you stop.'),
        h('p', {}, 'The coloured band is the target, on levels 1 (low) to 5 (high) of your own voice. Your pitch is drawn over it as a line.'),
      ),
    );
  }

  private notice(text: string): void {
    this.resultEl.replaceChildren(h('div', { class: 'notice', role: 'alert' }, text));
  }

  private playHum(): void {
    if (!audioSupported()) return;
    this.stopHum?.();
    if (this.state === 'recording') return;
    const r = hum(this.tgts, humRange());
    this.humBtn.classList.add('active');
    let stopped = false;
    const tick = () => {
      if (stopped) return;
      const f = (now() - r.start) / r.duration;
      if (f > 1) return end();
      this.plot.setHead(f < 0 ? null : f);
      requestAnimationFrame(tick);
    };
    const end = () => {
      stopped = true;
      this.plot.setHead(null);
      this.humBtn.classList.remove('active');
      this.stopHum = null;
    };
    this.stopHum = () => {
      r.stop();
      end();
    };
    requestAnimationFrame(tick);
  }

  private say(): void {
    this.stopHum?.();
    speak(this.item.hanzi, this.item.deck === 'phrases' ? 0.85 : 0.7);
  }

  private setState(s: State): void {
    this.state = s;
    document.body.dataset.state = s;
    this.recBtn.classList.toggle('recording', s === 'recording');
    this.recBtn.setAttribute('aria-pressed', String(s === 'recording'));
    this.recBtn.replaceChildren(icon(s === 'recording' && this.tapMode ? 'stop' : 'mic'));
    this.recLabel.textContent =
      s === 'starting' ? 'Starting microphone…' : s === 'recording' ? (this.tapMode ? 'Listening… tap to stop' : 'Listening… release when done') : s === 'analysing' ? 'Scoring…' : 'Hold to speak';
  }

  private async press(): Promise<void> {
    if (this.state === 'recording' && this.tapMode) {
      this.finish();
      return;
    }
    if (this.state !== 'idle') return;
    this.held = true;
    this.pressedAt = performance.now();
    this.stopHum?.();
    if (!this.mic.ready) {
      this.setState('starting');
      try {
        await this.mic.start();
      } catch (e) {
        this.setState('idle');
        this.held = false;
        this.notice(e instanceof MicError ? e.message : `The microphone couldn’t start: ${String(e)}`);
        return;
      }
      this.setState('idle');
      if (!this.held) {
        this.message('Microphone on. Hold the button while you say it.');
        return;
      }
    }
    this.begin();
  }

  private begin(): void {
    this.frames = [];
    this.tapMode = false;
    this.armed = true;
    this.quietRun = 0;
    this.lastVoiced = -1;
    this.resultEl.classList.add('stale');
    // iOS can suspend the context (a call, the app switcher); a press resumes it.
    context();
    this.message('');
    this.plot.clear();
    this.mic.run(true);
    this.setState('recording');
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.finish(), MAX_SECONDS * 1000);
  }

  /** Button released. A quick tap switches to tap-to-stop mode instead of ending. */
  release(cancel = false): void {
    this.held = false;
    if (this.state !== 'recording') return;
    if (cancel) {
      this.resultEl.classList.remove('stale');
      clearTimeout(this.timer);
      this.mic.run(false);
      this.setState('idle');
      this.plot.clear();
      return;
    }
    if (this.tapMode) return;
    if (performance.now() - this.pressedAt < TAP_MS && this.lastVoiced < 0) {
      // Tap mode: wait for a moment of quiet, then the speech, then stop after it ends.
      this.tapMode = true;
      this.armed = false;
      this.frames = [];
      this.setState('recording');
      return;
    }
    // Keep the tail of the last syllable.
    window.setTimeout(() => this.finish(), 150);
  }

  private onFrames(frames: PitchFrame[]): void {
    if (this.state !== 'recording') return;
    const peak = Math.max(-40, ...this.frames.map((f) => f.db), ...frames.map((f) => f.db));
    for (const f of frames) {
      const voiced = voicedLive(f, peak);
      if (!this.armed) {
        // In tap mode, ignore sound that was already going when the tap happened.
        this.quietRun = voiced ? 0 : this.quietRun + 1;
        if (this.quietRun >= 5) this.armed = true;
        continue;
      }
      this.frames.push(f);
      if (voiced) {
        this.lastVoiced = f.t;
      }
    }
    if (this.tapMode && this.lastVoiced >= 0) {
      const last = this.frames[this.frames.length - 1]?.t ?? 0;
      const voicedCount = this.frames.filter((f) => voicedLive(f, peak)).length;
      if (last - this.lastVoiced > 0.6 && voicedCount >= 10) {
        this.finish();
        return;
      }
    }
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => this.drawLive());
  }

  private drawLive(): void {
    if (this.state !== 'recording') return;
    const peak = Math.max(-40, ...this.frames.map((f) => f.db));
    const voiced = this.frames.filter((f) => voicedLive(f, peak));
    if (!voiced.length) return;
    const ms = voiced.map((f) => midi(f.f0));
    const range = learnedRange(store.voice()) ?? provisionalRange(ms);
    const t0 = voiced[0].t;
    const pts = voiced.map((f, i) => [f.t - t0, toLevel(ms[i], range)] as [number, number]);
    const span = Math.max(plannedDuration(this.tgts) * 1.25, pts[pts.length - 1][0] + 0.15);
    this.plot.setLive(pts, span);
  }

  private finish(): void {
    if (this.state !== 'recording') return;
    clearTimeout(this.timer);
    this.mic.run(false);
    this.setState('analysing');
    const tones = tonesOf(this.item);
    const voice = store.voice();
    const r = analyse(this.frames, tones, voice);
    this.setState('idle');
    this.tapMode = false;
    this.resultEl.classList.remove('stale');
    if (!r.ok) {
      this.plot.clear();
      this.showTip();
      this.message(r.reason, 'error');
      return;
    }
    store.setVoice(addRecording(voice, r.pitches));
    store.addAttempt({
      t: Date.now(),
      id: this.item.id,
      deck: this.item.deck,
      tones,
      said: r.syllables.map((s) => s.target.said),
      heard: r.syllables.map((s) => s.heard),
      scores: r.syllables.map((s) => s.score),
      score: r.score,
    });
    this.plot.setResult(r.syllables);
    this.showResult(r);
    // On a phone the result lands below the controls: bring it into view.
    const box = this.resultEl.getBoundingClientRect();
    if (box.bottom > window.innerHeight) this.resultEl.scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    this.updateStatus();
  }

  private showResult(r: Extract<Analysis, { ok: true }>): void {
    const chars = hanziChars(this.item);
    const said = r.syllables.map((s) => s.target.said);
    const sylls = syllables(this.item.py);
    const C = 2 * Math.PI * 34;
    const ring = h('div', { class: 'ring', role: 'img', 'aria-label': `Score ${r.score} out of 100` });
    ring.innerHTML = `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34" class="ring-bg"/><circle cx="40" cy="40" r="34" class="ring-fg" stroke-dasharray="${(C * r.score) / 100} ${C}" transform="rotate(-90 40 40)"/></svg><b>${r.score}</b>`;
    const chips = r.syllables.map((s, i) => {
      const ok = s.heard === s.target.said;
      return h(
        'div',
        { class: `chip ${ok ? 'ok' : 'off'}` },
        h('span', { class: `chip-char t${s.target.said}`, lang: 'zh-CN' }, chars[i] ?? ''),
        h(
          'span',
          { class: 'chip-text' },
          h('span', { class: 'chip-py' }, sylls[i] ? mark(sylls[i].base, said[i]) : ''),
          h('span', { class: 'chip-heard' }, s.levels.length ? (ok ? `${toneLabel(s.heard)} ✓` : `sounded like ${toneLabel(s.heard)}`) : 'not heard'),
        ),
        h('span', { class: 'chip-score' }, String(s.score)),
      );
    });
    this.resultEl.replaceChildren(
      h(
        'div',
        { class: 'card result-card' },
        h('div', { class: 'result-head' }, ring, h('div', {}, h('div', { class: 'verdict' }, verdict(r.score)), h('div', { class: 'hint' }, r.hint))),
        h('div', { class: 'chips' }, chips),
        r.calibrated ? null : h('p', { class: 'fine' }, 'Heights are estimated from this recording until your voice range is learned, so shape counts most for now.'),
        h('div', { class: 'result-actions' }, h('button', { class: 'text-btn', onclick: () => this.step(1) }, 'Next ', icon('next'))),
      ),
    );
  }
}

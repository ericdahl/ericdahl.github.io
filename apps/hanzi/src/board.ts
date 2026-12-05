import HanziWriter from 'hanzi-writer';
import type { StrokeData } from './types';

/** What happened while a character was traced or written. */
export interface QuizReport {
  misses: number;
  /** strokes revealed: after three misses on a stroke, or with hint() */
  shown: number;
  strokes: number;
}

export interface QuizHandlers {
  /** a stroke was drawn wrong; `revealed` is true when this miss made the stroke show */
  onMiss?: (revealed: boolean) => void;
  onStroke?: (index: number) => void;
  onDone?: (report: QuizReport) => void;
}

const SVG = 'http://www.w3.org/2000/svg';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function colors() {
  return {
    strokeColor: cssVar('--ink-stroke') || '#2b2521',
    outlineColor: cssVar('--outline') || '#e4d8c6',
    highlightColor: cssVar('--accent') || '#c43d2b',
    drawingColor: cssVar('--pen') || '#1f4e8c',
    radicalColor: null,
  };
}

/**
 * The writing square: a 米字格 grid with hanzi-writer on top and stroke numbers over that.
 * Sized by CSS (it fills its width, square); the writer follows with a ResizeObserver.
 *
 * Drawing uses hanzi-writer's own mouse and touch listeners on its SVG. Apple Pencil arrives as
 * touch events on iPad. The square has touch-action: none, so drawing never scrolls or zooms.
 */
export class Board {
  readonly el: HTMLElement;
  private target: HTMLDivElement;
  private overlay: SVGSVGElement;
  private writer: HanziWriter | null = null;
  private data: StrokeData | null = null;
  private size = 0;
  private padding = 0;
  /** bumped to cancel a running animation loop */
  private token = 0;
  private stepIndex = 0;
  private quizStroke = 0;
  private revealed = new Set<number>();
  private numbersShown = 0;
  private numbersFor: 'all' | 'next' | 'none' = 'none';
  private observer: ResizeObserver;
  private media = matchMedia('(prefers-color-scheme: dark)');
  numbers = true;

  constructor() {
    this.target = document.createElement('div');
    this.target.className = 'board-writer';
    this.overlay = document.createElementNS(SVG, 'svg');
    this.overlay.classList.add('board-numbers');
    this.overlay.setAttribute('aria-hidden', 'true');
    this.el = document.createElement('div');
    this.el.className = 'board';
    this.el.innerHTML =
      '<svg class="board-grid" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
      '<path class="grid-guides" d="M0 0L100 100M100 0L0 100M50 0V100M0 50H100" vector-effect="non-scaling-stroke"/>' +
      '<rect class="grid-frame" x="0" y="0" width="100" height="100" vector-effect="non-scaling-stroke"/></svg>';
    this.el.append(this.target, this.overlay);
    // belt and braces for browsers that ignore touch-action on SVG content
    this.el.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    this.el.addEventListener('gesturestart', (e) => e.preventDefault());
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(this.el);
    this.media.addEventListener('change', this.recolor);
  }

  private recolor = () => {
    if (!this.writer) return;
    for (const [k, v] of Object.entries(colors())) void this.writer.updateColor(k as 'strokeColor', v);
  };

  private measure(): number {
    return Math.max(120, Math.round(this.el.clientWidth || 300));
  }

  private resize(): void {
    const size = this.measure();
    if (!this.writer || size === this.size) return;
    this.size = size;
    this.padding = Math.round(size * 0.07);
    this.writer.updateDimensions({ width: size, height: size, padding: this.padding });
    this.el.dataset.size = String(size);
    this.el.dataset.padding = String(this.padding);
    this.drawNumbers();
  }

  get strokeCount(): number {
    return this.data?.strokes.length ?? 0;
  }

  /** Show a character (fully drawn) with its stroke data. */
  async load(char: string, data: StrokeData, leniency = 1): Promise<void> {
    this.token++;
    this.data = data;
    this.target.replaceChildren();
    this.size = this.measure();
    this.padding = Math.round(this.size * 0.07);
    this.el.dataset.size = String(this.size);
    this.el.dataset.padding = String(this.padding);
    this.el.dataset.char = char;
    this.writer = HanziWriter.create(this.target, char, {
      width: this.size,
      height: this.size,
      padding: this.padding,
      charDataLoader: (_c, onLoad) => onLoad(data),
      showOutline: true,
      showCharacter: true,
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 250,
      strokeFadeDuration: 250,
      drawingWidth: Math.max(6, this.size / 40),
      strokeHighlightSpeed: 1.5,
      leniency,
      ...colors(),
    });
    this.numbersFor = 'none';
    this.drawNumbers();
    await this.writer.getCharacterData();
  }

  // ------------------------------------------------------------------ stroke numbers

  /** Where stroke i starts, in board pixels. */
  private startPoint(i: number): { x: number; y: number } {
    const m = this.data!.medians[i][0];
    const t = HanziWriter.getScalingTransform(this.size, this.size, this.padding);
    return { x: t.x + m[0] * t.scale, y: this.size - t.y - m[1] * t.scale };
  }

  private drawNumbers(): void {
    const o = this.overlay;
    o.replaceChildren();
    o.setAttribute('viewBox', `0 0 ${this.size} ${this.size}`);
    if (!this.data || !this.numbers || this.numbersFor === 'none') return;
    const r = Math.max(9, this.size / 30);
    const list =
      this.numbersFor === 'all'
        ? Array.from({ length: this.numbersShown }, (_, i) => i)
        : this.quizStroke < this.data.strokes.length
          ? [this.quizStroke]
          : [];
    for (const i of list) {
      const p = this.startPoint(i);
      // nudge the badge off the stroke's very start, up and to the left
      const x = Math.min(this.size - r, Math.max(r, p.x - r * 0.9));
      const y = Math.min(this.size - r, Math.max(r, p.y - r * 0.9));
      const g = document.createElementNS(SVG, 'g');
      g.setAttribute('class', this.numbersFor === 'next' ? 'num next' : 'num');
      const c = document.createElementNS(SVG, 'circle');
      c.setAttribute('cx', String(x));
      c.setAttribute('cy', String(y));
      c.setAttribute('r', String(r));
      const t = document.createElementNS(SVG, 'text');
      t.setAttribute('x', String(x));
      t.setAttribute('y', String(y));
      t.setAttribute('font-size', String(r * 1.15));
      t.textContent = String(i + 1);
      g.append(c, t);
      o.append(g);
    }
  }

  setNumbers(on: boolean): void {
    this.numbers = on;
    this.drawNumbers();
  }

  // ------------------------------------------------------------------ watch

  /** Animate the strokes in order, numbering each as it's drawn. */
  async watch(): Promise<void> {
    const w = this.writer;
    if (!w || !this.data) return;
    const token = ++this.token;
    w.cancelQuiz();
    this.numbersFor = 'all';
    this.numbersShown = 0;
    this.drawNumbers();
    await w.showOutline({ duration: 0 });
    await w.hideCharacter({ duration: 150 });
    for (let i = 0; i < this.data.strokes.length; i++) {
      if (token !== this.token) return;
      this.numbersShown = i + 1;
      this.drawNumbers();
      await w.animateStroke(i);
      if (token !== this.token) return;
      await sleep(220);
    }
    this.stepIndex = 0;
  }

  /** Draw one more stroke; after the last, start again. */
  async step(): Promise<void> {
    const w = this.writer;
    if (!w || !this.data) return;
    const token = ++this.token;
    w.cancelQuiz();
    this.numbersFor = 'all';
    if (this.stepIndex >= this.data.strokes.length || this.stepIndex === 0) {
      this.stepIndex = 0;
      await w.showOutline({ duration: 0 });
      await w.hideCharacter({ duration: 0 });
    }
    if (token !== this.token) return;
    const i = this.stepIndex++;
    this.numbersShown = i + 1;
    this.drawNumbers();
    await w.animateStroke(i);
  }

  /** Show the finished character with all its numbers (no animation). */
  async showAll(): Promise<void> {
    const w = this.writer;
    if (!w || !this.data) return;
    this.token++;
    w.cancelQuiz();
    this.numbersFor = 'all';
    this.numbersShown = this.data.strokes.length;
    this.drawNumbers();
    await w.showOutline({ duration: 0 });
    await w.showCharacter({ duration: 0 });
  }

  // ------------------------------------------------------------------ trace and write

  /**
   * Draw the character stroke by stroke. Tracing shows the outline and reveals a stroke after two
   * misses; writing shows a blank square and reveals a stroke after three.
   */
  quiz(mode: 'trace' | 'write', handlers: QuizHandlers): void {
    const w = this.writer;
    if (!w || !this.data) return;
    this.token++;
    const strokes = this.data.strokes.length;
    const revealAfter = mode === 'trace' ? 2 : 3;
    let misses = 0;
    this.revealed = new Set();
    this.quizStroke = 0;
    this.stepIndex = 0;
    this.numbersFor = mode === 'trace' ? 'next' : 'none';
    this.drawNumbers();
    if (mode === 'trace') void w.showOutline({ duration: 150 });
    else void w.hideOutline({ duration: 150 });
    void w.quiz({
      showHintAfterMisses: revealAfter,
      highlightOnComplete: true,
      onMistake: (d) => {
        misses++;
        const revealed = d.mistakesOnStroke === revealAfter && !this.revealed.has(d.strokeNum);
        if (revealed) this.revealed.add(d.strokeNum);
        this.el.classList.remove('miss');
        void this.el.offsetWidth;
        this.el.classList.add('miss');
        handlers.onMiss?.(revealed);
      },
      onCorrectStroke: (d) => {
        this.quizStroke = d.strokeNum + 1;
        this.drawNumbers();
        handlers.onStroke?.(d.strokeNum);
      },
      onComplete: () => {
        this.numbersFor = 'none';
        this.drawNumbers();
        handlers.onDone?.({ misses, shown: this.revealed.size, strokes });
      },
    });
  }

  /** Flash the stroke to draw next. Counts as shown. */
  hint(): void {
    if (!this.writer || !this.data || this.quizStroke >= this.data.strokes.length) return;
    this.revealed.add(this.quizStroke);
    void this.writer.highlightStroke(this.quizStroke);
  }

  get currentStroke(): number {
    return this.quizStroke;
  }

  get shownCount(): number {
    return this.revealed.size;
  }

  stop(): void {
    this.token++;
    this.writer?.cancelQuiz();
  }

  destroy(): void {
    this.stop();
    this.observer.disconnect();
    this.media.removeEventListener('change', this.recolor);
    this.el.remove();
  }
}

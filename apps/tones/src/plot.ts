// The pitch canvas: Chao levels 1-5 as staff lines, the target contour as a soft band in its
// tone colour, and the speaker's pitch on top, live while recording and aligned afterwards.
import type { SyllableResult } from './analyse';
import { GAP, SECONDS_PER_WEIGHT } from './audio';
import type { Target } from './pinyin';
import { chaoCurve, weight } from './score';

const LO = -0.2;
const HI = 1.2;

interface Slot {
  x0: number;
  x1: number;
  target: Target;
}

export class Plot {
  private readonly ctx: CanvasRenderingContext2D;
  private slots: Slot[] = [];
  private live: [number, number][] = [];
  private liveSpan = 1;
  private result: SyllableResult[] | null = null;
  private head: number | null = null;
  private w = 0;
  private h = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => this.draw());
    this.resize();
  }

  private resize(): void {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  }

  setTargets(targets: Target[]): void {
    const ws = targets.map((t) => weight(t.shape));
    // Same layout in time as the hum, so a fraction of the hum is a fraction of the width.
    const gap = GAP / SECONDS_PER_WEIGHT;
    const total = ws.reduce((a, b) => a + b, 0) + gap * (targets.length - 1);
    let x = 0;
    this.slots = targets.map((target, i) => {
      const x0 = x / total;
      x += ws[i];
      const s = { x0, x1: x / total, target };
      x += gap;
      return s;
    });
    this.clear();
  }

  clear(): void {
    this.live = [];
    this.result = null;
    this.head = null;
    this.draw();
  }

  /** Live points as [seconds, level]; `span` is the time the plot's width stands for. */
  setLive(points: [number, number][], span: number): void {
    this.live = points;
    this.liveSpan = span;
    this.result = null;
    this.draw();
  }

  setResult(r: SyllableResult[] | null): void {
    this.result = r;
    this.live = [];
    this.draw();
  }

  /** Playhead position along the target (0..1), or null to hide it. */
  setHead(f: number | null): void {
    this.head = f;
    this.draw();
  }

  private get area() {
    const left = 30;
    const right = 14;
    const top = 14;
    const bottom = 14;
    return { left, top, width: this.w - left - right, height: this.h - top - bottom };
  }

  private x(f: number): number {
    const a = this.area;
    return a.left + f * a.width;
  }

  private y(level: number): number {
    const a = this.area;
    const l = Math.max(LO, Math.min(HI, level));
    return a.top + (1 - (l - LO) / (HI - LO)) * a.height;
  }

  draw(): void {
    const { ctx, w, h } = this;
    if (!w || !h) return;
    const css = getComputedStyle(this.canvas);
    const v = (n: string) => css.getPropertyValue(n).trim();
    ctx.clearRect(0, 0, w, h);

    // Staff: Chao levels 1-5.
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 1; k <= 5; k++) {
      const y = Math.round(this.y((k - 1) / 4)) + 0.5;
      ctx.strokeStyle = v('--grid');
      ctx.lineWidth = 1;
      ctx.setLineDash(k === 3 ? [] : [3, 5]);
      ctx.beginPath();
      ctx.moveTo(this.x(0), y);
      ctx.lineTo(this.x(1), y);
      ctx.stroke();
      ctx.fillStyle = v('--muted');
      ctx.fillText(String(k), 14, y);
    }
    ctx.setLineDash([]);

    // Targets.
    for (const s of this.slots) {
      const color = v(`--t${s.target.said}`);
      const curve = chaoCurve(s.target.chao, 40);
      const path = () => {
        ctx.beginPath();
        curve.forEach((lv, i) => {
          const px = this.x(s.x0 + ((s.x1 - s.x0) * i) / (curve.length - 1));
          if (i) ctx.lineTo(px, this.y(lv));
          else ctx.moveTo(px, this.y(lv));
        });
      };
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(14, this.area.height * 0.1);
      path();
      ctx.stroke();
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 2;
      ctx.setLineDash([2, 5]);
      path();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    if (this.head !== null) {
      // A dot riding the target while it's hummed.
      const f = this.head;
      const s = this.slots.find((x) => f >= x.x0 && f <= x.x1);
      if (s) {
        const lv = chaoCurve(s.target.chao, 101)[Math.round(((f - s.x0) / (s.x1 - s.x0)) * 100)];
        ctx.fillStyle = v(`--t${s.target.said}`);
        ctx.beginPath();
        ctx.arc(this.x(f), this.y(lv), 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const ink = v('--ink');
    const stroke = (pts: [number, number][]) => {
      if (pts.length < 2) return;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
      const [ex, ey] = pts[pts.length - 1];
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(ex, ey, 4, 0, Math.PI * 2);
      ctx.fill();
    };

    if (this.live.length) {
      // Break the line where voicing stops for more than a frame or two.
      let seg: [number, number][] = [];
      let lastT = -1;
      for (const [t, lv] of this.live) {
        if (lastT >= 0 && t - lastT > 0.035) {
          stroke(seg);
          seg = [];
        }
        seg.push([this.x(Math.min(1, t / this.liveSpan)), this.y(lv)]);
        lastT = t;
      }
      stroke(seg);
    }

    if (this.result) {
      this.result.forEach((r, i) => {
        const s = this.slots[i];
        if (!s || r.trace.length < 2) return;
        const t0 = r.trace[0][0];
        const dur = Math.max(0.05, r.trace[r.trace.length - 1][0] - t0);
        stroke(r.trace.map(([t, lv]) => [this.x(s.x0 + ((t - t0) / dur) * (s.x1 - s.x0)), this.y(lv)]));
      });
    }
  }
}

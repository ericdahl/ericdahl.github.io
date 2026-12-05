// Everything on the stage canvas: the dimmed mirror, the note ruler, hands, trails, touches.
import { BONES, FINGERTIPS, coverTransform, type Point } from './gestures';
import { mod12, noteName, notePosition, type Layout } from './music';

// roundRect arrived in Safari 16 and Chrome 99; draw a plain-path version where it's missing.
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x: number, y: number, w: number, h: number, r?: number | DOMPointInit | (number | DOMPointInit)[]) {
    const rad = Math.min(typeof r === 'number' ? r : 0, w / 2, h / 2);
    this.moveTo(x + rad, y);
    this.arcTo(x + w, y, x + w, y + h, rad);
    this.arcTo(x + w, y + h, x, y + h, rad);
    this.arcTo(x, y + h, x, y, rad);
    this.arcTo(x, y, x + w, y, rad);
    this.closePath();
  };
}

export interface Theme {
  dark: boolean;
  bg: string;
  bg2: string;
  veil: string;
  ink: string;
  muted: string;
  line: string;
  volume: string;
  loop: string;
}

export function readTheme(): Theme {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return {
    dark: matchMedia('(prefers-color-scheme: dark)').matches,
    bg: v('--stage'),
    bg2: v('--stage-2'),
    veil: v('--veil'),
    ink: v('--ink'),
    muted: v('--muted'),
    line: v('--line'),
    volume: v('--volume'),
    loop: v('--loop'),
  };
}

/** Each pitch class has its own colour, round the colour wheel from C. */
export function noteHue(midi: number): number {
  return (mod12(Math.round(midi)) * 30 + 320) % 360;
}

export function noteColor(midi: number, dark: boolean, alpha = 1): string {
  return dark ? `hsla(${noteHue(midi)}, 95%, 66%, ${alpha})` : `hsla(${noteHue(midi)}, 80%, 44%, ${alpha})`;
}

export interface StageHand {
  /** All 21 landmarks, already in canvas pixels. */
  points: Point[];
  role: 'pitch' | 'volume';
  palm: Point;
  pinch: number;
  fist: boolean;
  /** Pitch hand: the note and its name; volume hand: 0..1. */
  midi?: number;
  label?: string;
  level?: number;
}

export interface StageTouch {
  x: number;
  y: number;
  midi: number;
  label: string;
  gain: number;
}

export interface Scene {
  mode: 'camera' | 'touch' | 'idle';
  video: HTMLVideoElement | null;
  layout: Layout;
  /** Where the ruler sits: vertical (camera) or horizontal (touch). */
  axis: 'vertical' | 'horizontal';
  /** Vertical ruler labels on this side. */
  side: 'left' | 'right';
  /** The playing area, in canvas pixels: between the top bar and the dock. */
  area: { top: number; bottom: number; left: number; right: number };
  margin: number;
  hands: StageHand[];
  touches: StageTouch[];
  /** Notes sounding right now: from the player and from the loop. */
  playing: number[];
  looping: number[];
}

interface TrailPoint {
  x: number;
  y: number;
  t: number;
}

const TRAIL_SECONDS = 0.5;

export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  theme: Theme;
  private glow = new Map<number, number>();
  private loopGlow = new Map<number, number>();
  private trails = new Map<string, { color: string; points: TrailPoint[] }>();

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.theme = readTheme();
  }

  resize(): void {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
  }

  get size(): { w: number; h: number } {
    return { w: this.w, h: this.h };
  }

  /** Canvas pixels for a position 0..1 along the ruler. */
  axisPoint(scene: Scene, u: number): number {
    const { area, margin } = scene;
    if (scene.axis === 'vertical') {
      const span = area.bottom - area.top;
      return area.bottom - span * margin - u * span * (1 - 2 * margin);
    }
    const span = area.right - area.left;
    return area.left + span * margin + u * span * (1 - 2 * margin);
  }

  draw(scene: Scene, now: number, dt: number): void {
    const { ctx, theme } = this;
    if (!this.w) this.resize();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    this.background(scene, now);
    this.decayGlow(scene, dt);
    this.ruler(scene);

    ctx.globalCompositeOperation = theme.dark ? 'lighter' : 'source-over';
    this.updateTrails(scene, now);
    this.drawTrails(now);
    ctx.globalCompositeOperation = 'source-over';
    for (const hand of scene.hands) this.hand(hand);
    for (const t of scene.touches) this.touch(t, now);
  }

  private background(scene: Scene, now: number): void {
    const { ctx, w, h, theme } = this;
    const v = scene.video;
    if (scene.mode === 'camera' && v && v.readyState >= 2 && v.videoWidth) {
      const c = coverTransform(v.videoWidth, v.videoHeight, w, h, true);
      ctx.save();
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(v, c.ox, c.oy, c.w, c.h);
      ctx.restore();
      ctx.fillStyle = theme.veil;
      ctx.fillRect(0, 0, w, h);
      return;
    }
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, theme.bg2);
    g.addColorStop(1, theme.bg);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Slow aurora behind the lanes, tinted by whatever is playing.
    const tint = scene.playing.length ? noteHue(scene.playing[0]) : 250;
    for (let i = 0; i < 3; i++) {
      const x = w * (0.2 + 0.3 * i) + Math.sin(now / 2100 + i * 2) * w * 0.12;
      const y = h * (0.35 + 0.15 * Math.sin(now / 2700 + i));
      const r = Math.max(w, h) * 0.45;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
      const hue = (tint + i * 40) % 360;
      rg.addColorStop(0, `hsla(${hue}, 90%, ${theme.dark ? 55 : 70}%, ${theme.dark ? 0.13 : 0.16})`);
      rg.addColorStop(1, `hsla(${hue}, 90%, 60%, 0)`);
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private decayGlow(scene: Scene, dt: number): void {
    const fade = Math.exp(-dt / 0.35);
    for (const [k, v] of this.glow) this.glow.set(k, v * fade);
    for (const [k, v] of this.loopGlow) this.loopGlow.set(k, v * fade);
    for (const m of scene.playing) this.glow.set(Math.round(m), 1);
    for (const m of scene.looping) this.loopGlow.set(Math.round(m), 1);
  }

  private ruler(scene: Scene): void {
    const { ctx, theme } = this;
    const { layout, area } = scene;
    const n = layout.notes.length;
    const spacing = n > 1 ? Math.abs(this.axisPoint(scene, notePosition(layout, 1)) - this.axisPoint(scene, notePosition(layout, 0))) : 100;
    const step = spacing;
    ctx.font = `600 ${step < 18 ? 10 : 12}px ui-rounded, system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const vertical = scene.axis === 'vertical';

    for (let i = 0; i < n; i++) {
      const midi = layout.notes[i];
      const p = this.axisPoint(scene, notePosition(layout, i));
      const tonic = mod12(midi - layout.key) === 0;
      const name = noteName(midi, layout.flats);
      const natural = name.length === 2;
      const labelled = step >= 24 || (step >= 13 && natural) || tonic || mod12(midi) === 0;
      const g = this.glow.get(midi) ?? 0;
      const lg = this.loopGlow.get(midi) ?? 0;

      // Lane line across the play area.
      ctx.lineWidth = tonic ? 1.5 : 1;
      ctx.strokeStyle = theme.line;
      ctx.globalAlpha = (tonic ? 0.55 : 0.3) * (labelled ? 1 : 0.6);
      ctx.beginPath();
      if (vertical) {
        ctx.moveTo(area.left, p);
        ctx.lineTo(area.right, p);
      } else {
        ctx.moveTo(p, area.top);
        ctx.lineTo(p, area.bottom);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      if (g > 0.02 || lg > 0.02) {
        const color = noteColor(midi, theme.dark, Math.max(g, lg * 0.6) * 0.8);
        const half = Math.max(6, Math.min(spacing * 0.5, 40));
        const grad = vertical ? ctx.createLinearGradient(0, p - half, 0, p + half) : ctx.createLinearGradient(p - half, 0, p + half, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        if (vertical) ctx.fillRect(area.left, p - half, area.right - area.left, half * 2);
        else ctx.fillRect(p - half, area.top, half * 2, area.bottom - area.top);
      }

      if (!labelled && g < 0.5) continue;
      // Label pill at the edge.
      const tw = ctx.measureText(name).width + 12;
      const th = step < 18 ? 16 : 20;
      let cx: number;
      let cy: number;
      if (vertical) {
        cx = scene.side === 'right' ? area.right - 8 - tw / 2 : area.left + 8 + tw / 2;
        cy = p;
      } else {
        cx = p;
        cy = area.bottom - 10 - th / 2;
      }
      const lit = Math.max(g, lg * 0.7);
      ctx.beginPath();
      ctx.roundRect(cx - tw / 2, cy - th / 2, tw, th, th / 2);
      ctx.fillStyle = lit > 0.05 ? noteColor(midi, theme.dark, 0.25 + lit * 0.75) : theme.dark ? 'rgba(12,10,24,0.55)' : 'rgba(255,255,255,0.7)';
      ctx.fill();
      if (lg > 0.3) {
        ctx.strokeStyle = theme.loop;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.fillStyle = lit > 0.5 ? (theme.dark ? '#120a1c' : '#ffffff') : tonic ? theme.ink : theme.muted;
      ctx.fillText(name, cx, cy + 0.5);
    }
  }

  private updateTrails(scene: Scene, now: number): void {
    const add = (id: string, p: Point, color: string) => {
      let tr = this.trails.get(id);
      if (!tr) this.trails.set(id, (tr = { color, points: [] }));
      tr.color = color;
      const last = tr.points[tr.points.length - 1];
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 1.5) tr.points.push({ x: p.x, y: p.y, t: now });
    };
    for (const hand of scene.hands) {
      const color = hand.role === 'pitch' && hand.midi !== undefined ? noteColor(hand.midi, this.theme.dark) : this.theme.volume;
      for (const tip of FINGERTIPS) add(`${hand.role}-${tip}`, hand.points[tip], color);
    }
    scene.touches.forEach((t, i) => add(`touch-${i}`, t, noteColor(t.midi, this.theme.dark)));
    for (const [id, tr] of this.trails) {
      tr.points = tr.points.filter((p) => now - p.t < TRAIL_SECONDS * 1000);
      if (!tr.points.length) this.trails.delete(id);
    }
  }

  private drawTrails(now: number): void {
    const { ctx } = this;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const tr of this.trails.values()) {
      const pts = tr.points;
      for (let i = 1; i < pts.length; i++) {
        const age = (now - pts[i].t) / (TRAIL_SECONDS * 1000);
        const a = Math.max(0, 1 - age);
        ctx.strokeStyle = tr.color;
        ctx.globalAlpha = a * 0.25;
        ctx.lineWidth = 14 * a + 2;
        ctx.beginPath();
        ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
        ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
        ctx.globalAlpha = a * 0.9;
        ctx.lineWidth = 3 * a + 1;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  private hand(hand: StageHand): void {
    const { ctx, theme } = this;
    const pts = hand.points;
    const color = hand.role === 'pitch' && hand.midi !== undefined ? noteColor(hand.midi, theme.dark) : theme.volume;
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const [a, b] of BONES) {
      ctx.moveTo(pts[a].x, pts[a].y);
      ctx.lineTo(pts[b].x, pts[b].y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = theme.dark ? '#ffffff' : color;
    for (let i = 0; i < pts.length; i++) {
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, FINGERTIPS.includes(i) ? 5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pinch: a bright thread between thumb and index.
    if (hand.role === 'pitch' && hand.pinch > 0.05) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.3 + hand.pinch * 0.7;
      ctx.lineWidth = 2 + hand.pinch * 4;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(pts[4].x, pts[4].y);
      ctx.lineTo(pts[8].x, pts[8].y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // Palm marker: note name for the pitch hand, a level ring for the volume hand.
    const { x, y } = hand.palm;
    const r = 26;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = theme.dark ? 'rgba(10,8,20,0.6)' : 'rgba(255,255,255,0.8)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = theme.dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)';
    ctx.stroke();
    ctx.font = '700 15px ui-rounded, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (hand.role === 'pitch') {
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = theme.dark ? '#ffffff' : color;
      ctx.fillText(hand.label ?? '', x, y + 1);
    } else {
      const level = hand.fist ? 0 : (hand.level ?? 0);
      ctx.strokeStyle = theme.volume;
      ctx.beginPath();
      ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * level);
      ctx.stroke();
      ctx.fillStyle = hand.fist ? (theme.dark ? '#ff7a8a' : '#c0263d') : theme.volume;
      ctx.font = '700 12px ui-rounded, system-ui, sans-serif';
      ctx.fillText(hand.fist ? 'mute' : `${Math.round(level * 100)}%`, x, y + 1);
    }
  }

  private touch(t: StageTouch, now: number): void {
    const { ctx, theme } = this;
    const color = noteColor(t.midi, theme.dark);
    const pulse = 1 + 0.06 * Math.sin(now / 90);
    const r = (22 + 26 * t.gain) * pulse;
    const g = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, r * 1.8);
    g.addColorStop(0, noteColor(t.midi, theme.dark, 0.55));
    g.addColorStop(1, noteColor(t.midi, theme.dark, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(t.x, t.y, r * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
    ctx.stroke();
    // Label above the finger, where it isn't covered.
    const label = t.label;
    ctx.font = '800 18px ui-rounded, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const ly = t.y - r - 22;
    const tw = ctx.measureText(label).width + 16;
    ctx.beginPath();
    ctx.roundRect(t.x - tw / 2, ly - 14, tw, 28, 14);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = theme.dark ? '#120a1c' : '#ffffff';
    ctx.fillText(label, t.x, ly + 1);
  }
}

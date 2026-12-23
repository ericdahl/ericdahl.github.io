// What lives in a place when nobody is telling a story: birds, ducks, butterflies, cats, smoke and footprints.
import { bird, butterfly, cat, coats, duck, puff } from '../art/tiny';
import { M, T, type Place } from '../world/map';
import type { Flags } from '../world/places';
import type { Actor } from './view';

type Kind = 'bird' | 'duck' | 'fly' | 'cat';
interface Beast { k: Kind; look: string; x: number; y: number; vx: number; vy: number; lift: number; wait: number; mode: 'rest' | 'go' | 'flee' | 'away'; flip: boolean; ph: number; hx: number; hy: number }
interface Print { x: number; y: number; t: number; c: string }
interface Ring { x: number; y: number; t: number; big: number }
const SOFT = new Set<number>([M.snow, M.sand, M.mud]);

export class Life {
  beasts: Beast[] = []; prints: Print[] = []; rings: Ring[] = []; dust: { x: number; y: number; vx: number; vy: number; t: number; c: string }[] = []; private water: number[] = []; private open: number[] = []; private next = 2; private foot = 1; leap: { x: number; y: number; t: number; big: boolean } | null = null;
  constructor(private p: Place, private f: Flags, private rnd: () => number = Math.random) {
    for (let y = 1; y < p.h - 1; y++) for (let x = 1; x < p.w - 1; x++) { const m = p.at(x, y); if (m === M.water) { if (!p.props.some((q) => (q.kind === 'ferry' || q.kind === 'barge' || q.kind === 'reedboat') && Math.abs(q.x - x) < 3.4 && y > q.y - 4 && y < q.y + 2)) this.water.push(y * p.w + x); } else if (p.walkable(x, y) && (m === M.grass || m === M.dirt || m === M.cobble || m === M.sand || m === M.meadow || m === M.plank)) this.open.push(y * p.w + x); }
    if (p.indoor || p.id.startsWith('weir') || f.night) { this.cats(); return; }
    const dead = p.era === 'quiet' && !f.dam, held = p.era === 'reed' && !f.day; if (!dead) {
      const birds = p.era === 'sea' ? ['gull', 'gull', 'pigeon'] : p.era === 'mill' && !f.dam ? ['pigeon', 'pigeon', 'sparrow'] : ['sparrow', 'robin', 'sparrow'];
      this.some(p.era === 'mill' && !f.dam ? 5 : 8, this.open, (x, y) => this.add('bird', birds[Math.floor(rnd() * birds.length)]!, x, y));
      this.some(Math.min(5, this.water.length / 40), this.water, (x, y) => this.add('duck', rnd() < 0.5 ? 'hen' : 'drake', x, y));
      if (!(p.era === 'mill' && !f.dam)) this.some(held ? 9 : 6, this.open, (x, y) => this.add('fly', ['#f2e6c0', '#e9a24e', '#9fc8f0', '#e88aa0'][Math.floor(rnd() * 4)]!, x, y));
    }
    this.cats();
  }
  /** The last cat in Osselminster, and everybody who came of her. */
  private cats() {
    const { p, f } = this; if (!f.cat) return; const n = { 'bell:town': 1, 'mill:town': 5, 'mill:hill': 2, 'mill:wood': 2, 'mill:post': 1, 'mill:ferryhouse': 1, 'quiet:town': 2, 'quiet:post': 1, 'sea:town': 6, 'sea:museum': 1 }[p.id] ?? 0;
    const ok = this.open.length ? this.open : Array.from({ length: p.w * p.h }, (_, i) => i).filter((i) => p.walkable(i % p.w, Math.floor(i / p.w)));
    let k = 0; this.some(n, ok, (x, y) => this.add('cat', p.era === 'bell' ? 'grey' : coats[(k++ + p.id.length) % coats.length]!, x, y));
  }
  private some(n: number, from: number[], f: (x: number, y: number) => void) { if (from.length) for (let i = 0; i < n; i++) { const c = from[Math.floor(this.rnd() * from.length)]!; f((c % this.p.w) * T + 8, Math.floor(c / this.p.w) * T + 10); } }
  private add(k: Kind, look: string, x: number, y: number) { this.beasts.push({ k, look, x, y, vx: 0, vy: 0, lift: k === 'fly' ? 12 : 0, wait: this.rnd() * 3, mode: 'rest', flip: this.rnd() < 0.5, ph: this.rnd() * 9, hx: x, hy: y }); }
  private ok(b: Beast, x: number, y: number) { const cx = Math.floor(x / T), cy = Math.floor(y / T); return b.k === 'duck' ? this.p.at(cx, cy) === M.water && this.p.at(cx, Math.floor((y + 5) / T)) === M.water : this.p.walkable(cx, cy) && this.p.hat(cx, cy) === this.p.hat(Math.floor(b.x / T), Math.floor(b.y / T)); }
  /** Somebody took a step at this spot. */
  step(x: number, y: number, dir: number, fast: boolean) {
    const m = this.p.at(Math.floor(x / T), Math.floor((y - 2) / T)), side = this.foot = -this.foot;
    if (SOFT.has(m)) { this.prints.push({ x: x + (dir === 0 || dir === 3 ? side * 2.4 : 0), y: y - 1 + (dir === 1 || dir === 2 ? side * 1.4 : 0), t: 14, c: m === M.snow ? 'rgba(96,104,136,0.5)' : 'rgba(84,58,40,0.34)' }); if (this.prints.length > 90) this.prints.shift(); }
    else if (m === M.shallow) this.rings.push({ x, y, t: 0, big: 8 });
    if (fast && (m === M.dirt || m === M.sand || m === M.snow)) for (let i = 0; i < 2; i++) this.dust.push({ x: x + (this.rnd() - 0.5) * 6, y: y - 1, vx: (this.rnd() - 0.5) * 14, vy: -6 - this.rnd() * 8, t: 0.4, c: m === M.snow ? '#eef2fa' : '#d8c098' });
  }
  update(dt: number, me: { x: number; y: number }, snd: (n: string, k?: number) => void) {
    for (const q of this.prints) q.t -= dt; this.prints = this.prints.filter((q) => q.t > 0); for (const q of this.rings) q.t += dt; this.rings = this.rings.filter((q) => q.t < 1.1);
    for (const d of this.dust) { d.t -= dt; d.x += d.vx * dt; d.y += d.vy * dt; } this.dust = this.dust.filter((d) => d.t > 0);
    if (this.water.length > 30 && !(this.p.era === 'reed' && !this.f.day && this.rnd() < 0.5)) { this.next -= dt; if (this.next <= 0) { this.next = 1.4 + this.rnd() * 3.4; const near = this.water.filter((i) => Math.hypot((i % this.p.w) * T - me.x, Math.floor(i / this.p.w) * T - me.y) < 200), i = near[Math.floor(this.rnd() * near.length)]; if (i !== undefined) { const x = (i % this.p.w) * T + 8, y = Math.floor(i / this.p.w) * T + 8; if (this.rnd() < 0.45) { this.leap = { x, y, t: 0, big: !!this.f.pike && this.rnd() < 0.5 }; } else this.rings.push({ x, y, t: 0, big: 12 }); } } }
    if (this.leap) { const l = this.leap; if (l.t === 0) this.rings.push({ x: l.x, y: l.y, t: 0, big: 10 }); l.t += dt; if (l.t > 0.7) { this.rings.push({ x: l.x + 14, y: l.y, t: 0, big: l.big ? 22 : 13 }); snd('plop', l.big ? 0.7 : 1); this.leap = null; } }
    for (const b of this.beasts) {
      const d = Math.hypot(b.x - me.x, b.y - me.y); b.wait -= dt; b.ph += dt;
      if (b.k === 'fly') { b.x += Math.sin(b.ph * 1.3 + b.hx) * 16 * dt + (b.hx - b.x) * 0.1 * dt; b.y += Math.cos(b.ph * 0.9 + b.hy) * 12 * dt + (b.hy - b.y) * 0.1 * dt; b.lift = 12 + Math.sin(b.ph * 4) * 3; continue; }
      if (b.k === 'bird') {
        if (b.mode === 'away') { if (b.wait <= 0 && d > 90) { b.mode = 'rest'; b.x = b.hx; b.y = b.hy; b.lift = 0; b.wait = 1; } continue; }
        if (b.mode === 'flee') { b.x += b.vx * dt; b.y += b.vy * dt; b.lift += 52 * dt; b.vx *= 1 + dt; if (b.lift > 120) { b.mode = 'away'; b.wait = 9 + this.rnd() * 14; } continue; }
        if (d < 40) { b.mode = 'flee'; const a = Math.atan2(b.y - me.y, b.x - me.x) + (this.rnd() - 0.5); b.vx = Math.cos(a) * 58; b.vy = Math.sin(a) * 26; b.flip = b.vx < 0; snd('flutter', 0.9 + this.rnd() * 0.3); continue; }
        if (b.mode === 'go') { const x = b.x + b.vx * dt, y = b.y + b.vy * dt; if (this.ok(b, x, y)) { b.x = x; b.y = y; } b.lift = Math.abs(Math.sin(b.wait * 14)) * 3; if (b.wait <= 0) { b.mode = 'rest'; b.lift = 0; b.wait = 0.6 + this.rnd() * 2.6; } } else if (b.wait <= 0) { b.mode = 'go'; b.wait = 0.45; b.vx = (this.rnd() - 0.5) * 50; b.vy = (this.rnd() - 0.5) * 30; b.flip = b.vx < 0; } continue;
      }
      if (b.k === 'duck') { if (b.wait <= 0) { b.wait = 2 + this.rnd() * 4; const go = this.rnd() < 0.7; b.vx = go ? (this.rnd() - 0.5) * 18 : 0; b.vy = go ? (this.rnd() - 0.4) * 9 : 0; if (b.vx) b.flip = b.vx < 0; } if (d < 40) { b.vx = Math.sign(b.x - me.x || 1) * 26; b.flip = b.vx < 0; } const x = b.x + b.vx * dt, y = b.y + b.vy * dt; if (this.ok(b, x, y)) { b.x = x; b.y = y; } else { b.vx = -b.vx; b.vy = -b.vy; b.flip = b.vx < 0; } continue; }
      // a cat does as it likes, which now and then is to come with you
      if (b.mode === 'go') { const x = b.x + b.vx * dt, y = b.y + b.vy * dt; if (this.ok(b, x, y) && d > 15) { b.x = x; b.y = y; } else b.wait = 0; if (b.wait <= 0) { b.mode = 'rest'; b.wait = 2 + this.rnd() * 6; } }
      else if (b.wait <= 0) { b.mode = 'go'; b.wait = 0.8 + this.rnd() * 1.6; const to = d < 110 && d > 26 && this.rnd() < 0.7, a = to ? Math.atan2(me.y - b.y, me.x - b.x) : this.rnd() * 6.28; b.vx = Math.cos(a) * 30; b.vy = Math.sin(a) * 24; b.flip = b.vx > 0; }
    }
  }
  /** The nearest cat, if one is close enough to be spoken to. */
  puss(x: number, y: number) { return this.beasts.find((b) => b.k === 'cat' && Math.hypot(b.x - x, b.y - y) < 20); }
  actors(): Actor[] {
    const out: Actor[] = [];
    for (const b of this.beasts) {
      if (b.mode === 'away') continue; let img: HTMLCanvasElement, shadow = 3;
      if (b.k === 'bird') img = bird(b.look, b.mode === 'flee' ? (Math.floor(b.ph * 14) % 2 ? 'up' : 'down') : b.mode === 'rest' && Math.sin(b.ph * 2.3) > 0.55 ? 'peck' : 'stand', b.flip);
      else if (b.k === 'duck') { img = duck(Math.floor(b.ph * 1.6) % 2, b.look === 'hen', b.flip); shadow = 0; }
      else if (b.k === 'fly') { img = butterfly(Math.floor(b.ph * 9) % 2, b.look); shadow = 2; }
      else { img = cat(b.look, b.mode === 'go' ? `walk${Math.floor(b.ph * 7) % 2}` : Math.floor(b.hx) % 2 ? 'sit' : 'loaf', b.flip); shadow = 5; }
      out.push({ x: b.x, y: b.y, img, ox: img.width / 2, oy: img.height - 1, lift: b.lift, shadow, alpha: b.mode === 'flee' ? Math.max(0, 1 - b.lift / 120) : undefined });
    }
    return out;
  }
  /** What lies on the ground, under everybody. */
  under(g: CanvasRenderingContext2D, cx: number, cy: number) {
    for (const q of this.prints) { g.globalAlpha = Math.min(1, q.t / 5); g.fillStyle = q.c; g.fillRect(Math.round(q.x - cx - 1), Math.round(q.y - cy - 1), 3, 2); }
    for (const r of this.rings) { const k = r.t / 1.1; g.globalAlpha = (1 - k) * 0.7; g.strokeStyle = '#e4fafa'; g.lineWidth = 1; g.beginPath(); g.ellipse(Math.round(r.x - cx), Math.round(r.y - cy), 1 + k * r.big, (1 + k * r.big) * 0.45, 0, 0, 7); g.stroke(); }
    g.globalAlpha = 1;
  }
  over(g: CanvasRenderingContext2D, cx: number, cy: number) {
    for (const d of this.dust) { g.globalAlpha = Math.min(0.7, d.t * 2); g.drawImage(puff(2, d.c), Math.round(d.x - cx - 2), Math.round(d.y - cy - 2)); } g.globalAlpha = 1;
    if (this.leap) { const l = this.leap, k = l.t / 0.7, x = Math.round(l.x + k * 14 - cx), y = Math.round(l.y - Math.sin(k * 3.14) * (l.big ? 22 : 12) - cy), up = k < 0.5, s = l.big ? 2 : 1; g.fillStyle = l.big ? '#e8b84a' : '#c8d8e0'; for (let i = -3; i <= 3; i++) g.fillRect(x + i * s, y + (up ? -i : i) * s * 0.6 - (Math.abs(i) < 2 ? 1 : 0), s, (Math.abs(i) < 2 ? 3 : 1) * s); g.fillStyle = '#2a3048'; g.fillRect(x + 3 * s, y + (up ? -2 : 2) * s, 1, 1); }
  }
}

import { NOTHING, type Input } from './sim/game';
import { clamp } from './sim/util';

export interface Pad { axes: number[]; buttons: boolean[] }
export type Act = 'jump' | 'act' | 'roll' | 'peek' | 'giggle' | 'toss' | 'scoot' | 'eat' | 'build' | 'bag' | 'map' | 'book' | 'pause' | 'swap' | 'photo' | 'rotate' | 'next' | 'prev' | 'remove' | 'mute';
const KEYS: Record<string, Act> = { Space: 'jump', KeyE: 'act', Enter: 'act', KeyC: 'roll', ControlLeft: 'roll', KeyZ: 'peek', KeyX: 'giggle', KeyF: 'toss', ShiftLeft: 'scoot', ShiftRight: 'scoot', KeyH: 'eat', KeyB: 'build', Tab: 'bag', KeyI: 'bag', KeyM: 'map', KeyJ: 'book', Escape: 'pause', KeyQ: 'swap', KeyP: 'photo', KeyR: 'rotate', BracketRight: 'next', BracketLeft: 'prev', Delete: 'remove', Backspace: 'remove', KeyN: 'mute' };
// A standard gamepad: cross, circle, square, triangle, L1, R1, L2, R2, share, options, L3, R3, up, down, left, right
const PAD: (Act | null)[] = ['jump', 'roll', 'act', 'giggle', 'swap', 'build', 'peek', 'toss', 'bag', 'pause', 'scoot', null, 'map', 'eat', 'prev', 'next'];
export interface Finger { id: number; kind: 'stick' | 'look' | 'btn'; x0: number; y0: number; x: number; y: number; act?: Act }

/** Keyboard, mouse, fingers and gamepad, boiled down to what Alex should do. */
export class Controls {
  held = new Set<string>(); private hit = new Set<Act>(); private pad: boolean[] = []; fingers = new Map<number, Finger>(); touch = false; gamepad = false; look = { x: 0, y: 0, zoom: 0 }; mouse = { left: false, right: false }; sens = 1; invert = false; private scootLock = false;
  buttons: { act: Act; x: number; y: number; r: number }[] = []; // filled in by the HUD, in pixels
  key(code: string, on: boolean): boolean { const a = KEYS[code]; if (on) { if (!this.held.has(code) && a) this.hit.add(a); this.held.add(code); this.gamepad = false; } else this.held.delete(code); return !!a || code.startsWith('Arrow') || code.startsWith('Key'); }
  mouseBtn(b: number, on: boolean): void { if (b === 0) { if (on) this.hit.add('act'); this.mouse.left = on; } if (b === 2) this.mouse.right = on; }
  mouseLook(dx: number, dy: number): void { this.look.x += dx * 0.0032 * this.sens; this.look.y += dy * 0.0026 * this.sens * (this.invert ? -1 : 1); }
  fingerDown(id: number, x: number, y: number, w: number): void {
    this.touch = true; const b = this.buttons.find((q) => Math.hypot(q.x - x, q.y - y) < Math.max(26, q.r * 1.18)); if (b) { this.hit.add(b.act); this.fingers.set(id, { id, kind: 'btn', x0: x, y0: y, x, y, act: b.act }); return; }
    const stick = x < w * 0.44 && ![...this.fingers.values()].some((f) => f.kind === 'stick'); this.fingers.set(id, { id, kind: stick ? 'stick' : 'look', x0: x, y0: y, x, y });
  }
  fingerMove(id: number, x: number, y: number): void { const f = this.fingers.get(id); if (!f) return; if (f.kind === 'look') { const o = [...this.fingers.values()].filter((q) => q.kind === 'look'); if (o.length > 1) { const p = o.find((q) => q !== f)!; this.look.zoom += (Math.hypot(f.x - p.x, f.y - p.y) - Math.hypot(x - p.x, y - p.y)) * 0.02; } else { this.look.x += (x - f.x) * 0.0062 * this.sens; this.look.y += (y - f.y) * 0.005 * this.sens * (this.invert ? -1 : 1); } } f.x = x; f.y = y; if (f.kind === 'stick') { const d = Math.hypot(x - f.x0, y - f.y0); if (d > 62) { f.x0 += ((x - f.x0) / d) * (d - 62); f.y0 += ((y - f.y0) / d) * (d - 62); } } }
  fingerUp(id: number): void { this.fingers.delete(id); }
  drop(): void { this.held.clear(); this.fingers.clear(); this.hit.clear(); this.mouse.left = this.mouse.right = false; }
  /** Read the gamepad. */
  poll(p: Pad | null, dt: number): void { if (!p) { this.pad = []; return; } p.buttons.forEach((b, i) => { if (b && !this.pad[i]) { const a = PAD[i]; if (a) this.hit.add(a); this.gamepad = true; } }); this.pad = p.buttons; const f = (v: number) => (Math.abs(v) < 0.16 ? 0 : v); this.axes = [f(p.axes[0] ?? 0), f(p.axes[1] ?? 0)]; const lx = f(p.axes[2] ?? 0), ly = f(p.axes[3] ?? 0); if (this.axes[0] || this.axes[1] || lx || ly) this.gamepad = true; this.look.x += lx * Math.abs(lx) * 3.6 * dt * this.sens; this.look.y += ly * Math.abs(ly) * 2.4 * dt * this.sens * (this.invert ? -1 : 1); }
  private axes = [0, 0];
  /** Was this pressed since last asked? */
  take(a: Act): boolean { return this.hit.delete(a); }
  /** Keep a press for the next step of the world. */
  again(a: Act): void { this.hit.add(a); }
  clear(): void { this.hit.clear(); }
  is(a: Act): boolean { for (const c of this.held) if (KEYS[c] === a) return true; for (const f of this.fingers.values()) if (f.act === a) return true; const i = PAD.indexOf(a); if (i >= 0 && this.pad[i]) return true; if (a === 'act' && this.mouse.left) return true; return a === 'peek' && this.mouse.right; }
  stick(): { x: number; y: number } { let x = this.axes[0], y = this.axes[1]; const k = (c: string) => (this.held.has(c) ? 1 : 0); x += k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'); y += k('KeyS') + k('ArrowDown') - k('KeyW') - k('ArrowUp'); for (const f of this.fingers.values()) if (f.kind === 'stick') { x += (f.x - f.x0) / 52; y += (f.y - f.y0) / 52; } const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : l < 0.12 ? { x: 0, y: 0 } : { x, y }; }
  /** What Alex is asked to do, turned to face the way the camera looks. */
  input(yaw: number): Input {
    const s = this.stick(), c = Math.cos(yaw), n = Math.sin(yaw), l = Math.hypot(s.x, s.y); if (l < 0.3) this.scootLock = false; else if (this.pad[10]) this.scootLock = true; const outer = [...this.fingers.values()].some((f) => f.kind === 'stick' && Math.hypot(f.x - f.x0, f.y - f.y0) > 55);
    return { ...NOTHING, x: -s.x * c - s.y * n, z: s.x * n - s.y * c, jump: this.take('jump'), jumpHeld: this.is('jump'), act: this.take('act'), actHeld: this.is('act'), roll: this.take('roll'), peek: this.is('peek'), giggle: this.take('giggle'), toss: this.take('toss'), scoot: this.is('scoot') || this.scootLock || outer, eat: this.take('eat') };
  }
  zoom(d: number): void { this.look.zoom += clamp(d, -3, 3); }
}

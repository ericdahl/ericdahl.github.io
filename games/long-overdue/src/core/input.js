// Keys, mouse, touch and pads, boiled down to a stick, two buttons, a menu and a back.
const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'b', KeyK: 'b', Enter: 'a', KeyE: 'a', KeyZ: 'a', KeyJ: 'a', KeyX: 'back', Escape: 'back', Backspace: 'back', KeyM: 'menu', Tab: 'menu', KeyC: 'menu', KeyI: 'menu', KeyQ: 'chat', KeyT: 'chat' };
export class Input {
  constructor() { this.down = {}; this.queue = []; this.hit = {}; this.dx = this.dy = 0; this.tap = null; this.taps = []; this.touch = false; this.stick = null; this.pads = {}; this.mode = 'ui'; this.view = { k: 1, w: 480, h: 270 }; this.btn = {}; this.rep = {}; }
  press(k) { if (!this.down[k]) { this.down[k] = 1; this.queue.push(k); } }
  lift(k) { this.down[k] = 0; }
  /** Where the on-screen buttons sit, in view pixels. */
  buttons() { const { w, h } = this.view, r = 21; return { a: [w - 62, h - 34, r], b: [w - 27, h - 66, r], menu: [w - 20, 18, 12], ...(this.chatty ? { chat: [w - 54, 18, 12] } : {}) }; }
  bind(el, wake) {
    const at = e => { const b = el.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * this.view.w, (e.clientY - b.top) / b.height * this.view.h]; };
    addEventListener('keydown', e => { const k = KEYS[e.code]; if (!k || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); wake(); this.touch = false; if (!e.repeat) this.press(k); });
    addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) this.lift(k); });
    addEventListener('blur', () => { for (const k in this.down) this.down[k] = 0; this.stick = null; });
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); wake(); el.setPointerCapture?.(e.pointerId); const [x, y] = at(e); this.touch = e.pointerType !== 'mouse';
      if (this.mode === 'field' && this.touch) {
        const B = this.buttons(); for (const k in B) if (Math.hypot(x - B[k][0], y - B[k][1]) < B[k][2] + 10) { this.press(k); this.btn[e.pointerId] = k; return; }
        if (x < this.view.w * 0.6 && !this.stick) { this.stick = { id: e.pointerId, x, y, dx: 0, dy: 0 }; return; }
      }
      if (this.mode === 'field' && e.button === 2) { this.press('back'); this.btn[e.pointerId] = 'back'; return; }
      this.taps.push([x, y]); this.down.tap = 1; this.btn[e.pointerId] = 'tap';
    });
    el.addEventListener('pointermove', e => { this.at = at(e); const s = this.stick; if (s && s.id === e.pointerId) { const [x, y] = at(e); let dx = (x - s.x) / 24, dy = (y - s.y) / 24; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; s.x = x - dx * 24; s.y = y - dy * 24; } s.dx = dx; s.dy = dy; } });
    const up = e => { if (this.stick?.id === e.pointerId) this.stick = null; const k = this.btn[e.pointerId]; wake(); if (k) { this.lift(k); delete this.btn[e.pointerId]; } };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault());
  }
  /** Once a frame, before anything reads it. */
  poll(dt = 1 / 60) {
    this.pad();
    this.hit = {}; for (const k of this.queue) this.hit[k] = 1; this.queue.length = 0;
    this.tap = this.taps.shift() ?? null;
    const d = this.down; let x = (d.right ? 1 : 0) - (d.left ? 1 : 0), y = (d.down ? 1 : 0) - (d.up ? 1 : 0);
    if (x && y) { x *= 0.7071; y *= 0.7071; } if (this.stick) { x = this.stick.dx; y = this.stick.dy; if (Math.hypot(x, y) < 0.22) x = y = 0; } if (this.lean) { x = this.lean[0]; y = this.lean[1]; }
    this.dx = x; this.dy = y;
    // Held directions repeat in menus.
    for (const k of ['up', 'down', 'left', 'right']) { if (d[k]) { this.rep[k] = (this.rep[k] ?? 0) + dt; if (this.rep[k] > 0.38) { this.rep[k] -= 0.09; this.hit[k] = 1; } } else this.rep[k] = 0; }
    this.hit.ok = this.hit.a || this.hit.b; this.any = !!(this.hit.ok || this.tap); this.held = !!(d.a || d.b || d.tap);
  }
  pad() {
    const p = typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; this.lean = null; if (!p) return;
    const map = { 0: 'b', 1: 'a', 2: 'a', 3: 'menu', 8: 'back', 9: 'menu', 12: 'up', 13: 'down', 14: 'left', 15: 'right', 4: 'back', 5: 'chat' };
    for (const i in map) { const on = p.buttons[i]?.pressed; if (on && !this.pads[i]) { this.press(map[i]); this.touch = false; } if (!on && this.pads[i]) this.lift(map[i]); this.pads[i] = on; }
    const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0; if (Math.hypot(x, y) > 0.28) { this.lean = [x, y]; this.touch = false; }
  }
}

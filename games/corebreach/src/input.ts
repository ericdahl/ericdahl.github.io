import type { Input } from './sim/game';

// Keyboard and mouse (with pointer lock), and on touch screens an on-screen stick,
// drag-to-look and buttons. All of it is boiled down to the simulation's Input.

const BINDS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  jump: ['Space'],
  dash: ['ShiftLeft', 'ShiftRight', 'KeyQ'],
  rail: ['KeyE', 'KeyF'],
};

export class Controls {
  private keys = new Set<string>();
  private mouseLeft = false;
  private mouseRight = false;
  private jumpEdge = false;
  private dashEdge = false;
  private railEdge = false;
  private dx = 0;
  private dy = 0;
  private stick = { x: 0, y: 0 };
  private touchFire = false;
  readonly touch: boolean;
  enabled = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private requireLock: boolean,
  ) {
    this.touch = matchMedia('(pointer: coarse)').matches && 'ontouchstart' in window;
    addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (BINDS.jump.includes(e.code)) this.jumpEdge = true;
      if (BINDS.dash.includes(e.code)) this.dashEdge = true;
      if (BINDS.rail.includes(e.code)) this.railEdge = true;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.releaseAll());
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled || !this.active()) return;
      // Some browsers report a huge jump on the first event after locking.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.dx += e.movementX;
      this.dy += e.movementY;
    });
    // Buttons come from pointer events, not mouse events: a cancelled pointerdown
    // (which Babylon.js and others do) stops the matching mousedown in browsers that
    // follow the Pointer Events spec, such as Firefox and Safari. A second button
    // pressed while one is held only shows up as a change in `buttons` on pointermove,
    // so every pointer event re-reads the whole set.
    const buttons = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      if (!this.enabled || !this.active()) {
        this.mouseLeft = this.mouseRight = false;
        return;
      }
      const left = (e.buttons & 1) !== 0;
      const right = (e.buttons & 2) !== 0;
      if (right && !this.mouseRight) this.railEdge = true;
      this.mouseLeft = left;
      this.mouseRight = right;
    };
    document.addEventListener('pointerdown', buttons);
    document.addEventListener('pointerup', buttons);
    document.addEventListener('pointermove', buttons);
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    if (this.touch) this.buildTouch();
  }

  /** Mouse input counts only while the pointer is locked to the game (or in test mode). */
  private active(): boolean {
    return !this.requireLock || document.pointerLockElement === this.canvas;
  }

  get locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  async lock(): Promise<boolean> {
    if (this.touch) return true;
    if (this.locked) return true;
    try {
      // unadjustedMovement gives raw mouse input where supported.
      await (this.canvas.requestPointerLock as (o?: object) => Promise<void> | void).call(this.canvas, { unadjustedMovement: true });
    } catch {
      try {
        await this.canvas.requestPointerLock();
      } catch {
        return false;
      }
    }
    return true;
  }

  unlock(): void {
    if (this.locked) document.exitPointerLock();
  }

  releaseAll(): void {
    this.keys.clear();
    this.mouseLeft = this.mouseRight = false;
    this.jumpEdge = this.dashEdge = this.railEdge = false;
    this.touchFire = false;
    this.stick = { x: 0, y: 0 };
    this.dx = this.dy = 0;
  }

  private held(list: string[]): boolean {
    return list.some((k) => this.keys.has(k));
  }

  /** Input for the next simulation tick. Edge-triggered actions are cleared after reading. */
  sample(): Input {
    const x = (this.held(BINDS.right) ? 1 : 0) - (this.held(BINDS.left) ? 1 : 0) + this.stick.x;
    const z = (this.held(BINDS.forward) ? 1 : 0) - (this.held(BINDS.back) ? 1 : 0) - this.stick.y;
    const input: Input = {
      moveX: Math.max(-1, Math.min(1, x)),
      moveZ: Math.max(-1, Math.min(1, z)),
      jump: this.jumpEdge,
      dash: this.dashEdge,
      firePulse: this.mouseLeft || this.touchFire,
      fireRail: this.railEdge || this.mouseRight,
    };
    this.jumpEdge = this.dashEdge = false;
    this.railEdge = false;
    return input;
  }

  /** Look movement since last call, in pixels. */
  takeLook(): { dx: number; dy: number } {
    const r = { dx: this.dx, dy: this.dy };
    this.dx = this.dy = 0;
    return r;
  }

  // ---- Touch -------------------------------------------------------------------------

  private buildTouch(): void {
    const root = document.createElement('div');
    root.className = 'touch';
    root.innerHTML = `
      <div class="stick"><div class="knob"></div></div>
      <button class="tb fire" aria-label="Fire">FIRE</button>
      <button class="tb rail" aria-label="Rail shot">RAIL</button>
      <button class="tb jump" aria-label="Jump">JUMP</button>
      <button class="tb dash" aria-label="Dash">DASH</button>`;
    document.body.appendChild(root);
    const stick = root.querySelector<HTMLElement>('.stick')!;
    const knob = root.querySelector<HTMLElement>('.knob')!;
    let stickId: number | null = null;
    let sx = 0;
    let sy = 0;
    const looks = new Map<number, { x: number; y: number }>();
    const LOOK_GAIN = 2.2;

    const press = (sel: string, down: () => void, up?: () => void) => {
      const b = root.querySelector<HTMLElement>(sel)!;
      b.addEventListener('touchstart', (e) => {
        e.preventDefault();
        b.classList.add('down');
        down();
        for (const t of Array.from(e.changedTouches)) looks.set(t.identifier, { x: t.clientX, y: t.clientY });
      });
      const end = (e: TouchEvent) => {
        e.preventDefault();
        b.classList.remove('down');
        up?.();
        for (const t of Array.from(e.changedTouches)) looks.delete(t.identifier);
      };
      b.addEventListener('touchend', end);
      b.addEventListener('touchcancel', end);
    };
    press('.fire', () => (this.touchFire = true), () => (this.touchFire = false));
    press('.rail', () => (this.railEdge = true));
    press('.jump', () => (this.jumpEdge = true));
    press('.dash', () => (this.dashEdge = true));

    stick.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      stickId = t.identifier;
      const r = stick.getBoundingClientRect();
      sx = r.left + r.width / 2;
      sy = r.top + r.height / 2;
      moveStick(t.clientX, t.clientY);
    });
    const moveStick = (x: number, y: number) => {
      const R = 50;
      let dx = x - sx;
      let dy = y - sy;
      const l = Math.hypot(dx, dy);
      if (l > R) {
        dx *= R / l;
        dy *= R / l;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.stick = { x: dx / R, y: dy / R };
    };
    // Drag anywhere else (or on the fire button) to look.
    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) looks.set(t.identifier, { x: t.clientX, y: t.clientY });
    });
    addEventListener(
      'touchmove',
      (e) => {
        if (!this.enabled) return;
        for (const t of Array.from(e.changedTouches)) {
          if (t.identifier === stickId) {
            moveStick(t.clientX, t.clientY);
            continue;
          }
          const last = looks.get(t.identifier);
          if (!last) continue;
          this.dx += (t.clientX - last.x) * LOOK_GAIN;
          this.dy += (t.clientY - last.y) * LOOK_GAIN;
          looks.set(t.identifier, { x: t.clientX, y: t.clientY });
        }
      },
      { passive: true },
    );
    const end = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === stickId) {
          stickId = null;
          this.stick = { x: 0, y: 0 };
          knob.style.transform = '';
        }
        looks.delete(t.identifier);
      }
    };
    addEventListener('touchend', end);
    addEventListener('touchcancel', end);
  }
}

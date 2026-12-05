import type { Game, GameEvent } from './sim/game';
import { PLAYER } from './sim/player';
import { WEAPON, spreadFor } from './sim/weapon';

// The heads-up display: plain DOM over the canvas. Values are written only when they
// change, so it costs next to nothing per frame.

const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string) => root.querySelector<T>(sel)!;

export class Hud {
  readonly el: HTMLElement;
  private last = new Map<string, string>();
  private hitT = 9;
  private killHit = false;
  private hurt = 0;
  private arcs: { el: HTMLElement; angle: number; t: number; from: { x: number; z: number } }[] = [];
  private bannerT = 0;
  private cross: HTMLElement;

  constructor(parent: HTMLElement) {
    const el = document.createElement('div');
    el.className = 'hud';
    el.innerHTML = `
      <div class="hurt"></div>
      <div class="crosshair"><i class="t"></i><i class="b"></i><i class="l"></i><i class="r"></i><i class="dot"></i></div>
      <div class="hitmark"><i></i><i></i><i></i><i></i></div>
      <div class="arcs"></div>
      <div class="top">
        <div class="wave">WAVE <b data-k="wave">1</b></div>
        <div class="remaining" data-k="remaining"></div>
      </div>
      <div class="scorebox"><span class="label">SCORE</span><b data-k="score">0</b><span class="kills"><b data-k="kills">0</b> KILLS</span></div>
      <div class="vitals">
        <div class="row shield"><span class="label">SHIELD</span><div class="bar"><i data-bar="shield"></i></div><b data-k="shield">50</b></div>
        <div class="row health"><span class="label">HULL</span><div class="bar"><i data-bar="health"></i></div><b data-k="health">100</b></div>
      </div>
      <div class="weapon">
        <div class="name">PR-9 PULSE RIFLE</div>
        <div class="row heat"><span class="label" data-k="heatLabel">HEAT</span><div class="bar"><i data-bar="heat"></i><s class="railmark"></s></div></div>
        <div class="pips"><span class="pip" data-pip="rail">RAIL</span><span class="pip" data-pip="dash">DASH</span></div>
      </div>
      <div class="banner"><b></b><span></span></div>
      <div class="popups"></div>`;
    parent.appendChild(el);
    this.el = el;
    this.cross = $(el, '.crosshair');
    $(el, '.railmark').style.left = `${WEAPON.rail.maxHeat * 100}%`;
  }

  private text(key: string, value: string): void {
    if (this.last.get(key) === value) return;
    this.last.set(key, value);
    const node = this.el.querySelector<HTMLElement>(`[data-k="${key}"]`);
    if (node) node.textContent = value;
  }

  private bar(key: string, frac: number): void {
    const v = `${Math.round(Math.max(0, Math.min(1, frac)) * 1000) / 10}`;
    if (this.last.get(`bar:${key}`) === v) return;
    this.last.set(`bar:${key}`, v);
    $(this.el, `[data-bar="${key}"]`).style.width = `${v}%`;
  }

  private flag(key: string, sel: string, cls: string, on: boolean): void {
    const k = `flag:${key}:${cls}`;
    const v = on ? '1' : '0';
    if (this.last.get(k) === v) return;
    this.last.set(k, v);
    this.el.querySelector(sel)?.classList.toggle(cls, on);
  }

  banner(title: string, sub = '', seconds = 2.4): void {
    const b = $(this.el, '.banner');
    $(b, 'b').textContent = title;
    $(b, 'span').textContent = sub;
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
    this.bannerT = seconds;
  }

  private popup(text: string, cls = ''): void {
    const p = document.createElement('div');
    p.className = `popup ${cls}`;
    p.textContent = text;
    $(this.el, '.popups').appendChild(p);
    setTimeout(() => p.remove(), 1100);
  }

  handle(events: readonly GameEvent[], game: Game): void {
    for (const e of events) {
      switch (e.type) {
        case 'droneHit':
          this.hitT = 0;
          this.killHit = e.killed;
          break;
        case 'droneKilled':
          if (e.score) this.popup(`+${e.score}`);
          break;
        case 'playerHit': {
          this.hurt = Math.min(1, this.hurt + 0.35 + e.toHealth * 0.025);
          const p = game.player;
          const angle = Math.atan2(e.from.x - p.feet.x, e.from.z - p.feet.z);
          const arc = document.createElement('i');
          $(this.el, '.arcs').appendChild(arc);
          this.arcs.push({ el: arc, angle, t: 0, from: { x: e.from.x, z: e.from.z } });
          if (this.arcs.length > 6) this.arcs.shift()!.el.remove();
          break;
        }
        case 'waveIncoming':
          if (e.wave > 1 || game.stats.time > 0.5) this.banner(`WAVE ${e.wave}`, `incoming in ${Math.round(e.in)} s`, Math.min(e.in, 3));
          else this.banner(`WAVE ${e.wave}`, 'drones inbound', 2.4);
          break;
        case 'waveStart':
          this.banner(`WAVE ${e.wave}`, `${e.count} hostiles`, 1.6);
          break;
        case 'waveClear':
          this.popup(`WAVE CLEAR +${e.bonus}`, 'big');
          break;
        case 'pickup':
          this.popup(`+${e.amount} HULL`, 'heal');
          break;
        case 'weapon':
          if (e.what === 'overheat') this.popup('OVERHEAT', 'warn');
          break;
        default:
          break;
      }
    }
  }

  update(game: Game, dt: number): void {
    const p = game.player;
    const w = game.weapon;
    const s = game.stats;
    this.text('wave', String(Math.max(1, s.wave)));
    const left = game.remaining();
    this.text('remaining', game.phase === 'active' ? `${left} HOSTILE${left === 1 ? '' : 'S'}` : 'STAND BY');
    this.text('score', s.score.toLocaleString('en-US'));
    this.text('kills', String(s.kills));
    this.text('health', String(Math.ceil(p.health)));
    this.text('shield', String(Math.ceil(p.shield)));
    this.bar('health', p.health / PLAYER.maxHealth);
    this.bar('shield', p.shield / PLAYER.maxShield);
    this.bar('heat', w.heat);
    this.text('heatLabel', w.overheated ? 'OVERHEAT' : 'HEAT');
    this.flag('heat', '.weapon .heat', 'over', w.overheated);
    this.flag('heat', '.weapon .heat', 'warm', w.heat > 0.7);
    this.flag('health', '.vitals .health', 'low', p.health < 35);
    this.flag('rail', '[data-pip="rail"]', 'ready', !w.overheated && w.heat <= WEAPON.rail.maxHeat && w.cooldown <= 0);
    this.flag('dash', '[data-pip="dash"]', 'ready', p.dashCooldown <= 0);
    const full = p.shield >= PLAYER.maxShield;
    this.flag('shield', '.vitals .shield', 'charging', !full && p.sinceDamage > PLAYER.shieldDelay);

    // Crosshair gap follows the actual spread cone.
    const spread = spreadFor(w, Math.hypot(p.vel.x, p.vel.z), p.onGround);
    const gap = Math.round(4 + spread * 520);
    if (this.last.get('gap') !== String(gap)) {
      this.last.set('gap', String(gap));
      this.cross.style.setProperty('--gap', `${gap}px`);
    }
    this.flag('cross', '.crosshair', 'hot', w.overheated);

    this.hitT += dt;
    const hm = $(this.el, '.hitmark');
    const hv = this.hitT < 0.15 ? 1 - this.hitT / 0.15 : 0;
    hm.style.opacity = hv.toFixed(2);
    hm.classList.toggle('kill', this.killHit);

    this.hurt = Math.max(0, this.hurt - dt * 1.4);
    const low = p.alive ? Math.max(0, 1 - p.health / 35) * (0.55 + 0.25 * Math.sin(performance.now() / 160)) : 0.8;
    $(this.el, '.hurt').style.opacity = Math.max(this.hurt, low).toFixed(2);

    this.arcs = this.arcs.filter((a) => {
      a.t += dt;
      if (a.t > 1.4) {
        a.el.remove();
        return false;
      }
      // Re-aim as you turn: the arc points to where the shot came from.
      const angle = Math.atan2(a.from.x - p.feet.x, a.from.z - p.feet.z) - p.yaw;
      a.el.style.transform = `rotate(${angle}rad) translateY(-150px)`;
      a.el.style.opacity = (1 - a.t / 1.4).toFixed(2);
      return true;
    });

    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) $(this.el, '.banner').classList.remove('show');
    }
  }

  reset(): void {
    this.last.clear();
    for (const a of this.arcs) a.el.remove();
    this.arcs = [];
    this.hurt = 0;
    $(this.el, '.popups').innerHTML = '';
    $(this.el, '.banner').classList.remove('show');
  }
}

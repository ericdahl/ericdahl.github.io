import { BOW, drawAmount } from './sim/bow';
import { type Game, type GameEvent } from './sim/game';
import type { Vec3 } from './sim/vec';

// The heads-up display, in plain DOM over the canvas.

type Project = (p: Vec3) => { x: number; y: number } | null;

const RING_NAMES = ['GOLD', 'RED', 'BLUE', 'BLACK', 'WHITE'];
const RING_COLORS = ['#ffd24a', '#ff6150', '#5aa8ff', '#cfcfcf', '#ffffff'];

interface Popup {
  el: HTMLElement;
  at: Vec3;
  t: number;
}

export class Hud {
  readonly el: HTMLElement;
  private q = <T extends HTMLElement>(sel: string) => this.el.querySelector<T>(sel)!;
  private timer: HTMLElement;
  private timeAdd: HTMLElement;
  private score: HTMLElement;
  private streak: HTMLElement;
  private station: HTMLElement;
  private pips: HTMLElement;
  private windArrow: HTMLElement;
  private windText: HTMLElement;
  private ring: SVGCircleElement;
  private reticle: HTMLElement;
  private marker: HTMLElement;
  private markerText: HTMLElement;
  private banner: HTMLElement;
  private bannerT = 0;
  private hint: HTMLElement;
  private popups: Popup[] = [];
  private shownScore = 0;
  private timeAddT = 0;
  private hintSeen = false;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'hud';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="hud-top">
        <div class="hud-left">
          <div class="station"><span data-station>STATION 1/8</span><span class="pips" data-pips></span></div>
          <div class="wind"><span class="wind-arrow" data-wind-arrow>➤</span><span data-wind>calm</span></div>
        </div>
        <div class="hud-center">
          <div class="timer" data-timer>50.0</div>
          <div class="time-add" data-time-add></div>
        </div>
        <div class="hud-right">
          <div class="score" data-score>0</div>
          <div class="streak" data-streak></div>
        </div>
      </div>
      <div class="reticle" data-reticle>
        <svg viewBox="-30 -30 60 60" width="60" height="60" aria-hidden="true">
          <circle class="ring-bg" r="22" />
          <circle class="ring" r="22" data-ring />
          <circle class="dot" r="1.6" />
        </svg>
      </div>
      <div class="marker" data-marker><div class="marker-pin"></div><span data-marker-text></span></div>
      <div class="popups" data-popups></div>
      <div class="banner" data-banner></div>
      <div class="hint" data-hint></div>`;
    parent.appendChild(this.el);
    this.timer = this.q('[data-timer]');
    this.timeAdd = this.q('[data-time-add]');
    this.score = this.q('[data-score]');
    this.streak = this.q('[data-streak]');
    this.station = this.q('[data-station]');
    this.pips = this.q('[data-pips]');
    this.windArrow = this.q('[data-wind-arrow]');
    this.windText = this.q('[data-wind]');
    this.ring = this.el.querySelector('[data-ring]') as SVGCircleElement;
    this.reticle = this.q('[data-reticle]');
    this.marker = this.q('[data-marker]');
    this.markerText = this.q('[data-marker-text]');
    this.banner = this.q('[data-banner]');
    this.hint = this.q('[data-hint]');
  }

  reset(): void {
    this.shownScore = 0;
    for (const p of this.popups) p.el.remove();
    this.popups = [];
    this.bannerT = 0;
    this.banner.className = 'banner';
    this.timeAddT = 0;
  }

  showBanner(big: string, small = '', seconds = 1.6, kind = ''): void {
    this.banner.innerHTML = `<b>${big}</b>${small ? `<small>${small}</small>` : ''}`;
    this.banner.className = `banner show ${kind}`;
    this.bannerT = seconds;
  }

  private addTime(t: number): void {
    if (t <= 0) return;
    this.timeAdd.textContent = `+${t % 1 ? t.toFixed(1) : t}s`;
    this.timeAdd.classList.remove('pop');
    void this.timeAdd.offsetWidth;
    this.timeAdd.classList.add('pop');
    this.timeAddT = 1.2;
  }

  private popup(at: Vec3, html: string, cls: string): void {
    const el = document.createElement('div');
    el.className = `popup ${cls}`;
    el.innerHTML = html;
    this.q('[data-popups]').appendChild(el);
    this.popups.push({ el, at: { ...at }, t: 0 });
  }

  handle(events: readonly GameEvent[], game: Game): void {
    for (const e of events) {
      switch (e.type) {
        case 'countdown':
          this.showBanner(String(e.n), '', 0.9, 'count');
          break;
        case 'go':
          this.showBanner('LOOSE!', 'Hit every target, then follow the light', 1.4, 'go');
          break;
        case 'arrowHit':
          if (e.points > 0) {
            const label = e.surface === 'bell' ? 'BELL' : RING_NAMES[e.ring];
            const color = e.surface === 'bell' ? '#ffd27a' : RING_COLORS[e.ring];
            const dist = e.distance >= 25 ? `<small>${Math.round(e.distance)} m</small>` : '';
            this.popup(e.point, `<b style="color:${color}">+${e.points}</b><i>${label}</i>${dist}`, e.ring === 0 ? 'gold' : '');
            this.addTime(e.time);
          } else if (e.surface === 'back') {
            this.popup(e.point, '<i>BACK OF THE BOSS</i>', 'miss');
          }
          break;
        case 'stationClear':
          this.showBanner(e.station === game.course.stations.length - 1 ? 'COURSE CLEAR' : 'STATION CLEAR', `+${e.bonus}s`, 1.8, 'clear');
          this.addTime(e.bonus);
          break;
        case 'stationActive':
          if (e.station > 0) this.hint.textContent = '';
          break;
        case 'timeUp':
          this.showBanner("TIME'S UP", '', 2.5, 'bad');
          break;
        case 'finish':
          this.showBanner('FINISHED!', `${e.timeLeft.toFixed(1)}s left · +${e.bonusPoints} pts`, 3, 'clear');
          break;
        default:
          break;
      }
    }
  }

  update(game: Game, dt: number, project: Project, drawHeld: boolean): void {
    const s = game.stats;
    // Timer.
    const tl = Math.max(0, game.timeLeft);
    this.timer.textContent = tl >= 10 ? Math.ceil(tl - 0.001).toString() : tl.toFixed(1);
    this.timer.classList.toggle('low', tl < 10 && !game.over);
    this.timeAddT = Math.max(0, this.timeAddT - dt);
    if (this.timeAddT <= 0) this.timeAdd.classList.remove('pop');

    // Score rolls up.
    this.shownScore += (s.score - this.shownScore) * Math.min(1, dt * 8);
    if (Math.abs(s.score - this.shownScore) < 1) this.shownScore = s.score;
    this.score.textContent = Math.round(this.shownScore).toLocaleString('en-US');
    this.streak.textContent = s.streak >= 2 ? `STREAK ${s.streak} · ×${(1 + 0.1 * Math.min(s.streak, 10)).toFixed(1)}` : '';

    // Station and its targets.
    const st = game.course.stations[game.station];
    this.station.textContent = `STATION ${game.station + 1}/${game.course.stations.length}`;
    const pips = st.targets.map((t) => `<i class="${t.hit ? 'on' : ''} ${t.kind}"></i>`).join('');
    if (this.pips.innerHTML !== pips) this.pips.innerHTML = pips;

    // Wind: the arrow points where it blows, relative to where you're looking.
    const w = game.wind();
    const ws = Math.hypot(w.x, w.z);
    if (ws < 0.05) {
      this.windText.textContent = 'calm';
      this.windArrow.style.opacity = '0.25';
    } else {
      const ang = Math.atan2(w.x, w.z) - game.player.yaw;
      this.windArrow.style.transform = `rotate(${ang - Math.PI / 2}rad)`;
      this.windArrow.style.opacity = '1';
      this.windText.textContent = ws < 0.7 ? 'light breeze' : ws < 1.3 ? 'breeze' : 'strong wind';
    }

    // Reticle: the ring closes in as you draw; it shakes red if you hold too long.
    const b = game.bow;
    const drawing = b.state === 'drawing';
    const d = drawing ? drawAmount(b) : 0;
    const circ = 2 * Math.PI * 22;
    this.ring.style.strokeDasharray = `${circ}`;
    this.ring.style.strokeDashoffset = `${circ * (1 - d)}`;
    const tired = drawing && b.held > BOW.steady;
    this.reticle.classList.toggle('full', drawing && b.pull >= 1 && !tired);
    this.reticle.classList.toggle('tired', tired);
    this.reticle.classList.toggle('nocking', b.state === 'nocking');
    this.reticle.style.transform = `translate(-50%, -50%) scale(${1 - d * 0.45})`;

    // First-time hint.
    if (!this.hintSeen && game.started && game.station === 0) {
      if (game.stats.arrows > 0) {
        this.hintSeen = true;
        this.hint.textContent = '';
      } else {
        this.hint.innerHTML = drawHeld ? 'Keep holding… <b>let go</b> to shoot' : '<b>Hold left click</b> to draw the bow, <b>release</b> to shoot';
      }
    }

    // Marker toward the next station when you're away from it.
    const toStation = Math.hypot(game.player.pos.x - st.pos.x, game.player.pos.z - st.pos.z);
    if (!game.over && game.started && toStation > 7) {
      const at = { x: st.pos.x, y: st.pos.y + 2.2, z: st.pos.z };
      const scr = project(at);
      const W = innerWidth;
      const H = innerHeight;
      let x: number;
      let y: number;
      let off = false;
      if (scr && scr.x > 40 && scr.x < W - 40 && scr.y > 80 && scr.y < H - 40) {
        x = scr.x;
        y = scr.y;
      } else {
        // Off screen: pin it to the edge on the side to turn toward.
        off = true;
        const ang = Math.atan2(st.pos.x - game.player.pos.x, st.pos.z - game.player.pos.z) - game.player.yaw;
        const a = Math.atan2(Math.sin(ang), Math.cos(ang));
        x = a > 0 ? W - 46 : 46;
        y = H / 2;
        if (scr && Math.abs(a) < Math.PI / 2) {
          x = Math.max(46, Math.min(W - 46, scr.x));
          y = Math.max(90, Math.min(H - 46, scr.y));
        }
        this.marker.dataset.side = a > 0 ? 'right' : 'left';
      }
      this.marker.style.transform = `translate(${x}px, ${y}px)`;
      this.marker.classList.add('show');
      this.marker.classList.toggle('off', off);
      this.markerText.textContent = `${Math.round(toStation)} m`;
    } else {
      this.marker.classList.remove('show');
    }

    // Floating points where arrows hit.
    for (const p of this.popups) {
      p.t += dt;
      const scr = project({ x: p.at.x, y: p.at.y + 0.4 + p.t * 0.5, z: p.at.z });
      if (scr) {
        p.el.style.transform = `translate(${scr.x}px, ${scr.y}px) translate(-50%, -100%)`;
        p.el.style.display = '';
      } else p.el.style.display = 'none';
      p.el.style.opacity = String(Math.max(0, Math.min(1, 2.2 - p.t * 1.1)));
    }
    this.popups = this.popups.filter((p) => {
      if (p.t < 2) return true;
      p.el.remove();
      return false;
    });

    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) this.banner.classList.remove('show');
    }
  }
}

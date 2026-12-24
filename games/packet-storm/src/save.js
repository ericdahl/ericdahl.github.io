// What is remembered between visits. One small object, checked when it is read.
import { PERKS, PRICE } from './data/perks.js'; import { LEVELS } from './data/levels.js';
const KEY = 'packet-storm:1', RUN = 'packet-storm:run';
const fresh = () => ({ v: 1, stars: {}, gust: {}, up: {}, far: {}, perks: {}, met: { user: 1 }, built: {}, daily: {}, shift: 'normal', set: { sound: 1, music: 0.7, buzz: true, calm: false, hold: false }, taught: false });
export class Save {
  constructor(store) {
    this.store = store; this.d = fresh(); let old = null; try { old = JSON.parse(store.getItem(KEY)); } catch { /* an unreadable save is no save */ }
    if (old && old.v === 1) for (const k in this.d) if (typeof old[k] === typeof this.d[k]) this.d[k] = k === 'set' ? { ...this.d.set, ...old.set } : old[k];
    for (const k in this.d.perks) if (!PERKS[k] || !(this.d.perks[k] >= 0 && this.d.perks[k] <= 3)) delete this.d.perks[k]; if (this.left() < 0) this.d.perks = {};
  }
  write() { try { this.store.setItem(KEY, JSON.stringify(this.d)); } catch { /* full or private: play on */ } }
  earned() { let n = 0; for (const k in this.d.stars) n += this.d.stars[k]; for (const k in this.d.gust) n += this.d.gust[k] ? 1 : 0; return n; }
  spent() { let n = 0; for (const k in this.d.perks) for (let i = 0; i < this.d.perks[k]; i++) n += PRICE[i]; return n; }
  left() { return this.earned() - this.spent(); }
  open(level) { return level === 0 || !!this.d.stars[level - 1]; }
  next() { for (let i = 0; i < LEVELS.length; i++) if (!this.d.stars[i]) return i; return LEVELS.length - 1; }
  keepRun(text) { try { if (text) this.store.setItem(RUN, text); else this.store.removeItem(RUN); } catch { /* same */ } }
  run() { try { return this.store.getItem(RUN); } catch { return null; } }
  wipe() { this.d = { ...fresh(), set: this.d.set }; this.write(); this.keepRun(null); }
}

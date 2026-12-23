// Plays what the band works out. Silent until the first key or touch, as browsers ask.
import { bar, barTime, length, RATE, SFX, JINGLE, AIR, tick, blip } from './synth.js';
export class Audio {
  constructor(opts) { this.opts = opts; this.cx = null; this.tune = null; this.kept = new Map(); this.bars = new Map(); this.last = {}; }
  wake() {
    if (this.cx) { if (this.cx.state !== 'running' && !this.away) this.cx.resume(); return; } const C = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!C) return;
    try { const cx = this.cx = new C(), lim = cx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 5; lim.connect(cx.destination); this.mus = cx.createGain(); this.fx = cx.createGain(); this.mus.connect(lim); this.fx.connect(lim); this.bed = cx.createGain(); this.bed.connect(lim); this.level(); this.from(this.tune); this.blow(this.where); } catch { this.cx = null; }
  }
  level() { if (!this.cx) return; const o = this.opts(); this.mus.gain.value = o.music * 0.62; this.fx.gain.value = o.sound * 0.7; this.bed.gain.value = o.sound * 0.34; }
  hush(on) { this.away = on; if (this.cx) on ? this.cx.suspend() : this.cx.resume(); }
  play(name) { if (name === undefined || name === this.tune) return; this.tune = name; this.from(name); }
  /** The sound of the place itself, under everything. */
  air(name) { if (name && !AIR[name]) throw new Error('no air called ' + name); if (name === this.where) return; this.where = name; this.blow(name); }
  blow(name) { if (!this.cx) return; const t = this.cx.currentTime; if (this.gust) { const g = this.gust; g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.8); setTimeout(() => g.disconnect(), 1500); } this.gust = null; if (!name) return; let b = this.kept.get('a' + name); if (!b) { b = this.pack(AIR[name]()); this.kept.set('a' + name, b); } const s = this.cx.createBufferSource(), g = this.gust = this.cx.createGain(); s.buffer = b; s.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1.2); s.connect(g); g.connect(this.bed); s.start(); }
  from(name) { if (!this.cx) return; if (this.voice) { const v = this.voice, t = this.cx.currentTime; v.gain.setValueAtTime(v.gain.value, t); v.gain.linearRampToValueAtTime(0, t + 0.35); setTimeout(() => v.disconnect(), 1500); } this.voice = null; if (!name) return; this.voice = this.cx.createGain(); this.voice.connect(this.mus); this.next = this.cx.currentTime + 0.12; this.i = 0; }
  /** Called every frame: keeps a little music ready ahead of time. */
  pump() {
    if (!this.cx || !this.voice || !this.tune || this.cx.state !== 'running') return; const now = this.cx.currentTime; if (this.next < now - 0.5) this.next = now + 0.05; if (this.next > now + 0.9) return;
    const n = length(this.tune), r = Math.floor(this.i / n) % 2, k = `${this.tune}:${this.i % n}:${r}`; const b = this.bar(k, this.i % n, r); this.bar(`${this.tune}:${(this.i + 1) % n}:${Math.floor((this.i + 1) / n) % 2}`, (this.i + 1) % n, Math.floor((this.i + 1) / n) % 2); if (!b) { if (this.next < now + 0.1) this.next = now + 0.1; return; }
    const s = this.cx.createBufferSource(); s.buffer = b; s.connect(this.voice); s.start(this.next); this.next += barTime(this.tune); this.i++;
  }
  /** A bar if it is ready. If not, a helper off to the side works it out, so the picture never stutters. */
  bar(k, i, r) {
    const b = this.bars.get(k); if (b) return b; const name = k.split(':')[0]; this.asked ??= new Set(); if (this.asked.has(k)) return null;
    if (this.helper === undefined) try { this.helper = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); this.helper.onmessage = e => { this.asked.delete(e.data.k); this.store(e.data.k, this.pack(e.data.b)); }; this.helper.onerror = () => { this.helper = null; this.asked.clear(); }; } catch { this.helper = null; }
    if (this.helper) { this.asked.add(k); this.helper.postMessage({ k, name, i, r }); return null; } const q = this.pack(bar(name, i, r)); this.store(k, q); return q;
  }
  store(k, b) { this.bars.set(k, b); if (this.bars.size > 70) this.bars.delete(this.bars.keys().next().value); }
  pack(f) { const b = this.cx.createBuffer(1, f.length, RATE); b.getChannelData(0).set(f); return b; }
  shot(b, v = 1, rate = 1) { if (!this.cx || this.cx.state !== 'running') return; const s = this.cx.createBufferSource(), g = this.cx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(this.fx); s.start(); }
  sfx(name, v = 1) { if (!SFX[name]) throw new Error('no sound called ' + name); if (!this.cx) return; const t = this.cx.currentTime; if (t - (this.last[name] ?? -1) < 0.03) return; this.last[name] = t; let b = this.kept.get(name); if (!b) { b = this.pack(SFX[name]()); this.kept.set(name, b); } this.shot(b, v, 0.96 + Math.random() * 0.08); }
  jingle(name) { if (!JINGLE[name]) throw new Error('no jingle called ' + name); if (!this.cx) return; let b = this.kept.get('j' + name); if (!b) { b = this.pack(JINGLE[name]()); this.kept.set('j' + name, b); } this.shot(b, 0.9); }
  tick(q, s) { if (!this.cx) return; const k = `t${q}${Math.min(6, s)}`; let b = this.kept.get(k); if (!b) { b = this.pack(tick(q, Math.min(6, s))); this.kept.set(k, b); } this.shot(b, 0.8); }
  blip(who) { if (!this.cx) return; const k = `b${who}${Math.floor(Math.random() * 4)}`; let b = this.kept.get(k); if (!b) { b = this.pack(blip(who)); this.kept.set(k, b); } this.shot(b, 0.7); }
}

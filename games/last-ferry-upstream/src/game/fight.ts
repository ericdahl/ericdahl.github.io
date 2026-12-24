// A battle as pure rules. No drawing: it hands back what happened, in order.
// Everybody floats down a river towards "now". Whoever gets there first acts, then goes back upstream.
import { rng } from '../art/px';
import { BRACE, DIFFS, DRIFTS, FOES, ITEMS, JOINED, STRIKE, WHOLE, joinedKey, known, roadLevel, stats, type Act, type DriftId, type El, type FoeDef, type HeroId, type Move, type Status, type Stats, type Worn } from './rules';

export interface Unit {
  key: string; name: string; side: 0 | 1; hero?: HeroId; def?: FoeDef; hp: number; br: number; s: Stats;
  /** time until this one acts */ t: number; st: Partial<Record<Status, number>>; turns: number; wind?: Move; pushed: number; lastHp: number; lost?: boolean;
}
export type Ev =
  | { k: 'act'; who: Unit; name: string; fx: string; tg: Unit[]; pair?: Unit; el: El; kind: Act['kind'] }
  | { k: 'hit'; who: Unit; n: number; weak?: boolean; firm?: boolean; by: Unit; back?: boolean }
  | { k: 'heal'; who: Unit; n: number } | { k: 'breath'; who: Unit; n: number } | { k: 'st'; who: Unit; st: Status } | { k: 'push'; who: Unit; n: number }
  | { k: 'drift'; who: Unit; id: DriftId; n: number } | { k: 'adrift'; id: DriftId }
  | { k: 'down'; who: Unit } | { k: 'up'; who: Unit } | { k: 'say'; t: string } | { k: 'wind'; who: Unit; name: string } | { k: 'broke'; who: Unit } | { k: 'dot'; who: Unit; n: number; st: Status } | { k: 'skip'; who: Unit } | { k: 'miss'; who: Unit };
/** Something floating down between the turns. */
export interface Drift { id: DriftId; t: number; key: number }
export interface HeroIn { id: HeroId; hp: number; br: number; worn: Worn }

export class Fight {
  units: Unit[] = []; over: '' | 'won' | 'lost' = ''; rnd: () => number; river = false; round = 0;
  /** Whether things float down at all: not in the first lesson. */ flow = true; drift: Drift[] = []; private got: Drift[] = []; private nth = 0;
  constructor(party: HeroIn[], foes: string[], public lv: number, public diff: number, seed: number) {
    this.rnd = rng(seed);
    party.forEach((h) => { const s = stats(h.id, lv, h.worn); this.units.push({ key: h.id, name: h.id[0]!.toUpperCase() + h.id.slice(1), side: 0, hero: h.id, hp: Math.min(h.hp, s.hp), br: Math.min(h.br, s.br), s, t: 0, st: {}, turns: 0, pushed: 0, lastHp: Math.min(h.hp, s.hp) }); });
    const seen: Record<string, number> = {};
    foes.forEach((f, i) => {
      const def = FOES[f]!, L = roadLevel(def, lv), k = (1 + (L - def.lv) * 0.09), many = foes.filter((q) => q === f).length > 1; seen[f] = (seen[f] ?? 0) + 1;
      const s: Stats = { hp: Math.round(def.hp * k), br: 0, pow: def.pow * k, wit: def.wit * k, grd: def.grd * k, spd: def.spd };
      this.units.push({ key: `${f}${i}`, name: def.name + (many ? ` ${'ABCDE'[seen[f]! - 1]}` : ''), side: 1, def, hp: s.hp, br: 0, s, t: 0, st: {}, turns: 0, pushed: 0, lastHp: s.hp });
    });
    for (const u of this.units) u.t = this.span(u, 100) * (0.45 + this.rnd() * 0.5) + (u.side ? 12 : 0);
    if (party.length === 1) this.units[0]!.t = 1;
  }
  span(u: Unit, rest: number) { return rest * 10 / u.s.spd; }
  live(side?: 0 | 1) { return this.units.filter((u) => u.hp > 0 && (side === undefined || u.side === side)); }
  order() { return this.live().sort((a, b) => a.t - b.t); }
  /** Float everybody down until somebody arrives. */
  next(): Unit {
    const u = this.order()[0]!, d = u.t;
    for (const q of this.live()) q.t = Math.max(0, q.t - d);
    this.got = this.drift.filter((q) => q.t <= d); this.drift = this.drift.filter((q) => q.t > d); for (const q of this.drift) q.t -= d;
    return u;
  }
  /** Who could act together with this hero right now. */
  partner(u: Unit): { u: Unit; act: Act } | null {
    const o = this.order().filter((q) => q !== u), n = o[0];
    if (!n || n.side || !n.hero || n.st.held) return null;
    const act = JOINED[joinedKey(u.key, n.key)];
    return act && u.br >= act.cost! && n.br >= act.cost! ? { u: n, act } : null;
  }
  canRiver() { const h = this.live(0); return !this.river && this.units.filter((u) => !u.side).length === 4 && h.length === 4 && h.every((u) => u.hp < u.s.hp * 0.6 || u.turns >= 4); }

  /** Put something in the water, `t` away from the landing. */
  toss(id: DriftId, t: number) { const q = { id, t, key: this.nth++ }; this.drift.push(q); return q; }
  private spawn(ev: Ev[]) {
    if (!this.flow || this.round < 3 || this.drift.length > 1 || this.rnd() > 0.3) return; const all = Object.entries(DRIFTS) as [DriftId, { often: number }][]; let r = this.rnd() * all.reduce((s, [, d]) => s + d.often, 0), id: DriftId = 'log'; for (const [k, d] of all) { r -= d.often; if (r <= 0) { id = k; break; } }
    this.toss(id, 125 + this.rnd() * 45); ev.push({ k: 'adrift', id });
  }
  /** Whoever has just landed picks up what landed before them. Returns true if it knocks them back. */
  private land(u: Unit, ev: Ev[]): boolean {
    let back = false; for (const q of this.got) {
      let n = 0; if (q.id === 'cider') { n = Math.min(u.s.hp - u.hp, Math.round(u.s.hp * (u.def?.boss ? 0.04 : 0.28))); u.hp += n; } else if (q.id === 'lantern') u.st.might = Math.max(u.st.might ?? 0, 1); else if (q.id === 'bottle') { if (u.side) u.st.soft = 2; else { n = Math.min(10, u.s.br - u.br); u.br += n; } } else if (q.id === 'weed') u.st.soft = 2; else back = true;
      ev.push({ k: 'drift', who: u, id: q.id, n });
    } this.got = []; return back;
  }
  /** Things that happen as a turn begins. Returns false when the turn is lost. */
  begin(u: Unit, ev: Ev[]): boolean {
    u.turns++; this.round++;
    delete u.st.stout; const back = this.land(u, ev); this.spawn(ev);
    for (const k of ['burn', 'cut'] as const) if (u.st[k]) {
      const n = Math.max(1, Math.round(u.s.hp * (u.def?.boss ? 0.012 : 0.05))); u.st[k]!--; if (!u.st[k]) delete u.st[k];
      u.hp = Math.max(0, u.hp - n); ev.push({ k: 'dot', who: u, n, st: k }); if (!u.hp) { this.fall(u, ev); return false; }
    }
    if (u.st.held) { delete u.st.held; ev.push({ k: 'skip', who: u }); u.t = this.span(u, 60); return false; }
    if (back) { if (u.wind) { u.wind = undefined; u.pushed = 0; ev.push({ k: 'broke', who: u }); } u.t = this.span(u, 60); return false; }
    return true;
  }
  end(u: Unit, rest = 100) {
    for (const k of ['soft', 'might', 'mirror'] as const) if (u.st[k]) { u.st[k]!--; if (!u.st[k]) delete u.st[k]; }
    if (u.hp > 0) u.t = this.span(u, rest);
    if (u.side === 0) u.lastHp = u.hp;
    if (!this.live(1).length) this.over = 'won'; else if (!this.live(0).length) this.over = 'lost';
  }
  private fall(u: Unit, ev: Ev[]) { u.hp = 0; u.st = {}; u.wind = undefined; ev.push({ k: 'down', who: u }); if (!this.live(1).length) this.over = 'won'; else if (!this.live(0).length) this.over = 'lost'; }
  damage(by: Unit, to: Unit, a: { pw: number; el: El; kind: string }, timing = 1): number {
    const atk = (a.kind === 'magic' ? by.s.wit : by.s.pow) * (by.st.might ? 1.35 : 1), grd = to.s.grd * (to.st.soft ? 0.5 : 1);
    let n = atk * a.pw * (atk * 1.6 / (atk * 0.8 + grd)) * 0.92;
    if (to.def?.weak === a.el) n *= 1.45; if (to.def?.firm === a.el) n *= 0.55;
    if (to.st.stout) n *= 0.5;
    const d = DIFFS[this.diff]!; n *= by.side ? d.inn : d.out;
    return Math.max(1, Math.round(n * timing));
  }
  private strike(by: Unit, to: Unit, a: Act, ev: Ev[], timing: number) {
    if (to.hp <= 0) return;
    if (to.st.mirror && by !== to) { delete to.st.mirror; ev.push({ k: 'hit', who: to, n: 0, by, back: true }); const n = this.damage(by, by, a, 1); by.hp = Math.max(0, by.hp - n); ev.push({ k: 'hit', who: by, n, by: to }); if (!by.hp) this.fall(by, ev); return; }
    const n = this.damage(by, to, a, timing * (0.95 + this.rnd() * 0.1)), weak = to.def?.weak === a.el, firm = to.def?.firm === a.el;
    to.hp = Math.max(0, to.hp - n); ev.push({ k: 'hit', who: to, n, weak, firm, by });
    if (!to.hp) { this.fall(to, ev); return; }
    const push = (a.push ?? 0) + (weak ? 14 : 0);
    if (push) this.push(to, push, ev);
    if (a.st && !(to.def?.boss && a.st[0] === 'held')) { if (a.st[0] !== 'held' || this.rnd() < 0.7) { to.st[a.st[0]] = a.st[1]; ev.push({ k: 'st', who: to, st: a.st[0] }); } }
  }
  push(to: Unit, n: number, ev: Ev[]) {
    if (to.def?.boss) n *= 0.55;
    to.t += n; ev.push({ k: 'push', who: to, n });
    if (to.wind) { to.pushed += n; if (to.pushed >= 34) { to.wind = undefined; to.pushed = 0; ev.push({ k: 'broke', who: to }); to.t += 20; } }
  }
  targets(u: Unit, a: Act, pick?: Unit): Unit[] {
    const them = this.live(u.side ? 0 : 1), us = this.live(u.side);
    switch (a.tgt) {
      case 'foes': return them; case 'allies': return us; case 'self': return [u];
      case 'rand': return Array.from({ length: a.n ?? 1 }, () => them[Math.floor(this.rnd() * them.length)]!);
      case 'fallen': return pick ? [pick] : [];
      default: { if (pick && pick.hp > 0) return a.n ? Array.from({ length: a.n }, () => pick) : [pick]; return (a.tgt === 'ally' ? us : them).slice(0, 1); }
    }
  }
  /** Do something. `timing` is how well the button was pressed: above 1 for a clean strike, below for a good guard. */
  do(u: Unit, a: Act, pick: Unit | undefined, timing = 1, tg = this.targets(u, a, pick), pair?: Unit): Ev[] {
    const ev: Ev[] = [];
    ev.push({ k: 'act', who: u, name: a.name, fx: a.fx, tg, pair, el: a.el, kind: a.kind });
    if (a.cost) { u.br -= a.cost; if (pair) pair.br -= a.cost; }
    const src = pair ? { ...u, s: { ...u.s, pow: (u.s.pow + pair.s.pow) / 2 * 1.12, wit: (u.s.wit + pair.s.wit) / 2 * 1.12 }, st: { might: u.st.might || pair.st.might ? 1 : undefined } } as Unit : u;
    if (a.kind === 'hit' || a.kind === 'magic') for (const t of tg) this.strike(src === u ? u : Object.assign(src, { hp: u.hp }), t, a, ev, timing);
    for (const t of tg) {
      if (a.kind === 'heal') { const n = Math.min(t.s.hp - t.hp, Math.round(src.s.wit * a.pw * 1.9 + 10)); t.hp += n; ev.push({ k: 'heal', who: t, n }); }
      if (a.cure) for (const s of ['burn', 'cut', 'soft', 'held'] as const) delete t.st[s];
      if (a.kind === 'aid') {
        if (a.rewind) { if (t.lastHp > t.hp) { ev.push({ k: 'heal', who: t, n: t.lastHp - t.hp }); t.hp = t.lastHp; } }
        if (a.pull && t !== u) { t.t = Math.max(1, t.t - a.pull); ev.push({ k: 'push', who: t, n: -a.pull }); }
        if (a.raise && t.hp <= 0) { t.hp = Math.round(t.s.hp * a.raise); t.t = this.span(t, 70); ev.push({ k: 'up', who: t }); }
        if (a.st && a.tgt !== 'foe') { t.st[a.st[0]] = a.st[1]; ev.push({ k: 'st', who: t, st: a.st[0] }); }
        if (a.breath && a.tgt === 'allies') { const n = Math.min(a.breath, t.s.br - t.br); t.br += n; ev.push({ k: 'breath', who: t, n }); }
      }
    }
    if (a.rewind) for (const f of this.units) if (!f.side && f.hp <= 0 && f.lastHp > 0) { f.hp = Math.round(f.lastHp * 0.5); f.t = this.span(f, 80); ev.push({ k: 'up', who: f }); }
    if (a.breath && a.tgt !== 'allies') u.br = Math.min(u.s.br, u.br + a.breath);
    if (a.cast) a.cast.forEach((id, i) => { this.toss(id, 30 + i * 32 + this.rnd() * 20); ev.push({ k: 'adrift', id }); });
    if (a.id === 'river') this.river = true;
    this.end(u, (a.rest ?? 100) * (pair ? 1.1 : 1)); if (pair) { pair.turns++; delete pair.st.stout; this.end(pair, 110); }
    return ev;
  }
  use(u: Unit, id: string, pick?: Unit): Ev[] {
    const it = ITEMS[id]!, tg = it.tgt === 'allies' ? this.live(0) : it.tgt === 'foes' ? this.live(1) : pick ? [pick] : [u], ev: Ev[] = [{ k: 'act', who: u, name: it.name, fx: 'item', tg, el: 'plain', kind: 'aid' }];
    if (it.hurl) { const h = it.hurl; ev[0] = { k: 'act', who: u, name: it.name, fx: 'hurl', tg, el: h.el, kind: 'hit' }; for (const t of tg) this.blow(u, t, h, ev); this.end(u, 80); return ev; }
    for (const t of tg) {
      if (it.might && t.hp > 0) { t.st.might = 3; ev.push({ k: 'st', who: t, st: 'might' }); }
      if (it.raise && t.hp <= 0) { t.hp = Math.round(t.s.hp * it.raise); t.t = this.span(t, 70); ev.push({ k: 'up', who: t }); }
      if (it.heal && t.hp > 0) { const n = Math.min(it.heal, t.s.hp - t.hp); t.hp += n; ev.push({ k: 'heal', who: t, n }); }
      if (it.breath) { const n = Math.min(it.breath, t.s.br - t.br); t.br += n; ev.push({ k: 'breath', who: t, n }); }
      if (it.cure) for (const s of ['burn', 'cut', 'soft', 'held'] as const) delete t.st[s];
    }
    this.end(u, 80);
    return ev;
  }
  /** Something thrown: its own weight is all that counts. */
  private blow(u: Unit, t: Unit, h: { n: number; el: El; st?: [Status, number]; push?: number }, ev: Ev[]) {
    const weak = t.def?.weak === h.el, firm = t.def?.firm === h.el, n = Math.max(1, Math.round(h.n * (weak ? 1.45 : firm ? 0.55 : 1) * DIFFS[this.diff]!.out * (0.95 + this.rnd() * 0.1))); t.hp = Math.max(0, t.hp - n); ev.push({ k: 'hit', who: t, n, weak, firm, by: u }); if (!t.hp) { this.fall(t, ev); return; }
    if (h.push || weak) this.push(t, (h.push ?? 0) + (weak ? 14 : 0), ev); if (h.st) { t.st[h.st[0]] = h.st[1]; ev.push({ k: 'st', who: t, st: h.st[0] }); }
  }
  /** What a foe does with its turn. `guard` is set by the player's timing. */
  foePlan(u: Unit): { act: Act; tg: Unit[]; wind?: Move } {
    const d = u.def!, frac = u.hp / u.s.hp;
    let m: Move | undefined = u.wind;
    const winding = !m;
    if (!m) { const ev = d.moves.find((q) => q.every && u.turns % q.every === 0); if (ev) m = ev; }
    if (!m) {
      const ok = d.moves.filter((q) => !q.every && !(q.below && frac > q.below) && !(q.kind === 'heal' && (q.tgt === 'self' ? frac > 0.7 : !this.live(1).some((f) => f.hp < f.s.hp * 0.55))) && !(q.kind === 'aid' && (u.st.stout || u.st.might)));
      let r = this.rnd() * ok.reduce((s, q) => s + (q.w ?? 1), 0); m = ok[0]!; for (const q of ok) { r -= q.w ?? 1; if (r <= 0) { m = q; break; } }
    }
    const act: Act = { id: 'foe', name: m.name, txt: '', el: m.el ?? 'plain', kind: m.kind ?? 'hit', tgt: m.tgt ?? 'foe', pw: m.pw, st: m.st, push: m.push, n: m.n, cast: m.cast, fx: m.fx ?? (m.kind === 'magic' ? m.el ?? 'plain' : m.kind === 'heal' ? 'heal' : m.kind === 'aid' ? 'brace' : 'bash') };
    if (winding && m.wind) return { act, tg: [], wind: m };
    const them = this.live(0), pick = act.tgt === 'ally' ? this.live(1).sort((a, b) => a.hp / a.s.hp - b.hp / b.s.hp)[0] : them[Math.floor(this.rnd() * them.length)];
    return { act, tg: this.targets(u, act, pick) };
  }
  foeWind(u: Unit, m: Move): Ev[] { u.wind = m; u.pushed = 0; const ev: Ev[] = []; if (m.say) ev.push({ k: 'say', t: m.say }); ev.push({ k: 'wind', who: u, name: m.name }); this.end(u, m.wind); return ev; }
  foeDo(u: Unit, act: Act, tg: Unit[], timing = 1): Ev[] { u.wind = undefined; u.pushed = 0; return this.do(u, act, undefined, timing, tg); }
}

/** A sensible player, for testing the balance and for the "carry on without me" button. */
export function autoPlay(f: Fight, u: Unit, items: Record<string, number>): { act?: Act; item?: string; tg?: Unit; pair?: Unit } {
  const us = f.live(0), them = f.live(1), low = [...us].sort((a, b) => a.hp / a.s.hp - b.hp / b.s.hp)[0]!, down = f.units.find((q) => !q.side && q.hp <= 0), sk = known(u.hero!, f.lv).filter((s) => (s.cost ?? 0) <= u.br), by = (id: string) => sk.find((s) => s.id === id);
  const worst = [...them].sort((a, b) => (b.wind ? 1 : 0) - (a.wind ? 1 : 0) || a.hp - b.hp)[0]!, hurt = us.reduce((s, q) => s + 1 - q.hp / q.s.hp, 0);
  if (f.canRiver() && worst.def?.boss) return { act: WHOLE };
  if (down) { const s = by('smell'); if (s) return { act: s, tg: down }; if (items.salts) return { item: 'salts', tg: down }; }
  const pr = f.partner(u);
  if (pr?.act.id === 'bottle' && hurt > us.length * 0.4) return { act: pr.act, pair: pr.u };
  if (hurt > us.length * 0.42) { const s = by('second') && us.some((q) => q.lastHp - q.hp > q.s.hp * 0.25) ? by('second') : by('kind'); if (s) return { act: s }; if (items.broth) return { item: 'broth' }; }
  if (low.hp < low.s.hp * 0.4) { const s = by('slack'); if (s) return { act: s, tg: low }; for (const i of ['pie', 'apple', 'tonic', 'bread']) if (items[i]) return { item: i, tg: low }; }
  if (worst.wind) { const s = pr?.act.push ? undefined : by('eddy') ?? by('toll'); if (pr?.act.push) return { act: pr.act, pair: pr.u }; if (s && worst.t < 90) return { act: s, tg: worst }; const st = by('stand'); if (st) return { act: st }; if (worst.t < 30) return { act: BRACE }; }
  if (pr && pr.act.kind !== 'heal') return { act: pr.act, pair: pr.u, tg: worst };
  if (u.br < 4 && by('count')) return { act: by('count') };
  let best: Act = STRIKE[u.hero!], score = 0;
  for (const s of [STRIKE[u.hero!], ...sk]) { if (s.kind !== 'hit' && s.kind !== 'magic') continue; const tg = s.tgt === 'foes' ? them : [worst]; let v = 0; for (const t of tg) v += Math.min(t.hp, f.damage(u, t, s)) * (s.n ?? 1); v -= (s.cost ?? 0) * (them.some((q) => q.def?.boss) ? 1.1 : 3.4) * (1 + f.lv * 0.12); v /= (s.rest ?? 100) / 100; if (v > score) { score = v; best = s; } }
  return { act: best, tg: worst };
}
/** Fight it out with no screen. Used by the tests. */
export function simulate(party: HeroIn[], foes: string[], lv: number, diff: number, seed: number, items: Record<string, number> = {}, skill = 1.1) {
  const f = new Fight(party, foes, lv, diff, seed), bag = { ...items }; let n = 0;
  while (!f.over && n++ < 600) {
    const u = f.next(), ev: Ev[] = [];
    if (!f.begin(u, ev)) { if (u.hp > 0) f.end(u, 60); continue; }
    if (u.side) { const p = f.foePlan(u); if (p.wind) f.foeWind(u, p.wind); else f.foeDo(u, p.act, p.tg, p.act.kind === 'hit' || p.act.kind === 'magic' ? 2 - skill : 1); }
    else { const c = autoPlay(f, u, bag); if (c.item) { bag[c.item]!--; f.use(u, c.item, c.tg); } else f.do(u, c.act!, c.tg, skill, undefined, c.pair); }
  }
  return { f, n, bag };
}

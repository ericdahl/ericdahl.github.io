import { buildMap, mapSpec, type Sky } from '../data/maps';
import { CAST } from '../data/story/cast';
import { companion } from '../data/story/cast';
import type { Anim } from '../render/figure';
import type { Dir } from '../sim/types';
import { INK, type Gui } from '../ui/gui';
import type { App, Screen } from './app';
import { DIFFS, type Diff, type Save } from './company';
import { cards, type Card } from './saves';

type Page = 'main' | 'new' | 'load' | 'settings' | 'about';
export interface TitleActs { begin(d: Diff): void; load(s: Save): void }

/** Sliders and switches, shared by the title page and the map. Returns true when closed. */
export function settingsPanel(ui: Gui, app: App, extra: { label: string; act: () => void }[] = []): boolean {
  const s = app.settings, w = 640, more = app.wide || app.canBuzz ? 38 : 0, h = 262 + more + (extra.length ? 42 : 0), x = (ui.W - w) / 2, y = (ui.H - h) / 2, mid = x + w / 2 + 10, half = w / 2 - 36;
  ui.g.fillStyle = 'rgba(8,8,18,0.55)'; ui.g.fillRect(0, 0, ui.W, ui.H); ui.block('set-all', { x: 0, y: 0, w: ui.W, h: ui.H });
  ui.panel('set', { x, y, w, h }, { title: 'Settings' });
  ui.text('Music', x + 26, y + 74, { size: 16.5 }); const m = ui.slider('se-m', { x: x + 100, y: y + 62, w: half - 74, h: 14 }, s.music);
  ui.text('Sounds', mid, y + 74, { size: 16.5 }); const f = ui.slider('se-f', { x: mid + 74, y: y + 62, w: half - 74, h: 14 }, s.sfx);
  if (m !== s.music || f !== s.sfx) { s.music = m; s.sfx = f; app.applySettings(); }
  const row = (i: number, label: string, on: boolean, flip: () => void) => {
    const rx = i % 2 ? mid : x + 26, ry = y + 96 + Math.floor(i / 2) * 38;
    ui.text(label, rx, ry + 20, { size: 16.5 });
    if (ui.button(`se-${i}`, { x: rx + half - 70, y: ry, w: 70, h: 28 }, on ? 'On' : 'Off', { on, size: 15 })) { flip(); app.applySettings(); }
  };
  row(0, 'Hints for new captains', s.hints, () => { s.hints = !s.hints; if (s.hints) app.store.del('crownfall.hints'); });
  row(1, 'Screen shake', s.shake, () => { s.shake = !s.shake; });
  if (app.wide) row(2, 'Full screen', app.wide.on(), () => app.wide?.flip());
  if (app.canBuzz) row(3, 'Buzz on hits', s.buzz, () => { s.buzz = !s.buzz; });
  const pick = (px: number, label: string, id: string, list: [string, boolean, () => void][], bw: number) => {
    ui.text(label, px, y + 154 + more, { size: 16.5 });
    list.forEach(([l, on, act], i) => { if (ui.button(`${id}${i}`, { x: px + half - (list.length - i) * (bw + 4) + 4, y: y + 134 + more, w: bw, h: 28 }, l, { on, size: 15 })) { act(); app.applySettings(); } });
  };
  pick(x + 26, 'Battle speed', 'se-sp', [1, 2, 3].map((n) => [`${n}×`, s.speed === n, () => { s.speed = n; }]), 42);
  pick(mid, 'Picture', 'se-gfx', ([['auto', 'Auto'], ['full', 'Full'], ['light', 'Light']] as const).map(([k, l]) => [l, s.gfx === k, () => { s.gfx = k; }]), 58);
  const ew = (w - 52 - (extra.length - 1) * 8) / Math.max(1, extra.length);
  extra.forEach((e, i) => { if (ui.button(`se-x${i}`, { x: x + 26 + i * (ew + 8), y: y + 182 + more, w: ew, h: 34 }, e.label, { size: 15.5 })) e.act(); });
  return ui.button('se-ok', { x: x + 26, y: y + h - 58, w: w - 52, h: 36 }, 'Done', { primary: true, sound: 'back' }) || ui.key('Escape');
}
/** Pick a slot. */
export function slotPanel(ui: Gui, list: (Card | null)[], title: string, save: boolean): string | null | undefined {
  const w = 460, h = 372, x = (ui.W - w) / 2, y = (ui.H - h) / 2;
  ui.g.fillStyle = 'rgba(8,8,18,0.55)'; ui.g.fillRect(0, 0, ui.W, ui.H); ui.block('slot-all', { x: 0, y: 0, w: ui.W, h: ui.H });
  ui.panel('slots', { x, y, w, h }, { title });
  const rows = list.map((c, i) => ({ label: `${i ? `${i}.` : 'Kept for you:'} ${c ? c.label : 'Empty'}`, sub: c?.sub ?? '', right: c ? new Date(c.when).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '', off: save ? i === 0 : !c }));
  const i = ui.list('slots', { x: x + 20, y: y + 50, w: w - 40, h: 232 }, rows, { row: 58, size: 18 });
  if (ui.button('slot-x', { x: x + 20, y: y + h - 56, w: w - 40, h: 36 }, 'Back', { sound: 'back' }) || ui.key('Escape')) return null;
  return i >= 0 ? ['auto', '1', '2', '3'][i] : undefined;
}

const SHOWS: { map: string; sky: Sky; at: [number, number]; zoom: number; put: [string, number, number, Dir, Anim?][] }[] = [
  { map: 'ford', sky: 'dawn', at: [5.2, 8.6], zoom: 7.4, put: [['wren', 5, 8, 0], ['bastian', 4, 8, 0], ['pim', 6, 9, 0], ['ilse', 6, 8, 0], ['osric', 3, 9, 3], ['wick', 5, 9, 0], ['lucan', 7, 9, 1], ['sable', 4, 10, 3]] },
  { map: 'corrin', sky: 'ember', at: [9, 8], zoom: 8.6, put: [['wren', 9, 9, 0], ['bastian', 10, 9, 0], ['harrod', 6, 8, 3], ['ysolde', 11, 7, 1], ['cassian', 8, 5, 0]] },
  { map: 'greatlamp', sky: 'lamp', at: [7, 8], zoom: 8.6, put: [['wren', 7, 9, 0], ['ismene', 7, 5, 0], ['wick', 6, 10, 0], ['sable', 9, 9, 1], ['lucan', 5, 9, 3]] },
];

export class Title implements Screen {
  private page: Page = 'main';
  private list: (Card | null)[];
  private t = 0;
  constructor(private app: App, private act: TitleActs) {
    this.list = cards(app.store);
    const best = Math.max(0, ...this.list.map((c) => c?.save.won ?? 0)), sh = SHOWS[best >= 15 ? 2 : best >= 9 ? 1 : 0], b = app.board;
    b.setMap(buildMap(mapSpec(sh.map)), sh.sky);
    for (const [id, x, y, d, a] of sh.put) { const p = CAST[id], n = b.spawn(id, p.name, p.look, p.job, companion(id, 1).eq, 0, x, y, d); if (a) { n.fig.hold = a; n.fig.anim = a; } }
    const st = b.stage; st.look(sh.at[0], sh.at[1], true); st.zoom = st.zoomTo = sh.zoom;
    app.sound.music('title');
  }
  enter(): void { const st = this.app.board.stage; st.setShift(0.2, 0.0); st.pitch = 0.5; }
  leave(): void { const s = this.app.board.stage; s.pitch = 0.66; s.shift = { x: 0, y: 0 }; s.yaw = s.yawTo = Math.PI / 4; }
  update(dt: number): void { this.t += dt; const s = this.app.board.stage; s.yaw = s.yawTo = Math.PI / 4 + Math.sin(this.t * 0.07) * 0.32; }
  draw(ui: Gui): void {
    const g = ui.g, W = ui.W, H = ui.H;
    const f = g.createLinearGradient(0, 0, W * 0.54, 0); f.addColorStop(0, 'rgba(10,9,20,0.84)'); f.addColorStop(0.55, 'rgba(10,9,20,0.4)'); f.addColorStop(1, 'rgba(10,9,20,0)');
    g.fillStyle = f; g.fillRect(0, 0, W * 0.54, H);
    const x = Math.max(36, W * 0.06), y = H * 0.27, in1 = Math.min(1, this.t * 0.9);
    g.save(); g.globalAlpha = in1;
    // The penny, bent
    g.save(); g.translate(x + 31, y - 88); g.rotate(-0.22 + Math.sin(this.t * 0.8) * 0.05);
    for (const s of [-1, 1]) { g.save(); g.rotate(s * 0.24); g.beginPath(); g.arc(0, 0, 27, s > 0 ? -1.57 : 1.57, s > 0 ? 1.57 : 4.71); g.closePath(); const c = g.createLinearGradient(-20, -20, 20, 20); c.addColorStop(0, s > 0 ? '#f6cf7c' : '#b57a35'); c.addColorStop(1, s > 0 ? '#c88a3e' : '#8a5524'); g.fillStyle = c; g.fill(); g.lineWidth = 2.4; g.strokeStyle = '#2a140c'; g.stroke(); g.beginPath(); g.arc(0, 0, 20, s > 0 ? -1.4 : 1.74, s > 0 ? 1.4 : 4.54); g.lineWidth = 1.4; g.strokeStyle = 'rgba(60,30,10,0.6)'; g.stroke(); g.restore(); }
    g.beginPath(); g.moveTo(0, -11); g.quadraticCurveTo(7, -1, 0, 9); g.quadraticCurveTo(-7, -1, 0, -11); g.fillStyle = '#fff3c0'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = '#2a140c'; g.stroke(); g.restore();
    ui.text('Crownfall', x, y, { size: 92, font: 'title', color: '#f6dba0', stroke: '#1a0f18' });
    ui.text('Tactics', x + 6, y + 47, { size: 46, font: 'title', color: '#e9b45c', stroke: '#1a0f18' });
    ui.text('Three houses. One empty throne. Follow the coin.', x + 6, y + 80, { size: 18.5, font: 'serif', italic: true, color: '#e3d8bd' });
    g.restore();
    const any = this.list.some(Boolean), last = this.list.filter((c): c is Card => !!c).sort((a, b) => b.when - a.when)[0];
    const rows = [...(any ? [{ k: 'go', label: 'Carry on', sub: `${last.label}. ${last.sub}` }] : []), { k: 'new', label: 'A new company', sub: '' }, ...(any ? [{ k: 'load', label: 'Load', sub: '' }] : []), { k: 'set', label: 'Settings', sub: '' }, { k: 'about', label: 'How to play', sub: '' }];
    if (this.page === 'main') {
      const i = ui.list('title', { x: x - 6, y: y + 110, w: 320, h: rows.length * 44 }, rows, { row: 44, size: 21 });
      if (i >= 0) { const k = rows[i].k; if (k === 'go') this.act.load(last.save); else this.page = k === 'new' ? 'new' : k === 'load' ? 'load' : k === 'set' ? 'settings' : 'about'; ui.setFocus('diff', 1); }
      ui.text('Mouse, touch or keyboard. Saves stay in this browser.', x + 6, H - 24, { size: 13.5, color: INK.dim });
    }
    if (this.page === 'new') {
      const w = 470, h = 292, px = (W - w) / 2, py = (H - h) / 2;
      ui.panel('new', { x: px, y: py, w, h }, { title: 'How hard is the road?' });
      const ds = Object.keys(DIFFS) as Diff[];
      const i = ui.list('diff', { x: px + 20, y: py + 52, w: w - 40, h: 174 }, ds.map((d) => ({ label: DIFFS[d].name, sub: DIFFS[d].desc })), { row: 57, size: 20 });
      if (i >= 0) this.act.begin(ds[i]);
      if (ui.button('new-x', { x: px + 20, y: py + h - 54, w: w - 40, h: 34 }, 'Back', { sound: 'back' }) || ui.key('Escape')) this.page = 'main';
    }
    if (this.page === 'load') { const k = slotPanel(ui, this.list, 'Which story?', false); if (k === null) this.page = 'main'; else if (k) { const c = this.list.find((q) => q?.slot === k); if (c) this.act.load(c.save); } }
    if (this.page === 'settings' && settingsPanel(ui, this.app)) this.page = 'main';
    if (this.page === 'about' && helpPanel(ui)) this.page = 'main';
  }
}
export function helpPanel(ui: Gui): boolean {
  const w = Math.min(760, ui.W - 40), h = Math.min(470, ui.H - 24), x = (ui.W - w) / 2, y = (ui.H - h) / 2, c = (w - 60) / 2;
  ui.g.fillStyle = 'rgba(8,8,18,0.55)'; ui.g.fillRect(0, 0, ui.W, ui.H); ui.block('help-all', { x: 0, y: 0, w: ui.W, h: ui.H });
  ui.panel('help', { x, y, w, h }, { title: 'How to play' });
  const L = [['Turns', 'Everyone’s clock fills with Speed. At 100 they act: one move and one action, in either order. Doing less brings the next turn sooner.'], ['Ground', 'Height adds damage and range. The side of a target is worth 10% more, its back 30%, and backs cannot dodge.'], ['Charged skills', 'Spells land a little later. The strip along the top shows exactly when.'], ['The fallen', 'You have three of their turns to raise someone. After that a hired hand is gone for good.']];
  const R = [['Jobs', 'Acting earns job points. Spend them under The company to learn skills, and carry a second job’s skills with you.'], ['Clauses', 'Each contract has a bonus condition worth half as much pay again.'], ['Controls', 'Click or tap a tile to move, a skill and then a target to use it. Drag to look around, wheel to zoom, Q and E to turn. On a phone, pinch to zoom and twist to turn. T shows where foes can strike. Hold F to hurry.'], ['Taking it back', 'A move can be undone freely until you act.']];
  for (const [list, px] of [[L, x + 20], [R, x + 40 + c]] as const) { let yy = y + 64; for (const [t, d] of list) { ui.text(t, px, yy, { size: 16.5, weight: 800, color: INK.gold }); yy = ui.para(d, px, yy + 19, c, { size: 15 }) + 12; } }
  return ui.button('help-x', { x: x + w / 2 - 80, y: y + h - 48, w: 160, h: 34 }, 'Right', { primary: true, sound: 'back' }) || ui.key('Escape', 'Enter');
}

import * as THREE from 'three';
import type { Built, Ev, Game, Loose, NodeKind } from '../sim/game';
import { OUTFITS, PIECES, type PieceId, type Res } from '../sim/data';
import { HAIR, SKIN } from '../sim/data';
import { TOYS } from '../sim/house';
import { pile } from '../sim/beasts';
import type { Ghost } from '../sim/fort';
import { clamp, damp, dist, lerp, rng, turn } from '../sim/util';
import type { Who } from '../sim/story';
import { Stage, type Quality } from './stage';
import { Carpet } from './carpet';
import { Baby, mesh } from './figure';
import { Bunny, Cat3D, Gus3D, antGeo, coat, duck, flop, moss, six, starGeo } from './beasts3d';
import { cookieGeo, looseGeo, mobileTop, nodeGeo, pieceGeo, pileGeo, shotGeo } from './things';
import { Fx } from './fx';
import { U, plush, setFur } from './mats';

const O = new THREE.Object3D(), COL = new THREE.Color(), KINDS: Loose['k'][] = ['fluff', 'strand', 'block', 'stick', 'button', 'crumb', 'spark', 'loop', 'sock', 'star', 'bundle', 'note'], NODES: NodeKind[] = ['tuft', 'crayon', 'stack', 'mound', 'clump'];

/** Keeps the picture in step with the game. */
export class View {
  carpet: Carpet; fx: Fx; baby!: Baby; private look = ''; private mat = plush(); private glow = plush(); private ghostOk = new THREE.MeshLambertMaterial({ color: 0x8fe0a8, transparent: true, opacity: 0.55, depthWrite: false }); private ghostNo = new THREE.MeshLambertMaterial({ color: 0xf08a7a, transparent: true, opacity: 0.45, depthWrite: false });
  private loose = new Map<Loose['k'], THREE.InstancedMesh>(); private nodes = new Map<NodeKind, THREE.InstancedMesh>(); private pieces = new Map<number, { m: THREE.Mesh; b: Built; top?: THREE.Mesh; loops?: THREE.Mesh }>(); private pgeo = new Map<string, THREE.BufferGeometry>(); private foes = new Map<number, Bunny>(); private shots = new Map<object, THREE.Mesh>(); private sgeo = { pom: shotGeo('pom'), yarn: shotGeo('yarn') };
  cat: Cat3D; gus: Gus3D; private friends = {} as Record<Who, THREE.Group>; private duck: THREE.Group; private piles: THREE.Mesh[] = []; private cookie: THREE.Mesh; private ants: THREE.InstancedMesh; private ghost: THREE.Mesh; private ghostId = ''; private beam: THREE.Mesh; private star: THREE.Mesh; laugh = 0; private motes: THREE.Points; private bobs: Record<string, number> = {}; private mobile = mobileTop(); mode: 'play' | 'title' | 'end' = 'play'; private furry = false; night = false; act: { pose: Parameters<Baby['pose']>[0]; x: number; y: number; z: number; yaw: number; k: number; big?: number } | null = null; mark: { x: number; y: number; z: number } | null = null;
  constructor(public st: Stage) {
    const s = st.scene; this.carpet = new Carpet(s); this.fx = new Fx(s); this.glow.u.wear.value.setRGB(1.15, 1.1, 1);
    for (const k of KINDS) { const m = new THREE.InstancedMesh(looseGeo(k), k === 'spark' || k === 'star' || k === 'note' ? this.glow : this.mat, k === 'sock' ? 30 : k === 'star' || k === 'bundle' ? 4 : k === 'note' ? 8 : 220); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, COL.setRGB(1, 1, 1)); s.add(m); this.loose.set(k, m); }
    for (const k of NODES) { const m = new THREE.InstancedMesh(nodeGeo(k), this.mat, 120); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, COL.setRGB(1, 1, 1)); s.add(m); this.nodes.set(k, m); }
    this.cat = new Cat3D(this.glow); this.gus = new Gus3D(); this.duck = duck(); s.add(this.cat.root, this.gus.root, this.duck); this.friends = { moss: moss(), flop: flop(), six: six() } as Record<Who, THREE.Group>; for (const f of Object.values(this.friends)) s.add(f);
    const pg = pileGeo(); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(pg, this.mat); m.castShadow = m.receiveShadow = true; s.add(m); this.piles.push(m); } this.cookie = new THREE.Mesh(cookieGeo(), this.mat); this.cookie.castShadow = this.cookie.receiveShadow = true; s.add(this.cookie);
    const ag = (() => { const m = mesh((g) => antGeo(g, false), this.mat); return m.geometry; })(); this.ants = new THREE.InstancedMesh(ag, this.mat, 26); this.ants.castShadow = true; this.ants.frustumCulled = false; s.add(this.ants);
    this.ghost = new THREE.Mesh(new THREE.BufferGeometry(), this.ghostOk); this.ghost.visible = false; s.add(this.ghost);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.5, 46, 16, 1, true).translate(0, 23, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { time: U.time }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float time; void main(){ float a = pow(1.-u.y,1.6)*(.20+.07*sin(u.y*40.-time*4.)); gl_FragColor = vec4(vec3(1.,.82,.42)*a,1.); }' })); this.beam.renderOrder = 7; s.add(this.beam);
    this.star = mesh((g) => { starGeo(g, 1.9, 0.5); }, this.glow); this.star.castShadow = false; s.add(this.star);
    // Dust in the light
    const n = 260, p = new Float32Array(n * 3), r = rng(2); for (let i = 0; i < n * 3; i++) p[i] = r() * 60; const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.motes = new THREE.Points(mg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: U.time, me: U.me, h: { value: 700 }, day: { value: 1 } }, vertexShader: 'uniform float time, h; uniform vec3 me; varying float a; void main(){ vec3 p = position + vec3(time*.5, sin(time*.3+position.x)*1.5, time*.33+sin(time*.2+position.y)); vec3 q = mod(p-me, 60.) - 30.; q.y = abs(q.y)*.7; vec3 w = me + q; w.y = q.y + max(0., me.y-6.); vec4 v = viewMatrix*vec4(w,1.); a = smoothstep(30.,16.,length(q))*smoothstep(1.5,5.,-v.z)*(.5+.5*sin(time*1.7+position.z*3.)); gl_Position = projectionMatrix*v; gl_PointSize = .11*h/max(1.,-v.z); }', fragmentShader: 'varying float a; uniform float day; void main(){ float d = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(mix(vec3(.4,.5,.9),vec3(1.,.9,.65),day)*a*smoothstep(1.,0.,d)*.55,1.); }' })); this.motes.frustumCulled = false; this.motes.renderOrder = 7; s.add(this.motes);
  }
  enter(g: Game): void { this.st.enter(g); for (const p of this.pieces.values()) this.drop(p); this.pieces.clear(); for (const f of this.foes.values()) this.st.scene.remove(f.root); this.foes.clear(); this.dress(g); this.bobs = {}; }
  quality(q: Quality): void { this.st.quality(q); this.carpet.build(q === 'high' ? 9000 : q === 'medium' ? 4500 : 1500, q === 'low' ? 26 : 46); this.fx.scale = q === 'low' ? 0.5 : 1; this.motes.visible = q !== 'low'; this.fluff(q === 'high'); }
  /** Fur is for machines that can take it. */
  private fluff(on: boolean): void { if (on && !this.furry && !this.friends.flop.getObjectByName('fur')) coat(this.friends.flop, 6, 0.09, 15); const was = this.furry; this.furry = on; this.cat.fluff(on); setFur(this.friends.flop, on); if (this.baby) { if (on && !was && !this.baby.root.getObjectByName('fur')) this.baby.fluff(); setFur(this.baby.root, on); } for (const b of this.foes.values()) b.fluff(on); }
  dress(g: Game): void { const k = `${g.s.outfit}${g.s.hair}${g.s.skin}`; if (k === this.look) return; this.look = k; if (this.baby) this.st.scene.remove(this.baby.root); this.baby = new Baby(OUTFITS.find((o) => o.id === g.s.outfit) ?? OUTFITS[0], HAIR[g.s.hair], SKIN[g.s.skin]); if (this.furry) this.baby.fluff(); this.st.scene.add(this.baby.root); }
  private drop(p: { m: THREE.Mesh; top?: THREE.Mesh; loops?: THREE.Mesh }): void { this.st.scene.remove(p.m); }
  private geo(id: PieceId, seed: number): THREE.BufferGeometry { const k = id + seed; if (!this.pgeo.has(k)) this.pgeo.set(k, pieceGeo(id, seed)); return this.pgeo.get(k)!; }

  update(g: Game, dt: number, ghost: { g: Ghost; id: PieceId; rm: boolean } | null): void {
    const p = g.p, t = (this.st.time += dt), day = g.daylight; U.me.value.set(p.x, p.y, p.z);
    // Alex
    const b = this.baby, a = this.act; this.laugh = Math.max(0, this.laugh - dt);
    if (a) { b.root.position.set(a.x, a.y, a.z); b.root.rotation.y = a.yaw; b.root.scale.setScalar(a.big ?? 1); b.pose(a.pose, a.k, t, dt); }
    else { b.root.scale.setScalar(1); b.root.position.set(p.x, p.y + (p.pose === 'nap' ? 0.1 : 0), p.z); b.root.rotation.y = turn(b.root.rotation.y, p.yaw, dt * 16); const sw = p.swing > 0 ? p.swing / 0.38 : 0; b.pose(p.pose, p.moved, t, dt, { swing: sw, laugh: this.laugh, speed: Math.hypot(p.vx, p.vz), vy: p.vy, look: this.interest(g), wide: g.cat.see > 0.4, cape: g.has('cape'), lantern: g.has('lantern') && g.daylight < 0.6, tool: sw > 0 ? (g.s.toss === 'pom' && g.shots.some((q) => q.age < 0.3 && q.mine) ? 'flinger' : g.has('maraca') ? 'maraca' : g.has('rattle') ? 'rattle' : '') : '' }); const f = p.inv > 0 && p.pose !== 'roll' ? Math.max(0, Math.sin(t * 30)) * 0.12 : 0; b.mat.u.flash.value.setRGB(f, f * 0.6, f * 0.5); }
    // Friends
    for (const w of ['moss', 'flop', 'six'] as Who[]) { const f = g.friend(w)!, m = this.friends[w], away = this.mode === 'end' && w !== 'moss' && false; m.visible = !away; m.position.set(f.x, f.y, f.z); const near = dist(f.x, f.z, p.x, p.z) < 14; m.rotation.y = turn(m.rotation.y, near && p.pose !== 'peek' ? Math.atan2(p.x - f.x, p.z - f.z) : f.yaw, dt * 3); const bob = m.getObjectByName('bob')!, talking = g.talk?.who === w; this.bobs[w] = damp(this.bobs[w] ?? 0, talking ? 1 : 0, 8, dt); const q = Math.sin(t * (talking ? 11 : 2)) * (0.015 + this.bobs[w] * 0.03); const k = w === 'six' ? 1.5 : 1; bob.scale.set(k * (1 - q), k * (1 + q), k * (1 - q)); const h = m.getObjectByName('head'); if (h) h.rotation.z = Math.sin(t * 0.9) * 0.06 + this.bobs[w] * Math.sin(t * 7) * 0.06; }
    const d = g.duck; this.duck.position.set(d.x, -0.75 + Math.sin(t * 2) * 0.12, d.z); this.duck.rotation.set(Math.sin(t * 1.5) * 0.03 - d.v * 0.006, d.yaw, Math.sin(t * 1.9) * 0.04);
    this.cat.update(g.cat, t, dt, g.s.step <= 11, p); if (p.grounded && p.pose === 'crawl' && Math.hypot(p.vx, p.vz) > 6.5 && p.y < 0.4 && Math.random() < dt * 7) this.fx.add('puff', 1, p.x - Math.sin(p.yaw) * 0.8, p.y + 0.15, p.z - Math.cos(p.yaw) * 0.8, 0xe9dfcf, { v: 0.8, up: 0.5, s: 0.5, grow: 1.2, life: 0.6, g: 0, a: 0.28 }); this.cat.root.visible = dist(g.cat.x, g.cat.z, p.x, p.z) < 170; this.gus.update(g.gus, t, dt);
    this.piles.forEach((m, i) => { const q = pile(g, i), on = g.gus.piles[i] && !(g.s.step > 19); m.visible = g.s.step >= 18; m.position.set(q.x, 0, q.z); const s = damp(m.scale.y, on ? 1 : 0.18, 6, dt); m.scale.set(1 + (1 - s) * 0.35, s, 1 + (1 - s) * 0.35); });
    const c = g.cookie; this.cookie.visible = c.st < 3; this.cookie.position.set(c.x, c.y + (c.st === 2 ? 0.9 : 0), c.z); this.cookie.rotation.set(c.st === 1 ? c.t * 5 : 0, 0, c.st === 0 && c.push > 0 ? -0.03 : 0);
    this.march(g, t);
    // Fort
    const seen = new Set<number>();
    for (const q of g.s.built) {
      seen.add(q.n); let e = this.pieces.get(q.n);
      if (!e) { const m = new THREE.Mesh(this.geo(q.id, q.id === 'wall' || q.id === 'floor' || q.id === 'roof' || q.id === 'fence' ? (Math.round(q.x / 4) * 3 + Math.round(q.z / 4) * 5) % 7 : 0), this.mat); m.castShadow = m.receiveShadow = true; m.position.set(q.x, q.y, q.z); this.st.scene.add(m); e = { m, b: q }; if (q.id === 'mobile') { e.top = new THREE.Mesh(this.mobile, this.mat); e.top.castShadow = true; e.top.position.set(0.9, 4.65, 0); m.add(e.top); } if (q.id === 'bowl') { e.loops = mesh((o) => { for (let i = 0; i < 6; i++) o.look({ col: 0xe9b04c, mat: 'foam', x: Math.cos(i) * 0.5, y: 0.75 + (i % 2) * 0.2, z: Math.sin(i * 2) * 0.5, rx: i * 0.3 }).ring(0.28, 0.13, 12, 6); }, this.mat, m); } this.pieces.set(q.n, e); }
      e.b = q; e.m.rotation.y = q.id === 'popper' ? turn(e.m.rotation.y, (q.rot * Math.PI) / 2, dt * 14) : (q.rot * Math.PI) / 2; const pop = q.t > 0 ? 1 + Math.sin((q.t / 0.35) * Math.PI) * 0.14 : 1; e.m.scale.set(1 / pop, pop, 1 / pop); if (e.top) e.top.rotation.y = t * 0.5; if (e.loops) e.loops.visible = (q.full ?? 0) > 0; if (ghost?.rm && ghost.g.over === q) e.m.scale.multiplyScalar(1 + Math.sin(t * 10) * 0.03);
    }
    for (const [n, e] of this.pieces) if (!seen.has(n)) { this.drop(e); this.pieces.delete(n); }
    this.ghost.visible = !!ghost && !ghost.rm; if (ghost && !ghost.rm) { if (this.ghostId !== ghost.id) { this.ghostId = ghost.id; this.ghost.geometry = this.geo(ghost.id, 0); } const q = ghost.g.b; this.ghost.position.set(q.x, q.y + 0.03, q.z); this.ghost.rotation.y = (q.rot * Math.PI) / 2; this.ghost.material = ghost.g.ok ? this.ghostOk : this.ghostNo; this.ghost.scale.setScalar(1 + Math.sin(t * 5) * 0.01); }
    // The Night Star, once it has a home
    const sd = g.standAt(); this.star.visible = !!sd; if (sd) { const lit = g.hold ? g.hold.charge / 100 : g.s.step > 23 ? 1 : 0.12; this.star.position.set(sd.x, sd.y + 5.6 + Math.sin(t * 1.4) * 0.25, sd.z); this.star.rotation.y = t * 0.7; this.star.scale.setScalar(0.85 + lit * 0.7); if (lit > 0.1 && Math.random() < dt * (3 + lit * 16)) this.fx.add('spark', 1, sd.x, sd.y + 5.6, sd.z, 0xffe08a, { v: 3, up: 0.6, g: -0.5, s: 0.6, box: 1.2 }); }
    this.lay(g, t); this.beasts(g, t);
    // Lint, bubble, marker
    const h = this.st.house, off = !!g.h.lint.off; h.lint.visible = h.lint.scale.x > 0.03; const ls = damp(h.lint.scale.x, off ? 0 : 1, 2.2, dt); h.lint.scale.set(ls, ls, ls); h.lint.position.set(272 * (1 - ls), 0, 109 * (1 - ls)); h.bubble.visible = g.bubble;
    const mk = this.mark; this.beam.visible = !!mk && this.mode === 'play'; if (mk) { this.beam.position.set(mk.x, mk.y - 0.5, mk.z); const q = dist(mk.x, mk.z, p.x, p.z); this.beam.scale.set(Math.min(1.6, 0.6 + q * 0.01), 1, Math.min(1.6, 0.6 + q * 0.01)); this.beam.visible = q > 5; }
    // What the carpet leans away from
    const push = U.push.value; push[0].set(p.x, p.y, p.z, 1.9); let i = 1; for (const f of g.foes) if (i < 5 && dist(f.x, f.z, p.x, p.z) < 26) push[i++].set(f.x, f.y, f.z, 1.6 * f.size); if (dist(g.cat.x, g.cat.z, p.x, p.z) < 36) push[i++].set(g.cat.x, 0, g.cat.z, 6); if (g.gus.st !== 'off') push[i++].set(g.gus.x, 0, g.gus.z, 8.5); if (i < 8) { const m = g.friend('moss')!; push[i++].set(m.x, m.y, m.z, 3); } for (; i < 8; i++) push[i].set(0, 99, 0, 1);
    this.carpet.update(p.x, p.z); (this.motes.material as THREE.ShaderMaterial).uniforms.day.value = day; const px = this.st.h * this.st.r.getPixelRatio() * 0.9; (this.motes.material as THREE.ShaderMaterial).uniforms.h.value = px; this.fx.update(dt, px, lerp(0.45, 1, day));
  }
  /** What Alex turns his head to look at: trouble first, then whatever he could use, then friends and stars. */
  private interest(g: Game): { yaw: number; up: number } | null {
    const p = g.p; let b: { x: number; y: number; z: number } | null = null, bd = 1e9; const see = (o: { x: number; y: number; z: number }, h: number, pull: number, far: number) => { const d = dist(o.x, o.z, p.x, p.z); if (d < far && d > 0.8 && d * pull < bd) { const a = turn(0, Math.atan2(o.x - p.x, o.z - p.z) - p.yaw, 9); if (Math.abs(a) < 2.1) { bd = d * pull; b = { x: o.x, y: o.y + h, z: o.z }; } } };
    if (g.cat.st !== 'sleep') see({ x: g.cat.x, y: 0, z: g.cat.z }, 6, 0.3, 45); if (g.gus.st !== 'off' && g.gus.st !== 'parked') see({ x: g.gus.x, y: 0, z: g.gus.z }, 2, 0.35, 45); for (const f of g.foes) see(f, 1, 0.5, 18); if (g.hint) see({ x: g.hint.x, y: g.hint.y, z: g.hint.z }, 0.6, 0.6, 12); for (const w of ['moss', 'flop', 'six'] as Who[]) see(g.friend(w)!, 2, 1, 12); for (const l of g.loose) if (l.k === 'star' || l.k === 'sock') see(l, 1, 0.6, 20);
    if (!b) return null; const o = b as { x: number; y: number; z: number }, d = dist(o.x, o.z, p.x, p.z); return { yaw: turn(0, Math.atan2(o.x - p.x, o.z - p.z) - p.yaw, 9), up: clamp(Math.atan2(o.y - p.y - 1.1, d), -0.6, 0.8) };
  }
  /** The ants: a line back and forth from their hole, or carrying a cookie home. */
  private march(g: Game, t: number): void {
    const c = g.cookie, h = g.h.spots.anthole; for (let i = 0; i < 26; i++) { let x: number, z: number, y = 0, a: number; if (c.st === 2 && c.t > 1) { const k = (i / 26) * 6.283; x = c.x + Math.cos(k) * (1 + (i % 3)) * 0.95; z = c.z + Math.sin(k) * (1 + (i % 3)) * 0.95; a = Math.atan2(h.x - c.x, h.z - c.z); } else { const L = 118, q = (t * 3.2 + (i * L * 2) / 26) % (L * 2), f = q > L ? 2 * L - q : q, s = q > L ? 1 : -1; x = 294 - Math.max(0, f - 18); z = f < 18 ? 243 + f * 1.05 : 262 + Math.sin(f * 0.16) * 1.6; if (x < 200) z += (200 - x) * 1.6; z += s * 0.8; a = f < 18 ? (s < 0 ? 0 : Math.PI) : s < 0 ? -Math.PI / 2 : Math.PI / 2; } y = Math.abs(Math.sin(t * 16 + i)) * 0.05; O.position.set(x, y, z); O.rotation.set(0, a, Math.sin(t * 16 + i) * 0.05); O.scale.setScalar(0.72); O.updateMatrix(); this.ants.setMatrixAt(i, O.matrix); } this.ants.instanceMatrix.needsUpdate = true;
  }
  private lay(g: Game, t: number): void {
    const p = g.p, n = new Map<string, number>(); for (const k of KINDS) n.set(k, 0);
    for (const l of g.loose) { const far = l.k === 'sock' || l.k === 'star' || l.k === 'note' ? 200 : 75; if (Math.abs(l.x - p.x) > far || Math.abs(l.z - p.z) > far) continue; const m = this.loose.get(l.k)!, i = n.get(l.k)!; if (i >= m.instanceMatrix.count) continue; n.set(l.k, i + 1); const fl = l.k === 'spark' || l.k === 'star' || l.k === 'sock' || l.k === 'bundle' || l.k === 'note'; O.position.set(l.x, l.y + (l.k === 'star' ? 1.5 + Math.sin(t * 2) * 0.2 : fl ? 0.2 + Math.sin(t * 2.4 + l.n) * 0.12 : 0.02), l.z); O.rotation.set(0, fl ? t * 1.4 + l.n : l.n * 2.4, 0); if (!l.rest) O.rotation.x = t * 7; O.scale.setScalar(l.k === 'strand' || l.k === 'crumb' ? 1.25 : 1.12); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, l.k === 'block' || l.k === 'button' ? COL.setHex(TOYS[l.n % 7]) : l.k === 'sock' ? COL.setHSL(((l.sock ?? 0) * 0.27) % 1, 0.6, 0.78) : l.k === 'note' ? COL.setHex(TOYS[(l.sock ?? 0) % 7]) : COL.setRGB(1, 1, 1)); if (l.k === 'star' && Math.random() < 0.12) this.fx.add('spark', 1, l.x, l.y + 1.6, l.z, 0xffe08a, { v: 2, s: 0.5, g: -1, box: 0.8 }); }
    for (const [k, m] of this.loose) { m.count = n.get(k)!; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    const c = new Map<NodeKind, number>(); for (const k of NODES) c.set(k, 0);
    for (const q of g.nodes) { if (q.gone || Math.abs(q.x - p.x) > 90 || Math.abs(q.z - p.z) > 90) continue; const m = this.nodes.get(q.k)!, i = c.get(q.k)!; if (i >= 120) continue; c.set(q.k, i + 1); const w = q.hit > 0 ? Math.sin(q.hit * 60) * q.hit * 0.6 : 0; O.position.set(q.x, q.y, q.z); O.rotation.set(w * (q.k === 'tuft' ? 1.5 : 0.4), q.yaw, w); O.scale.setScalar(q.k === 'crayon' || q.k === 'stack' ? 1 : q.size); if (q.k === 'tuft') { O.rotation.z += Math.sin(t * 1.2 + q.n) * 0.04; O.scale.y *= 1.05; } O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, q.k === 'crayon' ? COL.setHex(TOYS[q.col]) : q.k === 'tuft' ? COL.setHex([0xf0b65a, 0xe9806a, 0x74b7ad, 0xf4e3c1, 0xd98ca0, 0x8fb56a, 0x88a9d8][q.col]) : COL.setRGB(1, 1, 1)); }
    for (const [k, m] of this.nodes) { m.count = c.get(k)!; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  private beasts(g: Game, t: number): void {
    const ids = new Set<number>(); for (const f of g.foes) { ids.add(f.n); let b = this.foes.get(f.n); if (b && b.white !== f.white) { this.st.scene.remove(b.root); b = undefined; } if (!b) { b = new Bunny(f.k, f.white, this.glow); if (this.furry) b.fluff(true); this.st.scene.add(b.root); this.foes.set(f.n, b); } b.root.visible = dist(f.x, f.z, g.p.x, g.p.z) < 110; if (b.root.visible) b.update(f, t); if (f.k === 'fizz' && b.root.visible && Math.random() < 0.15) this.fx.add('spark', 1, f.x, f.y + 1, f.z, 0xfff0a0, { v: 4, s: 0.4, life: 0.3 }); }
    for (const [n, b] of this.foes) if (!ids.has(n)) { this.st.scene.remove(b.root); this.foes.delete(n); }
    const live = new Set<object>(g.shots); for (const s of g.shots) { let m = this.shots.get(s); if (!m) { m = new THREE.Mesh(this.sgeo[s.k], this.mat); m.castShadow = true; this.st.scene.add(m); this.shots.set(s, m); } m.position.set(s.x, s.y, s.z); m.rotation.set(s.x * 1.3, 0, -s.z * 1.3); } for (const [s, m] of this.shots) if (!live.has(s)) { this.st.scene.remove(m); this.shots.delete(s); }
  }

  /** Little bursts for the things that happen. */
  event(e: Ev, g: Game): void {
    const f = this.fx, x = e.x ?? 0, y = e.y ?? 0, z = e.z ?? 0, dust = 0xe9dfcf;
    switch (e.t) {
      case 'hop': this.baby.bump(2.2); f.add('puff', 5, x, y + 0.2, z, dust, { v: 3, up: 0.4, s: 0.7, life: 0.45, a: 0.5 }); break;
      case 'land': this.baby.bump(-Math.min(6, e.n! * 0.22)); if (e.n! > 9) f.add('puff', Math.min(14, e.n! * 0.5), x, y + 0.2, z, dust, { v: 5, up: 0.5, s: 0.8, life: 0.5, a: 0.5 }); break;
      case 'boing': this.baby.bump(3.5); f.add('ring', 1, x, y + 0.2, z, 0xffffff, { v: 0, up: 0, g: 0, s: 2, grow: 2, life: 0.35, a: 0.7 }); f.add('puff', 6, x, y, z, 0xffffff, { v: 5, s: 0.7, life: 0.4 }); break;
      case 'roll': f.add('puff', 9, x, y + 0.3, z, dust, { v: 3, s: 0.8, life: 0.5, a: 0.6 }); break;
      case 'bonk': f.add('star', 6, x, y, z, 0xffd75e, { v: 9, s: 0.55, life: 0.45, g: 10 }); f.add('puff', 7, x, y, z, 0xcfc7dc, { v: 5, s: 0.6 }); f.add('ring', 1, x, y, z, 0xffffff, { v: 0, up: 0, g: 0, s: 1.4, grow: 2.2, life: 0.25 }); this.st.shake = Math.max(this.st.shake, 0.22 + Math.min(0.3, e.n! * 0.05)); break;
      case 'poof': f.add('puff', 26 * Math.min(3, e.n!), x, y, z, g.s.flags.clean ? 0xffffff : 0xcfc7dc, { v: 6 * Math.sqrt(e.n!), s: 1.1 * Math.sqrt(e.n!), life: 1.1, g: 1.5, box: 0.6 * e.n! }); break;
      case 'puff': case 'spawn': f.add('puff', 9, x, y, z, 0xd9d2e6, { v: 4, s: 0.7 }); break;
      case 'snip': f.add('puff', 6, x, y + 1, z, 0xf0b65a, { v: 4, s: 0.35, g: 9 }); break; case 'knock': case 'clack': f.add('star', 4, x, y, z, 0xffe9b0, { v: 6, s: 0.4, g: 9, life: 0.4 }); break;
      case 'break': f.add('puff', 14, x, y, z, 0xf3e6cf, { v: 6, s: 0.8 }); f.add('star', 5, x, y, z, 0xffd75e, { v: 7, s: 0.45, g: 9 }); break;
      case 'pick': f.add('spark', 3, x, y + 0.6, z, 0xfff0c0, { v: 2, up: 2, s: 0.6, life: 0.4, g: 0 }); break;
      case 'sock': case 'bundle': f.add('spark', 24, x, y + 1, z, 0xffd0e0, { v: 6, up: 3, s: 0.8, life: 1 }); break;
      case 'star': f.add('star', 26, x, y + 1.5, z, 0xffd75e, { v: 10, up: 5, s: 0.8, life: 1.4, g: 7 }); f.add('spark', 40, x, y + 1.5, z, 0xfff0b0, { v: 8, up: 3, s: 1, life: 1.6, g: 0 }); this.laugh = 2.2; break;
      case 'chime': f.add('ring', 2, x, y + 0.4, z, TOYS[(e.n ?? 0) % 7], { v: 0, up: 0, g: 0, s: 1.6, grow: 3.4, life: 0.6 }); f.add('spark', 16, x, y + 1, z, 0xfff0b0, { v: 5, up: 4, s: 0.9, life: 0.8, g: 1 }); break;
      case 'level': f.add('star', 18, x, y + 1, z, 0x9fe0ff, { v: 6, up: 6, s: 0.6, life: 1.2, g: 6 }); break;
      case 'ouch': f.add('star', 9, x, y + 1.6, z, 0xff9f8a, { v: 7, up: 3, s: 0.6, life: 0.6 }); this.st.shake = 0.6; break;
      case 'giggle': this.laugh = 1.2; for (let i = 0; i < 3; i++) f.add('ring', 1, x, y, z, 0xffd9a0, { v: 0, up: 0, g: 0, s: 2 + i * 2, grow: 7, life: 0.5 + i * 0.12, a: 0.8, box: 0 }); f.add('heart', 14, x, y, z, 0xff9fb0, { v: 12, up: 2, s: 0.8, life: 0.8, g: 1 }); break;
      case 'eat': f.add('puff', 6, x, y + 1.3, z, 0xe9b04c, { v: 3, s: 0.3, g: 9 }); f.add('heart', 3, x, y + 2, z, 0xff8fa0, { v: 1.5, up: 2.5, s: 0.6, g: 0 }); break;
      case 'purr': case 'pet': f.add('heart', 9, x, y + 5, z, 0xff8fa0, { v: 3, up: 3, s: 1.1, g: 0, box: 1.5, life: 1.3 }); break;
      case 'splash': f.add('puff', 40, x, y + 0.5, z, 0xe6f7ff, { v: 8, up: 8, s: 0.7, g: 20, life: 0.9 }); f.add('ring', 3, x, y + 0.4, z, 0xffffff, { v: 0, up: 0, g: 0, s: 3, grow: 3, life: 0.7 }); break; case 'wake2': f.add('puff', 3, x, y + 0.3, z, 0xe6f7ff, { v: 2, up: 0.6, s: 0.9, g: 2, a: 0.7 }); break;
      case 'pop': f.add('ring', 2, x, y, z, 0xffffff, { v: 0, up: 0, g: 0, s: 5, grow: 2, life: 0.4 }); f.add('puff', 30, x, y, z, 0xd9f2ff, { v: 12, s: 0.5, g: 14 }); break;
      case 'build': f.add('puff', 14, x, y + 0.4, z, 0xfff3d9, { v: 6, up: 0.6, s: 0.9, life: 0.6, box: 2 }); break; case 'unbuild': case 'broke': f.add('puff', 16, x, y, z, 0xfff3d9, { v: 6, s: 0.9, box: 1.4 }); break; case 'nibble': f.add('puff', 5, x, y, z, 0xfff3d9, { v: 4, s: 0.4, g: 8 }); break;
      case 'jam': case 'crash': f.add('puff', 40, x, y, z, e.t === 'jam' ? 0xf3c9b0 : dust, { v: 13, up: 5, s: 1.4, life: 1, g: 9, box: 2 }); this.st.shake = 0.9; break; case 'button': f.add('star', 30, x, y, z, 0xffd75e, { v: 14, up: 6, s: 1, life: 1, g: 12 }); this.st.shake = 0.8; break; case 'thud': case 'landcat': this.st.shake = 0.5; f.add('puff', 14, x, 0.4, z, dust, { v: 8, s: 1, box: 1.5 }); break;
      case 'suck': f.add('puff', 1, x, 0.5, z, dust, { v: 1, s: 0.5, life: 0.4 }); break; case 'lint': f.add('puff', 90, 272, 9, 111, 0xb0a9bb, { v: 9, up: 3, s: 2.2, life: 1.8, g: 2, box: 9 }); f.add('spark', 40, x, y, z, 0xffe9a0, { v: 9, s: 1.3, box: 8, g: 0 }); break;
      case 'charge': case 'gusroar': case 'inhale': this.st.shake = 0.45; break; case 'dim': f.add('puff', 9, x, y, z, 0x8f8a9c, { v: 4, s: 0.8 }); break; case 'sunrise': f.add('spark', 120, x, y, z, 0xffe9a0, { v: 24, up: 4, s: 1.8, life: 2.4, g: -1 }); f.add('ring', 3, x, y, z, 0xfff2c0, { v: 0, up: 0, g: 0, s: 6, grow: 10, life: 1.2 }); break;
      case 'notice': case 'spotted': f.add('star', 1, x, y + 1.6, z, 0xff8f6a, { v: 0, up: 2, g: 0, s: 1.4, life: 0.6, box: 0 }); break; case 'cry': f.add('puff', 20, x, y + 1.6, z, 0xa8dcff, { v: 5, up: 5, s: 0.35, g: 14 }); break;
    }
    if (g.p.pose === 'cry') f.add('puff', 1, g.p.x, g.p.y + 1.6, g.p.z, 0xa8dcff, { v: 5, up: 4, s: 0.3, g: 14 });
  }
}
export const PIECE_IDS = PIECES.map((p) => p.id); export type { Res };

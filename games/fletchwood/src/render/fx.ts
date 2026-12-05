import type { Scene } from '@babylonjs/core/scene';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import '@babylonjs/core/Particles/particleSystemComponent';
import { BoxParticleEmitter } from '@babylonjs/core/Particles/EmitterTypes/boxParticleEmitter';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Course } from '../sim/course';
import type { Surface } from '../sim/game';
import type { Vec3 } from '../sim/vec';
import type { Textures } from './textures';

// Particles: hit bursts, sunlit dust, falling leaves, and the wisp that shows the way.

interface BurstStyle {
  count: number;
  c1: Color4;
  c2: Color4;
  size: [number, number];
  speed: [number, number];
  life: [number, number];
  gravity: number;
  leaf?: boolean;
  additive?: boolean;
  /** How much the burst follows the surface normal (back toward the shooter) vs. scatters. */
  spread: number;
}

const c4 = (r: number, g: number, b: number, a = 1) => new Color4(r, g, b, a);

const STYLES: Record<string, BurstStyle> = {
  straw: { count: 22, c1: c4(0.95, 0.8, 0.45), c2: c4(0.75, 0.58, 0.3), size: [0.03, 0.07], speed: [1.5, 3.5], life: [0.4, 0.9], gravity: -6, spread: 0.7 },
  bark: { count: 14, c1: c4(0.45, 0.3, 0.18), c2: c4(0.3, 0.2, 0.12), size: [0.03, 0.06], speed: [1.5, 3.5], life: [0.3, 0.7], gravity: -8, spread: 0.6 },
  dirt: { count: 16, c1: c4(0.42, 0.33, 0.22), c2: c4(0.3, 0.24, 0.16), size: [0.04, 0.09], speed: [1, 2.6], life: [0.4, 0.8], gravity: -7, spread: 0.8 },
  leaves: { count: 12, c1: c4(0.45, 0.62, 0.2), c2: c4(0.75, 0.68, 0.22), size: [0.06, 0.12], speed: [0.6, 2], life: [1.2, 2.2], gravity: -1.2, leaf: true, spread: 1 },
  sparks: { count: 12, c1: c4(1, 0.9, 0.6), c2: c4(1, 0.6, 0.25), size: [0.015, 0.03], speed: [3, 6], life: [0.15, 0.35], gravity: -9, additive: true, spread: 0.5 },
  bell: { count: 30, c1: c4(1, 0.88, 0.45), c2: c4(1, 0.95, 0.75), size: [0.03, 0.07], speed: [1, 3], life: [0.5, 1.1], gravity: -1, additive: true, spread: 1 },
  gold: { count: 40, c1: c4(1, 0.85, 0.3), c2: c4(1, 1, 0.8), size: [0.03, 0.08], speed: [1.5, 4], life: [0.5, 1.2], gravity: -2, additive: true, spread: 0.9 },
};

export class Effects {
  private pool: ParticleSystem[] = [];
  private next = 0;
  private motes: ParticleSystem;
  private leaves: ParticleSystem;
  readonly wisp: Mesh;
  private wispTrail: ParticleSystem;
  private wispPos = new Vector3();
  private stationTrail: number[];

  constructor(
    scene: Scene,
    private tex: Textures,
    private course: Course,
    quality: 'high' | 'low',
  ) {
    for (let i = 0; i < 8; i++) {
      const ps = new ParticleSystem(`burst${i}`, 64, scene);
      ps.particleTexture = tex.dot;
      ps.emitter = new Vector3();
      ps.emitRate = 0;
      ps.manualEmitCount = 0;
      ps.minEmitPower = 1;
      ps.maxEmitPower = 1;
      ps.updateSpeed = 1 / 60;
      ps.start();
      this.pool.push(ps);
    }

    // Dust motes drifting in the low sun around you.
    const motes = new ParticleSystem('motes', quality === 'high' ? 260 : 100, scene);
    motes.particleTexture = tex.dot;
    const box = new BoxParticleEmitter();
    box.minEmitBox = new Vector3(-10, -1, -10);
    box.maxEmitBox = new Vector3(10, 5, 10);
    box.direction1 = new Vector3(-0.1, -0.05, -0.1);
    box.direction2 = new Vector3(0.1, 0.08, 0.1);
    motes.particleEmitterType = box;
    motes.emitter = new Vector3();
    motes.color1 = c4(1, 0.9, 0.6, 0.55);
    motes.color2 = c4(1, 0.95, 0.8, 0.35);
    motes.colorDead = c4(1, 0.9, 0.6, 0);
    motes.minSize = 0.02;
    motes.maxSize = 0.05;
    motes.minLifeTime = 3;
    motes.maxLifeTime = 7;
    motes.emitRate = quality === 'high' ? 45 : 16;
    motes.minEmitPower = 0.1;
    motes.maxEmitPower = 0.4;
    motes.blendMode = ParticleSystem.BLENDMODE_ADD;
    motes.updateSpeed = 1 / 60;
    motes.preWarmCycles = 200;
    motes.start();
    this.motes = motes;

    // Leaves twirling down.
    const leaves = new ParticleSystem('leaves', quality === 'high' ? 120 : 50, scene);
    leaves.particleTexture = tex.leaf;
    const lbox = new BoxParticleEmitter();
    lbox.minEmitBox = new Vector3(-22, 6, -22);
    lbox.maxEmitBox = new Vector3(22, 10, 22);
    lbox.direction1 = new Vector3(-0.6, -0.4, -0.3);
    lbox.direction2 = new Vector3(0.6, -0.8, 0.5);
    leaves.particleEmitterType = lbox;
    leaves.emitter = new Vector3();
    leaves.color1 = c4(0.85, 0.65, 0.2, 1);
    leaves.color2 = c4(0.55, 0.7, 0.22, 1);
    leaves.colorDead = c4(0.6, 0.45, 0.15, 0);
    leaves.minSize = 0.07;
    leaves.maxSize = 0.14;
    leaves.minLifeTime = 6;
    leaves.maxLifeTime = 10;
    leaves.emitRate = quality === 'high' ? 10 : 4;
    leaves.minEmitPower = 0.6;
    leaves.maxEmitPower = 1.2;
    leaves.minAngularSpeed = -3;
    leaves.maxAngularSpeed = 3;
    leaves.gravity = new Vector3(0.15, -0.2, 0.05);
    leaves.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    leaves.updateSpeed = 1 / 60;
    leaves.preWarmCycles = 300;
    leaves.start();
    this.leaves = leaves;

    // The wisp: a little guiding light.
    const wispMat = new StandardMaterial('m-wisp', scene);
    wispMat.disableLighting = true;
    wispMat.emissiveColor = new Color3(1, 0.95, 0.7);
    wispMat.fogEnabled = false;
    this.wisp = CreateSphere('wisp', { diameter: 0.16, segments: 8 }, scene);
    this.wisp.material = wispMat;
    this.wisp.isPickable = false;
    const wt = new ParticleSystem('wisp-trail', 120, scene);
    wt.particleTexture = tex.dot;
    wt.emitter = this.wisp;
    wt.minEmitBox = new Vector3(-0.03, -0.03, -0.03);
    wt.maxEmitBox = new Vector3(0.03, 0.03, 0.03);
    wt.color1 = c4(1, 0.9, 0.55, 0.9);
    wt.color2 = c4(1, 1, 0.85, 0.7);
    wt.colorDead = c4(1, 0.7, 0.3, 0);
    wt.minSize = 0.05;
    wt.maxSize = 0.16;
    wt.minLifeTime = 0.5;
    wt.maxLifeTime = 1.1;
    wt.emitRate = 50;
    wt.minEmitPower = 0.02;
    wt.maxEmitPower = 0.15;
    wt.direction1 = new Vector3(-0.3, 0.2, -0.3);
    wt.direction2 = new Vector3(0.3, 0.6, 0.3);
    wt.blendMode = ParticleSystem.BLENDMODE_ADD;
    wt.updateSpeed = 1 / 60;
    wt.start();
    this.wispTrail = wt;

    this.stationTrail = course.stations.map((s) => {
      let best = 0;
      course.trail.forEach((p, i) => {
        if (Math.hypot(p.x - s.pos.x, p.z - s.pos.z) < Math.hypot(course.trail[best].x - s.pos.x, course.trail[best].z - s.pos.z)) best = i;
      });
      return best;
    });
    const t0 = course.trail[2];
    this.wispPos.set(t0.x, t0.y + 1.8, t0.z);
  }

  burst(kind: keyof typeof STYLES, at: Vec3, back: Vec3): void {
    const st = STYLES[kind];
    const ps = this.pool[this.next];
    this.next = (this.next + 1) % this.pool.length;
    (ps.emitter as Vector3).set(at.x, at.y, at.z);
    ps.particleTexture = st.leaf ? this.tex.leaf : this.tex.dot;
    ps.color1 = st.c1;
    ps.color2 = st.c2;
    ps.colorDead = new Color4(st.c2.r, st.c2.g, st.c2.b, 0);
    ps.minSize = st.size[0];
    ps.maxSize = st.size[1];
    ps.minEmitPower = st.speed[0];
    ps.maxEmitPower = st.speed[1];
    ps.minLifeTime = st.life[0];
    ps.maxLifeTime = st.life[1];
    ps.gravity = new Vector3(0, st.gravity, 0);
    ps.blendMode = st.additive ? ParticleSystem.BLENDMODE_ADD : ParticleSystem.BLENDMODE_STANDARD;
    ps.minAngularSpeed = st.leaf ? -4 : 0;
    ps.maxAngularSpeed = st.leaf ? 4 : 0;
    const b = new Vector3(back.x, back.y, back.z).normalize().scale(1 - st.spread * 0.5);
    ps.direction1 = b.add(new Vector3(-st.spread, -st.spread * 0.3, -st.spread));
    ps.direction2 = b.add(new Vector3(st.spread, st.spread, st.spread));
    ps.manualEmitCount = st.count;
  }

  /** Bursts for an arrow hitting a surface. */
  impact(surface: Surface, at: Vec3, dir: Vec3, ring: number): void {
    const back = { x: -dir.x, y: -dir.y + 0.3, z: -dir.z };
    switch (surface) {
      case 'target':
      case 'back':
        this.burst('straw', at, back);
        if (ring === 0) this.burst('gold', at, back);
        break;
      case 'bell':
        this.burst('bell', at, back);
        break;
      case 'tree':
        this.burst('bark', at, back);
        break;
      case 'foliage':
        this.burst('leaves', at, back);
        break;
      case 'ground':
        this.burst('dirt', at, { x: back.x * 0.3, y: 1, z: back.z * 0.3 });
        break;
      case 'rock':
        this.burst('sparks', at, back);
        break;
      default:
        break;
    }
  }

  /** Moves the ambient particles with the camera and the wisp toward the next station. */
  update(dt: number, time: number, eye: Vector3, player: Vec3, station: number, over: boolean): void {
    (this.motes.emitter as Vector3).copyFrom(eye);
    (this.leaves.emitter as Vector3).copyFrom(eye);

    const trail = this.course.trail;
    const s = this.course.stations[station];
    let goal: Vector3;
    const toStation = Math.hypot(player.x - s.pos.x, player.z - s.pos.z);
    if (toStation < 9) {
      // Hover over the shooting mark.
      goal = new Vector3(s.pos.x + Math.sin(time * 1.3) * 0.9, s.pos.y + 2.6 + Math.sin(time * 2.1) * 0.15, s.pos.z + Math.cos(time * 1.3) * 0.9);
    } else {
      let near = 0;
      let bd = Infinity;
      for (let i = 0; i < trail.length; i++) {
        const d = Math.hypot(trail[i].x - player.x, trail[i].z - player.z);
        if (d < bd) {
          bd = d;
          near = i;
        }
      }
      const target = this.stationTrail[station];
      const step = Math.sign(target - near) * Math.min(4, Math.abs(target - near));
      const p = trail[near + step];
      goal = new Vector3(p.x, p.y + 1.7 + Math.sin(time * 2.4) * 0.2, p.z);
    }
    this.wispPos.addInPlace(goal.subtract(this.wispPos).scale(Math.min(1, dt * 1.6)));
    this.wisp.position.copyFrom(this.wispPos);
    this.wisp.setEnabled(!over);
    this.wispTrail.emitRate = over ? 0 : 50;
    this.wisp.scaling.setAll(1 + Math.sin(time * 6) * 0.15);
  }

  /** Puts the wisp back at the start. */
  reset(): void {
    const t0 = this.course.trail[2];
    this.wispPos.set(t0.x, t0.y + 1.8, t0.z);
  }
}

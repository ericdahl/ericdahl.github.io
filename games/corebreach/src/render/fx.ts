import type { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import '@babylonjs/core/Particles/particleSystemComponent';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Bolt, Pickup } from '../sim/game';
import { WARP_TIME } from '../sim/drones';
import type { Vec3 } from '../sim/vec';
import type { Textures } from './textures';
import { COLORS, glowMaterial } from './world';

// Short-lived effects: tracers, sparks, explosions, warp-ins, enemy bolts, pickups.

const vec = (p: Vec3) => new Vector3(p.x, p.y, p.z);

interface Timed {
  mesh: Mesh;
  t: number;
  life: number;
  update: (k: number) => void;
}

/** A fixed set of meshes handed out round-robin; the oldest is reused when all are busy. */
class Ring<T> {
  private i = 0;
  constructor(readonly items: T[]) {}
  next(): T {
    const it = this.items[this.i];
    this.i = (this.i + 1) % this.items.length;
    return it;
  }
}

export class Effects {
  private active: Timed[] = [];
  private tracers: Ring<Mesh>;
  private sparks: Ring<ParticleSystem>;
  private fireballs: Ring<Mesh>;
  private shocks: Ring<Mesh>;
  private beams: Ring<Mesh>;
  private flash: PointLight;
  private flashLife = 0;
  private flashT = 1;
  private flashPeak = 0;
  private boltMeshes = new Map<number, Mesh>();
  private boltFree: Mesh[] = [];
  private boltMats: { light: StandardMaterial; heavy: StandardMaterial };
  private pickupMeshes = new Map<number, Mesh>();
  private pickupMat: StandardMaterial;

  constructor(
    private scene: Scene,
    private tex: Textures,
  ) {
    const tracerMat = glowMaterial(scene, 'g-tracer', COLORS.cyan.scale(1.6));
    const railMat = glowMaterial(scene, 'g-rail', new Color3(1.4, 0.9, 2.2));
    this.tracers = new Ring(
      Array.from({ length: 24 }, (_, i) => {
        const m = CreateBox(`tracer-${i}`, { size: 1 }, scene);
        m.material = tracerMat;
        m.isPickable = false;
        m.setEnabled(false);
        return m;
      }),
    );
    // Separate rail beams so pulse tracers never steal them.
    this.railBeams = new Ring(
      Array.from({ length: 4 }, (_, i) => {
        const m = CreateBox(`rail-${i}`, { size: 1 }, scene);
        m.material = railMat;
        m.isPickable = false;
        m.setEnabled(false);
        return m;
      }),
    );
    this.sparks = new Ring(Array.from({ length: 14 }, (_, i) => this.makeSparks(i)));
    const fireMat = glowMaterial(scene, 'g-fire', new Color3(1.8, 0.7, 0.2));
    this.fireballs = new Ring(
      Array.from({ length: 5 }, (_, i) => {
        const m = CreateSphere(`fireball-${i}`, { diameter: 1, segments: 12 }, scene);
        m.material = fireMat;
        m.isPickable = false;
        m.setEnabled(false);
        return m;
      }),
    );
    const shockMat = glowMaterial(scene, 'g-shock', new Color3(1.4, 0.8, 0.4));
    this.shocks = new Ring(
      Array.from({ length: 5 }, (_, i) => {
        const m = CreateTorus(`shock-${i}`, { diameter: 1, thickness: 0.06, tessellation: 40 }, scene);
        m.material = shockMat;
        m.isPickable = false;
        m.setEnabled(false);
        return m;
      }),
    );
    const beamMat = glowMaterial(scene, 'g-beam', new Color3(1.2, 0.3, 0.2));
    this.beams = new Ring(
      Array.from({ length: 6 }, (_, i) => {
        const m = CreateCylinder(`beam-${i}`, { diameter: 1, height: 1, tessellation: 16 }, scene);
        m.material = beamMat;
        m.isPickable = false;
        m.setEnabled(false);
        return m;
      }),
    );
    this.flash = new PointLight('fx-flash', Vector3.Zero(), scene);
    this.flash.range = 18;
    this.flash.intensity = 0;
    this.boltMats = {
      light: glowMaterial(scene, 'g-bolt', new Color3(2, 0.75, 0.2)),
      heavy: glowMaterial(scene, 'g-bolt-heavy', new Color3(1.5, 0.4, 2.2)),
    };
    this.pickupMat = glowMaterial(scene, 'g-pickup', COLORS.green.scale(1.2));
  }

  private railBeams: Ring<Mesh>;

  private makeSparks(i: number): ParticleSystem {
    const ps = new ParticleSystem(`sparks-${i}`, 80, this.scene);
    ps.particleTexture = this.tex.spark;
    ps.emitter = Vector3.Zero();
    ps.minEmitBox = Vector3.Zero();
    ps.maxEmitBox = Vector3.Zero();
    ps.blendMode = ParticleSystem.BLENDMODE_ADD;
    ps.gravity = new Vector3(0, -14, 0);
    ps.emitRate = 0;
    ps.manualEmitCount = 0;
    ps.minLifeTime = 0.12;
    ps.maxLifeTime = 0.4;
    ps.minSize = 0.04;
    ps.maxSize = 0.12;
    ps.minEmitPower = 3;
    ps.maxEmitPower = 9;
    ps.updateSpeed = 1 / 60;
    ps.colorDead = new Color4(0, 0, 0, 0);
    ps.start();
    return ps;
  }

  /** A burst of sparks spraying out from a surface. */
  sparksAt(p: Vec3, normal: Vec3 | null, color: Color3, count = 14, power = 1, size = 1): void {
    const ps = this.sparks.next();
    ps.emitter = vec(p);
    const n = normal ? vec(normal) : new Vector3(0, 1, 0);
    const spread = normal ? 0.9 : 1.6;
    ps.direction1 = n.add(new Vector3(-spread, -spread, -spread));
    ps.direction2 = n.add(new Vector3(spread, spread, spread));
    ps.color1 = new Color4(color.r, color.g, color.b, 1);
    ps.color2 = new Color4(Math.min(2, color.r * 1.3 + 0.3), Math.min(2, color.g * 1.3 + 0.3), Math.min(2, color.b * 1.3 + 0.3), 1);
    ps.minEmitPower = 3 * power;
    ps.maxEmitPower = 9 * power;
    ps.minSize = 0.04 * size;
    ps.maxSize = 0.13 * size;
    ps.maxLifeTime = 0.4 * Math.sqrt(power);
    ps.manualEmitCount = count;
  }

  private add(mesh: Mesh, life: number, update: (k: number) => void): void {
    // A pooled mesh reused before its last effect ended: drop the old one.
    this.active = this.active.filter((a) => a.mesh !== mesh);
    mesh.setEnabled(true);
    update(0);
    this.active.push({ mesh, t: 0, life, update });
  }

  tracer(from: Vec3, to: Vec3, rail: boolean): void {
    const a = vec(from);
    const b = vec(to);
    const length = Vector3.Distance(a, b);
    if (length < 0.05) return;
    const m = rail ? this.railBeams.next() : this.tracers.next();
    const mid = a.add(b).scale(0.5);
    m.position.copyFrom(mid);
    m.lookAt(b);
    const w = rail ? 0.07 : 0.022;
    const life = rail ? 0.4 : 0.07;
    this.add(m, life, (k) => {
      const thick = rail ? w * (1 + k * 2.5) : w;
      m.scaling.set(thick, thick, length);
      m.visibility = 1 - k;
    });
    if (rail) {
      // Sparkle along the beam.
      const steps = Math.min(5, Math.floor(length / 6));
      for (let i = 1; i <= steps; i++) {
        const p = Vector3.Lerp(a, b, i / (steps + 1));
        this.sparksAt({ x: p.x, y: p.y, z: p.z }, null, new Color3(0.8, 0.5, 1.6), 6, 0.3, 0.8);
      }
    }
  }

  lightFlash(p: Vec3, color: Color3, intensity: number, life: number, range = 18): void {
    if (this.flashT < this.flashLife && this.flashPeak * (1 - this.flashT / this.flashLife) > intensity) return;
    this.flash.position.set(p.x, p.y, p.z);
    this.flash.diffuse = color;
    this.flash.specular = color;
    this.flash.range = range;
    this.flashPeak = intensity;
    this.flashLife = life;
    this.flashT = 0;
  }

  explosion(p: Vec3, radius: number, color = new Color3(1.8, 0.6, 0.15)): void {
    const f = this.fireballs.next();
    f.position.set(p.x, p.y, p.z);
    this.add(f, 0.45, (k) => {
      f.scaling.setAll(0.3 + radius * 0.9 * Math.sqrt(k));
      f.visibility = (1 - k) * (1 - k);
    });
    const s = this.shocks.next();
    s.position.set(p.x, p.y, p.z);
    s.rotation.set(Math.random() * 0.6, 0, Math.random() * 0.6);
    this.add(s, 0.5, (k) => {
      s.scaling.setAll(0.5 + radius * 2.6 * k);
      s.visibility = 1 - k;
    });
    this.sparksAt(p, null, color, 60, 1.6, 1.6);
    this.sparksAt(p, null, new Color3(1.6, 1.4, 1.1), 25, 2.2, 0.8);
    this.lightFlash(p, new Color3(1, 0.55, 0.2), 6, 0.45, radius * 5);
  }

  warpIn(p: Vec3): void {
    const m = this.beams.next();
    const life = WARP_TIME + 0.25;
    this.add(m, life, (k) => {
      const grow = Math.min(1, k * 4);
      const fade = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
      m.position.set(p.x, p.y, p.z);
      const w = 0.06 + 0.5 * (1 - k) * (1 - k);
      m.scaling.set(w, 9 * grow, w);
      m.visibility = 0.5 * fade;
    });
    this.sparksAt(p, null, new Color3(1.6, 0.3, 0.2), 20, 0.6);
  }

  // ---- Synced from the simulation ----------------------------------------------------

  syncBolts(bolts: readonly Bolt[]): void {
    const seen = new Set<number>();
    for (const b of bolts) {
      seen.add(b.id);
      let m = this.boltMeshes.get(b.id);
      if (!m) {
        m = this.boltFree.pop() ?? CreateSphere('bolt', { diameter: 1, segments: 8 }, this.scene);
        m.isPickable = false;
        m.material = b.heavy ? this.boltMats.heavy : this.boltMats.light;
        m.setEnabled(true);
        this.boltMeshes.set(b.id, m);
      }
      const speed = Math.hypot(b.vel.x, b.vel.y, b.vel.z);
      m.position.set(b.pos.x, b.pos.y, b.pos.z);
      m.rotation.set(-Math.asin(b.vel.y / speed), Math.atan2(b.vel.x, b.vel.z), 0);
      const r = b.heavy ? 0.24 : 0.17;
      m.scaling.set(r, r, r * 4.5);
    }
    for (const [id, m] of this.boltMeshes) {
      if (!seen.has(id)) {
        m.setEnabled(false);
        this.boltFree.push(m);
        this.boltMeshes.delete(id);
      }
    }
  }

  syncPickups(pickups: readonly Pickup[], time: number): void {
    const seen = new Set<number>();
    for (const k of pickups) {
      seen.add(k.id);
      let m = this.pickupMeshes.get(k.id);
      if (!m) {
        const a = CreateBox('pk-a', { width: 0.5, height: 0.16, depth: 0.16 }, this.scene);
        const b = CreateBox('pk-b', { width: 0.16, height: 0.5, depth: 0.16 }, this.scene);
        const ring = CreateTorus('pk-r', { diameter: 0.85, thickness: 0.04, tessellation: 24 }, this.scene);
        ring.rotation.x = Math.PI / 2;
        m = Mesh.MergeMeshes([a, b, ring], true, true)!;
        m.material = this.pickupMat;
        m.isPickable = false;
        this.pickupMeshes.set(k.id, m);
      }
      m.position.set(k.pos.x, k.pos.y + Math.sin(time * 3 + k.id) * 0.12, k.pos.z);
      m.rotation.y = time * 2;
      // Blink in the last few seconds.
      m.visibility = k.life < 4 && Math.floor(time * 8) % 2 === 0 ? 0.25 : 1;
    }
    for (const [id, m] of this.pickupMeshes) {
      if (!seen.has(id)) {
        m.dispose();
        this.pickupMeshes.delete(id);
      }
    }
    this.pickupMat.emissiveColor = COLORS.green.scale(1 + 0.4 * Math.sin(time * 6));
  }

  update(dt: number): void {
    this.active = this.active.filter((a) => {
      a.t += dt;
      const k = a.t / a.life;
      if (k >= 1) {
        a.mesh.setEnabled(false);
        return false;
      }
      a.update(k);
      return true;
    });
    if (this.flashT < this.flashLife) {
      this.flashT += dt;
      const k = Math.max(0, 1 - this.flashT / this.flashLife);
      this.flash.intensity = this.flashPeak * k * k;
    } else {
      this.flash.intensity = 0;
    }
  }

  clear(): void {
    for (const a of this.active) a.mesh.setEnabled(false);
    this.active = [];
    this.syncBolts([]);
    this.syncPickups([], 0);
    this.flashT = this.flashLife;
    this.flash.intensity = 0;
  }
}

import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DRONES, type Drone, type DroneKind, WARP_TIME } from '../sim/drones';
import type { Vec3 } from '../sim/vec';
import type { Textures } from './textures';
import { glowMaterial, litMaterial } from './world';

// Drone models, built from primitives. Each kind has an accent colour that also shows
// in its shots: amber wasps, red seekers, violet sentinels.

export const ACCENT: Record<DroneKind, Color3> = {
  wasp: new Color3(1.5, 0.55, 0.1),
  seeker: new Color3(1.7, 0.1, 0.08),
  sentinel: new Color3(1.0, 0.3, 1.7),
};

interface View {
  root: TransformNode;
  body: Mesh;
  bodyMat: StandardMaterial;
  eyeMat: StandardMaterial;
  spinner: TransformNode;
  bank: number;
  seen: boolean;
}

export class DroneViews {
  private views = new Map<number, View>();
  private shells: Record<DroneKind, StandardMaterial>;
  private hull: StandardMaterial;

  constructor(
    private scene: Scene,
    tex: Textures,
  ) {
    this.hull = litMaterial(scene, 'm-drone-hull', { diffuse: tex.metal, color: new Color3(0.75, 0.78, 0.85), spec: 0.9, power: 128 });
    this.shells = {
      wasp: litMaterial(scene, 'm-wasp', { color: new Color3(0.32, 0.34, 0.38), spec: 1, power: 160 }),
      seeker: litMaterial(scene, 'm-seeker', { color: new Color3(0.25, 0.22, 0.22), spec: 1, power: 160 }),
      sentinel: litMaterial(scene, 'm-sentinel', { color: new Color3(0.26, 0.26, 0.32), spec: 1, power: 160 }),
    };
  }

  private build(d: Drone): View {
    const s = this.scene;
    const r = DRONES[d.kind].radius;
    const accent = ACCENT[d.kind];
    const root = new TransformNode(`drone-${d.id}`, s);
    const spinner = new TransformNode('spin', s);
    spinner.parent = root;
    const bodyMat = this.shells[d.kind].clone(`m-body-${d.id}`) as StandardMaterial;
    const eyeMat = glowMaterial(s, `g-eye-${d.id}`, accent.clone());
    const part = (m: Mesh, mat: StandardMaterial, parent: TransformNode = root) => {
      m.parent = parent;
      m.material = mat;
      m.isPickable = false;
      return m;
    };

    let body: Mesh;
    if (d.kind === 'wasp') {
      body = part(CreateSphere('b', { diameter: r * 2, segments: 16 }, s), bodyMat);
      body.scaling.set(1, 0.62, 1.15);
      part(CreateSphere('eye', { diameter: r * 0.55, segments: 12 }, s), eyeMat).position.set(0, 0, r * 0.95);
      const ring = part(CreateTorus('ring', { diameter: r * 2.6, thickness: 0.07, tessellation: 32 }, s), eyeMat, spinner);
      ring.rotation.x = 0.15;
      for (const sx of [-1, 1]) {
        const fin = part(CreateBox('fin', { width: r * 1.3, height: 0.05, depth: r * 0.7 }, s), this.hull);
        fin.position.set(sx * r * 1.05, 0, -r * 0.2);
        fin.rotation.z = sx * 0.25;
        const tip = part(CreateBox('tip', { width: 0.06, height: 0.08, depth: r * 0.6 }, s), eyeMat);
        tip.position.set(sx * r * 1.7, -0.07 + 0.15 * 0, -r * 0.2);
      }
      const thr = part(CreateCylinder('thr', { diameter: r * 0.7, height: 0.06, tessellation: 16 }, s), eyeMat);
      thr.position.y = -r * 0.6;
    } else if (d.kind === 'seeker') {
      body = part(CreateSphere('b', { diameter: r * 1.7, segments: 14 }, s), bodyMat);
      part(CreateSphere('core', { diameter: r * 0.75, segments: 10 }, s), eyeMat).position.set(0, 0, r * 0.62);
      part(CreateTorus('band', { diameter: r * 1.72, thickness: 0.07, tessellation: 28 }, s), eyeMat, spinner).rotation.x = Math.PI / 2;
      part(CreateTorus('band2', { diameter: r * 1.72, thickness: 0.05, tessellation: 28 }, s), eyeMat, spinner);
      // Spikes: a mine.
      for (let i = 0; i < 6; i++) {
        const spike = part(CreateCylinder('spike', { diameterTop: 0, diameterBottom: 0.16, height: r * 0.9, tessellation: 6 }, s), this.hull, spinner);
        const a = (i / 6) * Math.PI * 2;
        spike.position.set(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, 0);
        spike.rotation.z = a - Math.PI / 2;
      }
      for (const sgn of [-1, 1]) {
        const spike = part(CreateCylinder('spike', { diameterTop: 0, diameterBottom: 0.16, height: r * 0.9, tessellation: 6 }, s), this.hull, spinner);
        spike.position.z = sgn * r * 0.95;
        spike.rotation.x = (sgn * Math.PI) / 2;
      }
    } else {
      body = part(CreateSphere('b', { diameter: r * 2, segments: 20 }, s), bodyMat);
      body.scaling.set(1.15, 0.7, 1.25);
      const visor = part(CreateBox('visor', { width: r * 1.1, height: r * 0.18, depth: 0.1 }, s), eyeMat);
      visor.position.set(0, r * 0.08, r * 1.22);
      for (const sx of [-1, 1]) {
        const pod = part(CreateCylinder('pod', { diameter: r * 0.55, height: r * 1.4, tessellation: 12 }, s), this.hull);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(sx * r * 1.35, -r * 0.1, r * 0.2);
        const muzzle = part(CreateCylinder('muz', { diameter: r * 0.3, height: 0.08, tessellation: 12 }, s), eyeMat);
        muzzle.rotation.x = Math.PI / 2;
        muzzle.position.set(sx * r * 1.35, -r * 0.1, r * 0.92);
        const arm = part(CreateBox('arm', { width: r * 0.6, height: 0.12, depth: 0.3 }, s), this.hull);
        arm.position.set(sx * r * 0.95, -r * 0.1, r * 0.1);
      }
      const ring = part(CreateTorus('ring', { diameter: r * 3, thickness: 0.1, tessellation: 40 }, s), eyeMat, spinner);
      ring.position.y = -r * 0.35;
      const thr = part(CreateCylinder('thr', { diameter: r * 0.9, height: 0.08, tessellation: 20 }, s), eyeMat);
      thr.position.y = -r * 0.72;
    }
    return { root, body, bodyMat, eyeMat, spinner, bank: 0, seen: true };
  }

  sync(drones: readonly Drone[], eye: Vec3, time: number, dt: number): void {
    for (const v of this.views.values()) v.seen = false;
    for (const d of drones) {
      if (!d.alive) continue;
      let v = this.views.get(d.id);
      if (!v) {
        v = this.build(d);
        this.views.set(d.id, v);
      }
      v.seen = true;
      const root = v.root;
      const bob = Math.sin(time * 3 + d.id) * 0.06;
      root.position.set(d.pos.x, d.pos.y + bob, d.pos.z);
      // Face the player; bank into sideways motion.
      const yaw = Math.atan2(eye.x - d.pos.x, eye.z - d.pos.z);
      const flat = Math.hypot(eye.x - d.pos.x, eye.z - d.pos.z);
      const pitch = -Math.atan2(eye.y - d.pos.y, flat) * 0.6;
      const side = d.vel.x * Math.cos(yaw) - d.vel.z * Math.sin(yaw);
      v.bank += (-side * 0.06 - v.bank) * Math.min(1, dt * 6);
      root.rotation.set(pitch, yaw, v.bank);
      const warp = d.warp > 0 ? 1 - d.warp / WARP_TIME : 1;
      const grow = warp < 1 ? warp * warp : 1;
      root.scaling.setAll(Math.max(0.01, grow));
      v.spinner.rotation.y = time * (d.kind === 'seeker' ? 6 : 2.5);
      if (d.kind === 'seeker') v.spinner.rotation.z = time * 4;

      // Damage flash: white-hot for a moment after each hit. Seekers throb faster as they close in.
      const accent = ACCENT[d.kind];
      const flash = Math.max(0, 1 - d.sinceHit / 0.09);
      v.bodyMat.emissiveColor.set(flash * 1.6, flash * 1.6, flash * 1.6);
      let eyeK = 1;
      if (d.kind === 'seeker') {
        const close = Math.hypot(eye.x - d.pos.x, eye.y - d.pos.y, eye.z - d.pos.z);
        eyeK = 0.5 + 0.7 * (0.5 + 0.5 * Math.sin(time * (8 + 40 / Math.max(1.5, close))));
      }
      const hurt = 1 - d.hp / DRONES[d.kind].hp;
      const sputter = hurt > 0.5 && Math.sin(time * 37 + d.id * 3) > 0.6 ? 0.35 : 1;
      v.eyeMat.emissiveColor.set(accent.r * eyeK * sputter + flash, accent.g * eyeK * sputter + flash, accent.b * eyeK * sputter + flash);
    }
    for (const [id, v] of this.views) {
      if (!v.seen) {
        v.root.dispose(false, false);
        v.bodyMat.dispose();
        v.eyeMat.dispose();
        this.views.delete(id);
      }
    }
  }

  clear(): void {
    for (const v of this.views.values()) {
      v.root.dispose(false, false);
      v.bodyMat.dispose();
      v.eyeMat.dispose();
    }
    this.views.clear();
  }
}

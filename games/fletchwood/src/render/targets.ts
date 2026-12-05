import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { CreateLathe } from '@babylonjs/core/Meshes/Builders/latheBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Course } from '../sim/course';
import { stationPost } from '../sim/game';
import { type Target, supportPosts, swingAngle, targetCenter } from '../sim/targets';
import type { Textures } from './textures';

// Targets and stations. Targets for stations not yet reached are kept below ground and
// rise when their station opens; a cleared station's targets sink away after a moment.

const UP = new Vector3(0, 1, 0);

/** Places a unit-height Y-axis cylinder between two points. */
export function stretch(m: TransformNode, a: Vector3, b: Vector3, q = new Quaternion()): void {
  const d = b.subtract(a);
  const l = d.length();
  m.position.copyFrom(a).addInPlace(b).scaleInPlace(0.5);
  Quaternion.FromUnitVectorsToRef(UP, d.scaleInPlace(1 / (l || 1)), q);
  m.rotationQuaternion = q;
  m.scaling.y = l;
}

interface View {
  t: Target;
  /** Everything for this target, raised and lowered together. */
  root: TransformNode;
  /** The part that moves: the boss or the bell. */
  body: TransformNode;
  face: Mesh | null;
  faceMat: StandardMaterial | null;
  rope: Mesh | null;
  /** Visual-only: board tips back, swing drops. */
  fall: number;
  flash: number;
  ring: number;
  /** Swing of the bell after it's hit. */
  bellKick: number;
}

interface StationView {
  ring: Mesh;
  ringMat: StandardMaterial;
  beacon: Mesh;
}

export class TargetViews {
  private views: View[] = [];
  private stations: StationView[] = [];
  /** Height offset per station: 0 = up, negative = sunk. */
  private lift: number[];
  private liftGoal: number[];
  private sinkAt: number[];
  private q = new Quaternion();
  readonly casters: Mesh[] = [];

  constructor(scene: Scene, course: Course, tex: Textures) {
    const mat = (name: string, c: Color3, t?: StandardMaterial['diffuseTexture'], spec = 0.05) => {
      const m = new StandardMaterial(name, scene);
      m.diffuseColor = c;
      if (t) m.diffuseTexture = t;
      m.specularColor = new Color3(spec, spec, spec);
      return m;
    };
    const woodMat = mat('m-wood', Color3.White(), tex.wood);
    const strawMat = mat('m-straw', Color3.White(), tex.straw);
    const ropeMat = mat('m-rope', new Color3(0.7, 0.6, 0.42));
    const brassMat = mat('m-brass', new Color3(0.85, 0.62, 0.22), undefined, 0.9);
    brassMat.specularPower = 48;
    const ironMat = mat('m-iron', new Color3(0.2, 0.2, 0.22), undefined, 0.4);

    const post = CreateCylinder('post', { height: 1, diameter: 0.14, tessellation: 6 }, scene);
    post.material = woodMat;
    post.isVisible = false;
    const beam = CreateCylinder('beam', { height: 1, diameter: 0.11, tessellation: 6 }, scene);
    beam.material = woodMat;
    beam.isVisible = false;
    const rope = CreateCylinder('rope', { height: 1, diameter: 0.025, tessellation: 4 }, scene);
    rope.material = ropeMat;
    rope.isVisible = false;

    const terrain = course.terrain;
    const groundAt = (x: number, z: number) => terrain.height(x, z);

    for (const t of course.targets) {
      const root = new TransformNode(`target${t.id}`, scene);
      const yaw = Math.atan2(-t.normal.x, -t.normal.z);
      const body = new TransformNode(`body${t.id}`, scene);
      body.parent = root;
      body.rotationQuaternion = Quaternion.RotationYawPitchRoll(yaw, 0, 0);
      let face: Mesh | null = null;
      let faceMat: StandardMaterial | null = null;
      let ropeMesh: Mesh | null = null;
      const addPost = (a: Vector3, b: Vector3) => {
        const p = post.createInstance('p');
        p.parent = root;
        stretch(p, a, b, new Quaternion());
      };
      const addBeam = (a: Vector3, b: Vector3) => {
        const p = beam.createInstance('b');
        p.parent = root;
        stretch(p, a, b, new Quaternion());
      };
      const posts = supportPosts(t);

      if (t.kind === 'bell') {
        const profile = [
          new Vector3(0, 0.16, 0),
          new Vector3(0.05, 0.15, 0),
          new Vector3(0.1, 0.1, 0),
          new Vector3(0.13, -0.02, 0),
          new Vector3(0.17, -0.13, 0),
          new Vector3(0.21, -0.16, 0),
          new Vector3(0.19, -0.17, 0),
        ];
        const bell = CreateLathe(`bell${t.id}`, { shape: profile, tessellation: 18, sideOrientation: Mesh.DOUBLESIDE }, scene);
        bell.material = brassMat;
        bell.parent = body;
        const clapper = CreateSphere('clapper', { diameter: 0.07, segments: 6 }, scene);
        clapper.position.y = -0.15;
        clapper.material = ironMat;
        clapper.parent = body;
        this.casters.push(bell);
      } else {
        const r = t.radius;
        face = CreateDisc(`face${t.id}`, { radius: r, tessellation: 40 }, scene);
        faceMat = new StandardMaterial(`m-face${t.id}`, scene);
        faceMat.diffuseTexture = tex.face;
        faceMat.specularColor = new Color3(0.05, 0.05, 0.05);
        faceMat.emissiveColor = Color3.Black();
        face.material = faceMat;
        face.position.z = -0.012;
        face.parent = body;
        const boss = CreateCylinder(`boss${t.id}`, { height: 0.32, diameter: r * 2.16, tessellation: 24 }, scene);
        boss.rotation.x = Math.PI / 2;
        boss.position.z = 0.16;
        boss.material = strawMat;
        boss.parent = body;
        this.casters.push(boss);
      }

      if (t.kind === 'board') {
        // An A-frame stand behind the boss.
        const g = groundAt(t.anchor.x, t.anchor.z);
        const back = new Vector3(-t.normal.x, 0, -t.normal.z);
        const side = new Vector3(t.side.x, 0, t.side.z);
        const top = new Vector3(t.anchor.x, t.anchor.y + 0.35, t.anchor.z).addInPlace(back.scale(0.3));
        for (const k of [-1, 1]) {
          const foot = new Vector3(t.anchor.x, 0, t.anchor.z).addInPlace(side.scale(k * 0.55)).addInPlace(back.scale(0.1));
          foot.y = groundAt(foot.x, foot.z) - 0.1;
          addPost(foot, top.add(side.scale(k * 0.2)));
        }
        const rear = new Vector3(t.anchor.x, 0, t.anchor.z).addInPlace(back.scale(1.0));
        rear.y = g - 0.1;
        addPost(rear, top);
      } else if (t.kind === 'swing' || t.kind === 'bell') {
        const [a, b] = posts;
        const h = t.anchor.y + 0.15;
        const pa = new Vector3(a.x, h, a.z);
        const pb = new Vector3(b.x, h, b.z);
        addPost(new Vector3(a.x, groundAt(a.x, a.z) - 0.2, a.z), pa);
        addPost(new Vector3(b.x, groundAt(b.x, b.z) - 0.2, b.z), pb);
        addBeam(pa.add(new Vector3(-t.side.x * 0.1, 0, -t.side.z * 0.1)), pb.add(new Vector3(t.side.x * 0.1, 0, t.side.z * 0.1)));
        ropeMesh = rope.clone(`rope${t.id}`) as Mesh;
        ropeMesh.isVisible = true;
        ropeMesh.parent = root;
      } else if (t.kind === 'slide') {
        const [a, b] = posts;
        const h = t.anchor.y - t.radius - 0.12;
        const pa = new Vector3(a.x, h, a.z);
        const pb = new Vector3(b.x, h, b.z);
        addPost(new Vector3(a.x, groundAt(a.x, a.z) - 0.2, a.z), pa.add(new Vector3(0, 0.1, 0)));
        addPost(new Vector3(b.x, groundAt(b.x, b.z) - 0.2, b.z), pb.add(new Vector3(0, 0.1, 0)));
        const rail = CreateBox(`rail${t.id}`, { width: 0.1, height: 0.06, depth: 1 }, scene);
        rail.material = ironMat;
        rail.parent = root;
        rail.position.copyFrom(pa.add(pb).scale(0.5));
        rail.scaling.z = pa.subtract(pb).length();
        rail.rotation.y = Math.atan2(t.side.x, t.side.z);
        // The carriage under the boss.
        const cart = CreateBox(`cart${t.id}`, { width: 0.4, height: 0.16, depth: 0.25 }, scene);
        cart.material = woodMat;
        cart.parent = body;
        cart.position.set(0, -t.radius - 0.06, 0.15);
      }
      this.views.push({ t, root, body, face, faceMat, rope: ropeMesh, fall: 0, flash: 0, ring: -1, bellKick: 0 });
    }

    // ---- Stations: a numbered signpost, a shooting mark and a beacon.
    for (const s of course.stations) {
      const p = stationPost(course, s.index);
      const postM = CreateBox(`sign-post${s.index}`, { width: 0.14, height: 1.9, depth: 0.14 }, scene);
      postM.position.set(p.x, p.y + 0.85, p.z);
      postM.material = woodMat;
      const dt = new DynamicTexture(`sign${s.index}`, { width: 256, height: 128 }, scene, true);
      const g = dt.getContext() as unknown as CanvasRenderingContext2D;
      g.fillStyle = '#6b4a2b';
      g.fillRect(0, 0, 256, 128);
      g.strokeStyle = '#3d2914';
      g.lineWidth = 10;
      g.strokeRect(5, 5, 246, 118);
      g.fillStyle = '#f3e6c8';
      g.font = 'bold 84px Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(s.index + 1), 128, 70);
      dt.update(true);
      const signMat = new StandardMaterial(`m-sign${s.index}`, scene);
      signMat.diffuseTexture = dt;
      signMat.specularColor = Color3.Black();
      signMat.backFaceCulling = false;
      const sign = CreatePlane(`sign${s.index}`, { width: 0.7, height: 0.35, sideOrientation: Mesh.DOUBLESIDE }, scene);
      sign.material = signMat;
      sign.position.set(p.x, p.y + 1.6, p.z);
      // Face back toward where the player comes from.
      sign.rotation.y = s.facing + Math.PI;

      const ringMat = new StandardMaterial(`m-mark${s.index}`, scene);
      ringMat.diffuseColor = new Color3(0.95, 0.85, 0.5);
      ringMat.emissiveColor = new Color3(0.4, 0.3, 0.1);
      ringMat.specularColor = Color3.Black();
      ringMat.alpha = 0.9;
      const ring = CreateTorus(`mark${s.index}`, { diameter: 2.6, thickness: 0.08, tessellation: 40 }, scene);
      ring.position.set(s.pos.x, s.pos.y + 0.06, s.pos.z);
      ring.material = ringMat;

      const beaconMat = new StandardMaterial(`m-beacon${s.index}`, scene);
      beaconMat.disableLighting = true;
      beaconMat.emissiveColor = new Color3(1, 0.85, 0.45);
      beaconMat.alpha = 0.18;
      beaconMat.fogEnabled = false;
      beaconMat.backFaceCulling = false;
      const beacon = CreateCylinder(`beacon${s.index}`, { height: 40, diameterTop: 0.2, diameterBottom: 1.4, tessellation: 16, cap: 0 }, scene);
      beacon.position.set(s.pos.x, s.pos.y + 20, s.pos.z);
      beacon.material = beaconMat;
      beacon.isPickable = false;
      beacon.setEnabled(false);
      this.stations.push({ ring, ringMat, beacon });
    }

    this.lift = course.stations.map(() => -4.5);
    this.liftGoal = course.stations.map(() => -4.5);
    this.sinkAt = course.stations.map(() => Infinity);
    for (const v of this.views) v.root.setEnabled(false);
  }

  /** The mesh an arrow sticks into: a target's moving body. */
  bodyOf(id: number): TransformNode {
    return this.views[id].body;
  }

  activate(station: number, instant = false): void {
    this.liftGoal[station] = 0;
    if (instant) this.lift[station] = 0;
    for (const v of this.views) if (v.t.station === station) v.root.setEnabled(true);
  }

  cleared(station: number, now: number): void {
    this.sinkAt[station] = now + 2.2;
  }

  hit(id: number, ring: number): void {
    const v = this.views[id];
    v.flash = 1;
    v.ring = ring;
    if (v.t.kind === 'bell') v.bellKick = 0.6;
  }

  /** Puts every target down again for a new game (same seed, new target state). */
  reset(course: Course): void {
    this.views.forEach((v, i) => (v.t = course.targets[i]));
    this.lift.fill(-4.5);
    this.liftGoal.fill(-4.5);
    this.sinkAt.fill(Infinity);
    for (const v of this.views) {
      v.fall = 0;
      v.flash = 0;
      v.ring = -1;
      v.bellKick = 0;
      v.root.setEnabled(false);
      if (v.faceMat) v.faceMat.emissiveColor.set(0, 0, 0);
      if (v.faceMat) v.faceMat.diffuseColor.set(1, 1, 1);
    }
  }

  update(time: number, dt: number, active: number, now: number): void {
    for (let s = 0; s < this.lift.length; s++) {
      if (now >= this.sinkAt[s]) this.liftGoal[s] = -5;
      const goal = this.liftGoal[s];
      const speed = goal > this.lift[s] ? 5 : 2.5;
      this.lift[s] += Math.max(-speed * dt, Math.min(speed * dt, goal - this.lift[s]));
      const st = this.stations[s];
      const on = s === active;
      st.beacon.setEnabled(on);
      st.ringMat.emissiveColor.set(on ? 1 : 0.25, on ? 0.75 : 0.2, on ? 0.3 : 0.1);
      if (on) (st.beacon.material as StandardMaterial).alpha = 0.13 + 0.05 * Math.sin(time * 2);
    }
    for (const v of this.views) {
      const s = v.t.station;
      if (!v.root.isEnabled()) continue;
      if (this.lift[s] <= -4.9 && this.liftGoal[s] < 0) {
        v.root.setEnabled(false);
        continue;
      }
      // Ease the rise so it settles.
      const lift = this.lift[s] < 0 ? -((-this.lift[s]) ** 1.2) : 0;
      v.root.position.y = lift;
      const t = v.t;
      const c = targetCenter(t, time);
      v.body.position.set(c.x, c.y, c.z);
      if (v.rope) {
        // Rope from the anchor to the top of the boss (or bell).
        const top = new Vector3(c.x, c.y, c.z);
        const a = new Vector3(t.anchor.x, t.anchor.y, t.anchor.z);
        const dir = top.subtract(a).normalize();
        stretch(v.rope, a, top.subtract(dir.scale(t.kind === 'bell' ? 0.15 : t.radius)), (v.rope.rotationQuaternion ??= new Quaternion()));
      }
      if (t.kind === 'bell') {
        v.bellKick *= Math.exp(-dt * 1.5);
        const a = swingAngle(t, time) + v.bellKick * Math.sin(time * 9);
        const yaw = Math.atan2(-t.normal.x, -t.normal.z);
        Quaternion.RotationYawPitchRollToRef(yaw, 0, -a, this.q);
        v.body.rotationQuaternion!.copyFrom(this.q);
      }
      if (t.hit && t.kind !== 'bell') {
        // Knocked back: the boss tips over backwards and settles.
        v.fall = Math.min(1, v.fall + dt * 2.2);
        const e = 1 - (1 - v.fall) ** 3;
        const yaw = Math.atan2(-t.normal.x, -t.normal.z);
        Quaternion.RotationYawPitchRollToRef(yaw, e * 0.55, 0, this.q);
        v.body.rotationQuaternion!.copyFrom(this.q);
      }
      if (v.faceMat) {
        v.flash = Math.max(0, v.flash - dt * 1.6);
        const gold = v.ring === 0;
        const f = v.flash * v.flash;
        v.faceMat.emissiveColor.set(f * (gold ? 1 : 0.8), f * (gold ? 0.8 : 0.8), f * (gold ? 0.2 : 0.7));
        // Done targets fade a little, so it's clear which are left.
        const k = t.hit ? 0.55 : 1;
        v.faceMat.diffuseColor.set(k, k, k);
      }
    }
  }
}

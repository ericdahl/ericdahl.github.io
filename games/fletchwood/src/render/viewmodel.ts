import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { type Bow, BOW, drawAmount } from '../sim/bow';
import { ARROW_LENGTH, arrowMesh } from './arrows';
import { stretch } from './targets';
import type { Textures } from './textures';

// The bow in your hands, drawn over the world. Camera space: +z ahead, +x right, +y up.
// The bow is held out in the left hand; the right hand draws the string to the cheek.

const LIMB_SEGS = 10;
const STRING_REST = -0.13;
const STRING_FULL = -0.44;

/** A limb as a curve from the riser to the tip; `side` is +1 for the top limb. */
function limbPath(side: number, d: number): Vector3[] {
  const pts: Vector3[] = [];
  for (let i = 0; i <= LIMB_SEGS; i++) {
    const s = i / LIMB_SEGS;
    const y = side * (0.17 + 0.45 * s * (1 - 0.06 * d));
    // Bends back toward the archer, more when drawn; the tip curls forward (recurve).
    const curl = Math.max(0, (s - 0.72) / 0.28);
    const z = -(0.17 + 0.13 * d) * s ** 1.6 + 0.07 * (1 - 0.55 * d) * curl * curl;
    pts.push(new Vector3(0, y, z));
  }
  return pts;
}

const limbRadius = (i: number) => 0.014 - (i / LIMB_SEGS) * 0.007;

export class ViewModel {
  readonly root: TransformNode;
  readonly meshes: Mesh[] = [];
  private bow: TransformNode;
  private limbs: Mesh[] = [];
  private strings: Mesh[] = [];
  private arrow: Mesh;
  private sleeve: Mesh;
  private sleeveQ = new Quaternion();
  private m = new Matrix();
  private q = [new Quaternion(), new Quaternion()];
  private raise = 0;
  /** Visible draw, which springs back when the string is released. */
  private vis = 0;
  private visVel = 0;
  private bob = 0;
  private swayX = 0;
  private swayY = 0;
  private wasDrawing = false;

  constructor(scene: Scene, camera: Camera, tex: Textures) {
    this.root = new TransformNode('vm', scene);
    this.root.parent = camera;
    this.bow = new TransformNode('vm-bow', scene);
    this.bow.parent = this.root;

    const mat = (name: string, c: Color3, spec = 0.1) => {
      const m = new StandardMaterial(name, scene);
      m.diffuseColor = c;
      m.specularColor = new Color3(spec, spec, spec);
      return m;
    };
    const riserMat = mat('vm-riser', Color3.White(), 0.3);
    riserMat.diffuseTexture = tex.wood;
    const limbMat = mat('vm-limb', new Color3(0.17, 0.1, 0.06), 0.3);
    const gripMat = mat('vm-grip', new Color3(0.18, 0.12, 0.08));
    const stringMat = mat('vm-string', new Color3(0.92, 0.9, 0.82));
    const gloveMat = mat('vm-glove', new Color3(0.42, 0.28, 0.17));
    const sleeveMat = mat('vm-sleeve', new Color3(0.12, 0.2, 0.12));

    const add = (m: Mesh, parent: TransformNode) => {
      m.parent = parent;
      m.renderingGroupId = 1;
      m.isPickable = false;
      this.meshes.push(m);
      return m;
    };

    // Riser: the wooden middle, thicker at the grip, with an arrow shelf on the left.
    const riser = add(CreateBox('riser', { width: 0.03, height: 0.36, depth: 0.045 }, scene), this.bow);
    riser.material = riserMat;
    const grip = add(CreateBox('grip', { width: 0.036, height: 0.1, depth: 0.06 }, scene), this.bow);
    grip.position.set(0, -0.04, -0.008);
    grip.material = gripMat;
    const shelf = add(CreateBox('shelf', { width: 0.03, height: 0.012, depth: 0.05 }, scene), this.bow);
    shelf.position.set(-0.02, 0.012, 0);
    shelf.material = riserMat;

    for (const side of [1, -1]) {
      const path = limbPath(side, 0);
      const limb = add(CreateTube('limb', { path, radiusFunction: limbRadius, tessellation: 6, updatable: true }, scene), this.bow);
      limb.material = limbMat;
      this.limbs.push(limb);
      const str = add(CreateCylinder('string', { height: 1, diameter: 0.0035, tessellation: 4 }, scene), this.bow);
      str.material = stringMat;
      this.strings.push(str);
    }

    this.arrow = add(arrowMesh(scene, 'vm-arrow'), this.bow);

    // Left hand round the grip, with a bit of sleeve.
    const lh = add(CreateBox('lhand', { width: 0.07, height: 0.1, depth: 0.075 }, scene), this.bow);
    lh.position.set(0.004, -0.04, -0.012);
    lh.material = gloveMat;
    const thumb = add(CreateBox('thumb', { width: 0.03, height: 0.025, depth: 0.05 }, scene), this.bow);
    thumb.position.set(-0.03, 0.0, 0.01);
    thumb.material = gloveMat;
    this.sleeve = add(CreateCylinder('lsleeve', { height: 1, diameterTop: 0.05, diameterBottom: 0.07, tessellation: 8 }, scene), this.root);
    this.sleeve.material = sleeveMat;

    // A key light just for the bow, so it reads clearly against bright backgrounds.
    const key = new DirectionalLight('vm-key', new Vector3(0.4, -0.6, 0.7), scene);
    key.parent = camera;
    key.intensity = 0.55;
    key.diffuse = new Color3(1, 0.88, 0.7);
    key.specular = new Color3(0.5, 0.45, 0.35);
    key.includedOnlyMeshes = this.meshes;
  }

  get meshesList(): Mesh[] {
    return this.meshes;
  }

  update(bow: Bow, dt: number, time: number, speed: number, lookDX: number, lookDY: number): void {
    const drawing = bow.state === 'drawing';
    const target = drawing ? drawAmount(bow) : 0;
    if (drawing) {
      this.vis = target;
      this.visVel = 0;
    } else {
      // Released: the string snaps forward and quivers. Substepped for stability.
      const n = Math.ceil(dt / (1 / 240));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        this.visVel += (-this.vis * 900 - this.visVel * 18) * h;
        this.vis += this.visVel * h;
      }
    }
    const raiseGoal = drawing || bow.state === 'nocking' ? 1 : 0.35;
    this.raise += (raiseGoal - this.raise) * Math.min(1, dt * (drawing ? 9 : 4));
    if (!drawing && this.wasDrawing && bow.state === 'nocking') this.raise = Math.min(this.raise, 1);
    this.wasDrawing = drawing;

    // Walking bob and a lag behind the mouse.
    this.bob += dt * speed * 1.7;
    const bobAmt = Math.min(1, speed / 5) * (1 - 0.6 * this.raise);
    this.swayX += (-lookDX * 0.6 - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (lookDY * 0.6 - this.swayY) * Math.min(1, dt * 10);
    const r = this.raise;
    const lerp = (a: number, b: number) => a + (b - a) * r;
    const d = Math.max(0, this.vis);
    this.bow.position.set(
      lerp(-0.2, -0.045) + Math.sin(this.bob) * 0.012 * bobAmt + this.swayX,
      lerp(-0.3, -0.075) - Math.abs(Math.cos(this.bob)) * 0.014 * bobAmt + this.swayY + Math.sin(time * 1.3) * 0.002,
      lerp(0.48, 0.66) + d * 0.02,
    );
    this.bow.rotationQuaternion ??= new Quaternion();
    Quaternion.RotationYawPitchRollToRef(lerp(-0.25, -0.02), lerp(0.35, 0), lerp(0.55, 0.14), this.bow.rotationQuaternion);

    // Limbs and string.
    const drawPose = Math.min(1, Math.max(-0.15, this.vis));
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const path = limbPath(side, drawPose);
      CreateTube('limb', { path, radiusFunction: limbRadius, instance: this.limbs[i] });
    }
    const tipTop = limbPath(1, drawPose)[LIMB_SEGS];
    const tipBot = limbPath(-1, drawPose)[LIMB_SEGS];
    const nockZ = STRING_REST + (STRING_FULL - STRING_REST) * this.vis;
    const nock = new Vector3(0, 0.012, Math.min(tipTop.z, nockZ));
    stretch(this.strings[0], tipTop, nock, this.q[0]);
    stretch(this.strings[1], tipBot, nock, this.q[1]);

    // The arrow rests on the shelf with its nock on the string.
    const showArrow = bow.state !== 'nocking' || bow.nock < BOW.nockTime * 0.6;
    this.arrow.setEnabled(showArrow);
    const slide = bow.state === 'nocking' ? Math.max(0, bow.nock / (BOW.nockTime * 0.6)) : 0;
    this.arrow.position.set(-0.02, 0.018 - slide * 0.25, nock.z + ARROW_LENGTH);
    this.arrow.rotation.set(-slide * 0.6, 0, 0);


    // The left forearm, from just behind the bow hand back toward the shoulder.
    Matrix.ComposeToRef(Vector3.OneReadOnly, this.bow.rotationQuaternion, this.bow.position, this.m);
    const handLocal = Vector3.TransformCoordinates(new Vector3(0.01, -0.05, -0.05), this.m);
    stretch(this.sleeve, handLocal, new Vector3(-0.3, -0.42, 0.02), this.sleeveQ);
  }
}

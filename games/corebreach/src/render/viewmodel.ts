import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Textures } from './textures';
import { COLORS, glowMaterial, litMaterial } from './world';

// The rifle in your hands. It is drawn in its own rendering group, after the world
// with the depth buffer cleared, so it never pokes into walls.

export const GUN_GROUP = 1;

const COOL = COLORS.cyan;
const WARM = new Color3(1.6, 0.6, 0.12);
const HOT = new Color3(1.9, 0.12, 0.06);

export class ViewModel {
  readonly root: TransformNode;
  private gun: TransformNode;
  private coilMat: StandardMaterial;
  private cellMat: StandardMaterial;
  private flare: Mesh;
  private flareMat: StandardMaterial;
  private light: PointLight;
  private kick = 0;
  private kickVel = 0;
  private flareT = 1;
  private swayX = 0;
  private swayY = 0;
  private bobT = 0;
  readonly muzzle: TransformNode;
  /** The rifle's meshes, kept out of the glow layer so it stays crisp. */
  readonly meshes: Mesh[] = [];

  constructor(scene: Scene, camera: Camera, tex: Textures) {
    this.root = new TransformNode('viewmodel', scene);
    this.root.parent = camera;
    this.root.position.set(0.19, -0.175, 0.43);
    this.root.scaling.setAll(0.72);
    this.gun = new TransformNode('gun', scene);
    this.gun.parent = this.root;

    const body = litMaterial(scene, 'm-gun', { diffuse: tex.metal, color: new Color3(0.9, 0.93, 1), spec: 0.9, power: 128 });
    const dark = litMaterial(scene, 'm-gun-dark', { color: new Color3(0.2, 0.22, 0.26), spec: 0.7, power: 96 });
    body.maxSimultaneousLights = dark.maxSimultaneousLights = 12;
    this.coilMat = glowMaterial(scene, 'g-coil', COOL.clone());
    this.cellMat = glowMaterial(scene, 'g-cell', COOL.clone());
    const meshes = this.meshes;
    const part = (m: Mesh, mat: StandardMaterial, x: number, y: number, z: number) => {
      m.parent = this.gun;
      m.material = mat;
      m.position.set(x, y, z);
      m.isPickable = false;
      meshes.push(m);
      return m;
    };
    part(CreateBox('receiver', { width: 0.085, height: 0.1, depth: 0.42 }, scene), body, 0, 0, 0);
    part(CreateBox('top', { width: 0.06, height: 0.035, depth: 0.3 }, scene), dark, 0, 0.065, -0.02);
    part(CreateBox('sight', { width: 0.03, height: 0.04, depth: 0.05 }, scene), dark, 0, 0.095, 0.06);
    part(CreateBox('sight-glow', { width: 0.012, height: 0.012, depth: 0.052 }, scene), this.coilMat, 0, 0.1, 0.06);
    part(CreateBox('grip', { width: 0.06, height: 0.14, depth: 0.07 }, scene), dark, 0, -0.1, -0.1).rotation.x = -0.25;
    part(CreateBox('stock', { width: 0.07, height: 0.08, depth: 0.16 }, scene), dark, 0, -0.01, -0.27);
    const shroud = part(CreateCylinder('shroud', { diameter: 0.075, height: 0.26, tessellation: 16 }, scene), dark, 0, 0.005, 0.32);
    shroud.rotation.x = Math.PI / 2;
    const barrel = part(CreateCylinder('barrel', { diameter: 0.035, height: 0.16, tessellation: 12 }, scene), body, 0, 0.005, 0.5);
    barrel.rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const c = part(CreateTorus('coil', { diameter: 0.085, thickness: 0.012, tessellation: 20 }, scene), this.coilMat, 0, 0.005, 0.22 + i * 0.06);
      c.rotation.x = Math.PI / 2;
    }
    part(CreateBox('cell', { width: 0.012, height: 0.03, depth: 0.12 }, scene), this.cellMat, -0.046, 0, 0.02);
    part(CreateBox('mag', { width: 0.05, height: 0.08, depth: 0.09 }, scene), body, 0, -0.08, 0.08);

    this.muzzle = new TransformNode('muzzle', scene);
    this.muzzle.parent = this.gun;
    this.muzzle.position.set(0, 0.005, 0.6);

    this.flareMat = new StandardMaterial('g-flare', scene);
    this.flareMat.disableLighting = true;
    this.flareMat.emissiveTexture = tex.flare;
    this.flareMat.opacityTexture = tex.flare;
    this.flareMat.emissiveColor = new Color3(0.6, 0.95, 1.2);
    this.flareMat.diffuseColor = Color3.Black();
    this.flare = CreatePlane('flare', { size: 0.22 }, scene);
    this.flare.parent = this.muzzle;
    this.flare.material = this.flareMat;
    this.flare.billboardMode = 7;
    this.flare.isPickable = false;
    this.flare.setEnabled(false);
    meshes.push(this.flare);

    for (const m of meshes) m.renderingGroupId = GUN_GROUP;

    // A key light that only lights the rifle, so it reads against a dark room.
    // Parented to the camera, so its direction is in view space and turning doesn't change it.
    const key = new DirectionalLight('gun-key', new Vector3(0.45, -0.55, 0.7), scene);
    key.parent = camera;
    key.intensity = 1.3;
    key.diffuse = new Color3(0.75, 0.85, 1);
    key.specular = new Color3(0.8, 0.9, 1);
    key.includedOnlyMeshes = meshes;

    this.light = new PointLight('muzzle-light', Vector3.Zero(), scene);
    this.light.parent = this.muzzle;
    this.light.range = 9;
    this.light.intensity = 0;
    this.light.diffuse = new Color3(0.4, 0.85, 1);
  }

  /** Called per shot. */
  fire(rail: boolean): void {
    this.kickVel += rail ? 2.4 : 0.7;
    this.flareT = 0;
    this.flare.scaling.setAll(rail ? 2.4 : 0.8 + Math.random() * 0.5);
    this.flare.rotation.z = Math.random() * Math.PI;
    this.flareMat.emissiveColor = rail ? new Color3(1.2, 0.8, 1.8) : new Color3(0.6, 0.95, 1.2);
    this.light.diffuse = rail ? new Color3(0.8, 0.5, 1) : new Color3(0.4, 0.85, 1);
    this.light.intensity = rail ? 4 : 1.6;
  }

  update(dt: number, time: number, heat: number, overheated: boolean, speed: number, onGround: boolean, lookDX: number, lookDY: number, dashing: boolean): void {
    // Recoil spring, in small steps so a long frame can't make it blow up.
    for (let t = dt; t > 0; t -= 1 / 240) {
      const h = Math.min(t, 1 / 240);
      this.kickVel -= (this.kick * 160 + this.kickVel * 18) * h;
      this.kick += this.kickVel * h;
    }
    // Sway against the look direction; bob while walking.
    this.swayX += (-lookDX * 0.6 - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (lookDY * 0.6 - this.swayY) * Math.min(1, dt * 10);
    const moving = onGround ? Math.min(1, speed / 8) : 0;
    this.bobT += dt * (4 + speed * 0.9) * (moving > 0.1 ? 1 : 0);
    const bx = Math.sin(this.bobT) * 0.012 * moving;
    const by = -Math.abs(Math.cos(this.bobT)) * 0.012 * moving;
    const dashTuck = dashing ? -0.04 : 0;
    this.gun.position.set(bx + Math.max(-0.04, Math.min(0.04, this.swayX)), by + Math.max(-0.04, Math.min(0.04, this.swayY)) + dashTuck, -this.kick * 0.045);
    this.gun.rotation.set(-this.kick * 0.09, this.swayX * 0.6, -bx * 2);

    // Heat colour: cyan, then amber, then red; flashing while locked up.
    const c = heat < 0.5 ? Color3.Lerp(COOL, WARM, heat / 0.5) : Color3.Lerp(WARM, HOT, (heat - 0.5) / 0.5);
    const blink = overheated ? 0.4 + 0.6 * (Math.sin(time * 18) > 0 ? 1 : 0.2) : 1;
    this.coilMat.emissiveColor = c.scale(0.75 * blink);
    this.cellMat.emissiveColor = (overheated ? HOT : COOL).scale(0.4 + 0.3 * (1 - heat));

    this.flareT += dt;
    this.flare.setEnabled(this.flareT < 0.045);
    this.light.intensity *= Math.max(0, 1 - dt * 22);
  }
}

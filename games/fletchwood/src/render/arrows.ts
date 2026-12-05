import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { TrailMesh } from '@babylonjs/core/Meshes/trailMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Arrow, Stuck } from '../sim/game';
import type { Vec3 } from '../sim/vec';

// Arrows in flight, with a faint trail, and arrows stuck in things.

export const ARROW_LENGTH = 0.78;

function colored(m: Mesh, c: [number, number, number]): Mesh {
  const n = m.getTotalVertices();
  const col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) col.set([c[0], c[1], c[2], 1], i * 4);
  m.setVerticesData(VertexBuffer.ColorKind, col);
  return m;
}

/** An arrow along +Z with its tip at the origin and the nock at -ARROW_LENGTH. */
export function arrowMesh(scene: Scene, name: string): Mesh {
  const L = ARROW_LENGTH;
  const shaft = colored(CreateCylinder('shaft', { height: L - 0.05, diameter: 0.009, tessellation: 5 }, scene), [0.62, 0.45, 0.28]);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -(L - 0.05) / 2 - 0.05;
  shaft.bakeCurrentTransformIntoVertices();
  const head = colored(CreateCylinder('head', { height: 0.07, diameterTop: 0, diameterBottom: 0.026, tessellation: 4 }, scene), [0.55, 0.57, 0.6]);
  head.rotation.x = Math.PI / 2;
  head.position.z = -0.035;
  head.bakeCurrentTransformIntoVertices();
  const parts = [shaft, head];
  for (let i = 0; i < 3; i++) {
    const f = colored(CreatePlane('fletch', { width: 0.03, height: 0.12, sideOrientation: Mesh.DOUBLESIDE }, scene), i === 0 ? [0.85, 0.2, 0.15] : [0.95, 0.93, 0.88]);
    const pos = f.getVerticesData(VertexBuffer.PositionKind)!;
    // Swept back: the leading edge is lower.
    for (let k = 0; k < pos.length; k += 3) if (pos[k + 1] > 0 && pos[k] > 0) pos[k] = 0.0;
    f.updateVerticesData(VertexBuffer.PositionKind, pos);
    f.rotation.x = Math.PI / 2;
    f.position.set(0.017, 0, -L + 0.09);
    f.bakeCurrentTransformIntoVertices();
    f.rotation.set(0, 0, (i / 3) * Math.PI * 2);
    f.position.set(0, 0, 0);
    f.bakeCurrentTransformIntoVertices();
    parts.push(f);
  }
  const nock = colored(CreateCylinder('nock', { height: 0.02, diameter: 0.014, tessellation: 5 }, scene), [0.9, 0.75, 0.2]);
  nock.rotation.x = Math.PI / 2;
  nock.position.z = -L + 0.005;
  nock.bakeCurrentTransformIntoVertices();
  parts.push(nock);
  const m = Mesh.MergeMeshes(parts, true, true)!;
  m.name = name;
  const mat = new StandardMaterial(`m-${name}`, scene);
  mat.diffuseColor = Color3.White();
  mat.specularColor = new Color3(0.2, 0.2, 0.2);
  mat.backFaceCulling = false;
  m.material = mat;
  return m;
}

const FWD = new Vector3(0, 0, 1);

export function orient(node: TransformNode, dir: Vec3): void {
  const d = new Vector3(dir.x, dir.y, dir.z).normalize();
  node.rotationQuaternion ??= new Quaternion();
  Quaternion.FromUnitVectorsToRef(FWD, d, node.rotationQuaternion);
}

interface Flying {
  node: InstancedMesh;
  trail: TrailMesh;
  anchor: TransformNode;
}

interface Fading {
  trail: TrailMesh;
  t: number;
}

export class ArrowViews {
  private template: Mesh;
  private flying = new Map<number, Flying>();
  private stuck = new Map<number, InstancedMesh>();
  private fading: Fading[] = [];
  private trailMat: StandardMaterial;

  constructor(private scene: Scene) {
    this.template = arrowMesh(scene, 'arrow');
    this.template.isVisible = false;
    this.template.isPickable = false;
    const m = new StandardMaterial('m-trail', scene);
    m.disableLighting = true;
    m.emissiveColor = new Color3(1, 0.97, 0.88);
    m.alpha = 0.28;
    m.backFaceCulling = false;
    this.trailMat = m;
  }

  /** Keeps flying arrows in step with the simulation; `t` blends the last two ticks. */
  sync(arrows: readonly Arrow[], dt: number): void {
    const seen = new Set<number>();
    for (const a of arrows) {
      seen.add(a.id);
      let f = this.flying.get(a.id);
      if (!f) {
        const node = this.template.createInstance(`a${a.id}`);
        const anchor = new TransformNode(`ta${a.id}`, this.scene);
        anchor.parent = node;
        anchor.position.z = -0.3;
        node.position.set(a.pos.x, a.pos.y, a.pos.z);
        orient(node, a.vel);
        node.computeWorldMatrix(true);
        anchor.computeWorldMatrix(true);
        const trail = new TrailMesh(`trail${a.id}`, anchor, this.scene, 0.012, 40, true);
        trail.material = this.trailMat;
        trail.isPickable = false;
        f = { node, trail, anchor };
        this.flying.set(a.id, f);
      }
      f.node.position.set(a.pos.x, a.pos.y, a.pos.z);
      orient(f.node, a.vel);
    }
    for (const [id, f] of this.flying) {
      if (seen.has(id)) continue;
      f.node.dispose();
      this.fading.push({ trail: f.trail, t: 0 });
      this.flying.delete(id);
    }
    for (const fd of this.fading) {
      fd.t += dt;
      fd.trail.visibility = Math.max(0, 1 - fd.t / 0.6);
    }
    this.fading = this.fading.filter((fd) => {
      if (fd.t < 0.6) return true;
      fd.trail.dispose();
      return false;
    });
  }

  /** Arrows stuck in the world. Those in targets are parented to the target's body. */
  syncStuck(stuck: readonly Stuck[], bodyOf: (id: number) => TransformNode): void {
    const seen = new Set<number>();
    for (const s of stuck) {
      seen.add(s.id);
      if (this.stuck.has(s.id)) continue;
      const node = this.template.createInstance(`s${s.id}`);
      if (s.targetId !== null) {
        const body = bodyOf(s.targetId);
        body.computeWorldMatrix(true);
        const at = body.getAbsolutePosition();
        node.position.set(at.x + s.pos.x, at.y + s.pos.y, at.z + s.pos.z);
        orient(node, s.dir);
        node.setParent(body);
      } else {
        node.position.set(s.pos.x, s.pos.y, s.pos.z);
        orient(node, s.dir);
      }
      this.stuck.set(s.id, node);
    }
    for (const [id, n] of this.stuck) {
      if (seen.has(id)) continue;
      n.dispose();
      this.stuck.delete(id);
    }
  }

  clear(): void {
    for (const f of this.flying.values()) {
      f.node.dispose();
      f.trail.dispose();
    }
    for (const fd of this.fading) fd.trail.dispose();
    for (const n of this.stuck.values()) n.dispose();
    this.flying.clear();
    this.stuck.clear();
    this.fading = [];
  }
}

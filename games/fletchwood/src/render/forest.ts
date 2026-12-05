import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { type Course, TREE_SHAPES, type TreeKind } from '../sim/course';
import { noise2 } from '../sim/noise';
import { rng } from '../sim/vec';
import { trailDistance } from './terrain';
import type { Textures } from './textures';

// Trees, rocks, logs and ground cover, drawn as thin instances: one draw call per part.

/** Pushes vertices out along their normals by smooth noise, for lumpy low-poly shapes. */
function lumpy(mesh: Mesh, amount: number, seed: number): void {
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i];
    const y = pos[i + 1];
    const z = pos[i + 2];
    const l = Math.hypot(x, y, z) || 1;
    const n = noise2(x * 2.1 + z * 0.7, y * 2.3 - z * 1.3, seed) * amount;
    pos[i] += (x / l) * n;
    pos[i + 1] += (y / l) * n;
    pos[i + 2] += (z / l) * n;
  }
  mesh.updateVerticesData(VertexBuffer.PositionKind, pos);
}

/** Vertex colours shading a mesh from darker underneath to lighter on top. */
function shade(mesh: Mesh, bottom: Color3, top: Color3, y0: number, y1: number): void {
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  const col = new Float32Array((pos.length / 3) * 4);
  for (let i = 0, j = 0; i < pos.length; i += 3, j += 4) {
    const t = Math.max(0, Math.min(1, (pos[i + 1] - y0) / (y1 - y0)));
    col[j] = bottom.r + (top.r - bottom.r) * t;
    col[j + 1] = bottom.g + (top.g - bottom.g) * t;
    col[j + 2] = bottom.b + (top.b - bottom.b) * t;
    col[j + 3] = 1;
  }
  mesh.setVerticesData(VertexBuffer.ColorKind, col);
}

function merge(parts: Mesh[], name: string): Mesh {
  const m = Mesh.MergeMeshes(parts, true, true)!;
  m.name = name;
  return m;
}

function material(scene: Scene, name: string, opts: { tex?: StandardMaterial['diffuseTexture']; spec?: number; twoSided?: boolean } = {}): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.White();
  m.specularColor = new Color3(opts.spec ?? 0.03, opts.spec ?? 0.03, opts.spec ?? 0.03);
  if (opts.tex) m.diffuseTexture = opts.tex;
  if (opts.twoSided) m.backFaceCulling = false;
  return m;
}

/** Canopy for a kind of tree, at unit scale, on the trunk axis. */
function canopy(scene: Scene, kind: TreeKind): Mesh {
  const parts: Mesh[] = [];
  if (kind === 'pine') {
    // Three stacked cones, wider than the collision spheres at the bottom.
    const tiers = [
      { y: 1.6, h: 3.2, r: 2.1 },
      { y: 3.6, h: 2.6, r: 1.6 },
      { y: 5.4, h: 2.6, r: 1.1 },
    ];
    for (const t of tiers) {
      const c = CreateCylinder('pine', { height: t.h, diameterTop: 0, diameterBottom: t.r * 2, tessellation: 7 }, scene);
      c.position.y = t.y + t.h / 2;
      c.rotation.y = t.y;
      c.bakeCurrentTransformIntoVertices();
      parts.push(c);
    }
    const m = merge(parts, 'canopy-pine');
    shade(m, new Color3(0.08, 0.2, 0.12), new Color3(0.22, 0.42, 0.24), 1.6, 8);
    return m;
  }
  const blobs =
    kind === 'oak'
      ? [
          { x: 0, y: 5.2, z: 0, r: 2.7 },
          { x: 1.4, y: 4.7, z: 0.6, r: 1.7 },
          { x: -1.3, y: 4.9, z: -0.7, r: 1.8 },
          { x: 0.2, y: 6.6, z: -0.3, r: 1.6 },
        ]
      : [
          { x: 0, y: 5.7, z: 0, r: 1.5 },
          { x: 0.5, y: 4.5, z: 0.3, r: 1.2 },
          { x: -0.4, y: 4.8, z: -0.4, r: 1.1 },
          { x: 0.1, y: 6.7, z: 0.1, r: 0.9 },
        ];
  blobs.forEach((b, i) => {
    const s = CreateIcoSphere('blob', { radius: b.r, subdivisions: 1 }, scene);
    lumpy(s, b.r * 0.22, i * 13 + (kind === 'oak' ? 1 : 2));
    s.position.set(b.x, b.y, b.z);
    s.scaling.y = 0.85;
    s.bakeCurrentTransformIntoVertices();
    parts.push(s);
  });
  const m = merge(parts, `canopy-${kind}`);
  if (kind === 'oak') shade(m, new Color3(0.12, 0.22, 0.08), new Color3(0.38, 0.52, 0.18), 3, 8);
  else shade(m, new Color3(0.26, 0.36, 0.1), new Color3(0.62, 0.66, 0.24), 3.5, 7.5);
  return m;
}

function trunk(scene: Scene, kind: TreeKind): Mesh {
  const s = TREE_SHAPES[kind];
  const top = kind === 'oak' ? s.trunkHeight + 1.2 : s.trunkHeight;
  const m = CreateCylinder(`trunk-${kind}`, { height: top + 0.4, diameterTop: s.trunkRadius * 0.9, diameterBottom: s.trunkRadius * 2.4, tessellation: 7 }, scene);
  m.position.y = (top + 0.4) / 2 - 0.4;
  m.bakeCurrentTransformIntoVertices();
  return m;
}

export interface Forest {
  /** Meshes that cast shadows. */
  casters: Mesh[];
  meshes: Mesh[];
}

export function buildForest(scene: Scene, course: Course, tex: Textures, quality: 'high' | 'low'): Forest {
  const casters: Mesh[] = [];
  const meshes: Mesh[] = [];
  const barkMat = material(scene, 'm-bark', { tex: tex.bark });
  const birchMat = material(scene, 'm-birch', { tex: tex.birch });
  const leafMat = material(scene, 'm-leaves');
  const m4 = new Matrix();
  const q = new Quaternion();

  const finish = (mesh: Mesh, mats: Float32Array, colors: Float32Array | null, shadow: boolean) => {
    mesh.convertToFlatShadedMesh();
    mesh.thinInstanceSetBuffer('matrix', mats, 16, true);
    if (colors) mesh.thinInstanceSetBuffer('color', colors, 4, true);
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = false;
    mesh.thinInstanceRefreshBoundingInfo(false);
    mesh.freezeWorldMatrix();
    meshes.push(mesh);
    if (shadow) casters.push(mesh);
  };

  // ---- Trees.
  for (const kind of ['pine', 'oak', 'birch'] as const) {
    const list = course.trees.filter((t) => t.kind === kind);
    if (!list.length) continue;
    const tr = trunk(scene, kind);
    tr.material = kind === 'birch' ? birchMat : barkMat;
    const cn = canopy(scene, kind);
    cn.material = leafMat;
    const mats = new Float32Array(list.length * 16);
    const cols = new Float32Array(list.length * 4);
    list.forEach((t, i) => {
      Quaternion.RotationYawPitchRollToRef(t.rot, 0, 0, q);
      Matrix.ComposeToRef(new Vector3(t.scale, t.scale, t.scale), q, new Vector3(t.x, t.y, t.z), m4);
      m4.copyToArray(mats, i * 16);
      // Tint: some trees a little yellower, some darker, a few autumn-touched.
      const k = t.tint;
      const autumn = kind !== 'pine' && k > 0.9 ? 1 : 0;
      cols.set([0.85 + k * 0.3 + autumn * 0.5, 0.9 + k * 0.15 - autumn * 0.15, 0.85 - k * 0.1 - autumn * 0.3, 1], i * 4);
    });
    finish(tr, new Float32Array(mats), null, true);
    finish(cn, mats, cols, true);
  }

  // ---- Rocks: three lumpy shapes.
  const rockMat = material(scene, 'm-rock', { spec: 0.08 });
  for (let shapeI = 0; shapeI < 3; shapeI++) {
    const list = course.rocks.filter((r) => r.shape === shapeI);
    if (!list.length) continue;
    const m = CreateIcoSphere(`rock${shapeI}`, { radius: 1, subdivisions: 1 }, scene);
    lumpy(m, 0.35, 40 + shapeI * 7);
    m.scaling.set(1, 0.6 + shapeI * 0.12, 0.85);
    m.bakeCurrentTransformIntoVertices();
    shade(m, new Color3(0.3, 0.3, 0.28), new Color3(0.58, 0.57, 0.52), -0.5, 0.8);
    m.material = rockMat;
    const mats = new Float32Array(list.length * 16);
    list.forEach((r, i) => {
      Quaternion.RotationYawPitchRollToRef(r.rot, 0, 0, q);
      Matrix.ComposeToRef(new Vector3(r.r, r.r, r.r), q, new Vector3(r.x, r.y - r.r * 0.15, r.z), m4);
      m4.copyToArray(mats, i * 16);
    });
    finish(m, mats, null, true);
  }

  // ---- Fallen logs.
  if (course.logs.length) {
    const m = CreateCylinder('log', { height: 1, diameter: 2, tessellation: 8 }, scene);
    m.rotation.z = Math.PI / 2;
    m.bakeCurrentTransformIntoVertices();
    m.material = barkMat;
    const mats = new Float32Array(course.logs.length * 16);
    course.logs.forEach((l, i) => {
      Quaternion.RotationYawPitchRollToRef(l.yaw, 0, 0, q);
      Matrix.ComposeToRef(new Vector3(l.length, l.r, l.r), q, new Vector3(l.x, l.y + l.r * 0.7, l.z), m4);
      m4.copyToArray(mats, i * 16);
    });
    finish(m, mats, null, true);
  }

  // ---- Ground cover, scattered near the trail where the player will see it.
  const trail = trailDistance(course);
  const random = rng(course.seed * 31 + 5);
  const terrain = course.terrain;
  const nearTrail = (count: number, maxD: number, minD: number, place: (x: number, y: number, z: number, i: number) => void) => {
    let placed = 0;
    for (let tries = 0; tries < count * 4 && placed < count; tries++) {
      const p = course.trail[Math.floor(random() * course.trail.length)];
      const a = random() * Math.PI * 2;
      const d = Math.sqrt(random()) * maxD;
      const x = p.x + Math.sin(a) * d;
      const z = p.z + Math.cos(a) * d;
      if (trail(x, z) < minD || terrain.slope(x, z) > 0.6) continue;
      if (course.stations.some((s) => Math.hypot(s.pos.x - x, s.pos.z - z) < 3.5)) continue;
      place(x, terrain.height(x, z), z, placed++);
    }
    return placed;
  };

  // Grass tufts: a few crossed blades.
  const blades: Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const b = CreatePlane('blade', { width: 0.09, height: 0.5 }, scene);
    const pos = b.getVerticesData(VertexBuffer.PositionKind)!;
    // Taper to a point and lean outward.
    for (let k = 0; k < pos.length; k += 3) {
      if (pos[k + 1] > 0) {
        pos[k] = 0;
        pos[k + 2] = 0.12;
      }
    }
    b.updateVerticesData(VertexBuffer.PositionKind, pos);
    b.position.y = 0.22;
    b.rotation.y = (i / 5) * Math.PI * 2;
    b.scaling.y = 0.7 + (i % 3) * 0.25;
    b.bakeCurrentTransformIntoVertices();
    blades.push(b);
  }
  const grass = merge(blades, 'grass');
  shade(grass, new Color3(0.16, 0.26, 0.06), new Color3(0.55, 0.66, 0.26), 0, 0.5);
  grass.material = material(scene, 'm-grass', { twoSided: true });
  const grassN = quality === 'high' ? 16000 : 6000;
  const gm = new Float32Array(grassN * 16);
  const gc = new Float32Array(grassN * 4);
  const gPlaced = nearTrail(grassN, 32, 1.4, (x, y, z, i) => {
    const s = 0.7 + random() * 0.9;
    Quaternion.RotationYawPitchRollToRef(random() * 6.28, (random() - 0.5) * 0.2, 0, q);
    Matrix.ComposeToRef(new Vector3(s, s * (0.8 + random() * 0.6), s), q, new Vector3(x, y - 0.03, z), m4);
    m4.copyToArray(gm, i * 16);
    const dry = Math.max(0, noise2(x / 18, z / 18, 77));
    gc.set([0.9 + dry * 0.5, 0.95 + dry * 0.1, 0.8, 1], i * 4);
  });
  finish(grass, gm.subarray(0, gPlaced * 16), gc.subarray(0, gPlaced * 4), false);

  // Ferns: a fan of drooping fronds.
  const fronds: Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const f = CreatePlane('frond', { width: 0.22, height: 0.8 }, scene);
    const pos = f.getVerticesData(VertexBuffer.PositionKind)!;
    for (let k = 0; k < pos.length; k += 3) {
      if (pos[k + 1] > 0) {
        pos[k] *= 0.2;
        pos[k + 2] = 0.1;
      }
    }
    f.updateVerticesData(VertexBuffer.PositionKind, pos);
    f.position.y = 0.4;
    f.rotation.x = -0.9 - (i % 2) * 0.3;
    f.bakeCurrentTransformIntoVertices();
    f.position.set(0, 0, 0);
    f.rotation.set(0, (i / 7) * Math.PI * 2, 0);
    f.bakeCurrentTransformIntoVertices();
    fronds.push(f);
  }
  const fern = merge(fronds, 'fern');
  shade(fern, new Color3(0.1, 0.24, 0.08), new Color3(0.3, 0.52, 0.16), 0, 0.6);
  fern.material = material(scene, 'm-fern', { twoSided: true });
  const fernN = quality === 'high' ? 900 : 400;
  const fm = new Float32Array(fernN * 16);
  const fPlaced = nearTrail(fernN, 40, 3, (x, y, z, i) => {
    const s = 0.8 + random() * 0.9;
    Quaternion.RotationYawPitchRollToRef(random() * 6.28, 0, 0, q);
    Matrix.ComposeToRef(new Vector3(s, s, s), q, new Vector3(x, y, z), m4);
    m4.copyToArray(fm, i * 16);
  });
  finish(fern, fm.subarray(0, fPlaced * 16), null, false);

  // Bushes: lumpy low balls.
  const bush = CreateIcoSphere('bush', { radius: 0.8, subdivisions: 1 }, scene);
  lumpy(bush, 0.25, 91);
  bush.scaling.y = 0.7;
  bush.position.y = 0.3;
  bush.bakeCurrentTransformIntoVertices();
  shade(bush, new Color3(0.1, 0.2, 0.06), new Color3(0.32, 0.48, 0.14), -0.2, 0.9);
  bush.material = leafMat;
  const bushN = quality === 'high' ? 500 : 250;
  const bm = new Float32Array(bushN * 16);
  const bc = new Float32Array(bushN * 4);
  const bPlaced = nearTrail(bushN, 45, 3.5, (x, y, z, i) => {
    const s = 0.6 + random() * 0.9;
    Quaternion.RotationYawPitchRollToRef(random() * 6.28, 0, 0, q);
    Matrix.ComposeToRef(new Vector3(s, s, s), q, new Vector3(x, y, z), m4);
    m4.copyToArray(bm, i * 16);
    const k = random();
    bc.set([0.85 + k * 0.3, 0.9 + k * 0.1, 0.85, 1], i * 4);
  });
  finish(bush, bm.subarray(0, bPlaced * 16), bc.subarray(0, bPlaced * 4), quality === 'high');

  // Wildflowers: small coloured heads on stems, in patches.
  const head = CreateIcoSphere('flower', { radius: 0.06, subdivisions: 1 }, scene);
  head.position.y = 0.32;
  head.bakeCurrentTransformIntoVertices();
  const stem = CreateCylinder('stem', { height: 0.32, diameter: 0.015, tessellation: 3 }, scene);
  stem.position.y = 0.16;
  stem.bakeCurrentTransformIntoVertices();
  stem.setVerticesData(VertexBuffer.ColorKind, new Float32Array((stem.getTotalVertices() * 4)).map((_, i) => [0.2, 0.4, 0.1, 1][i % 4]));
  head.setVerticesData(VertexBuffer.ColorKind, new Float32Array(head.getTotalVertices() * 4).fill(1));
  const flower = merge([stem, head], 'flowers');
  flower.material = material(scene, 'm-flower');
  const flowerN = quality === 'high' ? 2400 : 1000;
  const flm = new Float32Array(flowerN * 16);
  const flc = new Float32Array(flowerN * 4);
  const palette = [
    [1.0, 0.85, 0.2],
    [0.95, 0.95, 0.95],
    [0.7, 0.45, 0.95],
    [0.95, 0.4, 0.3],
    [0.4, 0.6, 1.0],
  ];
  const flPlaced = nearTrail(flowerN, 26, 1.8, (x, y, z, i) => {
    const s = 0.7 + random() * 0.7;
    Quaternion.RotationYawPitchRollToRef(random() * 6.28, (random() - 0.5) * 0.3, 0, q);
    Matrix.ComposeToRef(new Vector3(s, s, s), q, new Vector3(x, y - 0.02, z), m4);
    m4.copyToArray(flm, i * 16);
    // Colour by patch so flowers cluster.
    const c = palette[Math.floor((noise2(x / 7, z / 7, 12) * 0.5 + 0.5) * palette.length) % palette.length];
    flc.set([c[0], c[1], c[2], 1], i * 4);
  });
  finish(flower, flm.subarray(0, flPlaced * 16), flc.subarray(0, flPlaced * 4), false);

  // Distant trees fade into the fog rather than popping.
  for (const m of meshes) m.applyFog = true;
  return { casters, meshes };
}

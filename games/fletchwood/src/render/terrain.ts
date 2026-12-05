import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Course } from '../sim/course';
import { fbm, noise2 } from '../sim/noise';
import { CELL, HALF, VERTS } from '../sim/terrain';

// The ground as flat-shaded low-poly triangles, coloured per face: grass that varies
// in tone, a dirt trail, worn clearings at the stations, darker soil under the trees.

/** Distance to the trail in the xz plane, with a coarse grid so it's quick for every face. */
export function trailDistance(course: Course): (x: number, z: number) => number {
  const segs = course.trail.slice(0, -1).map((a, i) => [a, course.trail[i + 1]] as const);
  const size = 16;
  const buckets = new Map<number, number[]>();
  segs.forEach(([a, b], i) => {
    const x0 = Math.floor((Math.min(a.x, b.x) - 12) / size);
    const x1 = Math.floor((Math.max(a.x, b.x) + 12) / size);
    const z0 = Math.floor((Math.min(a.z, b.z) - 12) / size);
    const z1 = Math.floor((Math.max(a.z, b.z) + 12) / size);
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const k = x * 1000 + z;
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k)!.push(i);
      }
    }
  });
  return (x, z) => {
    const list = buckets.get(Math.floor(x / size) * 1000 + Math.floor(z / size));
    if (!list) return 99;
    let best = 99;
    for (const i of list) {
      const [a, b] = segs[i];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const l2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
      best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
    return best;
  };
}

export function buildTerrain(scene: Scene, course: Course): Mesh {
  const t = course.terrain;
  const seed = course.seed;
  const trail = trailDistance(course);
  const cells = VERTS - 1;
  const positions = new Float32Array(cells * cells * 6 * 3);
  const colors = new Float32Array(cells * cells * 6 * 4);
  let pi = 0;
  let ci = 0;

  const grass = (x: number, z: number, y: number, slope: number): [number, number, number] => {
    const n = fbm(x / 22, z / 22, seed + 101, 3);
    const m = noise2(x / 4, z / 4, seed + 7) * 0.5 + 0.5;
    // Mix of green, olive and dry gold.
    let r = 0.27 + n * 0.06 + m * 0.04;
    let g = 0.42 + n * 0.05 + m * 0.05;
    let b = 0.14 + n * 0.02;
    const dry = Math.max(0, fbm(x / 50, z / 50, seed + 55, 2));
    r += dry * 0.25;
    g += dry * 0.12;
    // Higher ground a touch cooler, steeper ground rocky.
    const hy = Math.max(0, y / 14);
    g -= hy * 0.04;
    const rock = Math.min(1, Math.max(0, (slope - 0.45) * 2.5));
    r += (0.42 - r) * rock;
    g += (0.4 - g) * rock;
    b += (0.36 - b) * rock;
    // The trail: dirt in the middle, fading out through trampled grass.
    const td = trail(x, z);
    const dirt = Math.min(1, Math.max(0, (2.4 - td) / 1.4)) * (0.85 + 0.15 * m);
    r += (0.46 - r) * dirt;
    g += (0.36 - g) * dirt;
    b += (0.24 - b) * dirt;
    for (const s of course.stations) {
      const d = Math.hypot(x - s.pos.x, z - s.pos.z);
      const worn = Math.min(1, Math.max(0, (5.5 - d) / 2)) * 0.8;
      r += (0.5 - r) * worn;
      g += (0.42 - g) * worn;
      b += (0.3 - b) * worn;
    }
    return [r, g, b];
  };

  const push = (x: number, y: number, z: number) => {
    positions[pi++] = x;
    positions[pi++] = y;
    positions[pi++] = z;
  };
  const color = (c: [number, number, number]) => {
    for (let k = 0; k < 3; k++) {
      colors[ci++] = c[0];
      colors[ci++] = c[1];
      colors[ci++] = c[2];
      colors[ci++] = 1;
    }
  };
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const x0 = -HALF + i * CELL;
      const z0 = -HALF + j * CELL;
      const x1 = x0 + CELL;
      const z1 = z0 + CELL;
      const h00 = t.vertex(i, j);
      const h10 = t.vertex(i + 1, j);
      const h01 = t.vertex(i, j + 1);
      const h11 = t.vertex(i + 1, j + 1);
      // Same split as Terrain.height: (i,j)-(i+1,j+1) diagonal.
      // Triangle A: 00, 11, 10 (fx >= fz). Triangle B: 00, 01, 11.
      push(x0, h00, z0);
      push(x1, h11, z1);
      push(x1, h10, z0);
      color(grass(x0 + CELL * 0.67, z0 + CELL * 0.33, (h00 + h11 + h10) / 3, Math.hypot(h10 - h00, h11 - h10) / CELL));
      push(x0, h00, z0);
      push(x0, h01, z1);
      push(x1, h11, z1);
      color(grass(x0 + CELL * 0.33, z0 + CELL * 0.67, (h00 + h01 + h11) / 3, Math.hypot(h11 - h01, h01 - h00) / CELL));
    }
  }
  const indices = new Uint32Array(positions.length / 3);
  for (let k = 0; k < indices.length; k++) indices[k] = k;
  const normals = new Float32Array(positions.length);
  VertexData.ComputeNormals(positions, indices, normals);
  // Babylon's front faces depend on winding: make sure the ground faces up.
  if (normals[1] < 0) {
    for (let k = 0; k < indices.length; k += 3) [indices[k + 1], indices[k + 2]] = [indices[k + 2], indices[k + 1]];
    VertexData.ComputeNormals(positions, indices, normals);
  }
  const vd = new VertexData();
  vd.positions = positions;
  vd.indices = indices;
  vd.normals = normals;
  vd.colors = colors;
  const mesh = new Mesh('terrain', scene);
  vd.applyToMesh(mesh);
  const mat = new StandardMaterial('m-terrain', scene);
  mat.diffuseColor = Color3.White();
  mat.specularColor = new Color3(0.04, 0.04, 0.03);
  mesh.material = mat;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
  return mesh;
}

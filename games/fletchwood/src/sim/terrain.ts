// The ground: a heightfield on a 2 m grid, split into triangles exactly as the rendered
// mesh is, so arrows and feet meet the ground where you see it.

export const HALF = 180;
export const CELL = 2;
export const VERTS = (HALF * 2) / CELL + 1;

export class Terrain {
  readonly h: Float32Array;

  constructor(fill: (x: number, z: number) => number) {
    this.h = new Float32Array(VERTS * VERTS);
    for (let j = 0; j < VERTS; j++) {
      for (let i = 0; i < VERTS; i++) this.h[j * VERTS + i] = fill(-HALF + i * CELL, -HALF + j * CELL);
    }
  }

  vertex(i: number, j: number): number {
    return this.h[Math.max(0, Math.min(VERTS - 1, j)) * VERTS + Math.max(0, Math.min(VERTS - 1, i))];
  }

  /**
   * Height at a point. Each cell is two triangles split along the (i, j) to (i+1, j+1)
   * diagonal; the renderer builds the same triangles.
   */
  height(x: number, z: number): number {
    const gx = (x + HALF) / CELL;
    const gz = (z + HALF) / CELL;
    const i = Math.max(0, Math.min(VERTS - 2, Math.floor(gx)));
    const j = Math.max(0, Math.min(VERTS - 2, Math.floor(gz)));
    const fx = Math.max(0, Math.min(1, gx - i));
    const fz = Math.max(0, Math.min(1, gz - j));
    const h00 = this.vertex(i, j);
    const h10 = this.vertex(i + 1, j);
    const h01 = this.vertex(i, j + 1);
    const h11 = this.vertex(i + 1, j + 1);
    return fx >= fz ? h00 + (h10 - h00) * fx + (h11 - h10) * fz : h00 + (h11 - h01) * fx + (h01 - h00) * fz;
  }

  /** Steepness: rise over run of the ground at a point. */
  slope(x: number, z: number): number {
    const e = 0.5;
    const dx = (this.height(x + e, z) - this.height(x - e, z)) / (2 * e);
    const dz = (this.height(x, z + e) - this.height(x, z - e)) / (2 * e);
    return Math.hypot(dx, dz);
  }
}

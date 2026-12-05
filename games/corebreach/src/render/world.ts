import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { AABB } from '../sim/collision';
import { CEILING, DECK_Y, HALF, type Level, type Surface } from '../sim/level';
import type { Textures } from './textures';

// Builds the reactor hall's meshes from the level's boxes, plus decoration that has no
// collision: light strips, doors, the reactor core and the jump pads.

export const MAX_LIGHTS = 8;

export function litMaterial(scene: Scene, name: string, opts: { diffuse?: Texture; color?: Color3; emissive?: Texture; emissiveColor?: Color3; spec?: number; power?: number } = {}): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  if (opts.diffuse) m.diffuseTexture = opts.diffuse;
  m.diffuseColor = opts.color ?? Color3.White();
  if (opts.emissive) m.emissiveTexture = opts.emissive;
  m.emissiveColor = opts.emissiveColor ?? Color3.Black();
  m.specularColor = new Color3(1, 1, 1).scale(opts.spec ?? 0.25);
  m.specularPower = opts.power ?? 48;
  m.maxSimultaneousLights = MAX_LIGHTS;
  return m;
}

export function glowMaterial(scene: Scene, name: string, color: Color3, alpha = 1): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.disableLighting = true;
  m.emissiveColor = color;
  m.diffuseColor = Color3.Black();
  m.specularColor = Color3.Black();
  m.alpha = alpha;
  return m;
}

/** World-aligned UVs for each face of a box, so textures tile at a fixed size. */
function faceUVs(b: AABB, tile: number): Vector4[] {
  const u = (a: number, c: number, d: number, e: number) => new Vector4(a / tile, c / tile, d / tile, e / tile);
  const { min, max } = b;
  return [
    u(min.x, min.y, max.x, max.y),
    u(min.x, min.y, max.x, max.y),
    u(min.z, min.y, max.z, max.y),
    u(min.z, min.y, max.z, max.y),
    u(min.x, min.z, max.x, max.z),
    u(min.x, min.z, max.x, max.z),
  ];
}

function boxMesh(scene: Scene, name: string, b: AABB, tile = 0): Mesh {
  const w = b.max.x - b.min.x;
  const h = b.max.y - b.min.y;
  const d = b.max.z - b.min.z;
  const m = CreateBox(name, { width: w, height: h, depth: d, faceUV: tile ? faceUVs(b, tile) : undefined, wrap: true }, scene);
  m.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
  return m;
}

const bx = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): AABB => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});

function merge(meshes: Mesh[], name: string, mat: StandardMaterial): Mesh | null {
  if (!meshes.length) return null;
  const m = Mesh.MergeMeshes(meshes, true, true)!;
  m.name = name;
  m.material = mat;
  m.freezeWorldMatrix();
  m.isPickable = false;
  return m;
}

export const COLORS = {
  cyan: new Color3(0.25, 0.85, 1.4),
  amber: new Color3(1.4, 0.62, 0.15),
  red: new Color3(1.6, 0.12, 0.08),
  violet: new Color3(0.9, 0.35, 1.6),
  green: new Color3(0.3, 1.5, 0.7),
  white: new Color3(1.1, 1.2, 1.4),
  dim: new Color3(0.12, 0.45, 0.7),
};

export interface World {
  /** Animates the reactor, pads and door lights. */
  update(time: number): void;
  /** Lights up a spawn bay's warning lamps for a moment. */
  flashDoor(index: number): void;
  reactorGlow(): number;
}

export function buildWorld(scene: Scene, level: Level, tex: Textures): World {
  const tiles: Record<Surface, number> = { floor: 4, wall: 7, ceiling: 8, metal: 2, deck: 4, crate: 0, cover: 2, pillar: 4, base: 4, core: 0 };
  const mats: Record<Surface, StandardMaterial> = {
    floor: litMaterial(scene, 'm-floor', { diffuse: tex.floor, emissive: tex.floorGlow, spec: 0.45, power: 64 }),
    wall: litMaterial(scene, 'm-wall', { diffuse: tex.wall, emissive: tex.wallGlow, spec: 0.3 }),
    ceiling: litMaterial(scene, 'm-ceiling', { diffuse: tex.ceiling, spec: 0.1 }),
    metal: litMaterial(scene, 'm-metal', { diffuse: tex.metal, spec: 0.6, power: 96 }),
    deck: litMaterial(scene, 'm-deck', { diffuse: tex.floor, spec: 0.45, power: 64 }),
    crate: litMaterial(scene, 'm-crate', { diffuse: tex.crate, spec: 0.35 }),
    cover: litMaterial(scene, 'm-cover', { diffuse: tex.cover, spec: 0.3 }),
    pillar: litMaterial(scene, 'm-pillar', { diffuse: tex.wall, emissive: tex.wallGlow, spec: 0.35 }),
    base: litMaterial(scene, 'm-base', { diffuse: tex.metal, spec: 0.6, power: 96 }),
    core: litMaterial(scene, 'm-core', { diffuse: tex.metal }),
  };
  const groups = new Map<Surface, Mesh[]>();
  level.solids.forEach((s, i) => {
    if (s.hidden) return;
    const m = boxMesh(scene, `solid-${i}`, s.box, tiles[s.surface]);
    if (!groups.has(s.surface)) groups.set(s.surface, []);
    groups.get(s.surface)!.push(m);
  });
  for (const [surface, list] of groups) merge(list, `level-${surface}`, mats[surface]);

  // ---- Light strips (no collision) ------------------------------------------------
  const strips = new Map<string, Mesh[]>();
  const strip = (color: keyof typeof COLORS, b: AABB) => {
    if (!strips.has(color)) strips.set(color, []);
    strips.get(color)!.push(boxMesh(scene, 'strip', b));
  };
  const H = HALF - 0.02;
  // Skirting lights along the bottom of the walls.
  strip('cyan', bx(-H, 0.08, -H, H, 0.16, -H + 0.05));
  strip('cyan', bx(-H, 0.08, H - 0.05, H, 0.16, H));
  strip('cyan', bx(-H, 0.08, -H, -H + 0.05, 0.16, H));
  strip('cyan', bx(H - 0.05, 0.08, -H, H, 0.16, H));
  // Ceiling light bars.
  for (const z of [-22, -14, 14, 22]) strip('white', bx(-24, CEILING - 0.12, z - 0.25, 24, CEILING, z + 0.25));
  for (const x of [-22, 22]) strip('white', bx(x - 0.25, CEILING - 0.12, -8, x + 0.25, CEILING, 8));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // Deck front edges and railing caps, amber.
      strip('amber', bx(sx * 18, DECK_Y - 0.25, sz * 17.98, sx * HALF, DECK_Y - 0.12, sz * 17.94));
      strip('amber', bx(sx * 17.98, DECK_Y - 0.25, sz * 18, sx * 17.94, DECK_Y - 0.12, sz * HALF));
      strip('amber', bx(sx * 18, DECK_Y + 1, sz * 18, sx * HALF, DECK_Y + 1.04, sz * 18.12));
      strip('amber', bx(sx * 18, DECK_Y + 1, sz * 18, sx * 18.12, DECK_Y + 1.04, sz * 21.75));
      strip('amber', bx(sx * 18, DECK_Y + 1, sz * 25.75, sx * 18.12, DECK_Y + 1.04, sz * HALF));
      // Pillar corner lights, facing the middle.
      const px = sx * 10;
      const pz = sz * 10;
      strip('dim', bx(px - sx * 0.02, 0.5, pz - sz * 0.02, px + sx * 0.06, CEILING - 0.5, pz + sz * 0.06));
      strip('dim', bx(px - 0.03 + sx * 1, 0.5, pz - sz * 0.02, px + 0.03 + sx * 1, CEILING - 0.5, pz - sz * 0.05));
      strip('dim', bx(px - sx * 0.02, 0.5, pz - 0.03 + sz * 1, px - sx * 0.05, CEILING - 0.5, pz + 0.03 + sz * 1));
    }
  }
  // Cover wall tops.
  strip('amber', bx(-2.5, 1.3, -18.05, 2.5, 1.34, -17.95));
  strip('amber', bx(-2.5, 1.3, 17.95, 2.5, 1.34, 18.05));
  strip('amber', bx(-18.05, 1.3, -2.5, -17.95, 1.34, 2.5));
  strip('amber', bx(17.95, 1.3, -2.5, 18.05, 1.34, 2.5));
  // Reactor plinth rim.
  strip('cyan', bx(-5.02, 0.3, -5.02, 5.02, 0.36, -4.98));
  strip('cyan', bx(-5.02, 0.3, 4.98, 5.02, 0.36, 5.02));
  strip('cyan', bx(-5.02, 0.3, -5.02, -4.98, 0.36, 5.02));
  strip('cyan', bx(4.98, 0.3, -5.02, 5.02, 0.36, 5.02));
  for (const [color, list] of strips) merge(list, `strips-${color}`, glowMaterial(scene, `g-${color}`, COLORS[color as keyof typeof COLORS]));

  // ---- Ceiling trusses ---------------------------------------------------------------
  const truss: Mesh[] = [];
  for (const x of [-24, -16, -8, 8, 16, 24]) truss.push(boxMesh(scene, 'truss', bx(x - 0.3, CEILING - 1.1, -HALF, x + 0.3, CEILING, HALF), 2));
  for (const z of [-HALF + 0.3, HALF - 0.3]) truss.push(boxMesh(scene, 'truss', bx(-HALF, CEILING - 1.4, z - 0.3, HALF, CEILING, z + 0.3), 2));
  merge(truss, 'trusses', mats.metal);

  // ---- Spawn bay doors ---------------------------------------------------------------
  const doorMat = litMaterial(scene, 'm-door', { diffuse: tex.door, spec: 0.4 });
  const lampOff = new Color3(0.25, 0.04, 0.02);
  const lamps: StandardMaterial[] = [];
  const doorFlash: number[] = level.doors.map(() => 0);
  level.doors.forEach((d, i) => {
    const node = new TransformNode(`door-${i}`, scene);
    node.position.set(d.pos.x, 0, d.pos.z);
    // Local +z points into the room.
    node.rotation.y = Math.atan2(d.normal.x, d.normal.z);
    const panel = CreatePlane(`door-panel-${i}`, { width: 6, height: 7 }, scene);
    panel.parent = node;
    panel.position.set(0, 3.5, 0.03);
    panel.rotation.y = Math.PI;
    panel.material = doorMat;
    const frameParts: Mesh[] = [];
    for (const [x0, y0, x1, y1] of [
      [-3.6, 0, -3, 7.6],
      [3, 0, 3.6, 7.6],
      [-3.6, 7, 3.6, 7.6],
    ]) {
      const f = CreateBox('frame', { width: x1 - x0, height: y1 - y0, depth: 0.5 }, scene);
      f.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.25);
      frameParts.push(f);
    }
    const frame = Mesh.MergeMeshes(frameParts, true, true)!;
    frame.parent = node;
    frame.material = mats.metal;
    const trim = CreateBox('door-trim', { width: 6, height: 0.08, depth: 0.04 }, scene);
    trim.parent = node;
    trim.position.set(0, 6.98, 0.52);
    trim.material = glowMaterial(scene, 'g-doortrim', COLORS.amber);
    const lamp = glowMaterial(scene, `g-lamp-${i}`, lampOff.clone());
    lamps.push(lamp);
    for (const x of [-3.3, 3.3]) {
      const l = CreateBox('lamp', { width: 0.35, height: 0.35, depth: 0.15 }, scene);
      l.parent = node;
      l.position.set(x, 7.95, 0.3);
      l.material = lamp;
    }
  });

  // ---- Signage -----------------------------------------------------------------------
  const sign = (text: string, sub: string, x: number, y: number, z: number, rotY: number) => {
    const t = new DynamicTexture('sign', { width: 1024, height: 256 }, scene, true);
    const g = t.getContext() as unknown as CanvasRenderingContext2D;
    g.fillStyle = '#000';
    g.fillRect(0, 0, 1024, 256);
    g.fillStyle = '#5fd8ff';
    g.font = 'bold 120px "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(text, 512, 140);
    g.font = '42px monospace';
    g.fillStyle = '#ff9a3c';
    g.fillText(sub, 512, 215);
    t.update(true);
    const m = new StandardMaterial('sign', scene);
    m.disableLighting = true;
    m.emissiveTexture = t;
    m.diffuseColor = Color3.Black();
    m.specularColor = Color3.Black();
    m.opacityTexture = t;
    t.getAlphaFromRGB = true;
    const p = CreatePlane('sign', { width: 8, height: 2 }, scene);
    p.position.set(x, y, z);
    p.rotation.y = rotY;
    p.material = m;
  };
  sign('REACTOR 07', 'SECTOR C · CONTAINMENT HALL', 0, 10.4, HALF - 0.05, 0);
  sign('CORE BREACH', '!! EVACUATE · DRONE CONTROL LOST !!', 0, 10.4, -HALF + 0.05, Math.PI);

  // ---- Reactor core ------------------------------------------------------------------
  const core = new TransformNode('reactor', scene);
  const coreMat = glowMaterial(scene, 'g-core', COLORS.cyan.scale(1.2));
  const inner = CreateCylinder('core-inner', { diameter: 3.2, height: CEILING - 2, tessellation: 24 }, scene);
  inner.parent = core;
  inner.position.y = CEILING / 2;
  inner.material = coreMat;
  const caps: Mesh[] = [];
  for (const [y, h] of [
    [0.35 + 0.6, 1.2],
    [CEILING - 0.7, 1.4],
  ]) {
    const c = CreateCylinder('cap', { diameter: 5.2, height: h, tessellation: 8 }, scene);
    c.position.y = y;
    c.rotation.y = Math.PI / 8;
    caps.push(c);
  }
  // Ribs around the glowing column (the octagon the collision boxes approximate).
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = CreateBox('rib', { width: 0.45, height: CEILING, depth: 0.7 }, scene);
    r.position.set(Math.sin(a) * 2.1, CEILING / 2, Math.cos(a) * 2.1);
    r.rotation.y = a;
    caps.push(r);
  }
  const shell = Mesh.MergeMeshes(caps, true, true)!;
  shell.parent = core;
  shell.material = mats.metal;
  const rings: Mesh[] = [];
  const ringMat = glowMaterial(scene, 'g-ring', COLORS.cyan.clone());
  for (let i = 0; i < 4; i++) {
    const ring = CreateTorus('core-ring', { diameter: 5.0, thickness: 0.22, tessellation: 48 }, scene);
    ring.parent = core;
    ring.position.y = 2.6 + i * 2.9;
    ring.material = ringMat;
    rings.push(ring);
  }

  // ---- Jump pads ---------------------------------------------------------------------
  const padMat = glowMaterial(scene, 'g-pad', COLORS.green.clone());
  const padBase = litMaterial(scene, 'm-padbase', { diffuse: tex.metal, spec: 0.6 });
  const padRings: Mesh[] = [];
  for (const pad of level.pads) {
    const base = CreateCylinder('pad-base', { diameter: pad.radius * 2 + 0.4, height: 0.08, tessellation: 32 }, scene);
    base.position.set(pad.pos.x, 0.04, pad.pos.z);
    base.material = padBase;
    const disc = CreateDisc('pad-disc', { radius: pad.radius * 0.7, tessellation: 32 }, scene);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(pad.pos.x, 0.09, pad.pos.z);
    disc.material = padMat;
    const ring = CreateTorus('pad-ring', { diameter: pad.radius * 2, thickness: 0.1, tessellation: 40 }, scene);
    ring.position.set(pad.pos.x, 0.1, pad.pos.z);
    ring.material = padMat;
    // Chevron showing which way it throws you.
    const ch = CreateBox('pad-chev', { width: 0.12, height: 0.02, depth: 1.0 }, scene);
    ch.material = padMat;
    ch.position.set(pad.pos.x + Math.sign(pad.launch.x) * 1.9, 0.02, pad.pos.z);
    ch.rotation.y = Math.PI / 2;
    padRings.push(ring);
  }

  let now = 0;
  return {
    update(time: number) {
      now = time;
      const pulse = 0.75 + 0.25 * Math.sin(time * 2.2) + 0.08 * Math.sin(time * 13.7);
      coreMat.emissiveColor = COLORS.cyan.scale(1.1 * pulse);
      ringMat.emissiveColor = COLORS.cyan.scale(0.9 + 0.5 * Math.max(0, Math.sin(time * 2.2)));
      rings.forEach((r, i) => {
        r.position.y = 2.6 + i * 2.9 + Math.sin(time * 0.9 + i * 1.3) * 0.5;
        r.rotation.x = Math.sin(time * 0.7 + i) * 0.06;
        r.rotation.z = Math.cos(time * 0.6 + i) * 0.06;
      });
      inner.rotation.y = time * 0.3;
      const pp = 0.6 + 0.4 * Math.sin(time * 4);
      padMat.emissiveColor = COLORS.green.scale(pp);
      for (const r of padRings) r.position.y = 0.1 + (time * 0.8) % 0.4;
      doorFlash.forEach((f, i) => {
        const on = time < f && Math.floor(time * 6) % 2 === 0;
        lamps[i].emissiveColor = on ? COLORS.red.scale(1.5) : lampOff;
      });
    },
    flashDoor(i: number) {
      doorFlash[i] = now + 2;
    },
    reactorGlow() {
      return coreMat.emissiveColor.g;
    },
  };
}

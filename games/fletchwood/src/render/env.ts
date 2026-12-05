import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Mesh as MeshClass } from '@babylonjs/core/Meshes/mesh';

// Late afternoon: a low, warm sun, a hazy sky, and fog that matches the horizon.

export const SUN_ELEVATION = 0.42;
export const SUN_AZIMUTH = 2.2;

/** Unit vector from the ground toward the sun. */
export const SUN_DIR = new Vector3(Math.sin(SUN_AZIMUTH) * Math.cos(SUN_ELEVATION), Math.sin(SUN_ELEVATION), Math.cos(SUN_AZIMUTH) * Math.cos(SUN_ELEVATION));

export const FOG = new Color3(0.84, 0.8, 0.66);

export interface Env {
  sun: DirectionalLight;
  hemi: HemisphericLight;
  sky: Mesh;
  /** A bright disc far away toward the sun, for light shafts. */
  sunDisc: Mesh;
  /** Keeps the sky and sun centred on the camera. */
  follow(at: Vector3): void;
}

export function buildEnv(scene: Scene): Env {
  scene.fogMode = 2; // FOGMODE_EXP2
  scene.fogDensity = 0.0115;
  scene.fogColor = FOG;
  scene.clearColor.set(FOG.r, FOG.g, FOG.b, 1);
  scene.ambientColor = new Color3(0.25, 0.25, 0.22);

  const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
  hemi.intensity = 0.95;
  hemi.diffuse = new Color3(0.72, 0.8, 0.95);
  hemi.groundColor = new Color3(0.28, 0.25, 0.16);
  hemi.specular = Color3.Black();

  const sun = new DirectionalLight('sun', SUN_DIR.scale(-1), scene);
  sun.intensity = 2.6;
  sun.diffuse = new Color3(1, 0.82, 0.58);
  sun.specular = new Color3(0.6, 0.5, 0.35);

  // The sky: a dome coloured per vertex, from warm haze at the horizon to clear blue
  // overhead, brighter around the sun. Below the horizon it's the fog colour.
  const sky = CreateSphere('sky', { diameter: 1600, segments: 48, sideOrientation: MeshClass.BACKSIDE }, scene);
  const pos = sky.getVerticesData(VertexBuffer.PositionKind)!;
  const col = new Float32Array((pos.length / 3) * 4);
  const zenith = new Color3(0.34, 0.55, 0.85);
  const horizon = new Color3(0.93, 0.84, 0.66);
  const glow = new Color3(1, 0.86, 0.55);
  for (let i = 0, j = 0; i < pos.length; i += 3, j += 4) {
    const d = new Vector3(pos[i], pos[i + 1], pos[i + 2]).normalize();
    const up = Math.max(0, d.y);
    const t = Math.pow(up, 0.55);
    let r = horizon.r + (zenith.r - horizon.r) * t;
    let g = horizon.g + (zenith.g - horizon.g) * t;
    let b = horizon.b + (zenith.b - horizon.b) * t;
    const s = Math.max(0, Vector3.Dot(d, SUN_DIR));
    const halo = Math.pow(s, 6) * 0.5 + Math.pow(s, 40) * 0.6;
    r += glow.r * halo;
    g += glow.g * halo;
    b += glow.b * halo * 0.7;
    if (d.y < 0) {
      const k = Math.min(1, -d.y * 8);
      r += (FOG.r - r) * k;
      g += (FOG.g - g) * k;
      b += (FOG.b - b) * k;
    }
    col.set([r, g, b, 1], j);
  }
  sky.setVerticesData(VertexBuffer.ColorKind, col);
  const skyMat = new StandardMaterial('skyMat', scene);
  // Unlit: the emissive colour is all that shows, multiplied by the vertex colours.
  skyMat.disableLighting = true;
  skyMat.emissiveColor = Color3.White();
  skyMat.specularColor = Color3.Black();
  skyMat.fogEnabled = false;
  sky.material = skyMat;
  sky.infiniteDistance = true;
  sky.isPickable = false;
  sky.applyFog = false;

  const discMat = new StandardMaterial('sunDisc', scene);
  discMat.disableLighting = true;
  discMat.emissiveColor = new Color3(1.6, 1.4, 1.05);
  discMat.fogEnabled = false;
  const sunDisc = CreateSphere('sunDisc', { diameter: 16, segments: 16 }, scene);
  sunDisc.material = discMat;
  sunDisc.applyFog = false;
  sunDisc.isPickable = false;

  return {
    sun,
    hemi,
    sky,
    sunDisc,
    follow(at: Vector3) {
      sunDisc.position.copyFrom(at.add(SUN_DIR.scale(380)));
    },
  };
}

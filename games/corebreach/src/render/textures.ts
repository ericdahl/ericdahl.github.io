import type { Scene } from '@babylonjs/core/scene';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';

// Every texture is drawn at start-up on a 2D canvas: no image files to load.

type Ctx = CanvasRenderingContext2D;

function make(scene: Scene, name: string, size: number, draw: (g: Ctx, s: number) => void, mips = true): DynamicTexture {
  const t = new DynamicTexture(name, { width: size, height: size }, scene, mips, Texture.TRILINEAR_SAMPLINGMODE);
  const g = t.getContext() as unknown as Ctx;
  draw(g, size);
  t.update(true);
  t.wrapU = Texture.WRAP_ADDRESSMODE;
  t.wrapV = Texture.WRAP_ADDRESSMODE;
  t.anisotropicFilteringLevel = 8;
  return t;
}

/** Seeded noise speckle, for grime. */
function speckle(g: Ctx, s: number, n: number, alpha: number, seed: number) {
  let x = seed;
  const r = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const v = Math.floor(r() * 255);
    g.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`;
    g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2);
  }
}

function bevelRect(g: Ctx, x: number, y: number, w: number, h: number, light: string, dark: string, lw = 2) {
  g.lineWidth = lw;
  g.strokeStyle = light;
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x, y);
  g.lineTo(x + w, y);
  g.stroke();
  g.strokeStyle = dark;
  g.beginPath();
  g.moveTo(x + w, y);
  g.lineTo(x + w, y + h);
  g.lineTo(x, y + h);
  g.stroke();
}

export interface Textures {
  floor: DynamicTexture;
  floorGlow: DynamicTexture;
  wall: DynamicTexture;
  wallGlow: DynamicTexture;
  metal: DynamicTexture;
  crate: DynamicTexture;
  cover: DynamicTexture;
  ceiling: DynamicTexture;
  door: DynamicTexture;
  spark: DynamicTexture;
  flare: DynamicTexture;
}

export function makeTextures(scene: Scene): Textures {
  // Floor: 2 m deck plates, 2x2 per texture repeat (4 m).
  const floor = make(scene, 'floor', 512, (g, s) => {
    g.fillStyle = '#3d4450';
    g.fillRect(0, 0, s, s);
    const h = s / 2;
    for (const [x, y] of [
      [0, 0],
      [h, 0],
      [0, h],
      [h, h],
    ]) {
      const grad = g.createLinearGradient(x, y, x + h, y + h);
      grad.addColorStop(0, '#4d5565');
      grad.addColorStop(1, '#363d49');
      g.fillStyle = grad;
      g.fillRect(x + 4, y + 4, h - 8, h - 8);
      bevelRect(g, x + 4, y + 4, h - 8, h - 8, '#677386', '#1f242b', 3);
      // Grip pattern.
      g.fillStyle = 'rgba(255,255,255,0.035)';
      for (let i = 16; i < h - 16; i += 14) for (let j = 16; j < h - 16; j += 14) g.fillRect(x + i, y + j + ((i / 14) % 2) * 7, 6, 2);
      // Bolts in the corners.
      g.fillStyle = '#818fa4';
      for (const [bx, by] of [
        [14, 14],
        [h - 14, 14],
        [14, h - 14],
        [h - 14, h - 14],
      ]) {
        g.beginPath();
        g.arc(x + bx, y + by, 4, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.fillStyle = '#15181d';
    g.fillRect(0, 0, s, 4);
    g.fillRect(0, 0, 4, s);
    g.fillRect(0, h - 2, s, 4);
    g.fillRect(h - 2, 0, 4, s);
    speckle(g, s, 5000, 0.12, 7);
  });

  // Faint lines of light between some floor plates.
  const floorGlow = make(scene, 'floorGlow', 512, (g, s) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(40,170,255,0.55)';
    g.fillRect(0, 0, s, 2);
    g.fillRect(0, 0, 2, s);
  });

  // Walls: tall panels with a horizontal band, 8 m per repeat.
  const wall = make(scene, 'wall', 1024, (g, s) => {
    g.fillStyle = '#2f3642';
    g.fillRect(0, 0, s, s);
    const cols = 4;
    const w = s / cols;
    for (let i = 0; i < cols; i++) {
      const x = i * w;
      const grad = g.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, '#424b5b');
      grad.addColorStop(0.5, '#4d5769');
      grad.addColorStop(1, '#3b4452');
      g.fillStyle = grad;
      g.fillRect(x + 6, 6, w - 12, s * 0.58 - 12);
      bevelRect(g, x + 6, 6, w - 12, s * 0.58 - 12, '#657185', '#1c212a', 4);
      g.fillStyle = '#383f4b';
      g.fillRect(x + 6, s * 0.66, w - 12, s * 0.34 - 6);
      bevelRect(g, x + 6, s * 0.66, w - 12, s * 0.34 - 6, '#5c697a', '#1a1f26', 4);
      // Vents.
      g.fillStyle = '#181c23';
      for (let k = 0; k < 6; k++) g.fillRect(x + w * 0.25, s * 0.74 + k * 18, w * 0.5, 8);
      // Panel label stripe.
      g.fillStyle = '#637083';
      g.fillRect(x + 22, 26, w * 0.3, 10);
    }
    // Band between the two rows of panels, where the light strip sits.
    g.fillStyle = '#1f232b';
    g.fillRect(0, s * 0.58, s, s * 0.08);
    g.fillStyle = '#525c70';
    g.fillRect(0, s * 0.6, s, s * 0.04);
    speckle(g, s, 14000, 0.1, 3);
  });

  const wallGlow = make(scene, 'wallGlow', 512, (g, s) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, s, s);
    // A light strip in the band (matches wall at 0.60 - 0.64).
    g.fillStyle = 'rgba(60,200,255,0.9)';
    g.fillRect(0, s * 0.613, s, s * 0.014);
    // Small status lights on each panel.
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 3 === 0 ? 'rgba(255,140,40,0.9)' : 'rgba(80,220,255,0.8)';
      g.fillRect(i * (s / 4) + s / 4 - 26, 16, 8, 8);
    }
  });

  const metal = make(scene, 'metal', 256, (g, s) => {
    g.fillStyle = '#495260';
    g.fillRect(0, 0, s, s);
    // Brushed streaks.
    for (let i = 0; i < 300; i++) {
      const v = 40 + Math.floor(((i * 7919) % 97) / 4);
      g.fillStyle = `rgba(${v},${v + 4},${v + 10},0.25)`;
      g.fillRect(0, (i * 37) % s, s, 1);
    }
    bevelRect(g, 3, 3, s - 6, s - 6, '#78859a', '#232831', 4);
    speckle(g, s, 2000, 0.12, 11);
  });

  const crate = make(scene, 'crate', 256, (g, s) => {
    g.fillStyle = '#656e7c';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#4b525e';
    g.fillRect(22, 22, s - 44, s - 44);
    bevelRect(g, 22, 22, s - 44, s - 44, '#2d323b', '#818c9d', 4);
    bevelRect(g, 2, 2, s - 4, s - 4, '#555c67', '#262b32', 4);
    // Hazard stripe band.
    g.save();
    g.beginPath();
    g.rect(22, s * 0.44, s - 44, s * 0.12);
    g.clip();
    for (let i = -s; i < s * 2; i += 24) {
      g.fillStyle = '#d9a21b';
      g.beginPath();
      g.moveTo(i, s * 0.44);
      g.lineTo(i + 12, s * 0.44);
      g.lineTo(i + 12 - s * 0.12, s * 0.56);
      g.lineTo(i - s * 0.12, s * 0.56);
      g.fill();
    }
    g.restore();
    g.fillStyle = '#8b929c';
    g.font = 'bold 18px monospace';
    g.fillText('CB-07', 32, 50);
    speckle(g, s, 2500, 0.15, 5);
  });

  const cover = make(scene, 'cover', 256, (g, s) => {
    g.fillStyle = '#4b5462';
    g.fillRect(0, 0, s, s);
    bevelRect(g, 4, 4, s - 8, s - 8, '#758194', '#1f232a', 4);
    g.fillStyle = '#2f343d';
    for (let i = 0; i < 4; i++) g.fillRect(24 + i * 56, s * 0.35, 30, s * 0.4);
    speckle(g, s, 3000, 0.14, 9);
  });

  const ceiling = make(scene, 'ceiling', 512, (g, s) => {
    g.fillStyle = '#1d212a';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = '#323844';
    g.lineWidth = 6;
    for (let i = 0; i <= s; i += s / 4) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, s);
      g.moveTo(0, i);
      g.lineTo(s, i);
      g.stroke();
    }
    speckle(g, s, 3000, 0.08, 13);
  });

  const door = make(scene, 'door', 512, (g, s) => {
    g.fillStyle = '#2d323d';
    g.fillRect(0, 0, s, s);
    // Two sliding leaves with a chevron seam.
    for (const x of [0, s / 2]) {
      g.fillStyle = '#444d5b';
      g.fillRect(x + 8, 8, s / 2 - 16, s - 16);
      bevelRect(g, x + 8, 8, s / 2 - 16, s - 16, '#697588', '#1a1d24', 4);
      g.fillStyle = '#313842';
      for (let k = 0; k < 5; k++) g.fillRect(x + 40, 80 + k * 70, s / 2 - 80, 30);
    }
    g.fillStyle = '#111316';
    g.fillRect(s / 2 - 3, 0, 6, s);
    g.fillStyle = '#c8961c';
    for (let i = 0; i < 8; i++) {
      g.fillRect(i * (s / 8) + 6, s - 48, s / 16, 24);
    }
  });

  // Soft round dot for particles.
  const spark = make(
    scene,
    'spark',
    64,
    (g, s) => {
      const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.25, 'rgba(255,255,255,0.8)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, s, s);
    },
    false,
  );
  spark.hasAlpha = true;

  // Four-point star for the muzzle flash.
  const flare = make(
    scene,
    'flare',
    128,
    (g, s) => {
      g.clearRect(0, 0, s, s);
      const c = s / 2;
      const grad = g.createRadialGradient(c, c, 0, c, c, c);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.2, 'rgba(255,255,255,0.6)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(c, c, c, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.beginPath();
      g.moveTo(c, 0);
      g.lineTo(c + 6, c);
      g.lineTo(c, s);
      g.lineTo(c - 6, c);
      g.closePath();
      g.moveTo(0, c);
      g.lineTo(c, c - 6);
      g.lineTo(s, c);
      g.lineTo(c, c + 6);
      g.closePath();
      g.fill();
    },
    false,
  );
  flare.hasAlpha = true;

  return { floor, floorGlow, wall, wallGlow, metal, crate, cover, ceiling, door, spark, flare };
}

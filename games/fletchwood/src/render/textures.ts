import type { Scene } from '@babylonjs/core/scene';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';

// Every texture is painted on a 2D canvas at start-up: no image files.

type Ctx = CanvasRenderingContext2D;

export function paint(scene: Scene, name: string, w: number, h: number, draw: (g: Ctx) => void, opts: { alpha?: boolean; mips?: boolean } = {}): DynamicTexture {
  const t = new DynamicTexture(name, { width: w, height: h }, scene, opts.mips ?? true, Texture.TRILINEAR_SAMPLINGMODE);
  const g = t.getContext() as unknown as Ctx;
  draw(g);
  t.update(true);
  t.hasAlpha = !!opts.alpha;
  t.anisotropicFilteringLevel = 4;
  return t;
}

function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export interface Textures {
  face: DynamicTexture;
  straw: DynamicTexture;
  bark: DynamicTexture;
  birch: DynamicTexture;
  wood: DynamicTexture;
  dot: DynamicTexture;
  leaf: DynamicTexture;
}

export function makeTextures(scene: Scene): Textures {
  // Target face: five rings, gold in the middle, with thin dividing lines.
  const face = paint(scene, 'face', 512, 512, (g) => {
    const c = 256;
    const colors = ['#f4f1e6', '#f4f1e6', '#1d1d22', '#1d1d22', '#2f7fd6', '#2f7fd6', '#d8322b', '#d8322b', '#f2c12e', '#f2c12e'];
    for (let i = 0; i < 10; i++) {
      const r = c * (1 - i / 10);
      g.fillStyle = colors[i];
      g.beginPath();
      g.arc(c, c, r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = i === 2 || i === 3 ? '#9a9a9a' : '#1d1d22';
      g.lineWidth = i % 2 === 0 ? 3 : 1;
      g.stroke();
    }
    g.strokeStyle = '#1d1d22';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(c - 6, c);
    g.lineTo(c + 6, c);
    g.moveTo(c, c - 6);
    g.lineTo(c, c + 6);
    g.stroke();
  });

  const straw = paint(scene, 'straw', 256, 256, (g) => {
    const r = seeded(3);
    g.fillStyle = '#b8954a';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      const l = 150 + Math.floor(r() * 90);
      g.strokeStyle = `rgba(${l},${Math.floor(l * 0.82)},${Math.floor(l * 0.42)},0.7)`;
      g.lineWidth = 1 + r();
      const x = r() * 256;
      const y = r() * 256;
      const a = (r() - 0.5) * 0.8;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30);
      g.stroke();
    }
  });

  const bark = paint(scene, 'bark', 128, 256, (g) => {
    const r = seeded(5);
    g.fillStyle = '#5a3f2a';
    g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(40,26,16,0.6)' : 'rgba(120,90,60,0.35)';
      const x = r() * 128;
      g.fillRect(x, r() * 256, 2 + r() * 5, 20 + r() * 60);
    }
  });

  const birch = paint(scene, 'birch', 128, 256, (g) => {
    const r = seeded(9);
    g.fillStyle = '#e9e4d8';
    g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(30,28,26,${0.5 + r() * 0.4})`;
      const y = r() * 256;
      const x = r() * 128;
      g.fillRect(x, y, 10 + r() * 40, 2 + r() * 4);
    }
  });

  const wood = paint(scene, 'wood', 128, 128, (g) => {
    const r = seeded(11);
    g.fillStyle = '#8a6440';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = r() < 0.5 ? 'rgba(70,46,26,0.5)' : 'rgba(170,130,90,0.3)';
      g.lineWidth = 1 + r() * 2;
      const y = r() * 128;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(40, y + (r() - 0.5) * 8, 90, y + (r() - 0.5) * 8, 128, y);
      g.stroke();
    }
  });

  const dot = paint(
    scene,
    'dot',
    64,
    64,
    (g) => {
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.3, 'rgba(255,255,255,0.7)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
    },
    { alpha: true, mips: false },
  );

  const leaf = paint(
    scene,
    'leaf',
    64,
    64,
    (g) => {
      g.clearRect(0, 0, 64, 64);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(32, 4);
      g.bezierCurveTo(56, 18, 54, 46, 32, 60);
      g.bezierCurveTo(10, 46, 8, 18, 32, 4);
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.25)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(32, 8);
      g.lineTo(32, 58);
      g.stroke();
    },
    { alpha: true, mips: false },
  );

  return { face, straw, bark, birch, wood, dot, leaf };
}

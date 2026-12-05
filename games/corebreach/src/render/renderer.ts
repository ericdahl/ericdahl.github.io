import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import type { Game, GameEvent } from '../sim/game';
import { eyePos } from '../sim/player';
import { type Vec3, dist } from '../sim/vec';
import { ACCENT, DroneViews } from './drones';
import { Effects } from './fx';
import { makeTextures } from './textures';
import { ViewModel } from './viewmodel';
import { COLORS, type World, buildWorld } from './world';

export type Quality = 'high' | 'low';

const FOV = 1.12;

/** Draws the game: owns the Babylon engine, scene and everything in it. */
export class Renderer {
  readonly engine: Engine;
  readonly scene: Scene;
  readonly camera: FreeCamera;
  private world: World;
  private drones: DroneViews;
  private fx: Effects;
  readonly gun: ViewModel;
  private glow: GlowLayer;
  private pipeline: DefaultRenderingPipeline;
  private reactorLight: PointLight;
  private time = 0;
  private shake = 0;
  private kickPitch = 0;
  private landDip = 0;
  private fovKick = 0;
  private hurtFx = 0;
  private lookDX = 0;
  private lookDY = 0;

  constructor(canvas: HTMLCanvasElement, game: Game, quality: Quality) {
    this.engine = new Engine(canvas, quality === 'high', { stencil: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }, false);
    const s = new Scene(this.engine);
    this.scene = s;
    s.clearColor = new Color4(0.012, 0.016, 0.028, 1);
    s.ambientColor = new Color3(0.04, 0.045, 0.06);
    s.fogMode = Scene.FOGMODE_EXP2;
    s.fogDensity = 0.011;
    s.fogColor = new Color3(0.02, 0.03, 0.05);
    // Input is handled by Controls; Babylon's own pointer and keyboard handling isn't used.
    s.detachControl();
    s.skipPointerMovePicking = true;
    s.autoClear = true;

    const cam = new FreeCamera('eye', new Vector3(0, 1.6, -25), s);
    cam.minZ = 0.03;
    cam.maxZ = 220;
    cam.fov = FOV;
    cam.inputs.clear();
    this.camera = cam;

    const hemi = new HemisphericLight('hemi', new Vector3(0.2, 1, 0.1), s);
    hemi.intensity = 0.95;
    hemi.diffuse = new Color3(0.55, 0.65, 0.85);
    hemi.groundColor = new Color3(0.16, 0.17, 0.22);
    hemi.specular = new Color3(0.15, 0.18, 0.25);

    this.reactorLight = new PointLight('reactor-light', new Vector3(0, 6, 0), s);
    this.reactorLight.diffuse = new Color3(0.3, 0.85, 1);
    this.reactorLight.specular = new Color3(0.4, 0.9, 1);
    this.reactorLight.range = 40;
    this.reactorLight.intensity = 2;
    const corner = [
      [-1, -1, COLORS.amber],
      [1, 1, COLORS.amber],
      [1, -1, COLORS.violet],
      [-1, 1, COLORS.violet],
    ] as const;
    for (const [sx, sz, c] of corner) {
      const l = new PointLight('corner', new Vector3(sx * 23, 7.5, sz * 23), s);
      l.diffuse = c.scale(0.7);
      l.specular = c.scale(0.5);
      l.range = 28;
      l.intensity = 1.8;
    }

    const tex = makeTextures(s);
    this.world = buildWorld(s, game.level, tex);
    this.drones = new DroneViews(s, tex);
    this.fx = new Effects(s, tex);
    this.gun = new ViewModel(s, cam, tex);

    this.glow = new GlowLayer('glow', s, { mainTextureRatio: quality === 'high' ? 0.5 : 0.25, blurKernelSize: quality === 'high' ? 48 : 24 });
    this.glow.intensity = 0.7;
    for (const m of this.gun.meshes) this.glow.addExcludedMesh(m);

    const p = new DefaultRenderingPipeline('post', quality === 'high', s, [cam]);
    p.fxaaEnabled = true;
    p.imageProcessingEnabled = true;
    p.imageProcessing.toneMappingEnabled = true;
    p.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    p.imageProcessing.exposure = 1.3;
    p.imageProcessing.contrast = 1.3;
    p.imageProcessing.vignetteEnabled = true;
    p.imageProcessing.vignetteWeight = 2.6;
    p.imageProcessing.vignetteStretch = 0.4;
    p.imageProcessing.vignetteColor = new Color4(0, 0, 0, 0);
    p.imageProcessing.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
    if (quality === 'high') {
      p.grainEnabled = true;
      p.grain.intensity = 5;
      p.grain.animated = true;
      p.chromaticAberrationEnabled = true;
      p.chromaticAberration.aberrationAmount = 0;
      p.bloomEnabled = true;
      p.bloomThreshold = 0.85;
      p.bloomWeight = 0.25;
      p.bloomKernel = 64;
      p.bloomScale = 0.5;
    }
    this.pipeline = p;
    this.setQuality(quality);
  }

  setQuality(q: Quality): void {
    const dpr = window.devicePixelRatio || 1;
    this.engine.setHardwareScalingLevel(q === 'high' ? 1 / Math.min(dpr, 1.5) : Math.max(1, 1.5 / dpr));
  }

  /** Mouse movement this frame, for gun sway. */
  noteLook(dx: number, dy: number): void {
    this.lookDX += dx;
    this.lookDY += dy;
  }

  /** Turns simulation events into effects. Returns nothing; sounds are played by the caller. */
  handle(events: readonly GameEvent[], game: Game): void {
    for (const e of events) {
      switch (e.type) {
        case 'shot': {
          const rail = e.mode === 'rail';
          const muzzle = this.gun.muzzle.getAbsolutePosition();
          this.fx.tracer({ x: muzzle.x, y: muzzle.y, z: muzzle.z }, e.to, rail);
          this.gun.fire(rail);
          this.kickPitch += rail ? 0.035 : 0.006;
          if (e.normal) this.fx.sparksAt(e.to, e.normal, rail ? new Color3(1.2, 0.7, 1.8) : COLORS.cyan, rail ? 30 : 8, rail ? 1.4 : 0.7);
          if (rail) this.shake = Math.min(1, this.shake + 0.25);
          break;
        }
        case 'droneHit':
          this.fx.sparksAt(e.point, null, new Color3(1.6, 1.2, 0.8), e.damage > 50 ? 30 : 10, 0.8);
          break;
        case 'droneKilled': {
          const big = e.kind === 'sentinel';
          this.fx.explosion(e.pos, big ? 3.2 : 1.8, ACCENT[e.kind]);
          this.shakeFrom(e.pos, big ? 0.5 : 0.25, game);
          break;
        }
        case 'droneSpawn': {
          this.fx.warpIn(e.pos);
          let best = 0;
          game.level.doors.forEach((d, i) => {
            if (dist(d.pos, e.pos) < dist(game.level.doors[best].pos, e.pos)) best = i;
          });
          this.world.flashDoor(best);
          break;
        }
        case 'boltImpact':
          this.fx.sparksAt(e.pos, e.normal, new Color3(1.8, 0.6, 0.15), 8, 0.6);
          break;
        case 'explosion':
          this.fx.explosion(e.pos, e.radius, new Color3(1.8, 0.3, 0.1));
          this.shakeFrom(e.pos, 0.9, game);
          break;
        case 'playerHit':
          this.shake = Math.min(1, this.shake + 0.18 + e.amount * 0.01);
          this.hurtFx = Math.min(1, this.hurtFx + 0.4 + e.toHealth * 0.03);
          break;
        case 'pickup':
          this.fx.sparksAt(e.pos, null, COLORS.green, 30, 0.8);
          break;
        case 'move':
          if (e.what === 'land') this.landDip = 0.08;
          if (e.what === 'dash') this.fovKick = 0.12;
          if (e.what === 'pad') this.fovKick = 0.08;
          break;
        default:
          break;
      }
    }
  }

  private shakeFrom(at: Vec3, amount: number, game: Game): void {
    const d = dist(at, eyePos(game.player));
    this.shake = Math.min(1, this.shake + amount * Math.max(0, 1 - d / 25));
  }

  /** Positions the camera at `eye` and draws a frame. */
  render(game: Game, eye: Vec3, dt: number): void {
    this.time += dt;
    const p = game.player;
    const cam = this.camera;

    this.kickPitch *= Math.max(0, 1 - dt * 14);
    this.landDip = Math.max(0, this.landDip - dt * 0.4);
    this.fovKick *= Math.max(0, 1 - dt * 6);
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.hurtFx = Math.max(0, this.hurtFx - dt * 1.8);
    const sh = this.shake * this.shake;
    const n = (k: number) => Math.sin(this.time * k) * Math.sin(this.time * k * 0.37 + 1.3);
    cam.position.set(eye.x, eye.y - this.landDip, eye.z);
    cam.rotation.set(p.pitch - this.kickPitch + sh * 0.05 * n(47), p.yaw + sh * 0.05 * n(39), sh * 0.04 * n(31));
    const speed = Math.hypot(p.vel.x, p.vel.z);
    cam.fov = FOV + this.fovKick + Math.min(0.04, Math.max(0, speed - 9) * 0.006);

    this.world.update(this.time);
    this.reactorLight.intensity = 1.6 + this.world.reactorGlow() * 0.5;
    this.drones.sync(game.drones, eye, this.time, dt);
    this.fx.syncBolts(game.bolts);
    this.fx.syncPickups(game.pickups, this.time);
    this.fx.update(dt);
    const w = game.weapon;
    this.gun.update(dt, this.time, w.heat, w.overheated, speed, p.onGround, this.lookDX, this.lookDY, p.dashTimer > 0);
    this.lookDX = 0;
    this.lookDY = 0;

    const ip = this.pipeline.imageProcessing;
    if (this.pipeline.chromaticAberrationEnabled) this.pipeline.chromaticAberration.aberrationAmount = this.hurtFx * 40 + sh * 30;
    ip.exposure = game.over ? Math.max(0.5, ip.exposure - dt * 0.3) : 1.3;

    this.scene.render();
  }

  /** Clears drones and effects for a new game. */
  reset(): void {
    this.drones.clear();
    this.fx.clear();
    this.shake = 0;
    this.hurtFx = 0;
    this.pipeline.imageProcessing.exposure = 1.3;
  }
}

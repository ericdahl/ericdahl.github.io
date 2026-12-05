import { Engine } from '@babylonjs/core/Engines/engine';
import '@babylonjs/core/Meshes/instancedMesh';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { VolumetricLightScatteringPostProcess } from '@babylonjs/core/PostProcesses/volumetricLightScatteringPostProcess';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { drawAmount } from '../sim/bow';
import type { Game, GameEvent } from '../sim/game';
import type { Vec3 } from '../sim/vec';
import { ArrowViews } from './arrows';
import { type Env, SUN_DIR, buildEnv } from './env';
import { buildForest } from './forest';
import { Effects } from './fx';
import { TargetViews } from './targets';
import { buildTerrain } from './terrain';
import { makeTextures } from './textures';
import { ViewModel } from './viewmodel';

export type Quality = 'high' | 'low';

const FOV = 1.02;
const SHADOW_HALF = 48;
const FOV_DRAWN = 0.8;

/** Draws the game: owns the Babylon engine, the scene and everything in it. */
export class Renderer {
  readonly engine: Engine;
  readonly scene: Scene;
  readonly camera: FreeCamera;
  readonly bow: ViewModel;
  private env: Env;
  private targets: TargetViews;
  private arrows: ArrowViews;
  private fx: Effects;
  private pipeline: DefaultRenderingPipeline;
  private time = 0;
  private zoom = 0;
  private kick = 0;
  private landDip = 0;
  private bob = 0;
  private lookDX = 0;
  private lookDY = 0;
  private transform = new Matrix();
  private shadows = false;

  constructor(canvas: HTMLCanvasElement, game: Game, quality: Quality) {
    this.engine = new Engine(canvas, quality === 'high', { stencil: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }, false);
    const s = new Scene(this.engine);
    this.scene = s;
    // Input is handled by Controls. Babylon's own pointer handling calls preventDefault
    // on pointerdown, which stops some browsers sending mouse button events: turn it off.
    s.detachControl();
    s.skipPointerMovePicking = true;
    s.setRenderingAutoClearDepthStencil(1, true, true, false);

    const cam = new FreeCamera('eye', new Vector3(0, 2, 0), s);
    cam.minZ = 0.02;
    cam.maxZ = 1200;
    cam.fov = FOV;
    cam.inputs.clear();
    this.camera = cam;

    const tex = makeTextures(s);
    this.env = buildEnv(s);
    const course = game.course;
    const terrain = buildTerrain(s, course);
    const forest = buildForest(s, course, tex, quality);
    this.targets = new TargetViews(s, course, tex);
    this.arrows = new ArrowViews(s);
    this.fx = new Effects(s, tex, course, quality);
    this.bow = new ViewModel(s, cam, tex);

    if (quality === 'high') {
      // One shadow map over the area around you, following as you move.
      const sun = this.env.sun;
      sun.autoUpdateExtends = false;
      sun.autoCalcShadowZBounds = false;
      sun.orthoLeft = -SHADOW_HALF;
      sun.orthoRight = SHADOW_HALF;
      sun.orthoBottom = -SHADOW_HALF;
      sun.orthoTop = SHADOW_HALF;
      sun.shadowMinZ = 1;
      sun.shadowMaxZ = 260;
      const sg = new ShadowGenerator(2048, sun);
      // Poisson sampling works everywhere; hardware PCF came out blank in some renderers.
      sg.usePoissonSampling = true;
      sg.bias = 0.0012;
      sg.normalBias = 0.02;
      for (const m of [...forest.casters, ...this.targets.casters]) sg.addShadowCaster(m);
      terrain.receiveShadows = true;
      for (const m of forest.meshes) m.receiveShadows = true;
      this.shadows = true;
    }

    const p = new DefaultRenderingPipeline('post', quality === 'high', s, [cam]);
    p.fxaaEnabled = true;
    p.imageProcessingEnabled = true;
    const ip = p.imageProcessing;
    ip.toneMappingEnabled = true;
    ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = 1.35;
    ip.contrast = 1.15;
    ip.vignetteEnabled = true;
    ip.vignetteWeight = 1.8;
    ip.vignetteStretch = 0.3;
    ip.vignetteColor = new Color4(0.12, 0.06, 0, 0);
    ip.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
    if (quality === 'high') {
      p.bloomEnabled = true;
      p.bloomThreshold = 0.82;
      p.bloomWeight = 0.3;
      p.bloomKernel = 48;
      p.bloomScale = 0.5;
      const rays = new VolumetricLightScatteringPostProcess('rays', 0.5, cam, this.env.sunDisc, 60, undefined, this.engine, false, s);
      rays.exposure = 0.18;
      rays.decay = 0.965;
      rays.weight = 0.6;
      rays.density = 0.9;
      rays.excludedMeshes = [...this.bow.meshes];
    }
    this.pipeline = p;
    this.setQuality(quality);
  }

  setQuality(q: Quality): void {
    const dpr = window.devicePixelRatio || 1;
    this.engine.setHardwareScalingLevel(q === 'high' ? 1 / Math.min(dpr, 1.5) : Math.max(1, 1.25 / dpr));
  }

  noteLook(dx: number, dy: number): void {
    this.lookDX += dx;
    this.lookDY += dy;
  }

  handle(events: readonly GameEvent[], game: Game): void {
    for (const e of events) {
      switch (e.type) {
        case 'stationActive':
          this.targets.activate(e.station, e.station === 0);
          break;
        case 'stationClear':
          this.targets.cleared(e.station, this.time);
          break;
        case 'release':
          this.kick = 1;
          break;
        case 'arrowHit':
          this.fx.impact(e.surface, e.point, e.dir, e.ring);
          if (e.targetId !== null && (e.points > 0 || e.surface === 'bell')) this.targets.hit(e.targetId, e.ring);
          break;
        case 'move':
          if (e.what === 'land') this.landDip = 0.07;
          break;
        default:
          break;
      }
    }
    void game;
  }

  /** Where a world point lands on screen, in CSS pixels, or null if it's behind you. */
  project(p: Vec3): { x: number; y: number } | null {
    const cam = this.camera;
    this.transform.copyFrom(cam.getViewMatrix()).multiplyToRef(cam.getProjectionMatrix(), this.transform);
    const v = Vector3.TransformCoordinates(new Vector3(p.x, p.y, p.z), this.transform);
    const view = Vector3.TransformCoordinates(new Vector3(p.x, p.y, p.z), cam.getViewMatrix());
    if (view.z <= 0.05) return null;
    const c = this.engine.getRenderingCanvas()!;
    return { x: (v.x * 0.5 + 0.5) * c.clientWidth, y: (0.5 - v.y * 0.5) * c.clientHeight };
  }

  /** Positions the camera at `eye` and draws a frame. */
  render(game: Game, eye: Vec3, dt: number): void {
    this.time += dt;
    const p = game.player;
    const cam = this.camera;
    const aim = game.aim();
    const drawn = game.bow.state === 'drawing' ? drawAmount(game.bow) : 0;
    this.zoom += (drawn - this.zoom) * Math.min(1, dt * 6);
    this.kick = Math.max(0, this.kick - dt * 6);
    this.landDip = Math.max(0, this.landDip - dt * 0.35);
    const speed = Math.hypot(p.vel.x, p.vel.z);
    if (p.onGround) this.bob += dt * speed * 1.75;
    const bobAmt = Math.min(1, speed / 6) * (1 - this.zoom * 0.7);
    cam.position.set(eye.x, eye.y - this.landDip + Math.abs(Math.sin(this.bob)) * 0.035 * bobAmt, eye.z);
    cam.rotation.set(aim.pitch - this.kick * 0.006, aim.yaw, Math.sin(this.bob) * 0.006 * bobAmt);
    cam.fov = FOV + (FOV_DRAWN - FOV) * this.zoom;

    this.env.follow(cam.position);
    if (this.shadows) {
      // Centre the shadow map a little ahead of you, snapped so it doesn't shimmer.
      const cx = Math.round((eye.x + Math.sin(aim.yaw) * 22) / 2) * 2;
      const cz = Math.round((eye.z + Math.cos(aim.yaw) * 22) / 2) * 2;
      this.env.sun.position.set(cx + SUN_DIR.x * 130, eye.y + SUN_DIR.y * 130, cz + SUN_DIR.z * 130);
    }
    this.targets.update(game.time, dt, game.station, this.time);
    this.arrows.sync(game.arrows, dt);
    this.arrows.syncStuck(game.stuck, (id) => this.targets.bodyOf(id));
    this.fx.update(dt, this.time, cam.position, p.pos, game.station, game.over);
    this.bow.update(game.bow, dt, this.time, speed, this.lookDX, this.lookDY);
    this.lookDX = 0;
    this.lookDY = 0;
    const ip = this.pipeline.imageProcessing;
    ip.vignetteWeight = 1.8 + this.zoom * 1.2;
    this.scene.render();
  }

  /** Clears arrows and puts targets down, for a new game on the same course. */
  reset(game: Game): void {
    this.arrows.clear();
    this.targets.reset(game.course);
    this.fx.reset();
    this.zoom = 0;
  }
}

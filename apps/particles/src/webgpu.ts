// WebGPU renderer: particles live in a storage buffer and are moved by a compute shader each
// frame, drawn as instanced quads into a half-float trail buffer, then tone-mapped to the screen.
// In stir mode the camera image is shrunk to a luminance texture and a second compute shader
// measures optical flow on it, which the particle shader samples as a force field.

import { PARTICLE, SIM_BYTES } from './layout';
import type { CountChooser, FrameInput, Renderer } from './renderer';
import { COMPUTE, DRAW, FADE, lumaShader, MOTION, PRESENT } from './shaders/wgsl';

const ACCUM_FORMAT: GPUTextureFormat = 'rgba16float';
const LUMA_W = 128;

export async function createWebGPU(canvas: HTMLCanvasElement, chooseCount: CountChooser): Promise<WebGPURenderer> {
  const gpu = navigator.gpu;
  if (!gpu) throw new Error('WebGPU is not available in this browser');
  const adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('No WebGPU adapter');
  const info = adapter.info as (GPUAdapterInfo & { isFallbackAdapter?: boolean }) | undefined;
  const fallback = info?.isFallbackAdapter ?? (adapter as GPUAdapter & { isFallbackAdapter?: boolean }).isFallbackAdapter ?? false;
  const software = fallback || /swiftshader|llvmpipe|software|microsoft basic/i.test(`${info?.vendor} ${info?.architecture} ${info?.description} ${info?.device}`);
  const device = await adapter.requestDevice();
  const maxBytes = Math.min(device.limits.maxStorageBufferBindingSize, device.limits.maxBufferSize);
  const coarsePointer = matchMedia('(pointer: coarse)').matches;
  const count = Math.min(chooseCount({ renderer: 'webgpu', coarsePointer, software, maxParticles: Math.floor(maxBytes / PARTICLE.bytes) }), Math.floor(maxBytes / PARTICLE.bytes));
  const context = canvas.getContext('webgpu');
  if (!context) {
    device.destroy();
    throw new Error('Could not get a WebGPU canvas context');
  }
  // Build everything inside error scopes: if a shader or pipeline is rejected, fall back to WebGL2.
  device.pushErrorScope('internal');
  device.pushErrorScope('validation');
  let r: WebGPURenderer;
  try {
    r = new WebGPURenderer(device, context, count);
  } catch (e) {
    device.destroy();
    throw e;
  }
  const errors = [await device.popErrorScope(), await device.popErrorScope()].filter((e) => e);
  if (errors.length) {
    r.destroy();
    throw new Error(errors.map((e) => e!.message).join('; '));
  }
  return r;
}

export class WebGPURenderer implements Renderer {
  readonly kind = 'webgpu';
  readonly capacity: number;
  onLost: ((reason: string) => void) | null = null;

  private readonly format: GPUTextureFormat;
  private readonly simBuf: GPUBuffer;
  private readonly partBuf: GPUBuffer;
  private readonly sampler: GPUSampler;
  private readonly dummyMotion: GPUTexture;
  private readonly dummyLuma: GPUTexture;
  private readonly computePipe: GPUComputePipeline;
  private readonly drawPipe: GPURenderPipeline;
  private readonly fadePipe: GPURenderPipeline;
  private readonly presentPipe: GPURenderPipeline;
  private readonly motionPipe: GPUComputePipeline;
  private readonly lumaExternalPipe: GPURenderPipeline;
  private readonly lumaCopyPipe: GPURenderPipeline;
  private readonly drawBG: GPUBindGroup;
  private accum: GPUTexture | null = null;
  private accumFresh = true;
  private luma: GPUTexture[] = [];
  private motion: GPUTexture[] = [];
  private videoCopy: GPUTexture | null = null;
  private camIdx = 0;
  private camPrimed = false;
  private useExternal = true;
  private destroyed = false;

  constructor(
    private readonly device: GPUDevice,
    private readonly context: GPUCanvasContext,
    capacity: number,
  ) {
    this.capacity = capacity;
    this.format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device, format: this.format, alphaMode: 'opaque' });

    device.lost.then((info) => {
      if (!this.destroyed) this.onLost?.(info.message || String(info.reason));
    });
    device.addEventListener('uncapturederror', (e) => console.error('WebGPU:', (e as GPUUncapturedErrorEvent).error.message));

    this.simBuf = device.createBuffer({ size: SIM_BYTES, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    // Zeroed particles have life 0, so the first compute pass spawns them all.
    this.partBuf = device.createBuffer({ size: capacity * PARTICLE.bytes, usage: GPUBufferUsage.STORAGE });
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
    this.dummyMotion = device.createTexture({ size: [1, 1], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING });
    this.dummyLuma = device.createTexture({ size: [1, 1], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING });

    const mod = (code: string) => device.createShaderModule({ code });
    const computeMod = mod(COMPUTE);
    const drawMod = mod(DRAW);
    const fadeMod = mod(FADE);
    const presentMod = mod(PRESENT);
    const add: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one', operation: 'add' };
    const scale: GPUBlendComponent = { srcFactor: 'zero', dstFactor: 'constant', operation: 'add' };

    this.computePipe = device.createComputePipeline({ layout: 'auto', compute: { module: computeMod, entryPoint: 'simulate' } });
    this.drawPipe = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: drawMod, entryPoint: 'vsParticle' },
      fragment: { module: drawMod, entryPoint: 'fsParticle', targets: [{ format: ACCUM_FORMAT, blend: { color: add, alpha: add } }] },
      primitive: { topology: 'triangle-strip' },
    });
    this.fadePipe = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: fadeMod, entryPoint: 'vsFull' },
      fragment: { module: fadeMod, entryPoint: 'fsFade', targets: [{ format: ACCUM_FORMAT, blend: { color: scale, alpha: scale } }] },
    });
    this.presentPipe = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: presentMod, entryPoint: 'vsFull' },
      fragment: { module: presentMod, entryPoint: 'fsPresent', targets: [{ format: this.format }] },
    });
    this.motionPipe = device.createComputePipeline({ layout: 'auto', compute: { module: mod(MOTION), entryPoint: 'motion' } });
    const lumaPipe = (external: boolean) => {
      const m = mod(lumaShader(external));
      return device.createRenderPipeline({
        layout: 'auto',
        vertex: { module: m, entryPoint: 'vsFull' },
        fragment: { module: m, entryPoint: 'fsLuma', targets: [{ format: 'rgba8unorm' }] },
      });
    };
    this.lumaExternalPipe = lumaPipe(true);
    this.lumaCopyPipe = lumaPipe(false);

    this.drawBG = device.createBindGroup({
      layout: this.drawPipe.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.simBuf } },
        { binding: 1, resource: { buffer: this.partBuf } },
      ],
    });
  }

  resize(w: number, h: number): void {
    if (this.accum && this.accum.width === w && this.accum.height === h) return;
    this.accum?.destroy();
    this.accum = this.device.createTexture({ size: [w, h], format: ACCUM_FORMAT, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    this.accumFresh = true;
  }

  render(f: FrameInput): void {
    if (this.destroyed || !this.accum) return;
    const { device } = this;
    device.queue.writeBuffer(this.simBuf, 0, f.sim.buffer, f.sim.byteOffset, f.sim.byteLength);
    const enc = device.createCommandEncoder();

    let motionTex = this.dummyMotion;
    let lumaTex = this.dummyLuma;
    const cam = f.camera;
    if (cam && cam.video.readyState >= 2 && cam.video.videoWidth > 0) {
      this.ensureCameraTextures(cam.video.videoWidth / cam.video.videoHeight);
      if (cam.fresh) this.cameraPasses(enc, cam.video);
      motionTex = this.motion[this.camIdx];
      lumaTex = this.luma[this.camIdx];
    } else if (!cam) {
      this.camPrimed = false;
    }

    const n = Math.min(f.simCount, this.capacity);
    const cpass = enc.beginComputePass();
    cpass.setPipeline(this.computePipe);
    cpass.setBindGroup(
      0,
      device.createBindGroup({
        layout: this.computePipe.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.simBuf } },
          { binding: 1, resource: { buffer: this.partBuf } },
          { binding: 2, resource: motionTex.createView() },
          { binding: 3, resource: this.sampler },
        ],
      }),
    );
    cpass.dispatchWorkgroups(Math.ceil(n / 256));
    cpass.end();

    const rpass = enc.beginRenderPass({
      colorAttachments: [{ view: this.accum.createView(), loadOp: this.accumFresh ? 'clear' : 'load', clearValue: [0, 0, 0, 0], storeOp: 'store' }],
    });
    this.accumFresh = false;
    rpass.setPipeline(this.fadePipe);
    rpass.setBlendConstant([f.keep, f.keep, f.keep, f.keep]);
    rpass.draw(3);
    rpass.setPipeline(this.drawPipe);
    rpass.setBindGroup(0, this.drawBG);
    rpass.draw(4, n);
    rpass.end();

    const ppass = enc.beginRenderPass({
      colorAttachments: [{ view: this.context.getCurrentTexture().createView(), loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }],
    });
    ppass.setPipeline(this.presentPipe);
    ppass.setBindGroup(
      0,
      device.createBindGroup({
        layout: this.presentPipe.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.simBuf } },
          { binding: 1, resource: this.accum.createView() },
          { binding: 2, resource: lumaTex.createView() },
          { binding: 3, resource: this.sampler },
        ],
      }),
    );
    ppass.draw(3);
    ppass.end();
    device.queue.submit([enc.finish()]);
  }

  private ensureCameraTextures(aspect: number): void {
    const h = Math.max(32, Math.min(256, Math.round(LUMA_W / (aspect || 4 / 3))));
    if (this.luma.length && this.luma[0].height === h) return;
    for (const t of [...this.luma, ...this.motion]) t.destroy();
    const mk = (format: GPUTextureFormat, usage: number) => this.device.createTexture({ size: [LUMA_W, h], format, usage });
    const lumaUsage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
    const motionUsage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST;
    this.luma = [mk('rgba8unorm', lumaUsage), mk('rgba8unorm', lumaUsage)];
    this.motion = [mk('rgba16float', motionUsage), mk('rgba16float', motionUsage)];
    this.camIdx = 0;
    this.camPrimed = false;
  }

  /** Shrink the new camera frame to luminance, then measure motion against the previous one. */
  private cameraPasses(enc: GPUCommandEncoder, video: HTMLVideoElement): void {
    const { device } = this;
    let source: GPUBindingResource;
    let pipe: GPURenderPipeline;
    if (this.useExternal) {
      try {
        source = device.importExternalTexture({ source: video });
        pipe = this.lumaExternalPipe;
      } catch {
        this.useExternal = false; // some browsers can't import video frames; copy them instead
        return;
      }
    } else {
      const w = video.videoWidth;
      const h = video.videoHeight;
      if (!this.videoCopy || this.videoCopy.width !== w || this.videoCopy.height !== h) {
        this.videoCopy?.destroy();
        this.videoCopy = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
      }
      try {
        device.queue.copyExternalImageToTexture({ source: video }, { texture: this.videoCopy }, [w, h]);
      } catch {
        return;
      }
      source = this.videoCopy.createView();
      pipe = this.lumaCopyPipe;
    }
    const next = 1 - this.camIdx;
    const lpass = enc.beginRenderPass({ colorAttachments: [{ view: this.luma[next].createView(), loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }] });
    lpass.setPipeline(pipe);
    lpass.setBindGroup(0, device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: source }, { binding: 1, resource: this.sampler }] }));
    lpass.draw(3);
    lpass.end();
    if (this.camPrimed) {
      const mpass = enc.beginComputePass();
      mpass.setPipeline(this.motionPipe);
      mpass.setBindGroup(
        0,
        device.createBindGroup({
          layout: this.motionPipe.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: this.luma[next].createView() },
            { binding: 1, resource: this.luma[this.camIdx].createView() },
            { binding: 2, resource: this.motion[this.camIdx].createView() },
            { binding: 3, resource: this.motion[next].createView() },
          ],
        }),
      );
      mpass.dispatchWorkgroups(Math.ceil(LUMA_W / 8), Math.ceil(this.luma[next].height / 8));
      mpass.end();
    } else {
      // First frame of a new camera session: no motion yet, and none left over from the last one.
      const h = this.motion[next].height;
      device.queue.writeTexture({ texture: this.motion[next] }, new Uint8Array(LUMA_W * 8 * h), { bytesPerRow: LUMA_W * 8 }, [LUMA_W, h]);
    }
    this.camIdx = next;
    this.camPrimed = true;
  }

  async readMotion(): Promise<number> {
    const tex = this.motion[this.camIdx];
    if (!tex || this.destroyed) return 0;
    const bytesPerRow = tex.width * 8; // rgba16float
    const buf = this.device.createBuffer({ size: bytesPerRow * tex.height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder();
    enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow }, [tex.width, tex.height]);
    this.device.queue.submit([enc.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const half = new Uint16Array(buf.getMappedRange().slice(0));
    buf.destroy();
    let sum = 0;
    const n = tex.width * tex.height;
    for (let i = 0; i < n; i++) sum += Math.hypot(f16(half[i * 4]), f16(half[i * 4 + 1]));
    return sum / n;
  }

  simulateLoss(): void {
    this.device.destroy();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    try {
      this.context.unconfigure();
    } catch {
      // already gone
    }
    this.device.destroy();
  }
}

function f16(h: number): number {
  const s = h & 0x8000 ? -1 : 1;
  const e = (h >> 10) & 0x1f;
  const m = h & 0x3ff;
  if (e === 0) return s * m * 2 ** -24;
  if (e === 31) return m ? NaN : s * Infinity;
  return s * (1 + m / 1024) * 2 ** (e - 15);
}

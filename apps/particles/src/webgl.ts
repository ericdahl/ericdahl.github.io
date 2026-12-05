// WebGL2 fallback: the same simulation run with transform feedback. Each frame a vertex shader
// reads every particle from one buffer and writes its next state into the other (rasterising
// nothing); the buffers then swap and the fresh one is drawn as instanced quads.

import { PARTICLE, SIM_BYTES } from './layout';
import type { CountChooser, FrameInput, Renderer } from './renderer';
import { DRAW_FS, DRAW_VS, FADE_FS, FULL_VS, LUMA_FS, MOTION_FS, PRESENT_FS, UPDATE_FS, UPDATE_VS } from './shaders/glsl';

const LUMA_W = 128;
const MOTION_DEADZONE = 1.5 / 255 / 6;

export function createWebGL(canvas: HTMLCanvasElement, chooseCount: CountChooser): WebGLRenderer {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL2 is not available');
  if (gl.isContextLost()) throw new Error('The WebGL2 context is lost');
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const software = /swiftshader|llvmpipe|software|basic render/i.test(name);
  const coarsePointer = matchMedia('(pointer: coarse)').matches;
  const count = Math.min(chooseCount({ renderer: 'webgl', coarsePointer, software, maxParticles: 1 << 20 }), 1 << 20);
  return new WebGLRenderer(canvas, gl, count);
}

export class WebGLRenderer implements Renderer {
  readonly kind = 'webgl';
  readonly capacity: number;
  onLost: ((reason: string) => void) | null = null;

  private readonly update: WebGLProgram;
  private readonly draw: WebGLProgram;
  private readonly fade: WebGLProgram;
  private readonly present: WebGLProgram;
  private readonly lumaProg: WebGLProgram;
  private readonly motionProg: WebGLProgram;
  private readonly ubo: WebGLBuffer;
  private readonly buffers: WebGLBuffer[];
  private readonly updateVAO: WebGLVertexArrayObject[];
  private readonly drawVAO: WebGLVertexArrayObject[];
  private readonly tf: WebGLTransformFeedback[];
  private readonly emptyVAO: WebGLVertexArrayObject;
  private readonly floatAccum: boolean;
  private readonly dummyMotion: WebGLTexture;
  private readonly dummyLuma: WebGLTexture;
  private readonly cameraOK: boolean;
  private cur = 0;
  private accumTex: WebGLTexture | null = null;
  private accumFBO: WebGLFramebuffer | null = null;
  private accumFresh = true;
  private w = 1;
  private h = 1;
  private videoTex: WebGLTexture | null = null;
  private luma: { tex: WebGLTexture; fbo: WebGLFramebuffer }[] = [];
  private motion: { tex: WebGLTexture; fbo: WebGLFramebuffer }[] = [];
  private lumaH = 0;
  private camIdx = 0;
  private camPrimed = false;
  private destroyed = false;
  private readonly onContextLost = (e: Event) => {
    e.preventDefault();
    if (!this.destroyed) this.onLost?.('WebGL context lost');
  };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly gl: WebGL2RenderingContext,
    capacity: number,
  ) {
    this.capacity = capacity;
    canvas.addEventListener('webglcontextlost', this.onContextLost);

    this.update = program(gl, UPDATE_VS, UPDATE_FS, ['o_pv', 'o_meta']);
    this.draw = program(gl, DRAW_VS, DRAW_FS);
    this.fade = program(gl, FULL_VS, FADE_FS);
    this.present = program(gl, FULL_VS, PRESENT_FS);
    this.lumaProg = program(gl, FULL_VS, LUMA_FS);
    this.motionProg = program(gl, FULL_VS, MOTION_FS);
    for (const p of [this.update, this.draw, this.present]) {
      const idx = gl.getUniformBlockIndex(p, 'Sim');
      if (idx !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, idx, 0);
    }
    this.ubo = gl.createBuffer()!;
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo);
    gl.bufferData(gl.UNIFORM_BUFFER, SIM_BYTES, gl.DYNAMIC_DRAW);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.ubo);

    // Zeroed particles have life 0, so the first update spawns them all.
    this.buffers = [0, 1].map(() => {
      const b = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, capacity * PARTICLE.bytes, gl.DYNAMIC_COPY);
      return b;
    });
    const vao = (buf: WebGLBuffer, divisor: number) => {
      const v = gl.createVertexArray()!;
      gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      for (const loc of [0, 1]) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, PARTICLE.bytes, loc * 16);
        gl.vertexAttribDivisor(loc, divisor);
      }
      gl.bindVertexArray(null);
      return v;
    };
    this.updateVAO = this.buffers.map((b) => vao(b, 0));
    this.drawVAO = this.buffers.map((b) => vao(b, 1));
    this.tf = this.buffers.map((b) => {
      const t = gl.createTransformFeedback()!;
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, t);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, b);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      return t;
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    this.emptyVAO = gl.createVertexArray()!;

    this.floatAccum = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')) && this.canRenderHalfFloat();
    this.cameraOK = gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) > 0;
    this.dummyMotion = texture(gl, 1, 1, new Uint8Array([128, 128, 0, 255]));
    this.dummyLuma = texture(gl, 1, 1, new Uint8Array([0, 0, 0, 255]));

    gl.useProgram(this.update);
    gl.uniform1i(gl.getUniformLocation(this.update, 'u_motion'), 0);
    gl.uniform1f(gl.getUniformLocation(this.update, 'u_motionDeadzone'), MOTION_DEADZONE);
    gl.useProgram(this.present);
    gl.uniform1i(gl.getUniformLocation(this.present, 'u_accum'), 0);
    gl.uniform1i(gl.getUniformLocation(this.present, 'u_luma'), 1);
    gl.useProgram(this.fade);
    gl.uniform1f(gl.getUniformLocation(this.fade, 'u_floor'), this.floatAccum ? 0 : 1.5 / 255);
    gl.useProgram(this.motionProg);
    gl.uniform1i(gl.getUniformLocation(this.motionProg, 'u_cur'), 0);
    gl.uniform1i(gl.getUniformLocation(this.motionProg, 'u_prev'), 1);
    gl.uniform1i(gl.getUniformLocation(this.motionProg, 'u_motionPrev'), 2);
    gl.useProgram(this.lumaProg);
    gl.uniform1i(gl.getUniformLocation(this.lumaProg, 'u_video'), 0);
  }

  private canRenderHalfFloat(): boolean {
    const { gl } = this;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 4, 4, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(f);
    gl.deleteTexture(t);
    return ok;
  }

  resize(w: number, h: number): void {
    const { gl } = this;
    if (this.accumTex && this.w === w && this.h === h) return;
    this.w = w;
    this.h = h;
    if (this.accumTex) gl.deleteTexture(this.accumTex);
    if (this.accumFBO) gl.deleteFramebuffer(this.accumFBO);
    this.accumTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.accumTex);
    if (this.floatAccum) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    setFilter(gl, gl.NEAREST);
    this.accumFBO = fbo(gl, this.accumTex);
    this.accumFresh = true;
  }

  render(f: FrameInput): void {
    const { gl } = this;
    if (this.destroyed || gl.isContextLost() || !this.accumFBO) return;
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, f.sim);

    let motionTex = this.dummyMotion;
    let lumaTex = this.dummyLuma;
    const cam = f.camera;
    if (cam && this.cameraOK && cam.video.readyState >= 2 && cam.video.videoWidth > 0) {
      this.ensureCameraTextures(cam.video.videoWidth / cam.video.videoHeight);
      if (cam.fresh) this.cameraPasses(cam.video);
      motionTex = this.motion[this.camIdx].tex;
      lumaTex = this.luma[this.camIdx].tex;
    } else if (!cam) {
      this.camPrimed = false;
    }

    // Simulate: buffers[cur] → buffers[1 - cur]
    const n = Math.min(f.simCount, this.capacity);
    const next = 1 - this.cur;
    gl.useProgram(this.update);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, motionTex);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.bindVertexArray(this.updateVAO[this.cur]);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.tf[next]);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, n);
    gl.endTransformFeedback();
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    gl.disable(gl.RASTERIZER_DISCARD);
    this.cur = next;

    // Fade the trails, then add the particles
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.accumFBO);
    gl.viewport(0, 0, this.w, this.h);
    if (this.accumFresh) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      this.accumFresh = false;
    }
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); // dst * keep - floor
    gl.blendFunc(gl.ONE, gl.CONSTANT_COLOR);
    gl.blendColor(f.keep, f.keep, f.keep, f.keep);
    gl.useProgram(this.fade);
    gl.bindVertexArray(this.emptyVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.draw);
    gl.bindVertexArray(this.drawVAO[this.cur]);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.disable(gl.BLEND);

    // Tone-map to the screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.present);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.accumTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, lumaTex);
    gl.bindVertexArray(this.emptyVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
  }

  private ensureCameraTextures(aspect: number): void {
    const { gl } = this;
    const h = Math.max(32, Math.min(256, Math.round(LUMA_W / (aspect || 4 / 3))));
    if (this.lumaH === h) return;
    for (const t of [...this.luma, ...this.motion]) {
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    }
    const target = (fill: number) => {
      const tex = texture(gl, LUMA_W, h, new Uint8Array(LUMA_W * h * 4).fill(fill));
      return { tex, fbo: fbo(gl, tex) };
    };
    this.luma = [target(0), target(0)];
    this.motion = [target(128), target(128)];
    if (!this.videoTex) this.videoTex = texture(gl, 1, 1, new Uint8Array(4));
    this.lumaH = h;
    this.camIdx = 0;
    this.camPrimed = false;
  }

  private cameraPasses(video: HTMLVideoElement): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.videoTex);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    } catch {
      return;
    }
    const next = 1 - this.camIdx;
    gl.viewport(0, 0, LUMA_W, this.lumaH);
    gl.bindVertexArray(this.emptyVAO);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.luma[next].fbo);
    gl.useProgram(this.lumaProg);
    gl.uniform2f(gl.getUniformLocation(this.lumaProg, 'u_size'), LUMA_W, this.lumaH);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.camPrimed) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.motion[next].fbo);
      gl.useProgram(this.motionProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.luma[next].tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.luma[this.camIdx].tex);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.motion[this.camIdx].tex);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE0);
    } else {
      // First frame of a new camera session: no motion yet, and none left over from the last one.
      gl.bindTexture(gl.TEXTURE_2D, this.motion[next].tex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LUMA_W, this.lumaH, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(LUMA_W * this.lumaH * 4).fill(128));
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.camIdx = next;
    this.camPrimed = true;
  }

  async readMotion(): Promise<number> {
    const { gl } = this;
    const t = this.motion[this.camIdx];
    if (!t || this.destroyed) return 0;
    const px = new Uint8Array(LUMA_W * this.lumaH * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.readPixels(0, 0, LUMA_W, this.lumaH, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const dec = (b: number) => {
      const m = (b / 255 - 0.5) / 6;
      return Math.sign(m) * Math.max(Math.abs(m) - MOTION_DEADZONE, 0);
    };
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += Math.hypot(dec(px[i]), dec(px[i + 1]));
    return sum / (LUMA_W * this.lumaH);
  }

  simulateLoss(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.gl.getExtension('WEBGL_lose_context')?.loseContext(); // free GPU memory now
  }
}

function shader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`Shader: ${gl.getShaderInfoLog(s)}`);
  return s;
}

function program(gl: WebGL2RenderingContext, vs: string, fs: string, varyings?: string[]): WebGLProgram {
  const p = gl.createProgram()!;
  gl.attachShader(p, shader(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, shader(gl, gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'a_pv');
  gl.bindAttribLocation(p, 1, 'a_meta');
  if (varyings) gl.transformFeedbackVaryings(p, varyings, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Program: ${gl.getProgramInfoLog(p)}`);
  return p;
}

function setFilter(gl: WebGL2RenderingContext, filter: number): void {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

function texture(gl: WebGL2RenderingContext, w: number, h: number, data: Uint8Array): WebGLTexture {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  setFilter(gl, gl.LINEAR);
  return t;
}

function fbo(gl: WebGL2RenderingContext, tex: WebGLTexture): WebGLFramebuffer {
  const f = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return f;
}

// WebGL2 renderer. Each frame:
//   1. the camera frame is uploaded and drawn into `src` (cropped to the canvas shape,
//      mirrored for the front camera);
//   2. effects that look back in time get `src` copied into the next layer of a ring of
//      past frames (a 2D texture array, smaller than the canvas);
//   3. the effect's shader draws to the canvas, or for feedback effects into one of two
//      ping-pong textures that is then copied to the canvas.
import type { Effect } from './effects';
import { buildAtlas } from './glyphs';
import { coverCrop } from './quality';
import { historySize, newRing, ringPush, type Ring } from './ring';
import { CAPTURE, PLAIN, PRELUDE, VERT } from './shaders';

export const HISTORY_DEPTH = 48;
const HISTORY_SIDE = 480;

interface Target {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}

interface Prog {
  prog: WebGLProgram;
  locs: Map<string, WebGLUniformLocation | null>;
}

export interface Frame {
  effect: Effect;
  params: [number, number];
  time: number;
  mirror: boolean;
}

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  /** Shader compile/link failures and GL errors, for the e2e tests and the console. */
  readonly errors: string[] = [];
  w = 0;
  h = 0;
  private vao: WebGLVertexArrayObject;
  private videoTex: WebGLTexture;
  private videoW = 0;
  private videoH = 0;
  private src: Target | null = null;
  private fb: [Target, Target] | null = null;
  private fbOut = 0;
  private fbFresh = true;
  private hist: { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number } | null = null;
  private ring: Ring = newRing(HISTORY_DEPTH);
  private glyphTex: WebGLTexture | null = null;
  private glyphCount = 1;
  private dummy2D: WebGLTexture;
  private dummyArray: WebGLTexture;
  private progs = new Map<string, Prog | null>();
  private capture: Prog;
  private plain: Prog;
  private thumb: { src: Target; out: Target } | null = null;
  private pbo: WebGLBuffer | null = null;
  private pending: { fence: WebGLSync; tag: number; size: number } | null = null;

  static create(canvas: HTMLCanvasElement): Renderer | null {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'default',
    });
    if (!gl) return null;
    return new Renderer(gl);
  }

  private constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.vao = gl.createVertexArray()!;
    this.videoTex = this.texture();
    this.dummy2D = this.texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    this.dummyArray = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.dummyArray);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    this.capture = this.link('capture', VERT, CAPTURE)!;
    this.plain = this.link('plain', VERT, PRELUDE + PLAIN)!;
  }

  get hasVideo(): boolean {
    return this.videoW > 0;
  }

  /** Upload the current camera frame. False if the video has no frame yet. */
  uploadVideo(video: HTMLVideoElement): boolean {
    if (video.readyState < 2 || !video.videoWidth) return false;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.videoTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    this.videoW = video.videoWidth;
    this.videoH = video.videoHeight;
    return true;
  }

  /** Set the canvas backing size; buffers that depend on it are rebuilt. */
  resize(w: number, h: number): void {
    if (w === this.w && h === this.h) return;
    const canvas = this.gl.canvas as HTMLCanvasElement;
    canvas.width = w;
    canvas.height = h;
    this.w = w;
    this.h = h;
    this.free(this.src);
    this.src = this.target(w, h);
    if (this.fb) {
      this.fb.forEach((t) => this.free(t));
      this.fb = null;
    }
    this.dropHistory();
  }

  /** Forget the past: the next history or feedback effect starts from the live frame. */
  resetTime(): void {
    this.ring = newRing(HISTORY_DEPTH);
    this.fbFresh = true;
  }

  /** Compile an effect now rather than on first use. Returns false if it failed. */
  prepare(effect: Effect): boolean {
    return this.program(effect) !== this.plain;
  }

  render(f: Frame): void {
    if (!this.hasVideo || !this.src) return;
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    this.drawCapture(this.src, f.mirror);

    if (f.effect.history) {
      this.ensureHistory();
      const hist = this.hist!;
      this.ring = ringPush(this.ring);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.src.fbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, hist.fbo);
      gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, hist.tex, 0, this.ring.head);
      gl.blitFramebuffer(0, 0, this.src.w, this.src.h, 0, 0, hist.w, hist.h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    } else if (this.ring.filled) {
      this.ring = newRing(HISTORY_DEPTH);
    }

    const prog = this.program(f.effect);
    if (f.effect.feedback) {
      if (!this.fb) this.fb = [this.target(this.w, this.h), this.target(this.w, this.h)];
      const out = this.fb[this.fbOut];
      const prev = this.fbFresh ? this.src.tex : this.fb[1 - this.fbOut].tex;
      this.draw(prog, f, out, this.src.tex, prev, this.ring.filled);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, out.fbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      this.fbOut = 1 - this.fbOut;
      this.fbFresh = false;
    } else {
      this.fbFresh = true;
      this.draw(prog, f, null, this.src.tex, this.src.tex, this.ring.filled);
    }
  }

  /** Draw an effect on the current camera frame into a small square and start reading
   *  it back without stalling the GPU; collect the pixels later with takeThumb. History
   *  and feedback effects get the live frame as their past. False if one is in flight. */
  requestThumb(f: Frame, size: number, tag: number): boolean {
    const gl = this.gl;
    if (this.pending || !this.hasVideo) return false;
    if (!this.thumb || this.thumb.src.w !== size) {
      if (this.thumb) {
        this.free(this.thumb.src);
        this.free(this.thumb.out);
      }
      this.thumb = { src: this.target(size, size), out: this.target(size, size) };
      if (this.pbo) gl.deleteBuffer(this.pbo);
      this.pbo = gl.createBuffer()!;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, size * size * 4, gl.STREAM_READ);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    }
    const { src, out } = this.thumb;
    gl.bindVertexArray(this.vao);
    this.drawCapture(src, f.mirror);
    this.draw(this.program(f.effect), f, out, src.tex, src.tex, 0);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, out.fbo);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
    gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return false;
    gl.flush();
    this.pending = { fence, tag, size };
    return true;
  }

  /** The thumbnail requested earlier, once the GPU has finished it: RGBA rows bottom-up. */
  takeThumb(): { tag: number; size: number; pixels: Uint8Array } | null {
    const gl = this.gl;
    const p = this.pending;
    if (!p || !this.pbo) return null;
    if (gl.getSyncParameter(p.fence, gl.SYNC_STATUS) !== gl.SIGNALED) return null;
    gl.deleteSync(p.fence);
    this.pending = null;
    const pixels = new Uint8Array(p.size * p.size * 4);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    return { tag: p.tag, size: p.size, pixels };
  }

  /** The canvas as it was just drawn (call in the same task as render). */
  readImage(): ImageData {
    const gl = this.gl;
    const { w, h } = this;
    const px = new Uint8Array(w * h * 4);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const img = new ImageData(w, h);
    const row = w * 4;
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    return img;
  }

  /** Record any pending GL error (a sync stall, so only for tests). */
  checkError(label: string): void {
    const e = this.gl.getError();
    if (e !== this.gl.NO_ERROR && !this.gl.isContextLost()) this.errors.push(`${label}: GL error 0x${e.toString(16)}`);
  }

  // ---- internals -----------------------------------------------------------------

  private drawCapture(t: Target, mirror: boolean): void {
    const gl = this.gl;
    const crop = coverCrop(this.videoW, this.videoH, t.w, t.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.viewport(0, 0, t.w, t.h);
    gl.useProgram(this.capture.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.videoTex);
    gl.uniform4f(this.loc(this.capture, 'uCrop'), crop.sx, crop.sy, crop.ox, crop.oy);
    gl.uniform1f(this.loc(this.capture, 'uMirror'), mirror ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private draw(p: Prog, f: Frame, out: Target | null, srcTex: WebGLTexture, prevTex: WebGLTexture, filled: number): void {
    const gl = this.gl;
    const w = out ? out.w : this.w;
    const h = out ? out.h : this.h;
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fbo : null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(p.prog);
    if (f.effect.glyphs) this.ensureGlyphs();
    const units: [number, number, WebGLTexture][] = [
      [gl.TEXTURE_2D, 0, srcTex],
      [gl.TEXTURE_2D, 1, prevTex],
      [gl.TEXTURE_2D_ARRAY, 2, this.hist?.tex ?? this.dummyArray],
      [gl.TEXTURE_2D, 3, this.glyphTex ?? this.dummy2D],
    ];
    for (const [kind, unit, tex] of units) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(kind, tex);
    }
    gl.uniform2f(this.loc(p, 'uRes'), w, h);
    gl.uniform1f(this.loc(p, 'uTime'), f.time);
    gl.uniform2f(this.loc(p, 'uParam'), f.params[0], f.params[1]);
    gl.uniform1i(this.loc(p, 'uHead'), this.ring.head);
    gl.uniform1i(this.loc(p, 'uFilled'), filled);
    gl.uniform1i(this.loc(p, 'uDepth'), HISTORY_DEPTH);
    gl.uniform1f(this.loc(p, 'uGlyphCount'), this.glyphCount);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private program(effect: Effect): Prog {
    if (!this.progs.has(effect.id)) this.progs.set(effect.id, this.link(effect.id, VERT, PRELUDE + effect.frag));
    return this.progs.get(effect.id) ?? this.plain;
  }

  private link(name: string, vs: string, fs: string): Prog | null {
    const gl = this.gl;
    const prog = gl.createProgram()!;
    const shaders = [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const;
    for (const [kind, code] of shaders) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(prog, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const attached = gl.getAttachedShaders(prog) ?? [];
      const logs = attached.map((s) => gl.getShaderInfoLog(s)).filter(Boolean);
      const msg = `${name}: ${[...logs, gl.getProgramInfoLog(prog)].filter(Boolean).join(' ').trim() || 'link failed'}`;
      if (!gl.isContextLost()) {
        this.errors.push(msg);
        console.error(msg);
      }
      gl.deleteProgram(prog);
      return null;
    }
    const p: Prog = { prog, locs: new Map() };
    gl.useProgram(prog);
    const samplers: [string, number][] = [
      ['uVideo', 0],
      ['uSrc', 0],
      ['uPrev', 1],
      ['uHistory', 2],
      ['uGlyphs', 3],
    ];
    for (const [u, unit] of samplers) gl.uniform1i(this.loc(p, u), unit);
    return p;
  }

  private loc(p: Prog, name: string): WebGLUniformLocation | null {
    let l = p.locs.get(name);
    if (l === undefined) {
      l = this.gl.getUniformLocation(p.prog, name);
      p.locs.set(name, l);
    }
    return l;
  }

  private texture(): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  private target(w: number, h: number): Target {
    const gl = this.gl;
    const tex = this.texture();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fbo, w, h };
  }

  private free(t: Target | null): void {
    if (!t) return;
    this.gl.deleteTexture(t.tex);
    this.gl.deleteFramebuffer(t.fbo);
  }

  private ensureHistory(): void {
    if (this.hist) return;
    const gl = this.gl;
    const [w, h] = historySize(this.w, this.h, HISTORY_SIDE);
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, w, h, HISTORY_DEPTH);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.hist = { tex, fbo: gl.createFramebuffer()!, w, h };
    this.ring = newRing(HISTORY_DEPTH);
  }

  private dropHistory(): void {
    if (!this.hist) return;
    this.gl.deleteTexture(this.hist.tex);
    this.gl.deleteFramebuffer(this.hist.fbo);
    this.hist = null;
    this.ring = newRing(HISTORY_DEPTH);
  }

  private ensureGlyphs(): void {
    if (this.glyphTex) return;
    const gl = this.gl;
    const { canvas, glyphs } = buildAtlas();
    const tex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.glyphTex = tex;
    this.glyphCount = glyphs.length;
  }
}

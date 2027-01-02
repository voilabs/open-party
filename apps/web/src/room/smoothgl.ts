// Smooth motion: makes the pictures between two pictures of the stream, on the viewer's own graphics card (WebGL2).
//
// For every small block it finds where that part of the picture moved to (coarse to fine, on a quarter-size grey copy), then
// any moment in between is drawn by sliding both pictures along that motion and mixing them. Where the two disagree (something
// came out from behind something else) it leans on the plain mix, and across a cut it makes nothing up: the nearer picture stays.
const V = `#version 300 es
out vec2 p; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; p = q; gl_Position = vec4(q * 2. - 1., 0, 1); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 p; out vec4 o;`;
const GREY = `${HEAD} uniform sampler2D src; uniform vec2 px;
void main() { vec3 c = texture(src, p + px * vec2(-1, -1)).rgb + texture(src, p + px * vec2(1, -1)).rgb + texture(src, p + px * vec2(-1, 1)).rgb + texture(src, p + px).rgb;
  o = vec4(dot(c, vec3(.2126, .7152, .0722)) * .25); }`;
// Motion in pixels of the grey copy, old to new, centred on the moment halfway: nothing is left without a motion that way.
const FIND = `${HEAD} uniform highp sampler2D a, b, flow; uniform vec2 size, cell; uniform float lod; uniform int first, last;
float cost(vec2 d) { float s = 0., k = exp2(lod); vec2 h = d * .5;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 q = p * size + vec2(x, y) * k; s += abs(textureLod(a, (q - h) / size, lod).r - textureLod(b, (q + h) / size, lod).r); }
  return s / 25.; }
vec2 best, near; float low;
void ask(vec2 d) { float c = cost(d) + length(d - near) * .0006 / exp2(lod * .5); if (c < low) { low = c; best = d; } }
void around(float k) { vec2 m = best; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) if (x != 0 || y != 0) ask(m + vec2(x, y) * k); }
void main() {
  float k = exp2(lod); best = near = first == 1 ? vec2(0) : texture(flow, p).xy; low = cost(vec2(0)) - .003; best = vec2(0); ask(near);
  if (first == 1) { for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) ask(vec2(x, y) * k); }
  else { ask(texture(flow, p + vec2(cell.x, 0)).xy); ask(texture(flow, p - vec2(cell.x, 0)).xy); ask(texture(flow, p + vec2(0, cell.y)).xy); ask(texture(flow, p - vec2(0, cell.y)).xy);  around(k); }
  if (last == 1) { around(.5); around(.25); }
  o = vec4(best, cost(best), 1); }`;
// The motion most like its neighbours': a single block that went astray is put back.
const CALM = `${HEAD} uniform highp sampler2D flow;
void main() { ivec2 q = ivec2(gl_FragCoord.xy), m = textureSize(flow, 0) - 1; vec4 v[9]; for (int i = 0; i < 9; i++) v[i] = texelFetch(flow, clamp(q + ivec2(i % 3 - 1, i / 3 - 1), ivec2(0), m), 0);
  float low = 1e9; for (int i = 0; i < 9; i++) { float s = 0.; for (int j = 0; j < 9; j++) s += distance(v[i].xy, v[j].xy); if (i == 4) s *= .9; if (s < low) { low = s; o = vec4(v[i].xy, v[4].z, 1); } } }`;
const DRAW = `${HEAD} uniform sampler2D a, b; uniform highp sampler2D flow; uniform vec2 size; uniform float t; uniform int made;
void main() { vec2 q = vec2(p.x, 1. - p.y);
  // A cut: even the best motion leaves the two pictures apart (.001 to .006 is usual, a cut gives .016 and more).
  if (made == 0 || t >= 1. || textureLod(flow, vec2(.5), 20.).z > .013) { o = vec4((made == 0 || t >= .5 ? texture(b, q) : texture(a, q)).rgb, 1); return; }
  vec2 d = texture(flow, q).xy / size; vec3 x = texture(a, q - d * t).rgb, y = texture(b, q + d * (1. - t)).rgb, mixed = mix(texture(a, q).rgb, texture(b, q).rgb, t);
  vec3 e = abs(x - y); float off = smoothstep(.06, .22, max(e.r, max(e.g, e.b)));
  o = vec4(mix(mix(x, y, t), max(min(x, y), min(max(x, y), mixed)), off), 1); }`;

type Tex = { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number };
export class Between {
  private g: WebGL2RenderingContext; private progs: Record<'grey' | 'find' | 'calm' | 'draw', { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }>;
  private full: Tex[] = []; private grey: Tex[] = []; private flow: Tex[] = []; private done?: Tex; private w = 0; private h = 0; private made = false; private fence: WebGLSync | null = null;
  constructor(private cv: HTMLCanvasElement) {
    const g = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', desynchronized: false });
    if (!g || !g.getExtension('EXT_color_buffer_float') || !g.getExtension('OES_texture_float_linear')) throw new Error('no WebGL2');
    this.g = g; g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    const sh = (k: number, s: string) => { const x = g.createShader(k)!; g.shaderSource(x, s); g.compileShader(x); return x; };
    const make = (s: string) => { const p = g.createProgram()!; g.attachShader(p, sh(g.VERTEX_SHADER, V)); const f = sh(g.FRAGMENT_SHADER, s); g.attachShader(p, f); g.linkProgram(p);
      if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(f) || g.getProgramInfoLog(p) || 'shader'); const at = new Map<string, WebGLUniformLocation | null>();
      return { p, u: (n: string) => { if (!at.has(n)) at.set(n, g.getUniformLocation(p, n)); return at.get(n)!; } }; };
    this.progs = { grey: make(GREY), find: make(FIND), calm: make(CALM), draw: make(DRAW) };
  }
  private tex(w: number, h: number, kind: number, mips: boolean): Tex {
    const g = this.g, t = g.createTexture()!, f = g.createFramebuffer()!; g.bindTexture(g.TEXTURE_2D, t);
    g.texStorage2D(g.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, kind, w, h);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, mips ? g.LINEAR_MIPMAP_NEAREST : g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f, w, h };
  }
  private free() { for (const x of [...this.full, ...this.grey, ...this.flow, ...(this.done ? [this.done] : [])]) { this.g.deleteTexture(x.t); this.g.deleteFramebuffer(x.f); } this.full = []; this.grey = []; this.flow = []; this.done = undefined; }
  private size(w: number, h: number) {
    const g = this.g; this.free(); this.w = this.cv.width = w; this.h = this.cv.height = h; this.made = false; const gw = Math.max(16, Math.round(w / 4)), gh = Math.max(16, Math.round(h / 4));
    for (let i = 0; i < 2; i++) { this.full.push(this.tex(w, h, g.RGBA8, false)); this.grey.push(this.tex(gw, gh, g.R8, true)); }
    for (let l = 5; l >= 1; l--) this.flow.push(this.tex(Math.max(2, gw >> l), Math.max(2, gh >> l), g.RGBA16F, false));
    this.flow.push(this.tex(gw >> 1, gh >> 1, g.RGBA16F, false)); this.done = this.tex(gw >> 1, gh >> 1, g.RGBA16F, true);
  }
  private pass(k: keyof Between['progs'], to: Tex | null, ins: [string, WebGLTexture][], set: (u: (n: string) => WebGLUniformLocation | null) => void) {
    const g = this.g, { p, u } = this.progs[k]; g.useProgram(p); g.bindFramebuffer(g.FRAMEBUFFER, to?.f ?? null); g.viewport(0, 0, to?.w ?? this.w, to?.h ?? this.h);
    ins.forEach(([n, t], i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(u(n), i); }); set(u); g.drawArrays(g.TRIANGLES, 0, 3);
  }
  /** The next picture. `between`: the ones between it and the last are wanted. */
  feed(src: TexImageSource, w: number, h: number, between: boolean) {
    const g = this.g; if (!w || !h) return; const fresh = w !== this.w || h !== this.h; if (fresh) this.size(w, h);
    this.full.reverse(); this.grey.reverse(); const [b, a] = this.full, [gb, ga] = this.grey;
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, b.t); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, g.RGBA, g.UNSIGNED_BYTE, src);
    this.pass('grey', gb, [['src', b.t]], (u) => g.uniform2f(u('px'), 1 / w, 1 / h)); g.bindTexture(g.TEXTURE_2D, gb.t); g.generateMipmap(g.TEXTURE_2D);
    this.made = between && !fresh && !!a; if (!this.made) return;
    let was: Tex | null = null;
    this.flow.forEach((to, i) => { const l = 5 - i; const from = was ?? to;
      this.pass('find', to, [['a', ga.t], ['b', gb.t], ['flow', was ? from.t : this.done!.t]], (u) => { g.uniform2f(u('size'), ga.w, ga.h); g.uniform2f(u('cell'), 1 / from.w, 1 / from.h); g.uniform1f(u('lod'), l); g.uniform1i(u('first'), was ? 0 : 1); g.uniform1i(u('last'), l ? 0 : 1); }); was = to; });
    this.pass('calm', this.done!, [['flow', was!.t]], () => {}); g.bindTexture(g.TEXTURE_2D, this.done!.t); g.generateMipmap(g.TEXTURE_2D);
    if (!this.fence) this.fence = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush();
  }
  /** t: 0 the picture before, 1 the newest. */
  draw(t: number) { const g = this.g; if (!this.w) return; this.pass('draw', null, [['a', this.full[1].t], ['b', this.full[0].t], ['flow', this.done!.t]], (u) => { g.uniform2f(u('size'), this.grey[0].w, this.grey[0].h); g.uniform1f(u('t'), t); g.uniform1i(u('made'), this.made ? 1 : 0); }); }
  /** The graphics card has not finished the last picture's work yet. */
  late() { if (!this.fence) return false; const s = this.g.clientWaitSync(this.fence, 0, 0); if (s === this.g.TIMEOUT_EXPIRED) return true; this.g.deleteSync(this.fence); this.fence = null; return false; }
  close() { this.free(); if (this.fence) this.g.deleteSync(this.fence); this.fence = null; for (const x of Object.values(this.progs)) this.g.deleteProgram(x.p); }
}

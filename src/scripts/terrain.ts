/**
 * The terrain behind the introduction (WebGL2).
 *
 * At the top of the page it is the contour map seen from straight above, the
 * same picture as the SVG poster drawn at build time. As the introduction
 * scrolls, the camera tilts into a landscape and a peak rises out of it: the
 * traffic spike of an on-sale, drawn in contour lines.
 *
 * Height and contour lines come from one function, so the lines are true
 * contours of the surface you see. Hash, fbm and levels match src/lib/field.ts.
 */
import type { Ticker } from './ticker';
import { LEVELS, MAJOR_EVERY, PEAKS, height as groundHeight } from '../lib/field';

/** The ground the camera can travel over (field units). */
const X0 = -1.2;
const X1 = 4.8;
const Z0 = -1.2;
const Z1 = 3.6;
/** The four cases, as peaks the camera flies past in the work section. */
// The case peaks (shared with the case pages, which draw the ground around
// their own summit). Spaced so each sits right of centre while its case is on screen.
export { PEAKS };

const NOISE = `
uvec2 pcg(uvec2 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * 1664525u;
  v.y += v.x * 1664525u;
  v ^= v >> 16u;
  v.x += v.y * 1664525u;
  v.y += v.x * 1664525u;
  v ^= v >> 16u;
  return v;
}
float hash(ivec2 i) { uvec2 h = pcg(uvec2(i)); return float(h.x ^ h.y) * (1.0 / 4294967295.0); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 u = f * f * (3.0 - 2.0 * f);
  ivec2 c = ivec2(i);
  return mix(mix(hash(c), hash(c + ivec2(1, 0)), u.x), mix(hash(c + ivec2(0, 1)), hash(c + ivec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = vec2(1.6 * p.x - 1.2 * p.y, 1.2 * p.x + 1.6 * p.y);
    a *= 0.5;
  }
  return v;
}
float field(vec2 q, float t) {
  float wx = fbm(vec2(q.x * 0.9 + t * 0.05, q.y * 0.9));
  float wy = fbm(vec2(q.x * 0.9 + 5.2, q.y * 0.9 + 1.3 - t * 0.04));
  return fbm(vec2(q.x * 1.3 + wx * 1.7 + t * 0.03, q.y * 1.3 + wy * 1.7));
}
uniform float uTime;
uniform float uSpike;
uniform vec2 uSpikeAt;
uniform vec2 uPointer;
uniform float uPress;
uniform vec4 uPeaks[4];
// A tap on the page sends rings across the ground from where it landed:
// xy the centre, z the radius of the front, w the strength.
uniform vec4 uRipple;
float ring(vec2 q) {
  if (uRipple.w <= 0.0) return 0.0;
  float r = length(q - uRipple.xy);
  float a = r - uRipple.z;
  float b = r - uRipple.z * 0.6;
  return uRipple.w * (exp(-a * a * 220.0) + 0.55 * exp(-b * b * 220.0));
}
float level(vec2 q) {
  vec2 d = q - uSpikeAt;
  vec2 p = q - uPointer;
  float v = field(q, uTime)
    + uSpike * exp(-dot(d, d) * 16.0)
    + uPress * 0.05 * exp(-dot(p, p) * 30.0)
    + 0.08 * ring(q);
  for (int i = 0; i < 4; i++) {
    vec2 e = q - uPeaks[i].xy;
    v += uPeaks[i].z * exp(-dot(e, e) * 22.0);
  }
  return v;
}`;

const VERT = `#version 300 es
precision highp float;
precision highp int;
in vec2 aXZ;
uniform mat4 uViewProj;
uniform float uLift;
${NOISE}
out vec2 vQ;
out float vDepth;
out float vLevel;
void main() {
  float l = level(aXZ);
  vQ = aXZ;
  vLevel = l;
  gl_Position = uViewProj * vec4(aXZ.x, (l - 0.38) * uLift, aXZ.y, 1.0);
  vDepth = gl_Position.w;
}`;

const FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform float uLine;
uniform vec2 uFog;
uniform float uGlow;
uniform float uBoost;
${NOISE}
in vec2 vQ;
in float vDepth;
in float vLevel;
out vec4 outColor;
void main() {
#ifdef LITE
  // The level from the vertices, interpolated: no noise per pixel.
  float v = vLevel * ${LEVELS.toFixed(1)};
#else
  float v = level(vQ) * ${LEVELS.toFixed(1)};
#endif
  float fw = fwidth(v);
  float dist = abs(fract(v - 0.5) - 0.5) / max(fw, 1e-5);
  float line = (1.0 - smoothstep(uLine - 0.6, uLine + 0.6, dist)) * (1.0 - smoothstep(0.35, 0.9, fw));
  float major = 1.0 - step(0.5, mod(floor(v + 0.5), ${MAJOR_EVERY.toFixed(1)}));

  vec2 dp = vQ - uPointer;
  vec2 ds = vQ - uSpikeAt;
  float heat = exp(-dot(dp, dp) * 16.0) * uPress * 1.2 + exp(-dot(ds, ds) * 16.0) * uGlow * 1.15 + ring(vQ) * 0.7;
  for (int i = 0; i < 4; i++) {
    vec2 e = vQ - uPeaks[i].xy;
    heat += exp(-dot(e, e) * 22.0) * uPeaks[i].w;
  }
  float warm = clamp(heat, 0.0, 1.0);

  vec3 bg = vec3(0.043, 0.043, 0.047);
  vec3 ink = vec3(0.929, 0.922, 0.902);
  vec3 hot = vec3(1.0, 0.357, 0.18);
  float alpha = mix(mix(0.15, 0.36, major) * (1.0 + 0.4 * uBoost), 0.95, warm * 0.85);

  float fog = 1.0 - smoothstep(uFog.x, uFog.y, vDepth);
  vec2 edge = min(vQ - vec2(${X0.toFixed(2)}, ${Z0.toFixed(2)}), vec2(${X1.toFixed(2)}, ${Z1.toFixed(2)}) - vQ);
  float fade = smoothstep(0.0, 0.45, min(edge.x, edge.y));
  outColor = vec4(mix(bg, mix(ink, hot, warm), line * alpha * fog * fade), 1.0);
}`;

export type Tier = 'full' | 'reduced' | 'minimal';

export interface TerrainHandle {
  setTier(tier: Tier): void;
  /** Position along the page: 0–1 the introduction, then one unit per section up to 6. */
  setFlight(t: number): void;
  /** Raise and light one case's peak (0–3), or none (−1). */
  setFocus(index: number): void;
  /** Called after each drawn frame with the peaks' summits in host pixels. */
  onPeaks(cb: ((points: { x: number; y: number; on: boolean }[]) => void) | null): void;
  /** Lean the camera, x and y in [-1, 1]: the phone's tilt, where there is one. */
  lean(x: number, y: number): void;
  destroy(): void;
}

type V3 = [number, number, number];

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
const RAD = Math.PI / 180;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Box the poster frames (1.6 × 1 field units) and where the spike rises. */
const BOX_CENTER: V3 = [0.8, 0, 0.5];
const SPIKE: [number, number] = [1.02, 0.5];

interface Camera {
  eye: V3;
  right: V3;
  up: V3;
  fwd: V3;
  fov: number;
  dist: number;
}

/** Everything the camera and the ground do at one point of the flight. */
interface Params {
  pitch: number;
  yaw: number;
  fov: number;
  tx: number;
  ty: number;
  tz: number;
  dist: number;
  lift: number;
  spike: number;
  glow: number;
  peaks: number;
  tilt: number;
}

/** The introduction, s from 0 (the poster, seen from above) to 1. */
function introParams(s: number, aspect: number): Params {
  const tilt = smooth(0.06, 0.42, s);
  const rise = smooth(0.4, 0.7, s);
  const settle = smooth(0.74, 1, s);
  const fov = mix(12, 36, tilt);
  // On a wide screen the peak sits right of centre, beside the text; on a
  // phone held upright it moves to the middle so it stays whole.
  const side = clamp((aspect - 0.7) / 0.9);
  // Dolly zoom: keep the framed area the same size while the lens widens, so
  // the poster (cover-fitted 1.6 × 1 box) and the first frame line up.
  const halfH = (aspect > 1.6 ? 1.6 / aspect : 1) / 2;
  return {
    pitch: mix(90, 33, tilt) - 5 * settle,
    yaw: mix(0, -16, tilt) - 10 * settle,
    fov,
    tx: mix(BOX_CENTER[0], SPIKE[0] - 0.47 * side, tilt),
    ty: mix(0, 0.16, tilt) + 0.06 * rise,
    tz: mix(BOX_CENTER[2], SPIKE[1] + 0.04, tilt),
    dist: (halfH / Math.tan((fov * RAD) / 2)) * (1 + 0.38 * tilt + 0.12 * settle),
    lift: mix(0, 1.05, tilt),
    spike: 0.6 * rise,
    glow: rise,
    peaks: 0,
    tilt,
  };
}

/**
 * The rest of the page, one waypoint per section: t = 1 is the end of the
 * introduction, 2 and 3 the first and last case, 4 the lab, 5 the about
 * section, and 6 the contact, back over the poster where the page began.
 */
function waypoints(aspect: number): Params[] {
  const side = clamp((aspect - 0.7) / 0.9);
  const at = (o: Partial<Params>): Params => ({
    pitch: 30, yaw: 0, fov: 38, tx: 0, ty: 0.2, tz: 1.3, dist: 2.4,
    lift: 1.05, spike: 0, glow: 0, peaks: 1, tilt: 1, ...o,
  });
  return [
    introParams(1, aspect),
    at({ tx: 2.45 - 0.2 * side, yaw: -8 }),
    at({ tx: 4.05 - 0.2 * side, yaw: 8 }),
    at({ tx: 3.0, ty: 0.05, tz: 2.5, pitch: 17, yaw: 24, fov: 44, dist: 2.0, lift: 0.9, peaks: 0.12 }),
    at({ tx: 1.3, ty: 0.05, tz: 2.6, pitch: 23, yaw: -14, fov: 40, dist: 2.2, lift: 0.9, peaks: 0 }),
    introParams(0, aspect),
  ];
}

const FLIGHT_END = 6;

function flightParams(t: number, aspect: number, way: Params[]): Params {
  if (t <= 1) return introParams(clamp(t), aspect);
  const k = Math.min(way.length - 2, Math.floor(t - 1));
  const f = smooth(0, 1, t - 1 - k);
  const a = way[k];
  const b = way[k + 1];
  const out = { ...a };
  for (const key of Object.keys(a) as (keyof Params)[]) out[key] = mix(a[key], b[key], f);
  return out;
}

function cameraFrom(p: Params): Camera & Params {
  const target: V3 = [p.tx, p.ty, p.tz];
  const pr = p.pitch * RAD;
  const yr = p.yaw * RAD;
  const offset: V3 = [p.dist * Math.cos(pr) * Math.sin(yr), p.dist * Math.sin(pr), p.dist * Math.cos(pr) * Math.cos(yr)];
  const eye: V3 = [target[0] + offset[0], target[1] + offset[1], target[2] + offset[2]];
  const upHint: V3 = [-Math.sin(pr) * Math.sin(yr), Math.cos(pr), -Math.sin(pr) * Math.cos(yr)];
  const fwd = norm(sub(target, eye));
  const right = norm(cross(fwd, upHint));
  const up = cross(right, fwd);
  return { ...p, eye, right, up, fwd };
}

function viewProj(c: Camera, aspect: number): Float32Array {
  const f = 1 / Math.tan((c.fov * RAD) / 2);
  const near = c.dist * 0.05;
  const far = c.dist * 8;
  const z = [-c.fwd[0], -c.fwd[1], -c.fwd[2]] as V3;
  const x = c.right;
  const y = c.up;
  const view = [
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot(x, c.eye), -dot(y, c.eye), -dot(z, c.eye), 1,
  ];
  const proj = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let v = 0;
      for (let k = 0; k < 4; k++) v += proj[k * 4 + row] * view[col * 4 + k];
      out[col * 4 + row] = v;
    }
  }
  return out;
}

/** The #version line has to stay first, so defines go right after it. */
const withDefine = (src: string, define: string | null) =>
  define ? src.replace('#version 300 es\n', `#version 300 es\n#define ${define}\n`) : src;

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

/** A grid over the poster box, with margin so the edges stay out of frame. */
function grid(step: number): { verts: Float32Array; idx: Uint16Array | Uint32Array } {
  const x0 = X0;
  const x1 = X1;
  const z0 = Z0;
  const z1 = Z1;
  const nx = Math.round((x1 - x0) / step) + 1;
  const nz = Math.round((z1 - z0) / step) + 1;
  const verts = new Float32Array(nx * nz * 2);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = (j * nx + i) * 2;
      verts[k] = x0 + (i * (x1 - x0)) / (nx - 1);
      verts[k + 1] = z0 + (j * (z1 - z0)) / (nz - 1);
    }
  }
  const count = (nx - 1) * (nz - 1) * 6;
  const idx = nx * nz > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  let n = 0;
  // The camera sits on the +z side, so rows are emitted near to far: the
  // depth test then rejects what the peak hides instead of shading it twice.
  for (let j = nz - 2; j >= 0; j--) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      idx[n++] = a;
      idx[n++] = c;
      idx[n++] = b;
      idx[n++] = b;
      idx[n++] = c;
      idx[n++] = d;
    }
  }
  return { verts, idx };
}

/**
 * Starts the terrain inside `host`, or returns null and leaves the poster
 * alone: no WebGL2, a software renderer, a shader that will not compile.
 */
export function startTerrain(host: HTMLElement, ticker: Ticker, coarse: boolean): TerrainHandle | null {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: true,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;

  // Chrome masks RENDERER as "WebKit WebGL"; the debug extension has the real
  // name. Firefox already returns a real, sanitised name and warns on the
  // extension, so it is only asked for when needed.
  let renderer = String(gl.getParameter(gl.RENDERER) ?? '');
  if (/webkit webgl/i.test(renderer)) {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    if (info) renderer = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) ?? '');
  }
  if (SOFTWARE.test(renderer)) return null;

  // Two programs from one source. Full evaluates the noise for every pixel,
  // so the lines stay exact however close the camera gets; lite takes the
  // level from the vertices and costs a fraction of that, for reduced.
  const build = (define: string | null) => {
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, withDefine(FRAG, define));
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) return null;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'aXZ');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    const u = (name: string) => gl.getUniformLocation(prog, name);
    const loc = {
      viewProj: u('uViewProj'),
      lift: u('uLift'),
      time: u('uTime'),
      spike: u('uSpike'),
      pointer: u('uPointer'),
      press: u('uPress'),
      line: u('uLine'),
      fog: u('uFog'),
      glow: u('uGlow'),
      boost: u('uBoost'),
      peaks: u('uPeaks[0]'),
      ripple: u('uRipple'),
    };
    gl.useProgram(prog);
    gl.uniform2f(u('uSpikeAt'), SPIKE[0], SPIKE[1]);
    return { prog, loc };
  };
  const full = build(null);
  const lite = build('LITE');
  if (!full || !lite) return null;

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  // One mesh per density, each in its own vertex array, built once and kept.
  // A tier change then switches meshes instead of rebuilding one, which on a
  // phone is the difference between a clean change and a visible hitch.
  interface Mesh {
    vao: WebGLVertexArrayObject;
    buffers: WebGLBuffer[];
    count: number;
    type: number;
  }
  const meshes = new Map<number, Mesh>();
  const meshFor = (step: number): Mesh => {
    const cached = meshes.get(step);
    if (cached) return cached;
    const { verts, idx } = grid(step);
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ibo = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const mesh = { vao, buffers: [vbo, ibo], count: idx.length, type: idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
    meshes.set(step, mesh);
    return mesh;
  };
  const STEPS = { full: 0.013, reduced: 0.011, minimal: 0.02 } as const;
  let mesh: Mesh | null = null;

  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0.043, 0.043, 0.047, 1);
  host.append(canvas);

  let tier: Tier = 'full';
  let scale = 1;
  let width = 1;
  let height = 1;
  let visible = true;
  let firstFrame = true;
  let time = 0;
  let lastDraw = -1e9;
  let progress = 0;
  let shown = 0;
  let way = waypoints(1.6);
  let cam = cameraFrom(introParams(0, 1.6));
  let focusTarget = -1;
  const focus = [0, 0, 0, 0];
  const peakData = new Float32Array(16);
  let onPeaks: ((points: { x: number; y: number; on: boolean }[]) => void) | null = null;
  const points = PEAKS.map(() => ({ x: 0, y: 0, on: false }));

  const pointer = { x: 0.8, y: 0.5, tx: 0.8, ty: 0.5, press: 0, target: 0, cx: 0, cy: 0 };
  // The camera leans a few degrees toward a mouse, or with a phone's tilt.
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };

  let hostRect = host.getBoundingClientRect();
  const resize = () => {
    const rect = (hostRect = host.getBoundingClientRect());
    const dprCap = tier === 'full' ? 1.25 : 1;
    // Minimal still draws, just much less: lite, low resolution, coarse mesh.
    // A frozen picture reads as a broken page; a softer moving one does not.
    scale = Math.min(window.devicePixelRatio || 1, dprCap) * (tier === 'reduced' ? 0.75 : tier === 'minimal' ? 0.55 : 1);
    const w = Math.max(1, Math.round(rect.width * scale));
    const h = Math.max(1, Math.round(rect.height * scale));
    way = waypoints(rect.width / Math.max(1, rect.height));
    // Setting canvas.width reallocates the drawing buffer even when the size
    // is the same, which is a visible hitch on a phone; only do it on change.
    if (w !== width || h !== height) {
      width = w;
      height = h;
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    // Lite interpolates the level between vertices, so reduced gets the finer
    // mesh: vertices are cheap, and flat ground needs them to keep its curves.
    mesh = meshFor(STEPS[tier]);
    firstFrame = true;
    wake();
  };

  /** A screen point's ray onto the ground plane, in field units. */
  const groundAt = (cx: number, cy: number): [number, number] | null => {
    const rect = host.getBoundingClientRect();
    const nx = ((cx - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((cy - rect.top) / rect.height) * 2;
    const t = Math.tan((cam.fov * RAD) / 2);
    const aspect = rect.width / rect.height;
    const dir = norm([
      cam.fwd[0] + nx * t * aspect * cam.right[0] + ny * t * cam.up[0],
      cam.fwd[1] + nx * t * aspect * cam.right[1] + ny * t * cam.up[1],
      cam.fwd[2] + nx * t * aspect * cam.right[2] + ny * t * cam.up[2],
    ]);
    if (dir[1] >= -1e-4) return null;
    const k = -cam.eye[1] / dir[1];
    return [cam.eye[0] + dir[0] * k, cam.eye[2] + dir[2] * k];
  };

  /** Pointer ray onto the ground plane. */
  const aim = () => {
    const g = groundAt(pointer.cx, pointer.cy);
    if (!g) return;
    pointer.tx = g[0];
    pointer.ty = g[1];
  };

  // A tap or click on the page (not on a link, a button or a field) sends
  // rings across the ground from the point under it. Click, not pointerdown:
  // on a phone the start of a scroll is a pointerdown too, and only a tap
  // should touch the map.
  const ripple = { x: 0, y: 0, start: -1 };
  const RIPPLE_S = 2.8;
  const onTap = (e: MouseEvent) => {
    const target = e.target as Element | null;
    if (target?.closest('a, button, input, textarea, select, label, summary, canvas, [role="button"], [contenteditable="true"]')) return;
    if (getSelection()?.toString()) return;
    const g = groundAt(e.clientX, e.clientY);
    if (!g) return;
    ripple.x = g[0];
    ripple.y = g[1];
    ripple.start = performance.now();
    document.dispatchEvent(new CustomEvent('terrain:ripple'));
    wake();
  };

  const onMove = (e: PointerEvent) => {
    pointer.cx = e.clientX;
    pointer.cy = e.clientY;
    pointer.target = 1;
    if (e.pointerType === 'mouse') {
      lean.tx = 0.45 * ((e.clientX / Math.max(1, innerWidth)) * 2 - 1);
      lean.ty = 0.45 * ((e.clientY / Math.max(1, innerHeight)) * 2 - 1);
    }
    aim();
    wake();
  };
  const onLeave = () => {
    pointer.target = 0;
    lean.tx = 0;
    lean.ty = 0;
    wake();
  };

  const draw = (dt: number) => {
    if (!visible) return false;

    const now = performance.now();
    const k = 1 - Math.exp(-dt * 7);
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;
    pointer.press += (pointer.target - pointer.press) * (1 - Math.exp(-dt * 3.5));
    const kl = 1 - Math.exp(-dt * 3);
    lean.x += (lean.tx - lean.x) * kl;
    lean.y += (lean.ty - lean.y) * kl;
    const before = shown;
    shown += (progress - shown) * (1 - Math.exp(-dt * 7));
    if (Math.abs(progress - shown) < 0.0005) shown = progress;
    let rippleR = 0;
    let rippleW = 0;
    if (ripple.start >= 0) {
      const age = (now - ripple.start) / 1000;
      if (age < RIPPLE_S) {
        rippleR = 0.04 + age * 0.72;
        rippleW = (1 - age / RIPPLE_S) ** 2;
      } else {
        ripple.start = -1;
      }
    }
    const moving =
      ripple.start >= 0 ||
      shown !== before ||
      Math.abs(pointer.press - pointer.target) > 0.002 ||
      Math.abs(lean.tx - lean.x) > 0.002 ||
      Math.abs(lean.ty - lean.y) > 0.002 ||
      focus.some((f, i) => Math.abs(f - (focusTarget === i ? 1 : 0)) > 0.003);
    // The ground never stops drifting while it is on screen: a map that
    // freezes when you stop scrolling reads as a page that hung.
    time += dt * 0.55;

    // Paced by time, not by the display: about 60 draws a second while
    // something moves and 30 when only the drift does (25 on a phone, which
    // has a battery to think of), so a 120 or 240 Hz screen does not draw the
    // same landscape two or four times as often.
    const calm = !moving && pointer.target === 0 && !firstFrame;
    if (now - lastDraw < (calm ? (coarse ? 40 : 28) : 13)) return true;
    lastDraw = now;

    const aspect = width / height;
    const fp = { ...flightParams(shown, aspect, way) };
    fp.yaw += lean.x * 7;
    fp.pitch += lean.y * 4;
    cam = cameraFrom(fp);
    if (pointer.target) aim();
    for (let i = 0; i < 4; i++) {
      focus[i] += ((focusTarget === i ? 1 : 0) - focus[i]) * (1 - Math.exp(-dt * 5));
      peakData[i * 4] = PEAKS[i][0];
      peakData[i * 4 + 1] = PEAKS[i][1];
      peakData[i * 4 + 2] = 0.3 * fp.peaks * (1 + 0.55 * focus[i]);
      peakData[i * 4 + 3] = fp.peaks * (0.2 + 0.8 * focus[i]);
    }
    const { prog, loc } = tier === 'full' ? full : lite;
    gl.useProgram(prog);
    const matrix = viewProj(cam, aspect);
    gl.uniformMatrix4fv(loc.viewProj, false, matrix);
    gl.uniform1f(loc.lift, cam.lift);
    gl.uniform1f(loc.spike, cam.spike);
    gl.uniform1f(loc.glow, cam.glow);
    gl.uniform1f(loc.boost, cam.tilt);
    gl.uniform4fv(loc.peaks, peakData);
    if (onPeaks) {
      // Where each peak's summit lands on screen, for the labels in the page.
      // The host is fixed, so its box is measured on resize, not per frame.
      const rect = hostRect;
      for (let i = 0; i < 4; i++) {
        const [px, pz] = PEAKS[i];
        const py = (groundHeight(px, pz, time) + peakData[i * 4 + 2] - 0.38) * cam.lift + 0.05;
        const cx = matrix[0] * px + matrix[4] * py + matrix[8] * pz + matrix[12];
        const cy = matrix[1] * px + matrix[5] * py + matrix[9] * pz + matrix[13];
        const cw = matrix[3] * px + matrix[7] * py + matrix[11] * pz + matrix[15];
        const nx = cx / cw;
        const ny = cy / cw;
        points[i].on = cw > 0 && fp.peaks > 0.6 && Math.abs(nx) < 1.05 && Math.abs(ny) < 1.05;
        points[i].x = (nx * 0.5 + 0.5) * rect.width;
        points[i].y = (0.5 - ny * 0.5) * rect.height;
      }
      onPeaks(points);
    }
    gl.uniform1f(loc.time, time);
    gl.uniform2f(loc.pointer, pointer.x, pointer.y);
    gl.uniform1f(loc.press, pointer.press);
    gl.uniform4f(loc.ripple, ripple.x, ripple.y, rippleR, rippleW);
    gl.uniform1f(loc.line, 0.62 * scale);
    gl.uniform2f(loc.fog, cam.dist * 1.6, cam.dist * 3.2);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!mesh) return true;
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.count, mesh.type, 0);

    if (firstFrame) {
      firstFrame = false;
      if (!host.dataset.live) {
        host.dataset.live = 'true';
        // Build the other densities while the page is idle, so a later tier
        // change has its mesh ready.
        const later = () => (['reduced', 'full', 'minimal'] as const).forEach((t) => meshFor(STEPS[t]));
        if ('requestIdleCallback' in window) requestIdleCallback(later, { timeout: 4000 });
        else setTimeout(later, 1500);
      }
    }
    return true;
  };

  const subscription = ticker.add((dt) => draw(dt));
  const wake = () => subscription.wake();

  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  });
  io.observe(host);

  // The ground sits behind the whole page, so the whole page moves it.
  const zone = document.documentElement;
  zone.addEventListener('pointermove', onMove as EventListener, { passive: true });
  zone.addEventListener('pointerdown', onMove as EventListener, { passive: true });
  zone.addEventListener('pointerleave', onLeave, { passive: true });
  document.addEventListener('click', onTap);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    handle.destroy();
    // The page decides whether to start a fresh terrain (main.ts).
    host.dispatchEvent(new CustomEvent('terrain:lost'));
  });

  resize();

  const handle: TerrainHandle = {
    setTier(next) {
      if (next === tier) return;
      tier = next;
      resize();
    },
    setFlight(t) {
      progress = clamp(t, 0, FLIGHT_END);
      wake();
    },
    setFocus(index) {
      if (index === focusTarget) return;
      focusTarget = index;
      wake();
    },
    onPeaks(cb) {
      onPeaks = cb;
    },
    lean(x, y) {
      lean.tx = clamp(x, -1, 1);
      lean.ty = clamp(y, -1, 1);
      wake();
    },
    destroy() {
      subscription.remove();
      ro.disconnect();
      io.disconnect();
      zone.removeEventListener('pointermove', onMove as EventListener);
      zone.removeEventListener('pointerdown', onMove as EventListener);
      zone.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('click', onTap);
      for (const m of meshes.values()) {
        gl.deleteVertexArray(m.vao);
        m.buffers.forEach((b) => gl.deleteBuffer(b));
      }
      meshes.clear();
      delete host.dataset.live;
      canvas.remove();
    },
  };
  return handle;
}

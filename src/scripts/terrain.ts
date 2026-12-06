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
import { LEVELS, MAJOR_EVERY } from '../lib/field';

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
float level(vec2 q) {
  vec2 d = q - uSpikeAt;
  vec2 p = q - uPointer;
  return field(q, uTime)
    + uSpike * exp(-dot(d, d) * 16.0)
    + uPress * 0.05 * exp(-dot(p, p) * 30.0);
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
  float warm = clamp(exp(-dot(dp, dp) * 16.0) * uPress * 1.2 + exp(-dot(ds, ds) * 16.0) * uGlow * 1.15, 0.0, 1.0);

  vec3 bg = vec3(0.043, 0.043, 0.047);
  vec3 ink = vec3(0.929, 0.922, 0.902);
  vec3 hot = vec3(1.0, 0.357, 0.18);
  float alpha = mix(mix(0.15, 0.36, major) * (1.0 + 0.4 * uBoost), 0.95, warm * 0.85);

  float fog = 1.0 - smoothstep(uFog.x, uFog.y, vDepth);
  vec2 edge = min(vQ - vec2(-0.6, -0.9), vec2(2.2, 2.4) - vQ);
  float fade = smoothstep(0.0, 0.45, min(edge.x, edge.y));
  outColor = vec4(mix(bg, mix(ink, hot, warm), line * alpha * fog * fade), 1.0);
}`;

export type Tier = 'full' | 'reduced' | 'minimal';

export interface TerrainHandle {
  setTier(tier: Tier): void;
  setProgress(s: number): void;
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

/** Where the camera is for a given scroll progress s (0 = top of the page). */
function cameraAt(s: number, aspect: number): Camera & { lift: number; spike: number; glow: number; tilt: number } {
  const tilt = smooth(0.06, 0.42, s);
  const rise = smooth(0.4, 0.7, s);
  const settle = smooth(0.74, 1, s);

  const pitch = mix(90, 33, tilt) - 5 * settle;
  const yaw = mix(0, -16, tilt) - 10 * settle;
  const fov = mix(12, 36, tilt);
  // On a wide screen the peak sits right of centre, beside the text; on a
  // phone held upright it moves to the middle so it stays whole.
  const side = clamp((aspect - 0.7) / 0.9);
  const target: V3 = [
    mix(BOX_CENTER[0], SPIKE[0] - 0.47 * side, tilt),
    mix(0, 0.16, tilt) + 0.06 * rise,
    mix(BOX_CENTER[2], SPIKE[1] + 0.04, tilt),
  ];
  // Dolly zoom: keep the framed area the same size while the lens widens, so
  // the poster (cover-fitted 1.6 × 1 box) and the first frame line up. Once
  // tilted, the camera pulls back to keep the whole peak in frame.
  const halfH = (aspect > 1.6 ? 1.6 / aspect : 1) / 2;
  const dist = (halfH / Math.tan((fov * RAD) / 2)) * (1 + 0.38 * tilt + 0.12 * settle);

  const p = pitch * RAD;
  const y = yaw * RAD;
  const offset: V3 = [dist * Math.cos(p) * Math.sin(y), dist * Math.sin(p), dist * Math.cos(p) * Math.cos(y)];
  const eye: V3 = [target[0] + offset[0], target[1] + offset[1], target[2] + offset[2]];
  const upHint: V3 = [-Math.sin(p) * Math.sin(y), Math.cos(p), -Math.sin(p) * Math.cos(y)];
  const fwd = norm(sub(target, eye));
  const right = norm(cross(fwd, upHint));
  const up = cross(right, fwd);

  return { eye, right, up, fwd, fov, dist, lift: mix(0, 1.05, tilt), spike: 0.6 * rise, glow: rise, tilt };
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
  const x0 = -0.6;
  const x1 = 2.2;
  const z0 = -0.9;
  const z1 = 2.4;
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
  let indexCount = 0;
  let indexType: number = gl.UNSIGNED_SHORT;
  const vbo = gl.createBuffer();
  const ibo = gl.createBuffer();
  const upload = (step: number) => {
    const { verts, idx } = grid(step);
    indexType = idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    indexCount = idx.length;
  };

  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0.043, 0.043, 0.047, 1);
  host.append(canvas);

  let tier: Tier = 'full';
  let meshStep = 0;
  let scale = 1;
  let width = 1;
  let height = 1;
  let visible = true;
  let firstFrame = true;
  let time = 0;
  let activeUntil = 0;
  let lastDraw = -1e9;
  let progress = 0;
  let shown = 0;
  let cam = cameraAt(0, 1.6);

  const pointer = { x: 0.8, y: 0.5, tx: 0.8, ty: 0.5, press: 0, target: 0, cx: 0, cy: 0 };

  const resize = () => {
    const rect = host.getBoundingClientRect();
    const dprCap = tier === 'full' ? 1.25 : 1;
    scale = Math.min(window.devicePixelRatio || 1, dprCap) * (tier === 'reduced' ? 0.75 : 1);
    width = Math.max(1, Math.round(rect.width * scale));
    height = Math.max(1, Math.round(rect.height * scale));
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
    // Lite interpolates the level between vertices, so it gets the finer mesh:
    // vertices are cheap, and flat ground needs them to keep its curves.
    const step = tier === 'full' ? 0.012 : 0.008;
    if (step !== meshStep) {
      meshStep = step;
      upload(step);
    }
    firstFrame = true;
    wake();
  };

  /** Pointer ray onto the ground plane, in field units. */
  const aim = () => {
    const rect = host.getBoundingClientRect();
    const nx = ((pointer.cx - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((pointer.cy - rect.top) / rect.height) * 2;
    const t = Math.tan((cam.fov * RAD) / 2);
    const aspect = rect.width / rect.height;
    const dir = norm([
      cam.fwd[0] + nx * t * aspect * cam.right[0] + ny * t * cam.up[0],
      cam.fwd[1] + nx * t * aspect * cam.right[1] + ny * t * cam.up[1],
      cam.fwd[2] + nx * t * aspect * cam.right[2] + ny * t * cam.up[2],
    ]);
    if (dir[1] >= -1e-4) return;
    const k = -cam.eye[1] / dir[1];
    pointer.tx = cam.eye[0] + dir[0] * k;
    pointer.ty = cam.eye[2] + dir[2] * k;
  };

  const onMove = (e: PointerEvent) => {
    pointer.cx = e.clientX;
    pointer.cy = e.clientY;
    pointer.target = 1;
    aim();
    activeUntil = performance.now() + 1600;
    wake();
  };
  const onLeave = () => {
    pointer.target = 0;
    wake();
  };

  const draw = (dt: number) => {
    if (!visible) return false;
    // At minimal nothing is drawn, but on a desktop frames keep coming so
    // framebudget can see the headroom and climb back; a loop that stops cannot
    // recover. A phone that got here stays on the poster and rests.
    if (tier === 'minimal') return !coarse;

    const now = performance.now();
    const idle = coarse && now > activeUntil;
    const k = 1 - Math.exp(-dt * 7);
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;
    pointer.press += (pointer.target - pointer.press) * (1 - Math.exp(-dt * 3.5));
    const before = shown;
    shown += (progress - shown) * (1 - Math.exp(-dt * 6));
    if (Math.abs(progress - shown) < 0.0005) shown = progress;
    const moving = shown !== before || Math.abs(pointer.press - pointer.target) > 0.002;
    if (!idle) time += dt * 0.55;

    // Paced by time, not by the display: about 60 draws a second while
    // something moves and 30 when only the drift does, so a 120 or 240 Hz
    // screen does not draw the same landscape two or four times as often.
    const calm = !moving && pointer.target === 0 && !firstFrame;
    if (now - lastDraw < (calm ? 28 : 13)) return !idle || moving;
    lastDraw = now;

    const aspect = width / height;
    cam = cameraAt(shown, aspect);
    if (pointer.target) aim();
    const { prog, loc } = tier === 'full' ? full : lite;
    gl.useProgram(prog);
    gl.uniformMatrix4fv(loc.viewProj, false, viewProj(cam, aspect));
    gl.uniform1f(loc.lift, cam.lift);
    gl.uniform1f(loc.spike, cam.spike);
    gl.uniform1f(loc.glow, cam.glow);
    gl.uniform1f(loc.boost, cam.tilt);
    gl.uniform1f(loc.time, time);
    gl.uniform2f(loc.pointer, pointer.x, pointer.y);
    gl.uniform1f(loc.press, pointer.press);
    gl.uniform1f(loc.line, 0.62 * scale);
    gl.uniform2f(loc.fog, cam.dist * 1.6, cam.dist * 3.2);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, indexCount, indexType, 0);

    if (firstFrame) {
      firstFrame = false;
      host.dataset.live = 'true';
    }
    return !idle || moving;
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

  const zone = host.closest('[data-scene]') ?? host.parentElement ?? host;
  zone.addEventListener('pointermove', onMove as EventListener, { passive: true });
  zone.addEventListener('pointerdown', onMove as EventListener, { passive: true });
  zone.addEventListener('pointerleave', onLeave, { passive: true });

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    handle.destroy();
  });

  resize();

  const handle: TerrainHandle = {
    setTier(next) {
      if (next === tier) return;
      tier = next;
      if (tier === 'minimal') {
        // Hand the stage back to the poster rather than leave a cleared canvas.
        delete host.dataset.live;
        return;
      }
      resize();
    },
    setProgress(s) {
      progress = clamp(s);
      if (coarse) activeUntil = performance.now() + 1200;
      wake();
    },
    destroy() {
      subscription.remove();
      ro.disconnect();
      io.disconnect();
      zone.removeEventListener('pointermove', onMove as EventListener);
      zone.removeEventListener('pointerdown', onMove as EventListener);
      zone.removeEventListener('pointerleave', onLeave);
      delete host.dataset.live;
      canvas.remove();
    },
  };
  return handle;
}

/**
 * Live contour field (WebGL2). Same hash, fbm and levels as src/lib/field.ts,
 * so the first frame lands on top of the SVG poster.
 */
import type { Ticker } from './ticker';
import { LEVELS, MAJOR_EVERY } from '../lib/field';

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
uniform float uPress;
uniform float uLine;
out vec4 outColor;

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
  float a = hash(c);
  float b = hash(c + ivec2(1, 0));
  float d = hash(c + ivec2(0, 1));
  float e = hash(c + ivec2(1, 1));
  return mix(mix(a, b, u.x), mix(d, e, u.x), u.y);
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
void main() {
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float s = max(uRes.x / 1.6, uRes.y);
  vec2 off = (uRes - vec2(1.6, 1.0) * s) * 0.5;
  vec2 q = (frag - off) / s;

  vec2 dp = (q - uPointer);
  float r2 = dot(dp, dp);
  float h = field(q, uTime) + exp(-r2 * 30.0) * uPress * 0.055;

  float v = h * ${LEVELS.toFixed(1)};
  float dist = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 1e-5);
  float line = 1.0 - smoothstep(uLine - 0.6, uLine + 0.6, dist);
  float major = 1.0 - step(0.5, mod(floor(v + 0.5), ${MAJOR_EVERY.toFixed(1)}));

  float heat = exp(-r2 * 16.0) * uPress;
  vec3 bg = vec3(0.043, 0.043, 0.047);
  vec3 ink = vec3(0.929, 0.922, 0.902);
  vec3 hot = vec3(1.0, 0.357, 0.18);
  float alpha = mix(0.15, 0.36, major);
  alpha = mix(alpha, 0.8, heat * 0.65);
  vec3 col = mix(ink, hot, clamp(heat * 1.2, 0.0, 1.0));
  outColor = vec4(mix(bg, col, line * alpha), 1.0);
}`;

export type Tier = 'full' | 'reduced' | 'minimal';

export interface FieldHandle {
  setTier(tier: Tier): void;
  destroy(): void;
}

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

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

/**
 * Starts the live field inside `host`, or returns null and leaves the poster
 * alone: no WebGL2, a software renderer, a shader that will not compile.
 */
export function startField(host: HTMLElement, ticker: Ticker, coarse: boolean): FieldHandle | null {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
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

  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, 'uRes');
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uPointer = gl.getUniformLocation(prog, 'uPointer');
  const uPress = gl.getUniformLocation(prog, 'uPress');
  const uLine = gl.getUniformLocation(prog, 'uLine');

  host.append(canvas);

  let tier: Tier = 'full';
  let scale = 1;
  let width = 0;
  let height = 0;
  let visible = true;
  let firstFrame = true;
  let needsFirst = false;
  let time = 0;
  let activeUntil = 0;
  let lastLine = 0;

  const pointer = { x: 0.8, y: 0.5, tx: 0.8, ty: 0.5, press: 0, target: 0 };

  const resize = () => {
    const rect = host.getBoundingClientRect();
    const dprCap = tier === 'full' ? 1.25 : 1;
    scale = Math.min(window.devicePixelRatio || 1, dprCap) * (tier === 'reduced' ? 0.7 : 1);
    width = Math.max(1, Math.round(rect.width * scale));
    height = Math.max(1, Math.round(rect.height * scale));
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
    lastLine = 0;
    wake();
  };

  const toBox = (clientX: number, clientY: number) => {
    const rect = host.getBoundingClientRect();
    const s = Math.max(rect.width / 1.6, rect.height);
    const ox = (rect.width - 1.6 * s) / 2;
    const oy = (rect.height - s) / 2;
    return { x: (clientX - rect.left - ox) / s, y: (clientY - rect.top - oy) / s };
  };

  const onMove = (e: PointerEvent) => {
    const p = toBox(e.clientX, e.clientY);
    pointer.tx = p.x;
    pointer.ty = p.y;
    pointer.target = 1;
    activeUntil = performance.now() + 1600;
    wake();
  };
  const onLeave = () => {
    pointer.target = 0;
    wake();
  };
  const onScroll = () => {
    activeUntil = performance.now() + 1200;
    wake();
  };

  let parity = 0;

  const draw = (dt: number) => {
    if (!visible) return false;
    // At minimal nothing is drawn, but on a desktop frames keep coming so
    // framebudget can see the headroom and climb back; a loop that stops cannot
    // recover. A phone that got here stays on the poster and rests.
    if (tier === 'minimal') return !coarse;
    if (needsFirst) {
      needsFirst = false;
      firstFrame = true;
    }
    const now = performance.now();
    // On touch screens the field only moves while someone is touching or
    // scrolling; a still phone in a pocket should not keep a GPU busy.
    const idle = coarse && now > activeUntil;
    const k = 1 - Math.exp(-dt * 7);
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;
    pointer.press += (pointer.target - pointer.press) * (1 - Math.exp(-dt * 3.5));
    if (!idle) time += dt * 0.55;

    // With no pointer pressing on it the field only drifts, and half the frame
    // rate is plenty for that.
    parity ^= 1;
    if (pointer.press < 0.02 && pointer.target === 0 && parity === 1 && !firstFrame) return !idle;

    const line = 0.62 * scale;
    gl.uniform2f(uRes, width, height);
    gl.uniform1f(uTime, time);
    gl.uniform2f(uPointer, pointer.x, pointer.y);
    gl.uniform1f(uPress, pointer.press);
    if (line !== lastLine) {
      gl.uniform1f(uLine, line);
      lastLine = line;
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (firstFrame) {
      firstFrame = false;
      host.dataset.live = 'true';
    }
    const settling = Math.abs(pointer.press - pointer.target) > 0.002;
    return !idle || settling;
  };

  const sub = ticker.add((dt) => draw(dt));
  const wake = () => sub.wake();

  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  });
  io.observe(host);

  const zone = host.parentElement ?? host;
  zone.addEventListener('pointermove', onMove, { passive: true });
  zone.addEventListener('pointerdown', onMove, { passive: true });
  zone.addEventListener('pointerleave', onLeave, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    handle.destroy();
  });

  resize();

  const handle: FieldHandle = {
    setTier(next) {
      if (next === tier) return;
      tier = next;
      if (tier === 'minimal') {
        // Hand the hero back to the poster rather than leave a cleared canvas.
        delete host.dataset.live;
        return;
      }
      needsFirst = true;
      resize();
    },
    destroy() {
      sub.remove();
      ro.disconnect();
      io.disconnect();
      zone.removeEventListener('pointermove', onMove);
      zone.removeEventListener('pointerdown', onMove);
      zone.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', onScroll);
      delete host.dataset.live;
      canvas.remove();
    },
  };
  return handle;
}

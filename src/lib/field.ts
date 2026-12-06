/**
 * The contour field behind the hero.
 *
 * The same lattice hash and fbm run in two places: here, at build time, to draw
 * the SVG poster every visitor sees first, and in the WebGL shader that takes
 * over once someone interacts. Integer hashing keeps both sides in step, so the
 * crossfade from poster to live canvas does not jump.
 */

export const BOX = { w: 1.6, h: 1 } as const;
export const LEVELS = 58;
export const MAJOR_EVERY = 5;

function pcg(ix: number, iy: number): number {
  let x = ix >>> 0;
  let y = iy >>> 0;
  x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
  y = (Math.imul(y, 1664525) + 1013904223) >>> 0;
  x = (x + Math.imul(y, 1664525)) >>> 0;
  y = (y + Math.imul(x, 1664525)) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  y = (y ^ (y >>> 16)) >>> 0;
  x = (x + Math.imul(y, 1664525)) >>> 0;
  y = (y + Math.imul(x, 1664525)) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  y = (y ^ (y >>> 16)) >>> 0;
  return ((x ^ y) >>> 0) / 4294967295;
}

function noise(px: number, py: number): number {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const fx = px - ix;
  const fy = py - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = pcg(ix, iy);
  const b = pcg(ix + 1, iy);
  const c = pcg(ix, iy + 1);
  const d = pcg(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(px: number, py: number): number {
  let v = 0;
  let amp = 0.5;
  for (let i = 0; i < 3; i++) {
    v += amp * noise(px, py);
    const nx = 1.6 * px - 1.2 * py;
    const ny = 1.2 * px + 1.6 * py;
    px = nx;
    py = ny;
    amp *= 0.5;
  }
  return v;
}

/** Height of the field at (x, y) in box units, t in seconds of drift. */
export function height(x: number, y: number, t = 0): number {
  // Domain warping: the field is sampled through a second, slower field,
  // which turns blobs into the long flowing bands of a contour map.
  const wx = fbm(x * 0.9 + t * 0.05, y * 0.9);
  const wy = fbm(x * 0.9 + 5.2, y * 0.9 + 1.3 - t * 0.04);
  return fbm(x * 1.3 + wx * 1.7 + t * 0.03, y * 1.3 + wy * 1.7);
}

type Pt = [number, number];

/** Marching squares for one level over a sampled grid, chained into polylines. */
function trace(grid: Float64Array, cols: number, rows: number, step: number, level: number): Pt[][] {
  const segs: [Pt, Pt][] = [];
  const v = (i: number, j: number) => grid[j * (cols + 1) + i];
  const lerp = (a: number, b: number) => (level - a) / (b - a);

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const tl = v(i, j);
      const tr = v(i + 1, j);
      const br = v(i + 1, j + 1);
      const bl = v(i, j + 1);
      let idx = 0;
      if (tl > level) idx |= 8;
      if (tr > level) idx |= 4;
      if (br > level) idx |= 2;
      if (bl > level) idx |= 1;
      if (idx === 0 || idx === 15) continue;

      const x = i * step;
      const y = j * step;
      const top: Pt = [x + lerp(tl, tr) * step, y];
      const right: Pt = [x + step, y + lerp(tr, br) * step];
      const bottom: Pt = [x + lerp(bl, br) * step, y + step];
      const left: Pt = [x, y + lerp(tl, bl) * step];

      switch (idx) {
        case 1: case 14: segs.push([left, bottom]); break;
        case 2: case 13: segs.push([bottom, right]); break;
        case 3: case 12: segs.push([left, right]); break;
        case 4: case 11: segs.push([top, right]); break;
        case 6: case 9: segs.push([top, bottom]); break;
        case 7: case 8: segs.push([left, top]); break;
        case 5: segs.push([left, top], [bottom, right]); break;
        case 10: segs.push([top, right], [left, bottom]); break;
      }
    }
  }

  // Chain segments that share endpoints.
  const key = (p: Pt) => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`;
  const byEnd = new Map<string, number[]>();
  segs.forEach(([a, b], n) => {
    for (const p of [a, b]) {
      const k = key(p);
      const list = byEnd.get(k);
      if (list) list.push(n);
      else byEnd.set(k, [n]);
    }
  });
  const used = new Uint8Array(segs.length);
  const lines: Pt[][] = [];
  const follow = (line: Pt[]) => {
    for (;;) {
      const end = line[line.length - 1];
      const next = (byEnd.get(key(end)) ?? []).find((n) => !used[n]);
      if (next === undefined) return;
      used[next] = 1;
      const [a, b] = segs[next];
      line.push(key(a) === key(end) ? b : a);
    }
  };
  segs.forEach(([a, b], n) => {
    if (used[n]) return;
    used[n] = 1;
    const line: Pt[] = [a, b];
    follow(line);
    line.reverse();
    follow(line);
    lines.push(line);
  });
  return lines;
}

/** Ramer–Douglas–Peucker. */
function simplify(points: Pt[], eps: number): Pt[] {
  if (points.length < 3) return points;
  const [ax, ay] = points[0];
  const [bx, by] = points[points.length - 1];
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  let max = 0;
  let at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i];
    const d = Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
    if (d > max) {
      max = d;
      at = i;
    }
  }
  if (max <= eps) return [points[0], points[points.length - 1]];
  const left = simplify(points.slice(0, at + 1), eps);
  const right = simplify(points.slice(at), eps);
  return left.slice(0, -1).concat(right);
}

function toPath(lines: Pt[][]): string {
  let d = '';
  for (const line of lines) {
    if (line.length < 2) continue;
    let [px, py] = [Math.round(line[0][0]), Math.round(line[0][1])];
    d += `M${px} ${py}`;
    for (let i = 1; i < line.length; i++) {
      const x = Math.round(line[i][0]);
      const y = Math.round(line[i][1]);
      const rx = x - px;
      const ry = y - py;
      if (rx === 0 && ry === 0) continue;
      d += `l${rx} ${ry}`;
      px = x;
      py = y;
    }
  }
  return d.replace(/ -/g, '-');
}

/**
 * The poster: contour lines at t = 0, in a 1600 × 1000 viewBox, split into
 * minor and major lines so they can be styled apart.
 */
export interface PosterOptions {
  /** Top-left of the sampled box, in field units. */
  ox?: number;
  oy?: number;
  /** A summit raised into the field, as on the home page: x, y, height. */
  peak?: [number, number, number];
  /** Grid step in viewBox units; larger is coarser and lighter. */
  step?: number;
}

/** The four featured cases, as summits on the home page terrain (x, z). */
export const PEAKS: [number, number][] = [
  [2.45, 1.05],
  [2.98, 1.5],
  [3.52, 1.0],
  [4.05, 1.45],
];

export function posterPaths({ ox = 0, oy = 0, peak, step = 6 }: PosterOptions = {}): { minor: string; major: string } {
  const unit = 1000;
  const cols = Math.ceil((BOX.w * unit) / step);
  const rows = Math.ceil((BOX.h * unit) / step);
  const grid = new Float64Array((cols + 1) * (rows + 1));
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const x = ox + (i * step) / unit;
      const y = oy + (j * step) / unit;
      let v = height(x, y);
      if (peak) v += peak[2] * Math.exp(-((x - peak[0]) ** 2 + (y - peak[1]) ** 2) * 22);
      grid[j * (cols + 1) + i] = v * LEVELS;
    }
  }
  const minor: Pt[][] = [];
  const major: Pt[][] = [];
  for (let k = 1; k < LEVELS; k++) {
    const lines = trace(grid, cols, rows, step, k)
      .map((l) => simplify(l, 1.1))
      .filter((l) => l.length > 2 || Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) > 6);
    (k % MAJOR_EVERY === 0 ? major : minor).push(...lines);
  }
  return { minor: toPath(minor), major: toPath(major) };
}

// Frame-exact screen recorder for the case reels.
//
// A page is driven on a virtual clock (vclock.js): time stands still between
// frames, so every frame can take as long as it needs to render and the video
// still plays back smoothly. One screenshot per frame, then ffmpeg.
//
//   npm run build && node tools/serve.mjs &          # dist/ on :4400
//   npm i --no-save playwright                        # once
//   node tools/reels/record.mjs cadence               # or: nhcs, framebudget, glaze
//   python3 tools/reels/rir.py .reels/f-rir           # Rock in Rio, from captures
//
// Needs Google Chrome (CHROME_PATH to point at another build) and ffmpeg.
// Output goes to .reels/ (frames, MP4s); copy the MP4s and the cover frame
// into src/assets/work/<slug>/.
import { mkdirSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const here = dirname(fileURLToPath(import.meta.url));
export const BASE = process.env.BASE || 'http://127.0.0.1:4400';
export const OUT = process.env.REELS_OUT || join(here, '..', '..', '.reels');

export const ease = {
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
};

/**
 * WebGPU canvases never reach a headless screenshot, but they can be read
 * back: before each shot, copy them into a 2D canvas laid exactly on top.
 */
export const WEBGPU_MIRROR = `
window.__beforeShot = async () => {
  for (const src of document.querySelectorAll('canvas[data-webgpu]')) {
    let m = src.__mirror;
    if (!m) {
      m = document.createElement('canvas');
      m.setAttribute('aria-hidden', 'true');
      src.after(m);
      src.__mirror = m;
    }
    const img = new Image();
    img.src = src.toDataURL('image/png');
    await img.decode();
    if (m.width !== src.width || m.height !== src.height) { m.width = src.width; m.height = src.height; }
    m.style.cssText = src.style.cssText;
    m.style.opacity = '1';
    src.style.opacity = '0';
    const g = m.getContext('2d');
    g.clearRect(0, 0, m.width, m.height);
    g.drawImage(img, 0, 0);
  }
};
const getContext = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
  if (type === 'webgpu') this.setAttribute('data-webgpu', '');
  return getContext.call(this, type, ...rest);
};`;

export async function open({ name, viewport = { width: 1280, height: 800 }, dpr = 2, mobile = false, cursor = 'arrow', fps = 30, webgpu = false, extraInit = '' }) {
  // SwiftShader stands in for a GPU. WebGPU through it only stays alive with
  // the Vulkan feature on; with ANGLE's GL the device is destroyed at once.
  const gpu = webgpu
    ? ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan', '--use-angle=vulkan', '--use-vulkan=swiftshader']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    args: ['--no-sandbox', ...gpu, '--hide-scrollbars', '--font-render-hinting=none', '--run-all-compositor-stages-before-draw', '--disable-checker-imaging'],
  });
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile, colorScheme: 'dark' });
  // Software rendering reports itself; the site would pick its lightest tier.
  const fakeGpu = `for (const proto of [window.WebGL2RenderingContext?.prototype, window.WebGLRenderingContext?.prototype]) { if (!proto) continue; const orig = proto.getParameter; proto.getParameter = function (p) { if (p === 0x9246 || p === 0x1F01) return 'Test GPU'; return orig.call(this, p); }; }`;
  await ctx.addInitScript({
    content: [fakeGpu, `window.__cursorMode = ${JSON.stringify(cursor || 'none')};`, readFileSync(join(here, 'vclock.js'), 'utf8'), cursor ? readFileSync(join(here, 'cursor.js'), 'utf8') : '', extraInit].join('\n'),
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Pages that load Google Fonts get the self-hosted copy instead, so a
  // recording does not depend on the network.
  await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ contentType: 'text/css', body: `@font-face{font-family:"JetBrains Mono";src:url(${BASE}/fonts/jetbrains-mono.woff2) format("woff2");font-weight:100 800}` }));
  await page.route('https://fonts.gstatic.com/**', (r) => r.abort());

  const dir = join(OUT, `f-${name}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let frame = 0;
  let t = 0;
  const step = 1000 / fps;
  const mouse = { x: viewport.width / 2, y: viewport.height / 2 };
  const advance = async (to) => {
    for (const f of page.frames()) await f.evaluate((ms) => window.__advanceTo?.(ms), to).catch(() => {});
  };

  const rec = {
    page,
    dir,
    errors,
    clip: null,
    get frames() {
      return frame;
    },
    /** Advance without recording; paced gives each step a real frame. */
    async skip(seconds, { paced = false } = {}) {
      if (!paced) {
        t += seconds * 1000;
        return advance(t);
      }
      for (let i = 0; i < Math.round(seconds * fps); i++) {
        t += step;
        await advance(t);
        await page.evaluate(() => window.__realFrame?.());
      }
    },
    /** Record `seconds`; each(p) runs before every frame, p from 0 to 1. */
    async run(seconds, each) {
      const n = Math.max(1, Math.round(seconds * fps));
      for (let i = 0; i < n; i++) {
        if (each) await each(n === 1 ? 1 : i / (n - 1));
        t += step;
        await advance(t);
        await page.screenshot({ path: join(dir, String(frame++).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 93, ...(rec.clip ? { clip: rec.clip } : {}) });
      }
    },
    hold(seconds) {
      return rec.run(seconds);
    },
    async move(x, y, seconds = 0.6) {
      const x0 = mouse.x;
      const y0 = mouse.y;
      await rec.run(seconds, (p) => page.mouse.move(x0 + (x - x0) * ease.inOut(p), y0 + (y - y0) * ease.inOut(p)));
      mouse.x = x;
      mouse.y = y;
    },
    async place(x, y) {
      mouse.x = x;
      mouse.y = y;
      await page.mouse.move(x, y);
    },
    async click(hold = 0.12) {
      await page.mouse.down();
      await rec.run(hold);
      await page.mouse.up();
    },
    async clickOn(locator, seconds = 0.7) {
      const box = await locator.boundingBox();
      await rec.move(box.x + box.width / 2, box.y + box.height / 2, seconds);
      await rec.click();
    },
    /** Type into the focused field, recording, at about `cps` characters a second. */
    async type(text, cps = 28) {
      let done = 0;
      let budget = 0;
      while (done < text.length) {
        budget += (cps / fps) * (0.65 + Math.random() * 0.7);
        const take = Math.floor(budget);
        budget -= take;
        const chunk = text.slice(done, done + take);
        done += take;
        await rec.run(1 / fps, () => (chunk ? page.keyboard.insertText(chunk) : null));
      }
    },
    /** Scroll inside the page, one step per virtual frame, recording. */
    async tween(y, seconds = 1, curve = 'inOut') {
      await page.evaluate(([to, ms, c]) => window.__scrollTween(to, ms, c), [y, seconds * 1000, curve]);
      await rec.run(seconds);
    },
    mark() {
      return frame;
    },
    async until(check, seconds = 20, stepSeconds = 0.2) {
      for (let i = 0; i < seconds / stepSeconds; i++) {
        if (await check()) return;
        await rec.skip(stepSeconds);
      }
      throw new Error('timed out');
    },
    close() {
      return browser.close();
    },
  };
  return rec;
}

/** Cross-dissolve a hard cut: blend the frame before `at` into the next n. */
export function dissolve(dir, at, n = 12) {
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
d, at, n = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
f = lambda i: f"{d}/{i:05d}.jpg"
prev = Image.open(f(at - 1)).convert('RGB')
for k in range(n):
    try: cur = Image.open(f(at + k)).convert('RGB')
    except FileNotFoundError: break
    a = (k + 1) / (n + 1)
    Image.blend(prev, cur, a * a * (3 - 2 * a)).save(f(at + k), quality=93)
`, dir, String(at), String(n)], { stdio: 'inherit' });
}

/**
 * H.264 MP4s at each width. `loop` crossfades the end into the start, so the
 * output starts `loop` seconds into the recording; a cover frame taken at
 * time `at` in the video is frame round((at + loop) * fps) of the recording.
 */
export function encode(dir, out, { fps = 30, widths = [1280, 1600], loop = 0.6, crf = 21 } = {}) {
  const total = readdirSync(dir).filter((f) => f.endsWith('.jpg')).length / fps;
  for (const w of widths) {
    const scale = `scale=${w}:${Math.round(w / 1.6 / 2) * 2}:flags=lanczos,format=yuv420p`;
    const filter = loop > 0
      ? `[0:v]trim=start=${loop}:end=${total},setpts=PTS-STARTPTS[a];[0:v]trim=start=0:end=${loop},setpts=PTS-STARTPTS[b];[a][b]xfade=transition=fade:duration=${loop}:offset=${(total - 2 * loop).toFixed(3)},${scale}[v]`
      : `[0:v]${scale}[v]`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(dir, '%05d.jpg'), '-filter_complex', filter, '-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${out}-${w}.mp4`]);
  }
}

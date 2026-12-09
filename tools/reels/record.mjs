// Records one case reel: node tools/reels/record.mjs <cadence|nhcs|framebudget|glaze>
// The scripts follow each demo the way a visitor would, and skip the waiting
// (the clock is virtual, so a scripted pause costs nothing).
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, encode, dissolve, BASE, OUT, WEBGPU_MIRROR, ease } from './rec.mjs';

const here = dirname(fileURLToPath(import.meta.url));

/** Save frame `at` seconds into the finished video as the case cover. */
function cover(dir, name, at, loop = 0.6) {
  const frame = String(Math.round((at + loop) * 30)).padStart(5, '0');
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
w, h = im.size
th = round(w / 1.6)
if th > h: th, w2 = h, round(h * 1.6)
else: w2 = w
im.crop(((w - w2) // 2, (h - th) // 2, (w - w2) // 2 + w2, (h - th) // 2 + th)).save(sys.argv[2], quality=86, method=6)
`, join(dir, `${frame}.jpg`), join(OUT, `${name}-cover.webp`)]);
}

const scenes = {
  // The interviewer streams a question, the answer is typed, the follow-up
  // quotes it back, and the session ends on the scorecard.
  async cadence() {
    // The demo remounts a turn when its stream ends, and the rise animation
    // makes the text blink; the reel shows the turn as streamed.
    const css = 'li.rise:has(p.font-display){animation:none!important}';
    const rec = await open({ name: 'cadence', viewport: { width: 1040, height: 650 }, extraInit: `document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(css)};document.head.appendChild(s);});` });
    const { page } = rec;
    await page.goto(BASE + '/cadence/login/', { waitUntil: 'load' });
    await rec.skip(1.5);
    await page.getByText(/create one/i).click();
    await rec.skip(0.6);
    await page.locator('#field-name').fill('Rodrigo');
    await page.locator('#field-email').fill('rodrigo@example.com');
    await page.locator('#field-password').fill('a-long-demo-password');
    await page.getByRole('button', { name: /create account/i }).click();
    await rec.until(() => page.url().includes('/sessions'));
    await rec.skip(1);
    await page.getByRole('button', { name: /Fullstack Developer/i }).click();
    await page.locator('button', { hasText: /^\s*senior\s*$/i }).first().click();
    await page.locator('input').nth(1).fill('FastAPI, PostgreSQL, streaming');
    await page.getByRole('button', { name: /^begin$/i }).click();
    await rec.until(() => page.url().includes('/demo-'));
    await rec.place(860, 600);
    await rec.until(async () => /hardest constraint/i.test(await page.locator('body').innerText()));
    await rec.skip(0.8);
    await rec.hold(1.4);
    const box = await page.locator('textarea').first().boundingBox();
    await rec.move(box.x + 140, box.y + box.height / 2, 0.7);
    await rec.click();
    await rec.type('At Rock in Rio Lisboa I ran the festival platform: 1.9M users, 18M events. The on-sale spike was about 40x the daily load, so we cached the line-up at the edge and kept PHP stateless.', 46);
    await rec.hold(0.35);
    await rec.clickOn(page.getByRole('button', { name: /^send$/i }), 0.6);
    await rec.run(5.2);
    await rec.hold(0.6);
    await rec.clickOn(page.getByRole('button', { name: /end & score/i }), 0.8);
    await page.evaluate(() => window.__cursorShow?.(false));
    await rec.until(async () => /scorecard/i.test(await page.locator('body').innerText()), 30, 0.25);
    const cut = rec.mark();
    await page.evaluate(() => {
      const el = [...document.querySelectorAll('h1,h2,h3,p,span,div')].find((e) => e.children.length === 0 && /^scorecard$/i.test((e.textContent || '').trim()));
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 90, behavior: 'instant' });
    });
    await rec.run(3.6);
    await rec.close();
    dissolve(rec.dir, cut, 14);
    encode(rec.dir, join(OUT, 'cadence'));
    cover(rec.dir, 'cadence', 10.4);
  },

  // The home follows the trip on the simulated clock, framed as one live phone
  // between two still ones.
  async nhcs() {
    const rec = await open({ name: 'nhcs', viewport: { width: 900, height: 1100 }, cursor: 'touch' });
    const { page } = rec;
    await page.goto(BASE + '/nhcs/', { waitUntil: 'load' });
    await page.addStyleTag({ content: '.topo{display:none!important} body{padding-top:0!important}' });
    await rec.skip(1);
    await page.locator('#campo-email').fill('cliente@exemplo.pt');
    await page.locator('#campo-palavra').fill('demo-nhcs');
    await page.locator('#vista button', { hasText: /entrar/i }).click();
    await rec.skip(1.2);
    const phase = (label) => page.evaluate((l) => [...document.querySelectorAll('#fases button')].find((b) => b.textContent.trim() === l)?.click(), label);
    await phase('Faltam 2 dias');
    await rec.skip(1.2);
    const r = await page.evaluate(() => { const b = document.querySelector('#ecra').getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; });
    rec.clip = r;
    const at = (fx, fy) => [r.x + r.width * fx, r.y + r.height * fy];
    const scrollTop = (v) => page.evaluate((top) => { document.querySelector('#vista').scrollTop = top; }, v);
    await rec.place(...at(0.55, 0.78));
    await rec.hold(1.6);
    await page.evaluate(() => window.__cursorShow(true));
    await rec.run(1.9, async (p) => {
      const k = ease.inOut(p);
      await scrollTop(430 * k);
      await page.mouse.move(...at(0.55, 0.78 - 0.5 * k));
    });
    await page.evaluate(() => window.__cursorShow(false));
    await rec.hold(0.9);
    await page.evaluate(() => window.__cursorShow(true));
    await rec.place(...at(0.5, 0.3));
    await rec.run(1.0, async (p) => {
      await scrollTop(430 * (1 - ease.out(p)));
      await page.mouse.move(...at(0.5, 0.3 + 0.32 * Math.min(1, p * 2.2)));
      if (p > 0.45) await page.evaluate(() => window.__cursorShow(false));
    });
    await rec.hold(0.6);
    await phase('Aterrou em Malé');
    await rec.hold(1.2);
    const agora = await page.evaluate(() => {
      const v = document.querySelector('#vista');
      const h = [...v.querySelectorAll('h2,h3,p,span')].find((e) => e.textContent.trim() === 'Agora');
      return h ? h.getBoundingClientRect().top - v.getBoundingClientRect().top + v.scrollTop - 24 : 360;
    });
    await rec.run(1.1, (p) => scrollTop(agora * ease.inOut(p)));
    await rec.hold(1.4);
    await phase('Antes do hidroavião');
    await scrollTop(agora);
    await rec.hold(1.8);
    await rec.run(0.9, (p) => scrollTop(agora * (1 - ease.inOut(p))));
    const tab = async (name) => {
      const b = await page.locator('#nav button', { hasText: name }).boundingBox();
      await rec.move(b.x + b.width / 2, b.y + b.height / 2, 0.5);
      await rec.click(0.14);
    };
    await tab('Viagens');
    await rec.hold(1.9);
    await tab('Início');
    await phase('Faltam 2 dias');
    await rec.hold(1.2);
    rec.clip = null;
    const sides = {};
    for (const [label, file] of [['Chat', 'chat'], ['Pesquisa', 'search']]) {
      await page.evaluate((n) => [...document.querySelectorAll('#nav button')].find((b) => b.textContent.includes(n))?.click(), label);
      await rec.skip(1.2);
      sides[file] = join(OUT, `nhcs-side-${file}.png`);
      await page.screenshot({ path: sides[file], clip: r });
    }
    await rec.close();
    const comp = join(OUT, 'f-nhcs-comp');
    execFileSync('python3', [join(here, 'phones.py'), rec.dir, comp, sides.chat, sides.search], { stdio: 'inherit' });
    encode(comp, join(OUT, 'nhcs'));
    cover(comp, 'nhcs', 0);
  },

  // Particles at full quality, load added until the tier drops twice, the
  // load lifted, and the slow climb back, with the waits cut out.
  async framebudget() {
    const rec = await open({ name: 'framebudget', viewport: { width: 1100, height: 760 }, dpr: 2.4 });
    const { page } = rec;
    await page.goto(BASE + '/framebudget/', { waitUntil: 'load' });
    // Framed on the title, canvas, controls and HUD; the status line gets its
    // own row so a longer message does not reflow the page mid-shot.
    await page.addStyleTag({ content: '.note{display:none} #tier{flex-basis:100%;min-height:1.6em}' });
    await rec.skip(6);
    rec.clip = await page.evaluate(() => {
      const boxes = ['h1', '#c', '.row'].map((s) => document.querySelector(s).getBoundingClientRect());
      const hud = [...document.body.children].find((e) => getComputedStyle(e).position === 'fixed');
      if (hud) boxes.push(hud.getBoundingClientRect());
      let x0 = Math.min(...boxes.map((b) => b.left)) - 28, x1 = Math.max(...boxes.map((b) => b.right)) + 16;
      let y0 = Math.min(...boxes.map((b) => b.top)) - 28, y1 = Math.max(...boxes.map((b) => b.bottom)) + 16;
      let w = x1 - x0, h = y1 - y0;
      if (w / h > 1.6) { const nh = w / 1.6; y0 -= (nh - h) / 2; h = nh; } else { const nw = h * 1.6; x0 -= (nw - w) / 2; w = nw; }
      x0 = Math.max(0, Math.min(x0, innerWidth - w));
      y0 = Math.max(0, Math.min(y0, innerHeight - h));
      return { x: Math.round(x0), y: Math.round(y0), width: Math.round(w), height: Math.round(h) };
    });
    const c = rec.clip;
    const label = () => page.locator('#tier').innerText();
    const waitFor = async (re, seconds, record) => {
      for (let i = 0; i < seconds * 5; i++) {
        if (re.test(await label())) return;
        if (record) await rec.run(0.2); else await rec.skip(0.2);
      }
    };
    await rec.place(c.x + c.width * 0.7, c.y + c.height * 0.55);
    await rec.hold(2.2);
    const lb = await page.locator('#load').boundingBox();
    await rec.move(lb.x + lb.width / 2, lb.y + lb.height / 2, 0.8);
    for (let i = 0; i < 6; i++) {
      await rec.click(0.1);
      await rec.run(0.12);
    }
    await waitFor(/minimal/, 6, true);
    await rec.hold(2.4);
    await rec.clickOn(page.locator('#clear'), 0.6);
    await rec.run(2.6);
    await rec.move(c.x + c.width * 0.62, c.y + c.height * 0.6, 0.6);
    const cut1 = rec.mark();
    await waitFor(/reduced/, 30, false);
    await rec.skip(0.6);
    await rec.run(2.2);
    const cut2 = rec.mark();
    await waitFor(/tier: full/, 40, false);
    await rec.skip(0.8);
    await rec.run(2.6);
    await rec.close();
    dissolve(rec.dir, cut1, 12);
    dissolve(rec.dir, cut2, 12);
    encode(rec.dir, join(OUT, 'framebudget'), { crf: 30 });
    cover(rec.dir, 'framebudget', 0);
  },

  // A scroll through the three effects and back up, fast enough to warp.
  async glaze() {
    const rec = await open({ name: 'glaze', viewport: { width: 1280, height: 800 }, dpr: 1.5, cursor: false, webgpu: true, extraInit: WEBGPU_MIRROR });
    const { page } = rec;
    await page.goto(BASE + '/glaze/', { waitUntil: 'load' });
    // The adapter and device arrive in real time; only then let the clock run.
    await page.waitForTimeout(3500);
    await rec.skip(1.5, { paced: true });
    const centre = (sel) => page.evaluate((s) => { const b = document.querySelector(s).getBoundingClientRect(); return Math.round(b.top + scrollY + b.height / 2 - innerHeight / 2); }, sel);
    const [ya, yb, yc] = [await centre('#a'), await centre('#b'), await centre('#c')];
    await rec.hold(1.2);
    await rec.tween(ya, 2.2);
    await rec.hold(1.0);
    await rec.tween(yb, 2.2);
    await rec.hold(0.9);
    await rec.tween(yc, 2.2);
    await rec.hold(0.8);
    await rec.tween(0, 2.0);
    await rec.hold(0.9);
    await rec.close();
    encode(rec.dir, join(OUT, 'glaze'), { crf: 30 });
    cover(rec.dir, 'glaze', 3.4);
  },
};

const name = process.argv[2];
if (!scenes[name]) {
  console.error(`usage: node tools/reels/record.mjs <${Object.keys(scenes).join('|')}>`);
  process.exit(1);
}
await scenes[name]();
console.log(`${name}: ${OUT}/${name}-1280.mp4, ${name}-1600.mp4, ${name}-cover.webp`);

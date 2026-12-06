// Renders the Open Graph images (1200×630) into public/og/. Run locally when
// titles change: node tools/og.mjs (needs Playwright and a Chrome install).
import { readFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { posterPaths } from '../src/lib/field.ts';

const playwright = process.env.PLAYWRIGHT_MODULE ?? 'playwright';
const { chromium } = await import(playwright.startsWith('/') ? pathToFileURL(playwright).href : playwright);

const work = readFileSync('src/data/work.ts', 'utf8');
const cases = [...work.matchAll(/slug: '([^']+)',\s*title: '([^']+)',\s*kind: '([^']+)',\s*year: '([^']+)',\s*summary: '([^']+)'/g)].map(
  ([, slug, title, kind, year, summary]) => ({ slug, title, kind, year, summary }),
);

const font = (file) => `data:font/woff2;base64,${readFileSync(`public/fonts/${file}`).toString('base64')}`;
const logo = readFileSync('src/assets/logo-rf.svg', 'utf8');
const { minor, major } = posterPaths();

const page = ({ kicker, title, line, size = 150 }) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:M;src:url(${font('mona-sans.woff2')}) format('woff2');font-weight:200 900;font-stretch:75% 125%}
@font-face{font-family:J;src:url(${font('jetbrains-mono.woff2')}) format('woff2');font-weight:100 800}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:#0b0b0c;color:#edebe6;font-family:M;overflow:hidden;position:relative}
svg.f{position:absolute;inset:0;width:100%;height:100%}
.v{position:absolute;inset:0;background:linear-gradient(90deg,#0b0b0c 0%,rgba(11,11,12,.75) 55%,rgba(11,11,12,.2) 100%)}
.c{position:absolute;inset:0;padding:64px 72px;display:flex;flex-direction:column;justify-content:space-between}
.top{display:flex;justify-content:space-between;align-items:center;font:500 22px/1 J;letter-spacing:.02em;text-transform:uppercase;color:#b9b6af}
.top .l{display:flex;gap:18px;align-items:center}.top svg{width:44px;height:auto;color:#edebe6}
h1{font-weight:800;font-stretch:120%;font-size:${size}px;line-height:.88;letter-spacing:-.05em;max-width:1060px}
p{margin-top:26px;font-size:30px;line-height:1.25;color:#b9b6af;max-width:900px;letter-spacing:-.01em}
.dot{display:inline-block;width:12px;height:12px;border-radius:50%;background:#ff5b2e;margin-right:12px}
</style></head><body>
<svg class="f" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice"><path d="${minor}" fill="none" stroke="rgba(237,235,230,.16)" stroke-width="1.2" vector-effect="non-scaling-stroke"/><path d="${major}" fill="none" stroke="rgba(237,235,230,.36)" stroke-width="1.3" vector-effect="non-scaling-stroke"/></svg>
<div class="v"></div>
<div class="c"><div class="top"><span class="l">${logo}<span>Rodrigo Figueiredo</span></span><span><span class="dot"></span>${kicker}</span></div>
<div><h1>${title}</h1>${line ? `<p>${line}</p>` : ''}</div></div>
</body></html>`;

const jobs = [
  { file: 'home', kicker: 'rodrigofigueiredo.dev', title: 'Rodrigo<br>Figueiredo', line: 'Fullstack developer, Lisbon. Kept the Rock in Rio Lisboa 2026 platform up for 1.9M users.', size: 168 },
  ...cases.map((c) => ({
    file: c.slug,
    kicker: `${c.kind} · ${c.year}`,
    title: c.title,
    line: c.summary,
    size: c.title.length > 16 ? 112 : c.title.length > 10 ? 140 : 168,
  })),
];

mkdirSync('public/og', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const job of jobs) {
  await tab.setContent(page(job), { waitUntil: 'load' });
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: `public/og/${job.file}.jpg`, type: 'jpeg', quality: 86 });
  console.log(`og: ${job.file}.jpg`);
}
await browser.close();

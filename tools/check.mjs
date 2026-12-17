// Post-build checks that fail the deploy instead of shipping a broken site:
// every internal link and asset reference resolves, the 404 page exists, and
// no page is missing its title, description or canonical.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = 'dist';
const DEMOS = ['cadence', 'framebudget', 'glaze', 'nhcs', 'leme'];
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

const problems = [];
const resolve = (url) => {
  const clean = decodeURI(url.split('#')[0].split('?')[0]);
  if (!clean || clean === '/') return existsSync(join(DIST, 'index.html'));
  const p = join(DIST, clean);
  return existsSync(p) && !clean.endsWith('/') ? true : existsSync(join(p, 'index.html'));
};

const pages = walk(DIST).filter((f) => f.endsWith('.html') && !DEMOS.includes(relative(DIST, f).split('/')[0]));
for (const file of pages) {
  const html = readFileSync(file, 'utf8');
  const name = relative(DIST, file);
  for (const m of html.matchAll(/\s(?:href|src)="(\/[^"]*)"/g)) {
    if (m[1].startsWith('//')) continue;
    if (!resolve(m[1])) problems.push(`${name}: broken link ${m[1]}`);
  }
  for (const m of html.matchAll(/\ssrcset="([^"]+)"/g)) {
    for (const part of m[1].split(',')) {
      const url = part.trim().split(/\s+/)[0];
      if (url.startsWith('/') && !resolve(url)) problems.push(`${name}: broken srcset ${url}`);
    }
  }
  if (!/<title>[^<]{10,}<\/title>/.test(html)) problems.push(`${name}: missing title`);
  if (!/<meta name="description" content="[^"]{50,}"/.test(html)) problems.push(`${name}: short or missing description`);
  if (!/<link rel="canonical"/.test(html)) problems.push(`${name}: missing canonical`);
  if (/<!--(?!\s*\[)/.test(html)) problems.push(`${name}: HTML comment shipped`);
}

for (const required of ['404.html', '_headers', 'robots.txt', 'llms.txt', 'sitemap-index.xml', ...DEMOS.map((d) => `${d}/index.html`)]) {
  if (!existsSync(join(DIST, required))) problems.push(`missing ${required}`);
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`check: ${pages.length} pages, all links resolve`);

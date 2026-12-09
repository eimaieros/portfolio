// Local static server for dist/ that applies dist/_headers like Cloudflare does
// (path patterns with *, "! Header" detach), auto trailing slash and 404.html.
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import zlib from 'node:zlib';
const root = process.argv[2] || 'dist';
const port = Number(process.argv[3] || 4400);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.json': 'application/json', '.ico': 'image/x-icon', '.mp4': 'video/mp4' };
const rules = [];
const raw = existsSync(join(root, '_headers')) ? readFileSync(join(root, '_headers'), 'utf8') : '';
let cur = null;
for (const line of raw.split('\n')) {
  if (!line.trim()) continue;
  if (!line.startsWith(' ')) { cur = { re: new RegExp('^' + line.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'), set: [], detach: [] }; rules.push(cur); continue; }
  const t = line.trim();
  if (t.startsWith('!')) cur.detach.push(t.slice(1).trim().toLowerCase());
  else { const i = t.indexOf(':'); cur.set.push([t.slice(0, i).trim(), t.slice(i + 1).trim()]); }
}
const headersFor = (p) => {
  const h = new Map();
  for (const r of rules) if (r.re.test(p)) { for (const d of r.detach) h.delete(d); for (const [k, v] of r.set) h.set(k.toLowerCase(), h.has(k.toLowerCase()) ? h.get(k.toLowerCase()) + ', ' + v : v); }
  return h;
};
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);
  let file = join(root, p);
  let status = 200;
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!p.endsWith('/')) { res.writeHead(307, { Location: p + '/' + url.search }); return res.end(); }
    file = join(file, 'index.html');
  } else if (!existsSync(file) && existsSync(file + '.html')) file += '.html';
  if (!existsSync(file)) { file = join(root, '404.html'); status = 404; }
  const body = readFileSync(file);
  const h = headersFor(p);
  const out = { 'Content-Type': types[extname(file)] || 'application/octet-stream' };
  for (const [k, v] of h) out[k] = v;
  const gz = /gzip/.test(req.headers['accept-encoding'] || '') && /text|javascript|svg|xml|json/.test(out['Content-Type']);
  if (gz) { out['Content-Encoding'] = 'gzip'; res.writeHead(status, out); return res.end(zlib.gzipSync(body)); }
  out['Accept-Ranges'] = 'bytes';
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (range && status === 200) {
    const size = body.length;
    let a = range[1] === '' ? size - Number(range[2]) : Number(range[1]);
    let b = range[1] === '' || range[2] === '' ? size - 1 : Math.min(size - 1, Number(range[2]));
    if (a > b || a >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
    out['Content-Range'] = `bytes ${a}-${b}/${size}`;
    out['Content-Length'] = String(b - a + 1);
    res.writeHead(206, out); return res.end(body.subarray(a, b + 1));
  }
  res.writeHead(status, out); res.end(body);
}).listen(port, '127.0.0.1', () => console.log('serving', root, 'on', port));

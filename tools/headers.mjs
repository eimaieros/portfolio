// Writes dist/_headers: security headers for every path, a strict
// Content-Security-Policy for the site and one per demo. Inline scripts are
// allowed by hash, computed from the built HTML, so the policy follows the
// build instead of being edited by hand.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = 'dist';
const DEMOS = ['cadence', 'framebudget', 'glaze', 'nhcs', 'leme'];
const GOOGLE_FONTS = { style: 'https://fonts.googleapis.com', font: 'https://fonts.gstatic.com' };
const INSIGHTS = { script: 'https://static.cloudflareinsights.com', connect: 'https://cloudflareinsights.com' };

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

function inlineHashes(files) {
  const hashes = new Set();
  for (const file of files) {
    const html = readFileSync(file, 'utf8');
    for (const m of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (/type="application\/(ld\+)?json"/.test(m[1])) continue;
      hashes.add(`'sha256-${createHash('sha256').update(m[2]).digest('base64')}'`);
    }
  }
  return [...hashes].sort();
}

function policy({ scripts, styleHosts = [], fontHosts = [] }) {
  return [
    "default-src 'self'",
    ['script-src', "'self'", ...scripts, INSIGHTS.script].join(' '),
    ['style-src', "'self'", "'unsafe-inline'", ...styleHosts].join(' '),
    "img-src 'self' data: blob:",
    ['font-src', "'self'", 'data:', ...fontHosts].join(' '),
    `connect-src 'self' ${INSIGHTS.connect}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

const html = walk(DIST).filter((f) => f.endsWith('.html'));
const demoOf = (file) => DEMOS.find((d) => relative(DIST, file).split('/')[0] === d);

const sitePolicy = policy({ scripts: inlineHashes(html.filter((f) => !demoOf(f))) });

const rules = [];
rules.push(`/*
  Content-Security-Policy: ${sitePolicy}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Cross-Origin-Opener-Policy: same-origin
  X-Frame-Options: DENY`);

rules.push(`/_astro/*
  Cache-Control: public, max-age=31536000, immutable`);

rules.push(`/fonts/*
  Cache-Control: public, max-age=31536000, immutable
  Access-Control-Allow-Origin: *`);

for (const demo of DEMOS) {
  const files = html.filter((f) => demoOf(f) === demo);
  const usesGoogleFonts = files.some((f) => readFileSync(f, 'utf8').includes('fonts.googleapis.com'));
  const demoPolicy = policy({
    scripts: inlineHashes(files),
    styleHosts: usesGoogleFonts ? [GOOGLE_FONTS.style] : [],
    fontHosts: usesGoogleFonts ? [GOOGLE_FONTS.font] : [],
  });
  rules.push(`/${demo}/*
  ! Content-Security-Policy
  Content-Security-Policy: ${demoPolicy}`);
}

rules.push(`/cadence/_next/static/*
  Cache-Control: public, max-age=31536000, immutable`);

const out = rules.join('\n\n') + '\n';
const tooLong = out.split('\n').find((line) => line.length > 2000);
if (tooLong) throw new Error(`_headers line over 2000 characters: ${tooLong.slice(0, 80)}…`);
writeFileSync(join(DIST, '_headers'), out);
console.log(`headers: site policy ${sitePolicy.length} chars, ${DEMOS.length} demo policies`);

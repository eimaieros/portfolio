#!/bin/sh
# Production build. Cloudflare Workers Builds runs this, then `wrangler deploy`
# publishes dist/. CI runs the same script.
set -eu
cd "$(dirname "$0")/.."

[ -d node_modules/astro ] || npm ci --no-audit --no-fund

npx astro build

# Each demo is a static build of its own project and ships as it is.
for demo in cadence framebudget glaze nhcs leme; do
  rm -rf "dist/$demo"
  cp -R "demos/$demo" "dist/$demo"
done

node tools/headers.mjs
node tools/check.mjs

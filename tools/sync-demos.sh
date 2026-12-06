#!/bin/sh
# Refresh the copies of my other projects that ship with this site, from
# repositories checked out next to this one (or in $SIBLINGS):
#   framebudget, glaze  library sources (src/vendor/ and the demos) + demo page
#   cadence             static export of the cadence front end, demo mode
# Usage: tools/sync-demos.sh [framebudget|glaze|cadence|all]
set -eu
cd "$(dirname "$0")/.."
SRC="${SIBLINGS:-..}"

lib() {
  name=$1
  repo="$SRC/$name"
  [ -f "$repo/src/index.js" ] || { echo "$name: no checkout at $repo" >&2; exit 1; }
  rm -rf "src/vendor/$name" "demos/$name/src"
  mkdir -p "src/vendor/$name" "demos/$name/src"
  cp "$repo"/src/*.js "src/vendor/$name/"
  cp "$repo"/src/*.js "demos/$name/src/"
  cp "$repo/LICENSE" "src/vendor/$name/LICENSE"
  sed "s#'\.\./src/index\.js'#'./src/index.js'#" "$repo/demo/index.html" > "demos/$name/index.html"
  echo "$name: synced from $(git -C "$repo" rev-parse --short HEAD 2>/dev/null || echo 'a working tree')"
}

cadence() {
  repo="$SRC/cadence/frontend"
  [ -f "$repo/package.json" ] || { echo "cadence: no checkout at $repo" >&2; exit 1; }
  (cd "$repo" && npm ci --no-audit --no-fund && NEXT_PUBLIC_DEMO=1 npx next build)
  rm -rf demos/cadence
  cp -R "$repo/out" demos/cadence
  echo "cadence: synced from $(git -C "$repo" rev-parse --short HEAD 2>/dev/null || echo 'a working tree')"
}

case "${1:-all}" in
  framebudget|glaze) lib "$1" ;;
  cadence) cadence ;;
  all) lib framebudget; lib glaze; cadence ;;
  *) echo "usage: $0 [framebudget|glaze|cadence|all]" >&2; exit 2 ;;
esac

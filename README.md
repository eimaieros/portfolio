# rodrigofigueiredo.dev

My portfolio. Astro and TypeScript, built to static files and served by Cloudflare.

## What is in here

- `src/` is the site: pages in `src/pages`, content in `src/data`, scripts in `src/scripts`.
- `demos/` holds static builds of other projects, served as they are: [cadence](https://github.com/eimaieros/cadence) at `/cadence/`, [framebudget](https://github.com/eimaieros/framebudget) at `/framebudget/`, [glaze](https://github.com/eimaieros/glaze) at `/glaze/` and the NHCS app prototype at `/nhcs/`.
- `src/vendor/` has framebudget and glaze, which the site itself uses.
- `tools/` builds, writes the headers, checks the output, renders the Open Graph images and syncs the demos.

## Decisions worth knowing

- The contour field behind the name is a WebGL2 shader, but the first thing anyone sees is an SVG drawn at build time from the same noise function. The shader starts only when someone moves, touches, scrolls or types, and never on a software renderer, so the first load does no GPU work.
- framebudget measures every frame the page draws, fed from the same `requestAnimationFrame` loop, and drops the field to a smaller canvas, or back to the poster, when frames get slow. The readout in the corner is live.
- The letters of the name sit in boxes of their resting width, computed from the font, so the width animation reshapes glyphs without shifting the layout.
- Every script ships as a file and inline scripts are allowed by hash, so the Content-Security-Policy stays at `'self'` plus two hashes. `tools/headers.mjs` computes it from the built HTML, with a separate policy for each demo.
- Page transitions are native cross-document View Transitions. There is no client-side router.
- `tools/check.mjs` fails the build when a link or image is broken, a page is missing its title, description or canonical, or an HTML comment reaches the output.

## Running it

```sh
npm ci
npm run dev          # http://localhost:4321
sh tools/build.sh    # production build into dist/
```

Node 22 or newer. Cloudflare Workers Builds runs `tools/build.sh`, then `wrangler deploy` publishes `dist/` (see `wrangler.toml`). CI runs the same build plus a type check and Lighthouse.

## Updating the demos

```sh
tools/sync-demos.sh framebudget   # or glaze, cadence, all
```

It expects those repositories checked out next to this one (or set `SIBLINGS`). The NHCS prototype comes from a private repository and is copied by hand. Open Graph images are rendered with `node tools/og.mjs`, which needs Playwright and Chrome.

## License

The code is MIT. The case study text, the screenshots and the RF logo are not covered by it; the Rock in Rio screenshots belong to Rock in Rio. Mona Sans and JetBrains Mono are under the SIL Open Font License.

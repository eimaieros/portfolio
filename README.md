# rodrigofigueiredo.dev

My portfolio. Astro and TypeScript, built to static files and served by Cloudflare.

## What is in here

- `src/` is the site: pages in `src/pages`, content in `src/data`, scripts in `src/scripts`.
- `demos/` holds static builds of other projects, served as they are: [cadence](https://github.com/eimaieros/cadence) at `/cadence/`, [framebudget](https://github.com/eimaieros/framebudget) at `/framebudget/`, [glaze](https://github.com/eimaieros/glaze) at `/glaze/` and the NHCS app prototype at `/nhcs/`. `demos/leme` is a prototype of the NHCS booking central; it is not linked from the site and asks not to be indexed.
- `src/vendor/` has framebudget and glaze, which the site itself uses.
- `tools/` builds, writes the headers, checks the output, renders the Open Graph images, syncs the demos and records the case reels.

## Decisions worth knowing

- The home page is one map. It opens on a contour map that tilts into a landscape as you scroll, with the traffic spike rising out of it; the terrain then stays behind the whole page, the camera flies past one peak per case while the work section holds and slides sideways, and the contact section lands back on the map the page started with. The map is an SVG drawn at build time from the same noise function as the WebGL2 terrain, so the first thing anyone sees costs no GPU work; on a first visit a survey line sweeps down the screen and reveals it (a clip and a transform, so the compositor runs it alone). The terrain starts once someone moves, touches, scrolls or types, or once the page is idle on a phone, never on a software renderer, and it never freezes while it is on screen: if the GPU takes the canvas back (iOS does, from background tabs), a fresh one starts when the page is in front again. The camera leans a few degrees toward a mouse, and with a phone's tilt where the browser reports it without a permission prompt (this site never raises one). A tap or click on the page, anywhere that is not a link, a button or a field, sends rings across the ground from the point under it.
- framebudget measures every frame the page draws, fed from the same `requestAnimationFrame` loop, and turns the terrain down a tier when frames get slow; the bottom tier still draws, softer. Each tier is judged on its own frames (the sampler is cleared after a change, or the window's old frames would drop a second tier on the first one's evidence), and when even the fastest frames are slow the page treats that as the display's cadence (a phone in Low Power Mode at 30 fps) rather than jank. Each tier's mesh is built once and switched, not rebuilt. The readout in the corner is live.
- The stress test on the home page runs its own framebudget instance. Its load is real CPU time spent per particle, so dropping a tier genuinely makes the frames fit again, and the rest of the page keeps its tier.
- The on-sale simulator on the boxoffice page is a discrete-event model in `src/scripts/onsale-sim.ts`, kept apart from the drawing so it can run outside the browser. Run 500 times with its defaults, read-then-write oversold in every run (48 tickets on median) and the conditional update in none.
- The letters of the name sit in boxes of their resting width, computed from the font, so the width animation reshapes glyphs without shifting the layout. With a mouse they lean away from the pointer; on a touch screen the press runs across the name as you scroll it away, and follows the phone's tilt.
- Every script ships as a file and inline scripts are allowed by hash, so the Content-Security-Policy stays at `'self'` plus two hashes. `tools/headers.mjs` computes it from the built HTML, with a separate policy for each demo.
- Motion beyond the terrain is GSAP (ScrollTrigger, SplitText) with Lenis for wheel scrolling, loaded once the page is idle and not at all for people who ask for reduced motion: the work section that holds and slides (pinned by ScrollTrigger on wide screens, held by CSS `position: sticky` on phones, where a script-driven pin shivers under touch scrolling), capability cards that stack, a statement that fills in word by word, a career line that draws itself, section titles that rise letter by letter as their width axis opens. About and the recommendations are a paper chapter: the palette turns over to ink on paper, with the same field printed behind the text, and it arrives as a sheet. With a mouse, link labels roll and covers lean toward the pointer. Dimmed states stay above WCAG contrast. The cursor rings follow the system cursor rather than replace it. It is set up one task at a time so it never blocks the main thread for long, and all of it sits on top of a page that is complete without it.
- Sound is optional and off by default, and every sound reports something on the page: a crowd that swells with the traffic in the introduction, one note per case as its peak lights, a tick per request, a click per sale and a knock per oversold ticket in the on-sale, and a hum that roughens with the frame time in the stress test. It is synthesised with Web Audio, keeps its low sounds within what a phone speaker can play, and the bars in the buttons show the actual signal. "Hear it" buttons sit next to the two demos where sound carries data.
- Every case with something to show has a reel: a short recording of the project itself (the cadence interview with a follow-up streaming in, the NHCS app moving through a trip, framebudget dropping tiers under load, glaze warping with the scroll, the Rock in Rio 2026 homepage). The cover is the recording's own frame, so the video takes over without a cut. Reels play in the atlas for the current case and on case pages, with a pause button whose ring shows the loop; lab cards and the work list preview play on hover. Nothing is fetched with reduced motion, data saving or a slow connection, and reels that start on their own wait for the visitor to do something (or a few quiet seconds), so a fresh page keeps its bandwidth for what it needs. The boxoffice cover has no screen to record, so it acts out its point: the count runs to 500, ticket 501 arrives and is stamped refused.
- The reels are recorded, not screen-captured: `tools/reels` drives each demo in headless Chrome on a virtual clock, where timers, `requestAnimationFrame`, CSS animations and media all advance only between screenshots. A frame can take as long as software rendering needs and the video still plays back at an even 30 fps; a main thread blocked on purpose (framebudget's load) still shows as a stutter, because the time a busy loop burns pushes the next frame back. WebGPU canvases do not reach headless screenshots, so glaze's is read back and mirrored into a 2D canvas before each one.
- Page transitions are native cross-document View Transitions: the next page opens from the point you clicked, with contour lines on its edge. There is no client-side router.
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

## Recording the reels

```sh
sh tools/build.sh && node tools/serve.mjs dist 4400 &   # dist/ with its headers, and byte ranges
npm i --no-save playwright                               # once; uses the installed Chrome
node tools/reels/record.mjs cadence                      # or nhcs, framebudget, glaze
python3 tools/reels/rir.py .reels/f-rir && node tools/reels/encode.mjs .reels/f-rir .reels/rock-in-rio-lisboa
```

Each run writes frames, 1280 and 1600 px MP4s and the cover frame to `.reels/`; they go into `src/assets/work/<slug>/` as `reel-1280.mp4`, `reel-1600.mp4` and `cover.webp`, and `reel.at` in `src/data/work.ts` is the second the cover was taken from. The Rock in Rio reel is built from captures of the archived 2026 site in `tools/reels/rir/`, since the site itself is gone. Needs ffmpeg and Python with Pillow and NumPy.

## License

The code is MIT. The case study text, the screenshots and the RF logo are not covered by it; the Rock in Rio screenshots belong to Rock in Rio. Mona Sans and JetBrains Mono are under the SIL Open Font License.

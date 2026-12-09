import { FrameBudget } from '../vendor/framebudget/index.js';
import { createTicker } from './ticker';
import type { KineticHandle } from './kinetic';
import type { TerrainHandle, Tier } from './terrain';

const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

let field: TerrainHandle | null = null;

const ticker = createTicker();
const fb = new FrameBudget({
  target: 60,
  onTierChange: (tier: Tier) => {
    // Measure the new tier on its own frames. Without this the sliding
    // window still holds the frames that caused the drop, and the controller
    // drops a second tier on evidence from the first: full straight to
    // minimal, when one step was enough.
    fbx.sampler.clear();
    fbx.controller.forget();
    field?.setTier(tier);
    renderHud();
  },
});
// framebudget keeps its sampler and controller public; the page reaches in
// for two things the defaults get wrong here (see onTierChange and below).
const fbx = fb as unknown as {
  sampler: { clear(): void; ready: boolean; percentile(p: number): number };
  controller: { forget(): void };
  budgetMs: number;
  dropMs: number;
};
// A display or a battery saver that caps the page at 30 fps (an iPhone in
// Low Power Mode) delivers every frame at 33 ms. Against a 60 fps budget each
// one reads as dropped and the controller degrades a page that is running
// as fast as it is allowed to. So: if even the fastest tenth of recent frames
// is slow, that is the display's cadence, not jank, and a frame only counts
// as dropped when it misses that cadence.
let cadenceAt = 0;
const checkCadence = (t: number) => {
  if (t - cadenceAt < 1000 || !fbx.sampler.ready) return;
  cadenceAt = t;
  const fastest = fbx.sampler.percentile(0.1);
  const drop = fastest > 26 ? fastest * 1.5 : fbx.budgetMs * 1.5;
  if (Math.abs(drop - fbx.dropMs) > 1) fbx.dropMs = drop;
};
// The stress test can borrow the HUD for its own budget; while it does, the
// page's budget is paused so the deliberate load does not count against it.
let hudBudget: Pick<FrameBudget, 'report'> = fb;
let fbPaused = false;
ticker.onFrame((t) => {
  if (fbPaused) return;
  fb.frame(t);
  checkCadence(t);
});

/* ---------- a note for whoever opens the console ---------- */

console.log(
  '%cHello, fellow developer.%c\n\nThe ground behind this page is one WebGL2 mesh, its camera moved by your scroll; framebudget (mine, open source) turns it down if your device struggles. Press X for the x-ray, or read the source: https://github.com/eimaieros/portfolio\n\nHiring? eimaieros@gmail.com',
  'font: 700 15px/1.4 system-ui, sans-serif; color: #ff5b2e',
  'font: 13px/1.5 ui-monospace, monospace; color: inherit',
);

/* ---------- page transitions: remember where the click was ---------- */

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
  if (!a || a.target === '_blank' || a.hasAttribute('download') || a.origin !== location.origin) return;
  const href = a.href.split('#')[0];
  if (href === location.href.split('#')[0]) return;
  // Names that should only morph when this exact link is the one followed
  // (the next-case title would otherwise pair up with the work list).
  a.querySelectorAll<HTMLElement>('[data-vt-name]').forEach((el) => {
    el.style.viewTransitionName = el.dataset.vtName ?? '';
  });
  let { clientX: x, clientY: y } = e;
  if (e.detail === 0) {
    // Keyboard: open from the middle of the link instead of the corner.
    const r = a.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  }
  // localStorage, not sessionStorage: the next page is usually prerendered
  // already, and a prerendered page keeps the session storage it started with.
  try {
    localStorage.setItem('vt-from', JSON.stringify({ x: Math.round(x), y: Math.round(y), t: Date.now(), href }));
  } catch {
    // Storage can be off; the page then uses the plain transition.
  }
});

/* ---------- header ---------- */

const header = document.querySelector<HTMLElement>('.site-header');
const onScroll = () => {
  if (header) header.dataset.scrolled = String(scrollY > 12);
};
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ---------- reveal on scroll ---------- */

const reveals = document.querySelectorAll<HTMLElement>('[data-reveal]');
if ('IntersectionObserver' in window && reveals.length) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
  );
  reveals.forEach((el) => io.observe(el));
} else {
  reveals.forEach((el) => el.classList.add('is-in'));
}

/* ---------- HUD ---------- */

const hud = document.querySelector<HTMLElement>('[data-hud]');
const hudTier = hud?.querySelector<HTMLElement>('[data-hud-tier]');
const hudP95 = hud?.querySelector<HTMLElement>('[data-hud-p95]');
const hudFps = hud?.querySelector<HTMLElement>('[data-hud-fps]');

function renderHud() {
  if (!hud) return;
  const r = hudBudget.report();
  const tier = reducedMotion.matches ? 'still' : r.tier;
  hud.dataset.tier = r.tier;
  if (hudTier) hudTier.textContent = tier;
  if (r.samples < 10) {
    if (hudP95) hudP95.textContent = 'p95 —';
    if (hudFps) hudFps.textContent = 'idle';
    return;
  }
  if (hudP95) hudP95.textContent = `p95 ${r.p95Ms.toFixed(1)} ms`;
  if (hudFps) hudFps.textContent = `${Math.round(r.fps)} fps`;
}
if (hud) {
  hud.closest<HTMLElement>('[data-hud-wrap]')?.removeAttribute('hidden');
  renderHud();
  setInterval(() => !document.hidden && renderHud(), 500);
}

/* ---------- hero: kinetic name + live field ---------- */

const kinetic = document.querySelector<HTMLElement>('.kinetic');
let kineticName: KineticHandle | null = null;
if (kinetic && !reducedMotion.matches) {
  import('./kinetic').then(({ startKinetic }) => {
    kineticName = startKinetic(kinetic, ticker, !finePointer.matches);
  });
}

/* ---------- phone tilt: the camera and the name lean with it ---------- */

/**
 * Tilt in [-1, 1] on each axis, measured against where the phone has rested
 * for the last few seconds: holding it at any angle reads as level and only
 * movement counts. Browsers that allow orientation by default (Chrome on
 * Android) send readings; where it takes a permission prompt (iOS), none
 * arrive, because this site never raises that prompt unasked, and the page
 * simply has no tilt. So: listen, and use whatever comes.
 */
function watchTilt(listener: (x: number, y: number) => void) {
  if (!('DeviceOrientationEvent' in window)) return;
  let base: { g: number; b: number } | null = null;
  let last = 0;
  let sentX = 0;
  let sentY = 0;
  // A little dead zone: a hand is never still, and sensor noise should not
  // keep the terrain drawing at full rate.
  const dead = (v: number) => (Math.sign(v) * Math.max(0, Math.abs(v) - 0.06)) / 0.94;
  addEventListener('deviceorientation', (e) => {
    if (e.gamma == null || e.beta == null) return;
    const now = performance.now();
    const dt = last ? Math.min(0.25, (now - last) / 1000) : 0;
    last = now;
    if (!base) base = { g: e.gamma, b: e.beta };
    const k = 1 - Math.exp(-dt / 2.5);
    base.g += (e.gamma - base.g) * k;
    base.b += (e.beta - base.b) * k;
    let dx = (e.gamma - base.g) / 16;
    let dy = (e.beta - base.b) / 16;
    // Sideways, the axes swap.
    const angle = screen.orientation?.angle ?? 0;
    if (angle === 90) [dx, dy] = [dy, -dx];
    else if (angle === 270 || angle === -90) [dx, dy] = [-dy, dx];
    else if (angle === 180) [dx, dy] = [-dx, -dy];
    const x = dead(Math.max(-1, Math.min(1, dx)));
    const y = dead(Math.max(-1, Math.min(1, dy)));
    if (Math.abs(x - sentX) < 0.01 && Math.abs(y - sentY) < 0.01) return;
    sentX = x;
    sentY = y;
    listener(x, y);
  });
}

if (!finePointer.matches && !reducedMotion.matches) {
  watchTilt((x, y) => {
    field?.lean(x, y);
    kineticName?.tilt(x, y);
  });
}

/* ---------- the flight: scroll position drives the terrain across the page ---------- */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const scene = document.querySelector<HTMLElement>('[data-scene]');
const world = document.querySelector<HTMLElement>('[data-world]');
const meterLabel = scene?.querySelector<HTMLElement>('[data-meter-label]');
const marks = [...document.querySelectorAll<HTMLElement>('[data-mark]')];
let flight = 0;
let flightQueued = false;
let anchors: { y: number; t: number }[] = [];

/**
 * Anchors map scroll positions to points of the flight: the introduction
 * covers 0–1, and every section marked data-flight="from[,to]" adds its own
 * (from at its top, to when its end reaches the bottom of the screen).
 */
function measureFlight() {
  const list: { y: number; t: number }[] = [];
  const top = (el: Element) => el.getBoundingClientRect().top + scrollY;
  const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  if (scene) {
    const y = top(scene);
    list.push({ y, t: 0 }, { y: y + scene.offsetHeight - innerHeight, t: 1 });
  }
  document.querySelectorAll<HTMLElement>('[data-flight]').forEach((el) => {
    // A pinned section lives inside a spacer that holds its scroll length.
    const box = el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el;
    const [from, to] = (el.dataset.flight ?? '').split(',').map(Number);
    const y = top(box);
    if (!Number.isNaN(from)) list.push({ y, t: from });
    if (to !== undefined && !Number.isNaN(to)) list.push({ y: y + box.offsetHeight - innerHeight, t: to });
  });
  list.sort((p, q) => p.t - q.t);
  let last = -Infinity;
  for (const anchor of list) {
    anchor.y = Math.min(Math.max(anchor.y, last), max);
    last = anchor.y;
  }
  anchors = list;
}

function flightAt(y: number) {
  if (!anchors.length) return 0;
  if (y <= anchors[0].y) return anchors[0].t;
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i - 1];
    const b = anchors[i];
    if (y <= b.y) return b.y > a.y ? a.t + ((y - a.y) / (b.y - a.y)) * (b.t - a.t) : b.t;
  }
  return anchors[anchors.length - 1].t;
}

// How much the ground is dimmed under each stretch of the page: not at all
// while it is the subject, more where there is text to read.
const DIM = [0, 0, 0.08, 0.08, 0.5, 0.6, 0];
const dimAt = (t: number) => {
  const k = Math.min(DIM.length - 2, Math.floor(t));
  return DIM[k] + (DIM[k + 1] - DIM[k]) * smooth(0, 1, t - k);
};

// The scroll writes four numbers per frame. They go straight onto the
// elements that use them, and only when they change: a custom property set on
// an ancestor makes the browser recompute the style of everything under it,
// every frame, which a phone feels.
const worldShade = world?.querySelector<HTMLElement>('.world__shade') ?? null;
const worldDim = world?.querySelector<HTMLElement>('.world__dim') ?? null;
const meterBox = scene?.querySelector<HTMLElement>('.scene__meter') ?? null;
const meterBar = scene?.querySelector<HTMLElement>('.scene__bar span') ?? null;
const written = new Map<object, string>();
const write = (el: HTMLElement | null, prop: 'opacity' | 'transform', value: string) => {
  if (!el || written.get(el) === value) return;
  written.set(el, value);
  el.style[prop] = value;
};
let meterWord = '';

function updateFlight() {
  flightQueued = false;
  const t = flightAt(scrollY);
  flight = t;
  field?.setFlight(t);
  const s = clamp01(t);
  write(worldShade, 'opacity', (smooth(0.05, 0.18, s) * (1 - smooth(1, 1.4, t))).toFixed(3));
  write(worldDim, 'opacity', dimAt(t).toFixed(3));
  write(meterBox, 'opacity', (smooth(0.1, 0.18, s) * (1 - smooth(0.94, 1, t))).toFixed(3));
  write(meterBar, 'transform', `scaleX(${(smooth(0.38, 0.68, s) * (1 - 0.4 * smooth(0.78, 1, s)) + 0.04).toFixed(3)})`);
  const word = s < 0.38 ? 'quiet' : s < 0.58 ? 'rising' : s < 0.78 ? 'peak' : 'holding';
  if (meterLabel && word !== meterWord) {
    meterWord = word;
    meterLabel.textContent = word;
  }
}

const queueFlight = () => {
  if (flightQueued) return;
  flightQueued = true;
  requestAnimationFrame(updateFlight);
};

if (scene || world) {
  const remeasure = () => {
    measureFlight();
    updateFlight();
  };
  addEventListener('scroll', queueFlight, { passive: true });
  addEventListener('resize', remeasure, { passive: true });
  addEventListener('load', remeasure, { once: true });
  document.fonts?.ready.then(remeasure);
  // The motion layer pins sections, which changes every position below them.
  document.addEventListener('motion:refresh', remeasure);
  remeasure();
}

// The motion layer says which case is in front; its peak rises and lights.
document.addEventListener('flight:focus', (e) => field?.setFocus((e as CustomEvent<number>).detail));

const fieldHost = document.querySelector<HTMLElement>('[data-field]');
if (fieldHost && !reducedMotion.matches) {
  // The terrain starts on the first sign of a person: a pointer, a touch, a
  // key or a scroll. Until then the SVG poster is the stage, which keeps the
  // first load free of GPU work.
  const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
  let begun = false;
  // On a first visit the survey line reveals the map (CSS); the live terrain
  // takes over once it has finished, not halfway through it.
  const introUntil = root.classList.contains('intro') ? performance.now() + 1850 : 0;
  const begin = () => {
    if (begun) return;
    const wait = introUntil - performance.now();
    if (wait > 0) {
      setTimeout(begin, wait);
      return;
    }
    begun = true;
    events.forEach((ev) => removeEventListener(ev, begin));
    start();
  };
  // A phone can take the GPU back from a background tab (iOS does it often);
  // the canvas is lost and the poster shows. Start again once the page is
  // in front, a few times at most, rather than leave a frozen map for good.
  let restarts = 0;
  fieldHost.addEventListener('terrain:lost', () => {
    field = null;
    if (restarts++ >= 3) return;
    const again = () => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', again);
      setTimeout(start, 400);
    };
    if (document.hidden) document.addEventListener('visibilitychange', again);
    else again();
  });
  const start = () => {
    import('./terrain').then(({ startTerrain }) => {
      field = startTerrain(fieldHost, ticker, !finePointer.matches);
      field?.setTier(fb.report().tier as Tier);
      field?.setFlight(flight);
      if (marks.length) {
        // Labels ride on the summits of the case peaks.
        // Nothing is written that has not changed: an attribute set to the
        // value it already has still costs the browser a style check, sixty
        // times a second.
        const shownMarks = marks.map(() => '');
        const placed = marks.map(() => '');
        field?.onPeaks((points) => {
          points.forEach((p, i) => {
            const mark = marks[i];
            if (!mark) return;
            // Labels belong to the work: they show while the cases are on screen.
            const on = String(p.on && flight > 1.6 && flight < 3.05);
            if (on !== shownMarks[i]) {
              shownMarks[i] = on;
              mark.dataset.on = on;
            }
            const at = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
            if (at !== placed[i]) {
              placed[i] = at;
              mark.style.transform = at;
            }
          });
        });
      }
    });
  };
  const arm = () => {
    events.forEach((ev) => addEventListener(ev, begin, { passive: true, once: true }));
    // A phone has no pointer moving over the page to wake it, and the first
    // touch may be a while coming: once the page is idle, start anyway, so
    // the opening map is already drifting when the intro ends.
    if (!finePointer.matches) {
      if ('requestIdleCallback' in window) requestIdleCallback(begin, { timeout: 2500 });
      else setTimeout(begin, 300);
    }
  };
  if (document.readyState === 'complete') arm();
  else addEventListener('load', arm, { once: true });
}

/* ---------- motion layer: smooth scroll, reveals, the work atlas, cursor ---------- */

if (!reducedMotion.matches) {
  // After the page has loaded and the main thread is quiet: the motion layer
  // only matters once someone scrolls, so it stays out of the first paint.
  const loadMotion = () => import('./motion').then(({ startMotion }) => startMotion({ ticker, fine: finePointer.matches }));
  const whenIdle = () =>
    'requestIdleCallback' in window ? requestIdleCallback(loadMotion, { timeout: 1200 }) : setTimeout(loadMotion, 200);
  if (document.readyState === 'complete') whenIdle();
  else addEventListener('load', whenIdle, { once: true });
}

/* ---------- sound, only if asked for ---------- */

const soundToggle = document.querySelector<HTMLButtonElement>('[data-sound]');
if (soundToggle) {
  import('./sound').then(({ startSound }) => startSound(soundToggle, () => flight));
}

/* ---------- numbers that count up when they arrive ---------- */

const counters = document.querySelectorAll<HTMLElement>('[data-count]');
if (counters.length && 'IntersectionObserver' in window && !reducedMotion.matches) {
  const run = (el: HTMLElement) => {
    const target = Number(el.dataset.count);
    const decimals = Number(el.dataset.decimals ?? 0);
    const suffix = el.dataset.suffix ?? '';
    if (!target) return;
    const duration = 1400;
    // Start from the first frame's own timestamp: a rAF timestamp can be a
    // few ms older than performance.now() taken earlier in the same frame,
    // and a negative t once printed a negative number for a frame.
    let start = -1;
    const step = (now: number) => {
      if (start < 0) start = now;
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = 1 - Math.pow(2, -10 * t);
      el.textContent = `${(target * (t === 1 ? 1 : eased)).toFixed(decimals)}${suffix}`;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const countIo = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        countIo.unobserve(entry.target);
        run(entry.target as HTMLElement);
      }
    },
    { threshold: 0.6 },
  );
  counters.forEach((el) => countIo.observe(el));
}

reducedMotion.addEventListener('change', (e) => {
  if (e.matches) {
    field?.destroy();
    field = null;
  }
});

/* ---------- work list preview ---------- */

const list = document.querySelector<HTMLElement>('[data-work-list]');
const preview = document.querySelector<HTMLElement>('[data-work-preview]');
if (list && preview && finePointer.matches) {
  import('./preview').then(({ startPreview }) => startPreview(list, preview, ticker));
}

/* ---------- stress test ---------- */

const stress = document.querySelector<HTMLElement>('[data-stress]');
if (stress && 'IntersectionObserver' in window) {
  const near = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      import('./stress').then(({ startStress }) =>
        startStress(stress, {
          ticker,
          hold(budget) {
            fbPaused = budget !== null;
            hudBudget = budget ?? fb;
            // Frames from before the pause are not evidence about after it.
            if (!budget) fb.clock.reset();
            if (hud) hud.dataset.source = budget ? 'lab' : 'page';
            renderHud();
          },
        }),
      );
    },
    { rootMargin: '400px 0px' },
  );
  near.observe(stress);
}

/* ---------- on-sale simulator (boxoffice) ---------- */

const onsale = document.querySelector<HTMLElement>('[data-onsale]');
if (onsale) import('./onsale').then(({ startOnsale }) => startOnsale(onsale));

/* ---------- sideways scrollers can be reached by keyboard ---------- */

// Code samples and the flow diagram scroll sideways on a phone. A scroller
// that cannot take focus cannot be scrolled from a keyboard, so the ones
// that actually overflow become focusable, and stop being when they fit.
const scrollers = document.querySelectorAll<HTMLElement>('pre, .flow');
if (scrollers.length && 'ResizeObserver' in window) {
  const mark = () =>
    scrollers.forEach((el) => {
      const scrolls = el.scrollWidth > el.clientWidth + 1;
      const isPre = el.tagName === 'PRE';
      if (scrolls) {
        el.tabIndex = 0;
        if (isPre) {
          el.setAttribute('role', 'group');
          el.setAttribute('aria-label', 'Code sample, scrolls sideways');
        }
      } else if (el.hasAttribute('tabindex')) {
        el.removeAttribute('tabindex');
        if (isPre) {
          el.removeAttribute('role');
          el.removeAttribute('aria-label');
        }
      }
    });
  new ResizeObserver(mark).observe(document.documentElement);
}

/* ---------- glaze on case galleries ---------- */

const shots = document.querySelectorAll('[data-glaze] img');
if (shots.length && 'gpu' in navigator && finePointer.matches && !reducedMotion.matches) {
  const go = () =>
    import('../vendor/glaze/index.js')
      .then(({ glaze }) => glaze('[data-glaze] img', { effect: 'reveal', budget: fb }))
      .catch(() => {});
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 2500 });
  else setTimeout(go, 1200);
}

/* ---------- project reels ---------- */

// Screen recordings over the case covers (reels.ts). They start after the
// page has loaded, and only where motion and data allow.
if (document.querySelector('video[data-reel]')) {
  const startReels = () => import('./reels').then(({ startReels }) => startReels());
  if (document.readyState === 'complete') void startReels();
  else addEventListener('load', () => void startReels(), { once: true });
}

/* ---------- boxoffice cover ---------- */

if (document.querySelector('svg[data-boxart]')) void import('./boxart').then(({ startBoxArt }) => startBoxArt());

/* ---------- copy email ---------- */

document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((btn) => {
  const note = document.getElementById(btn.getAttribute('aria-describedby') ?? '');
  btn.addEventListener('click', async () => {
    const text = btn.dataset.copy ?? '';
    try {
      await navigator.clipboard.writeText(text);
      if (note) note.textContent = 'Copied. Paste it anywhere.';
    } catch {
      location.href = `mailto:${text}`;
      return;
    }
    setTimeout(() => note && (note.textContent = ''), 4000);
  });
});

/* ---------- Lisbon clock ---------- */

const clock = document.querySelector<HTMLElement>('[data-clock]');
if (clock) {
  const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Lisbon' });
  const tick = () => (clock.textContent = fmt.format(new Date()));
  tick();
  setInterval(tick, 20000);
}

/* ---------- x-ray ---------- */

const xrayBtn = document.querySelector<HTMLButtonElement>('[data-xray-toggle]');
const setXray = (on: boolean) => {
  root.classList.toggle('xray', on);
  xrayBtn?.setAttribute('aria-pressed', String(on));
  try {
    sessionStorage.setItem('xray', on ? '1' : '0');
  } catch {
    /* storage can be unavailable; the toggle still works for this page */
  }
};
try {
  if (sessionStorage.getItem('xray') === '1') setXray(true);
} catch {
  /* ignore */
}
xrayBtn?.addEventListener('click', () => setXray(!root.classList.contains('xray')));
addEventListener('keydown', (e) => {
  if (e.key !== 'x' && e.key !== 'X') return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target as HTMLElement;
  if (t.closest('input, textarea, select, [contenteditable]')) return;
  setXray(!root.classList.contains('xray'));
});

/* ---------- print (CV) ---------- */

document.querySelectorAll<HTMLButtonElement>('[data-print]').forEach((btn) => btn.addEventListener('click', () => print()));

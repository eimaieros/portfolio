import { FrameBudget } from '../vendor/framebudget/index.js';
import { createTicker } from './ticker';
import type { FieldHandle, Tier } from './field';

const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

let field: FieldHandle | null = null;

const ticker = createTicker();
const fb = new FrameBudget({
  target: 60,
  onTierChange: (tier: Tier) => {
    field?.setTier(tier);
    renderHud();
  },
});
ticker.onFrame((t) => fb.frame(t));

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
  const r = fb.report();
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
  hud.hidden = false;
  renderHud();
  setInterval(() => !document.hidden && renderHud(), 500);
}

/* ---------- hero: kinetic name + live field ---------- */

const kinetic = document.querySelector<HTMLElement>('.kinetic');
if (kinetic && finePointer.matches && !reducedMotion.matches) {
  import('./kinetic').then(({ startKinetic }) => startKinetic(kinetic, ticker));
}

const fieldHost = document.querySelector<HTMLElement>('[data-field]');
if (fieldHost && !reducedMotion.matches) {
  // The live field starts on the first sign of a person: a pointer, a touch,
  // a key or a scroll. Until then the SVG poster is the hero, which keeps the
  // first load free of GPU work.
  const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
  const begin = () => {
    events.forEach((ev) => removeEventListener(ev, begin));
    import('./field').then(({ startField }) => {
      field = startField(fieldHost, ticker, !finePointer.matches);
      field?.setTier(fb.report().tier as Tier);
    });
  };
  const arm = () => events.forEach((ev) => addEventListener(ev, begin, { passive: true, once: true }));
  if (document.readyState === 'complete') arm();
  else addEventListener('load', arm, { once: true });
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

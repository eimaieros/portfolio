/**
 * "Try to break this page."
 *
 * Add load makes every particle expensive to draw, so the cost of a frame
 * scales with the quality tier, the way real rendering cost does. framebudget
 * sees frames go over budget and drops a tier; less is drawn, the frame fits
 * again, and the page is smooth with the load still on. Later it retries the
 * higher tier, fails fast, and waits longer before the next attempt.
 *
 * The experiment runs its own FrameBudget, so the rest of the page keeps its
 * tier. While it runs, the page's HUD shows the experiment's numbers.
 */
import { FrameBudget } from '../vendor/framebudget/index.js';
import type { Ticker } from './ticker';

type Tier = 'full' | 'reduced' | 'minimal';

const SHARE: Record<Tier, number> = { full: 1, reduced: 0.3, minimal: 0 };
const PARTICLES = 1400;
const HISTORY_MS = 30000;
const SAMPLE_MS = 100;
const AUTO_STOP_MS = 45000;
const TIER_INDEX: Record<Tier, number> = { full: 0, reduced: 1, minimal: 2 };

const STATE: Record<Tier, string> = {
  full: `Full: ${PARTICLES.toLocaleString('en-GB')} particles, with trails`,
  reduced: `Reduced: ${Math.round(PARTICLES * SHARE.reduced)} particles, no trails`,
  minimal: 'Minimal: the animation stops, the page does not',
};

export interface StressHost {
  ticker: Ticker;
  /** Show this budget in the page HUD and pause the page's own, or hand both back. */
  hold(budget: FrameBudget | null): void;
}

export function startStress(root: HTMLElement, host: StressHost): void {
  const q = <T extends Element>(s: string) => root.querySelector<T>(s);
  const canvas = q<HTMLCanvasElement>('[data-stress-canvas]');
  const framesCv = q<HTMLCanvasElement>('[data-stress-frames]');
  const tiersCv = q<HTMLCanvasElement>('[data-stress-tiers]');
  const toggle = q<HTMLButtonElement>('[data-stress-toggle]');
  const slider = q<HTMLInputElement>('[data-stress-ms]');
  const sliderOut = q<HTMLOutputElement>('[data-stress-ms-out]');
  const tierEl = q<HTMLElement>('[data-stress-tier]');
  const p95El = q<HTMLElement>('[data-stress-p95]');
  const stateEl = q<HTMLElement>('[data-stress-state]');
  if (!canvas || !framesCv || !tiersCv || !toggle || !slider) return;
  const ctx = canvas.getContext('2d');
  const fctx = framesCv.getContext('2d');
  const tctx = tiersCv.getContext('2d');
  if (!ctx || !fctx || !tctx) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // The optional sound hears tier changes and the frame time (see sound.ts).
  let lastTier: Tier | null = null;
  const lab = new FrameBudget({
    target: 60,
    window: 30,
    adaptToDevice: false,
    onTierChange: (tier: Tier) => showTier(tier),
  });

  let loadMs = Number(slider.value);
  let active = false;
  let holding = false;
  let stopAt = 0;
  let visible = false;
  let lastT = 0;
  let lastSample = 0;
  let time = 0;
  let dpr = 1;
  const size = { w: 1, h: 1, fw: 1, fh: 1, tw: 1, th: 1 };
  const deltas: number[] = [];
  const history: { tier: number; load: boolean }[] = [];

  // Particles live in unit space and drift through a slow curl-ish field.
  const px = new Float32Array(PARTICLES);
  const py = new Float32Array(PARTICLES);
  const seed = (i: number) => {
    px[i] = Math.random();
    py[i] = Math.random();
  };
  for (let i = 0; i < PARTICLES; i++) seed(i);

  const fit = (c: HTMLCanvasElement) => {
    const r = c.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    return [w, h] as const;
  };

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    [size.w, size.h] = fit(canvas);
    [size.fw, size.fh] = fit(framesCv);
    [size.tw, size.th] = fit(tiersCv);
    ctx.fillStyle = '#111113';
    ctx.fillRect(0, 0, size.w, size.h);
    drawField(lab.tier as Tier, true);
    drawFrames();
    drawTiers();
  };

  function showTier(tier: Tier) {
    if (tierEl) tierEl.textContent = tier;
    if (stateEl) stateEl.textContent = reduced.matches ? 'Minimal: your system asks for less motion' : STATE[tier];
    root.dataset.tier = tier;
    if (lastTier && lastTier !== tier) {
      document.dispatchEvent(new CustomEvent('sound:tier', { detail: TIER_INDEX[tier] < TIER_INDEX[lastTier] }));
    }
    lastTier = tier;
  }

  const drawField = (tier: Tier, still = false, dt = 1 / 60) => {
    const { w, h } = size;
    const count = Math.round(PARTICLES * SHARE[tier]);
    if (tier === 'minimal' || reduced.matches) {
      if (!still && root.dataset.frozen === 'true') return;
      root.dataset.frozen = 'true';
      ctx.fillStyle = 'rgba(17,17,19,0.8)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(237,235,230,0.16)';
      const step = 22 * dpr;
      for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) ctx.fillRect(x, y, dpr, dpr);
      return;
    }
    root.dataset.frozen = 'false';
    // Full keeps trails by fading the last frame; reduced clears it. The fade
    // and the step scale with the frame time, so trails last as long and the
    // field moves as fast on a 60 Hz screen as on a 240 Hz one.
    const k = Math.min(dt, 0.05) * 60;
    const fade = 1 - Math.pow(1 - 0.16, k);
    ctx.fillStyle = tier === 'full' ? `rgba(17,17,19,${fade.toFixed(3)})` : '#111113';
    ctx.fillRect(0, 0, w, h);
    const len = (tier === 'full' ? 7 : 4) * dpr;
    ctx.lineWidth = 1.2 * dpr;
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? 'rgba(237,235,230,0.55)' : 'rgba(255,91,46,0.95)';
      ctx.beginPath();
      for (let i = pass; i < count; i += pass === 0 ? 1 : 11) {
        if (pass === 0 && i % 11 === 1) continue;
        const x = px[i];
        const y = py[i];
        const a = Math.sin(x * 5.1 + time * 0.35) * 1.7 + Math.cos(y * 4.3 - time * 0.27) * 1.3;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        if (!still) {
          px[i] = x + dx * 0.0011 * k;
          py[i] = y + dy * 0.0011 * k;
          if (px[i] < 0 || px[i] > 1 || py[i] < 0 || py[i] > 1) seed(i);
        }
        const sx = px[i] * w;
        const sy = py[i] * h;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - dx * len, sy - dy * len);
      }
      ctx.stroke();
    }
  };

  const drawFrames = () => {
    const { fw: w, fh: h } = size;
    fctx.clearRect(0, 0, w, h);
    const max = 50;
    const y = (ms: number) => h - (Math.min(ms, max) / max) * h;
    fctx.fillStyle = 'rgba(237,235,230,0.22)';
    fctx.fillRect(0, Math.round(y(1000 / 60)), w, dpr);
    fctx.fillStyle = 'rgba(255,176,32,0.5)';
    fctx.fillRect(0, Math.round(y(25)), w, dpr);
    const n = 90;
    const bw = w / n;
    const start = Math.max(0, deltas.length - n);
    for (let i = start; i < deltas.length; i++) {
      const d = deltas[i];
      fctx.fillStyle = d > 25 ? '#ff5b2e' : d > 18 ? '#ffb020' : '#3ddc97';
      const top = y(d);
      fctx.fillRect((i - start) * bw, top, Math.max(1, bw - dpr), h - top);
    }
  };

  const drawTiers = () => {
    const { tw: w, th: h } = size;
    tctx.clearRect(0, 0, w, h);
    const lane = (k: number) => Math.round((h / 3) * (k + 0.5));
    const n = HISTORY_MS / SAMPLE_MS;
    const sx = w / n;
    const start = Math.max(0, history.length - n);
    const off = n - (history.length - start);
    // Load periods as bands, one rectangle per run.
    tctx.fillStyle = 'rgba(255,91,46,0.14)';
    let runFrom = -1;
    for (let i = start; i <= history.length; i++) {
      const on = i < history.length && history[i].load;
      if (on && runFrom < 0) runFrom = i;
      if (!on && runFrom >= 0) {
        const x0 = Math.round((off + runFrom - start) * sx);
        const x1 = i < history.length ? Math.round((off + i - start) * sx) : w;
        tctx.fillRect(x0, 0, x1 - x0, h);
        runFrom = -1;
      }
    }
    tctx.fillStyle = 'rgba(237,235,230,0.1)';
    for (let k = 0; k < 3; k++) tctx.fillRect(0, lane(k), w, dpr);
    if (history.length < 2) return;
    tctx.strokeStyle = '#edebe6';
    tctx.lineWidth = 1.6 * dpr;
    tctx.beginPath();
    for (let i = start; i < history.length; i++) {
      const x = (off + i - start) * sx;
      const yy = lane(history[i].tier);
      if (i === start) tctx.moveTo(x, yy);
      else {
        tctx.lineTo(x, lane(history[i - 1].tier));
        tctx.lineTo(x, yy);
      }
    }
    tctx.lineTo(w, lane(history[history.length - 1].tier));
    tctx.stroke();
  };

  const setActive = (on: boolean) => {
    active = on;
    stopAt = on ? performance.now() + AUTO_STOP_MS : 0;
    toggle.textContent = on ? 'Stop the load' : 'Add load';
    root.dataset.loading = String(on);
    if (!on) document.dispatchEvent(new CustomEvent('sound:stress', { detail: { active: false, p95: 0 } }));
    if (on && !holding) {
      holding = true;
      host.hold(lab);
    }
    sub.wake();
  };

  const release = () => {
    if (!holding) return;
    holding = false;
    host.hold(null);
  };

  const coarse = matchMedia('(pointer: coarse)').matches;
  let fieldDt = 0;
  let lastField = 0;
  const sub = host.ticker.add((dt, t) => {
    if (!visible && !active) {
      lastT = 0;
      return false;
    }
    const now = performance.now();
    if (active && (now > stopAt || !visible)) setActive(false);
    lab.frame(t);
    if (lastT) {
      const d = t - lastT;
      if (d < 250) {
        deltas.push(d);
        if (deltas.length > 200) deltas.splice(0, deltas.length - 200);
      }
    }
    lastT = t;
    const tier = lab.tier as Tier;
    time += dt;
    // At rest on a phone (no load running) the field draws thirty times a
    // second instead of every frame: it is the demo's idle state, and the
    // trails scale with the time between draws, so it looks the same. Frames
    // are still measured every frame (above).
    fieldDt += dt;
    const drawNow = active || !coarse || now - lastField >= 32;
    if (drawNow) {
      drawField(tier, false, fieldDt);
      fieldDt = 0;
      lastField = now;
    }

    // The load: work proportional to what this tier draws.
    if (active) {
      const end = performance.now() + loadMs * SHARE[tier];
      while (performance.now() < end) {
        // Busy on purpose.
      }
    }

    if (t - lastSample >= SAMPLE_MS) {
      lastSample = t;
      history.push({ tier: TIER_INDEX[tier], load: active });
      if (history.length > HISTORY_MS / SAMPLE_MS + 10) history.splice(0, 10);
      const r = lab.report();
      if (p95El) p95El.textContent = r.samples >= 10 ? `${r.p95Ms.toFixed(1)} ms` : '—';
      if (active) document.dispatchEvent(new CustomEvent('sound:stress', { detail: { active, p95: r.p95Ms } }));
    }
    if (drawNow) {
      drawFrames();
      drawTiers();
    }

    // Hand the HUD back once the experiment has climbed back to full.
    if (holding && !active && (tier === 'full' || !visible)) release();
    return visible || active;
  });

  toggle.addEventListener('click', () => setActive(!active));
  slider.addEventListener('input', () => {
    loadMs = Number(slider.value);
    if (sliderOut) sliderOut.textContent = `${loadMs} ms`;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active) setActive(false);
  });

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) sub.wake();
    else if (!active) release();
  }).observe(root);
  showTier(lab.tier as Tier);
  resize();
}

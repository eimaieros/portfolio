/**
 * The name in the hero leans away from a press: letters near it narrow and
 * get heavier, as if pressed. With a mouse the press is the pointer. A touch
 * screen has no pointer to follow, so there the press runs across the name as
 * you scroll it away, and follows the phone's tilt where the phone reports
 * one. Letter centres are measured at rest and on resize only, so the loop
 * writes styles and never reads layout.
 */
import type { Ticker } from './ticker';

interface Letter {
  el: HTMLElement;
  cx: number;
  cy: number;
  w: number;
  g: number;
  qw: number;
  qg: number;
}

export interface KineticHandle {
  /** Phone tilt, x and y in [-1, 1]. */
  tilt(x: number, y: number): void;
  stop(): void;
}

export function startKinetic(root: HTMLElement, ticker: Ticker, coarse = false): KineticHandle {
  const els = Array.from(root.querySelectorAll<HTMLElement>('.ch'));
  if (!els.length) return { tilt: () => {}, stop: () => {} };

  let letters: Letter[] = [];
  let px = -1e4;
  let py = -1e4;
  let inside = false;
  let strength = 1;
  let radius = 200;
  const box = { x0: 0, x1: 0, y0: 0, y1: 0 };
  let wave = false;
  let tiltX = 0;
  let tiltY = 0;

  const measure = () => {
    for (const l of letters) {
      l.el.style.removeProperty('--wdth');
      l.el.style.removeProperty('--wght');
    }
    letters = els.map((el) => {
      const r = el.getBoundingClientRect();
      return { el, cx: r.left + r.width / 2 + scrollX, cy: r.top + r.height / 2 + scrollY, w: 125, g: 800, qw: 125, qg: 800 };
    });
    box.x0 = Math.min(...letters.map((l) => l.cx));
    box.x1 = Math.max(...letters.map((l) => l.cx));
    box.y0 = Math.min(...letters.map((l) => l.cy));
    box.y1 = Math.max(...letters.map((l) => l.cy));
    radius = coarse ? Math.max(90, innerWidth * 0.3) : Math.max(140, innerWidth * 0.16);
  };

  // Values are quantised before they are written: every distinct pair of
  // axis values is a new glyph outline to rasterise at display size, so
  // fewer distinct pairs means more glyph cache hits and cheaper frames.
  // A phone, where the press runs during scrolling, gets coarser steps still.
  const stepW = coarse ? 3 : 1;
  const stepG = coarse ? 25 : 10;
  const write = (l: Letter, w: number, g: number) => {
    const qw = Math.round(w / stepW) * stepW;
    const qg = Math.round(g / stepG) * stepG;
    if (qw === l.qw && qg === l.qg) return;
    l.qw = qw;
    l.qg = qg;
    l.el.style.setProperty('--wdth', String(qw));
    l.el.style.setProperty('--wght', String(qg));
  };

  const sub = ticker.add((dt) => {
    let moving = false;
    const k = 1 - Math.exp(-dt * 9);
    for (const l of letters) {
      let tw = 125;
      let tg = 800;
      if (inside) {
        const dx = px - l.cx;
        const dy = (py - l.cy) * 1.6;
        const f = strength * Math.exp(-(dx * dx + dy * dy) / (radius * radius));
        tw = 125 - 50 * f;
        tg = 800 + 100 * f;
      }
      l.w += (tw - l.w) * k;
      l.g += (tg - l.g) * k;
      if (Math.abs(tw - l.w) < 0.3 && Math.abs(tg - l.g) < 1) {
        l.w = tw;
        l.g = tg;
      } else {
        moving = true;
      }
      write(l, l.w, l.g);
    }
    return moving;
  });

  /* ---- with a mouse ---- */

  const zone = root.closest('section') ?? root;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX + scrollX;
    py = e.clientY + scrollY;
    strength = 1;
    inside = true;
    sub.wake();
  };
  const onLeave = () => {
    inside = false;
    sub.wake();
  };

  /* ---- on a touch screen ---- */

  // Tilt moves the press around the middle of the name; how far it tips
  // decides how hard it presses.
  const fromTilt = () => {
    const amount = Math.min(1, Math.hypot(tiltX, tiltY) * 1.6);
    inside = amount > 0.03;
    strength = amount;
    px = (box.x0 + box.x1) / 2 + tiltX * (box.x1 - box.x0) * 0.6;
    py = (box.y0 + box.y1) / 2 + tiltY * (box.y1 - box.y0) * 0.8;
  };

  // Scrolling the name away sends the press across it, from the first letter
  // to the last, strongest halfway.
  const onScroll = () => {
    if (!letters.length) return;
    const p = scrollY / Math.max(1, innerHeight * 0.7);
    const was = wave;
    wave = p > 0 && p < 1;
    if (wave) {
      px = box.x0 - radius * 0.4 + p * (box.x1 - box.x0 + radius * 0.8);
      py = box.y0 + p * (box.y1 - box.y0);
      strength = Math.sin(p * Math.PI);
      inside = true;
    } else if (was) {
      fromTilt();
    }
    if (wave || was) sub.wake();
  };

  // The intro animation owns the letters until it ends; after that the
  // inline custom properties take over.
  let live = false;
  const ready = () => {
    live = true;
    root.classList.add('is-ready');
    measure();
    if (coarse) {
      addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    } else {
      zone.addEventListener('pointermove', onMove as EventListener, { passive: true });
      zone.addEventListener('pointerleave', onLeave, { passive: true });
    }
  };
  const last = els[els.length - 1];
  const done = getComputedStyle(last).animationName === 'none';
  if (done) ready();
  else last.addEventListener('animationend', ready, { once: true });

  let rt = 0;
  const onResize = () => {
    clearTimeout(rt);
    rt = window.setTimeout(measure, 150);
  };
  window.addEventListener('resize', onResize, { passive: true });
  document.fonts?.ready.then(() => letters.length && measure());

  return {
    tilt(x, y) {
      tiltX = x;
      tiltY = y;
      if (!live || wave) return;
      fromTilt();
      sub.wake();
    },
    stop() {
      sub.remove();
      window.removeEventListener('resize', onResize);
      removeEventListener('scroll', onScroll);
      zone.removeEventListener('pointermove', onMove as EventListener);
      zone.removeEventListener('pointerleave', onLeave);
    },
  };
}

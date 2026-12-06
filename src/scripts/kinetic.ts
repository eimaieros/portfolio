/**
 * The name in the hero leans away from the pointer: letters near it narrow
 * and get heavier, as if pressed. Letter centres are measured at rest and on
 * resize only, so the loop writes styles and never reads layout.
 */
import type { Ticker } from './ticker';

interface Letter {
  el: HTMLElement;
  cx: number;
  cy: number;
  w: number;
  g: number;
}

export function startKinetic(root: HTMLElement, ticker: Ticker): () => void {
  const els = Array.from(root.querySelectorAll<HTMLElement>('.ch'));
  if (!els.length) return () => {};

  let letters: Letter[] = [];
  let px = -1e4;
  let py = -1e4;
  let inside = false;
  let radius = 200;

  const measure = () => {
    for (const l of letters) {
      l.el.style.removeProperty('--wdth');
      l.el.style.removeProperty('--wght');
    }
    letters = els.map((el) => {
      const r = el.getBoundingClientRect();
      return { el, cx: r.left + r.width / 2 + scrollX, cy: r.top + r.height / 2 + scrollY, w: 125, g: 800 };
    });
    radius = Math.max(140, innerWidth * 0.16);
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
        const f = Math.exp(-(dx * dx + dy * dy) / (radius * radius));
        tw = 125 - 50 * f;
        tg = 800 + 100 * f;
      }
      const nw = l.w + (tw - l.w) * k;
      const ng = l.g + (tg - l.g) * k;
      if (Math.abs(nw - l.w) > 0.05 || Math.abs(ng - l.g) > 0.1) {
        l.w = nw;
        l.g = ng;
        l.el.style.setProperty('--wdth', nw.toFixed(1));
        l.el.style.setProperty('--wght', ng.toFixed(0));
        moving = true;
      } else if (l.w !== tw || l.g !== tg) {
        l.w = tw;
        l.g = tg;
        l.el.style.setProperty('--wdth', String(tw));
        l.el.style.setProperty('--wght', String(tg));
      }
    }
    return moving;
  });

  const zone = root.closest('section') ?? root;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX + scrollX;
    py = e.clientY + scrollY;
    inside = true;
    sub.wake();
  };
  const onLeave = () => {
    inside = false;
    sub.wake();
  };

  // The intro animation owns the letters until it ends; after that the
  // inline custom properties take over.
  const ready = () => {
    root.classList.add('is-ready');
    measure();
    zone.addEventListener('pointermove', onMove as EventListener, { passive: true });
    zone.addEventListener('pointerleave', onLeave, { passive: true });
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

  return () => {
    sub.remove();
    window.removeEventListener('resize', onResize);
    zone.removeEventListener('pointermove', onMove as EventListener);
    zone.removeEventListener('pointerleave', onLeave);
  };
}

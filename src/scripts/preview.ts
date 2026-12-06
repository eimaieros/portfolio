/**
 * Work list: a cover follows the pointer over the rows, and becomes the
 * shared element of the view transition when a row is opened.
 */
import type { Ticker } from './ticker';

export function startPreview(list: HTMLElement, preview: HTMLElement, ticker: Ticker): void {
  const imgs = new Map<string, HTMLElement>();
  preview.querySelectorAll<HTMLElement>('[data-slug]').forEach((el) => imgs.set(el.dataset.slug!, el));

  // The covers load when the list comes near, not with the page.
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    preview.dataset.ready = 'true';
    near.disconnect();
  }, { rootMargin: '600px 0px' });
  near.observe(list);

  let x = 0;
  let y = 0;
  let tx = 0;
  let ty = 0;
  let on = false;
  let current = '';

  const sub = ticker.add((dt) => {
    const k = 1 - Math.exp(-dt * 10);
    x += (tx - x) * k;
    y += (ty - y) * k;
    preview.style.setProperty('--x', `${x.toFixed(1)}px`);
    preview.style.setProperty('--y', `${y.toFixed(1)}px`);
    return on || Math.abs(tx - x) + Math.abs(ty - y) > 0.5;
  });

  const place = (e: PointerEvent) => {
    const w = preview.offsetWidth;
    const h = preview.offsetHeight;
    tx = Math.min(innerWidth - w - 16, Math.max(16, e.clientX + 28));
    ty = Math.min(innerHeight - h - 16, Math.max(16, e.clientY - h / 2));
  };

  const show = (slug: string) => {
    if (slug === current) return;
    current = slug;
    imgs.forEach((el, key) => (el.dataset.on = String(key === slug)));
  };

  list.querySelectorAll<HTMLAnchorElement>('.work-row').forEach((row) => {
    row.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (!on) {
        place(e);
        x = tx;
        y = ty;
      }
      on = true;
      preview.dataset.on = 'true';
      show(row.dataset.slug ?? '');
      sub.wake();
    });
    row.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      place(e);
      sub.wake();
    }, { passive: true });
  });

  list.addEventListener('pointerleave', () => {
    on = false;
    preview.dataset.on = 'false';
    sub.wake();
  });

  // Cross-document view transition: hand the visible cover to the next page.
  window.addEventListener('pageswap', (event: Event) => {
    const e = event as Event & { viewTransition?: unknown; activation?: { entry?: { url?: string } } };
    if (!e.viewTransition || !on || !current) return;
    const url = e.activation?.entry?.url ?? '';
    if (!url.includes(`/work/${current}/`)) return;
    const el = imgs.get(current);
    if (el) el.style.viewTransitionName = `cover-${current}`;
  });
  window.addEventListener('pageshow', () => {
    imgs.forEach((el) => (el.style.viewTransitionName = ''));
    on = false;
    preview.dataset.on = 'false';
  });
}

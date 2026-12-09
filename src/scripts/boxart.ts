/**
 * The boxoffice cover acts out what the project is about: the counter runs up
 * to 500 of 500, ticket 501 turns up, and the database stamps it REFUSED.
 * Once each time it comes into view. With reduced motion it stays the still
 * drawing it is in the HTML.
 */

const DURATION = 1500;
const ease = (t: number) => 1 - Math.pow(1 - t, 4);

function play(svg: SVGSVGElement) {
  if (svg.dataset.played) return;
  svg.dataset.played = '1';
  const count = svg.querySelector<SVGTextElement>('[data-count]');
  const total = Number(count?.dataset.total ?? 500);
  const t0 = performance.now();
  const step = (now: number) => {
    if (!svg.dataset.played) return;
    const p = Math.min(1, (now - t0) / DURATION);
    if (count) count.textContent = String(Math.round(total * ease(p)));
    if (p < 1) requestAnimationFrame(step);
    else {
      svg.classList.add('is-next');
      window.setTimeout(() => svg.dataset.played && svg.classList.add('is-stamped'), 420);
    }
  };
  requestAnimationFrame(step);
}

function reset(svg: SVGSVGElement) {
  delete svg.dataset.played;
  svg.classList.remove('is-next', 'is-stamped');
  const count = svg.querySelector<SVGTextElement>('[data-count]');
  if (count) count.textContent = '0';
}

export function startBoxArt(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const arts = [...document.querySelectorAll<SVGSVGElement>('svg[data-boxart]')];
  if (!arts.length) return;
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const svg = e.target as SVGSVGElement;
        if (e.intersectionRatio >= 0.55) play(svg);
        else if (!e.isIntersecting) reset(svg);
      }
    },
    { threshold: [0, 0.55] },
  );
  for (const svg of arts) {
    const count = svg.querySelector<SVGTextElement>('[data-count]');
    if (count) count.dataset.total = count.textContent?.trim() || '500';
    svg.classList.add('is-armed');
    reset(svg);
    io.observe(svg);
  }
}

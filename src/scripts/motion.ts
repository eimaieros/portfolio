/**
 * The motion layer: smooth wheel scrolling, scroll-driven reveals, the pinned
 * work atlas, the contact title, and the cursor. Loaded only when the visitor
 * has not asked for reduced motion; without it the page is complete and still.
 *
 * GSAP (free since 3.13, plugins included) runs its own ticker; Lenis is
 * stepped from it so scrolling and every scroll-linked tween share one clock.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import type { Ticker } from './ticker';

gsap.registerPlugin(ScrollTrigger, SplitText);

interface Options {
  ticker: Ticker;
  fine: boolean;
}

const focusCase = (i: number) => document.dispatchEvent(new CustomEvent('flight:focus', { detail: i }));

export function startMotion({ ticker, fine }: Options): void {
  const root = document.documentElement;
  root.classList.add('js-motion');

  // Wheel scrolling gets weight; touch keeps the platform's own physics.
  const lenis = new Lenis({ lerp: 0.12, smoothWheel: true, autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  anchors(lenis);

  // Pins change every position below them; main.ts re-measures the flight.
  ScrollTrigger.addEventListener('refresh', () => document.dispatchEvent(new Event('motion:refresh')));

  headings();
  blocks();
  atlas(lenis);
  contact();
  marquee();
  casePages();
  if (fine) cursor(ticker);

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  ScrollTrigger.refresh();
}

/* In-page links glide instead of jumping. The skip link keeps its native jump,
   which also moves keyboard focus. */
function anchors(lenis: Lenis) {
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href^="#"]');
    if (!a || a.classList.contains('skip') || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    const id = a.getAttribute('href')!.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    lenis.scrollTo(target, {
      duration: 1.4,
      onComplete: () => {
        history.pushState(null, '', `#${id}`);
        target.focus({ preventScroll: true });
      },
    });
  });
}

/* Section headings rise line by line out of a mask as they arrive. */
function headings() {
  const els = document.querySelectorAll<HTMLElement>(
    '.section-title, .stress__title, .onsale__title, .chapter__title, .about-grid__lead .big',
  );
  els.forEach((el) => {
    if (el.closest('.scene')) return;
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      // Lines keep whole words, so the text reads as it is; no aria-label,
      // which a paragraph is not allowed to carry.
      aria: 'none',
      autoSplit: true,
      onSplit: (self) =>
        gsap.from(self.lines, {
          yPercent: 115,
          duration: 1.15,
          ease: 'expo.out',
          stagger: 0.09,
          scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none reverse' },
        }),
    });
  });
}

/* Everything marked to reveal outside the introduction rises in batches. Only
   what starts below the fold is hidden first, so nothing on screen blinks. */
function blocks() {
  const items = [...document.querySelectorAll<HTMLElement>('[data-reveal]')].filter(
    (el) => !el.closest('.scene') && !el.matches('.section-title, .contact__title, .about-grid__lead .big, [data-reveal="split"]'),
  );
  const below = items.filter((el) => el.getBoundingClientRect().top > innerHeight);
  gsap.set(below, { autoAlpha: 0, y: 48 });
  ScrollTrigger.batch(below, {
    start: 'top 92%',
    onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08, overwrite: true }),
    onLeaveBack: (batch) => gsap.to(batch, { autoAlpha: 0, y: 48, duration: 0.5, ease: 'power2.in', overwrite: true }),
  });

  // Images open from the bottom edge and settle.
  gsap.utils.toArray<HTMLElement>('.lab-card__media, .case-cover').forEach((media) => {
    const img = media.querySelector('img, canvas, svg');
    gsap.fromTo(
      media,
      { clipPath: 'inset(18% 0% 0% 0%)' },
      { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: media, start: 'top 95%', end: 'top 45%', scrub: true } },
    );
    if (img) {
      gsap.fromTo(img, { scale: 1.14 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: media, start: 'top bottom', end: 'bottom top', scrub: true } });
    }
  });
}

/* The work atlas: the section pins and the cases slide past horizontally while
   the camera flies along their peaks. Below 900px it stays a list. */
function atlas(lenis: Lenis) {
  const el = document.querySelector<HTMLElement>('[data-atlas]');
  const track = el?.querySelector<HTMLElement>('[data-atlas-track]');
  if (!el || !track) return;
  const panels = [...track.querySelectorAll<HTMLElement>('[data-atlas-panel]')];
  let current = -1;
  let inside = false;

  const setCurrent = (i: number) => {
    if (i === current) return;
    current = i;
    panels.forEach((p, k) => p.classList.toggle('is-active', k === i));
    focusCase(i);
  };

  const mm = gsap.matchMedia();
  mm.add('(min-width: 900px)', () => {
    el.classList.add('is-pinned');
    const distance = () => Math.max(0, track.scrollWidth - innerWidth);
    const skew = gsap.quickTo(track, 'skewX', { duration: 0.5, ease: 'power3.out' });
    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: el,
        start: 'top top',
        end: () => `+=${distance()}`,
        pin: true,
        scrub: 0.6,
        invalidateOnRefresh: true,
        anticipatePin: 1,
        onToggle: (self) => {
          inside = self.isActive;
          if (!inside) setCurrent(-1);
        },
        onUpdate: (self) => {
          setCurrent(Math.round(self.progress * (panels.length - 1)));
          skew(gsap.utils.clamp(-3, 3, self.getVelocity() / -500));
        },
      },
    });

    // Tabbing into a case that is off screen scrolls the page to it.
    const onFocus = (e: FocusEvent) => {
      const panel = (e.target as Element).closest<HTMLElement>('[data-atlas-panel]');
      const st = tween.scrollTrigger;
      if (!panel || !st) return;
      const i = Number(panel.dataset.atlasPanel);
      lenis.scrollTo(st.start + (st.end - st.start) * (i / Math.max(1, panels.length - 1)), { immediate: true });
    };
    el.addEventListener('focusin', onFocus);

    return () => {
      el.classList.remove('is-pinned');
      el.removeEventListener('focusin', onFocus);
      gsap.set(track, { clearProps: 'transform' });
    };
  });

  // Pointing at a case lights its peak; leaving hands back to the one in front.
  panels.forEach((p, i) => {
    p.addEventListener('pointerenter', () => focusCase(i));
    p.addEventListener('pointerleave', () => focusCase(inside ? current : -1));
  });

  // On a phone the list scrolls normally; light the case that crosses the middle.
  if (!matchMedia('(min-width: 900px)').matches) {
    panels.forEach((p, i) =>
      ScrollTrigger.create({ trigger: p, start: 'top 60%', end: 'bottom 40%', onToggle: (self) => self.isActive && setCurrent(i) }),
    );
  }
}

/* The closing line builds itself letter by letter as it rises into view. */
function contact() {
  const title = document.querySelector<HTMLElement>('.contact__title');
  if (!title) return;
  SplitText.create(title, {
    type: 'chars,lines',
    mask: 'lines',
    autoSplit: true,
    onSplit: (self) =>
      gsap.from(self.chars, {
        yPercent: 120,
        rotate: 6,
        ease: 'expo.out',
        stagger: 0.018,
        scrollTrigger: { trigger: title, start: 'top 92%', end: 'top 40%', scrub: 0.8 },
      }),
  });
}

/* The client marquee speeds up with the scroll and settles back. */
function marquee() {
  const track = document.querySelector<HTMLElement>('.marquee__track');
  const anim = track?.getAnimations?.()[0];
  if (!track || !anim) return;
  let boost = 0;
  ScrollTrigger.create({
    trigger: track,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: (self) => {
      boost = Math.min(6, Math.abs(self.getVelocity()) / 250);
    },
  });
  gsap.ticker.add(() => {
    boost *= 0.92;
    anim.playbackRate = 1 + boost;
  });
}

/* Case pages: the reading line under the header, and the request flow in the
   boxoffice diagram drawn as you read it. */
function casePages() {
  const flow = document.querySelector<SVGSVGElement>('.flow svg');
  if (flow) {
    const lines = flow.querySelectorAll<SVGGeometryElement>('path, line, polyline');
    lines.forEach((line) => {
      const len = line.getTotalLength?.() ?? 0;
      if (!len) return;
      line.style.strokeDasharray = `${len}`;
      gsap.fromTo(
        line,
        { strokeDashoffset: len },
        { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: flow, start: 'top 85%', end: 'center 45%', scrub: true } },
      );
    });
  }
}

/* A cursor drawn as two contour rings. The dot is exact; the rings follow
   with a little weight, grow over anything you can press, and buttons lean
   towards it. Only for a mouse. */
function cursor(ticker: Ticker) {
  const el = document.createElement('div');
  el.className = 'cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<span class="cursor__rings"><span></span><span></span></span><span class="cursor__dot"></span><span class="cursor__label"></span>';
  document.body.append(el);
  const rings = el.querySelector<HTMLElement>('.cursor__rings')!;
  const dot = el.querySelector<HTMLElement>('.cursor__dot')!;
  const label = el.querySelector<HTMLElement>('.cursor__label')!;
  document.documentElement.classList.add('has-cursor');

  let x = -100;
  let y = -100;
  let rx = x;
  let ry = y;
  let shown = false;

  const sub = ticker.add((dt) => {
    const k = 1 - Math.exp(-dt * 16);
    rx += (x - rx) * k;
    ry += (y - ry) * k;
    dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    rings.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    label.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    return Math.abs(x - rx) + Math.abs(y - ry) > 0.2;
  });

  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX;
      y = e.clientY;
      if (!shown) {
        shown = true;
        rx = x;
        ry = y;
        el.dataset.on = 'true';
      }
      sub.wake();
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => {
    shown = false;
    el.dataset.on = 'false';
  });

  document.addEventListener('pointerover', (e) => {
    const t = (e.target as Element | null)?.closest?.<HTMLElement>('a, button, summary, label, input, [data-cursor]');
    el.dataset.hover = t ? 'true' : 'false';
    const text = t?.closest<HTMLElement>('[data-cursor]')?.dataset.cursor ?? '';
    label.textContent = text;
    el.dataset.label = text ? 'true' : 'false';
  });
  addEventListener('pointerdown', () => (el.dataset.down = 'true'));
  addEventListener('pointerup', () => (el.dataset.down = 'false'));

  // Buttons lean towards the pointer and spring back.
  document.querySelectorAll<HTMLElement>('.btn, .sound-toggle, .xray-toggle').forEach((b) => {
    const toX = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'power3.out' });
    const toY = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'power3.out' });
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      toX((e.clientX - (r.left + r.width / 2)) * 0.28);
      toY((e.clientY - (r.top + r.height / 2)) * 0.36);
    });
    b.addEventListener('pointerleave', () => {
      gsap.to(b, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)', overwrite: true });
    });
  });
}

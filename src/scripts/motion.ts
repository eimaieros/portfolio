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

  // On phones the address bar showing and hiding resizes the viewport; pinned
  // sections should not re-measure (and jump) every time it does.
  ScrollTrigger.config({ ignoreMobileResize: true });

  // Wheel scrolling gets weight; touch keeps the platform's own physics.
  const lenis = new Lenis({ lerp: 0.12, smoothWheel: true, autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  anchors(lenis);
  // Keys move the page natively (Tab to a link, Page Down, Space). A wheel
  // glide still in progress ignores native scrolling and would pull the page
  // back, so any key ends the glide where it is first.
  addEventListener(
    'keydown',
    () => {
      if (lenis.isScrolling === 'smooth') lenis.reset();
    },
    { capture: true },
  );

  // Pins change every position below them; main.ts re-measures the flight.
  ScrollTrigger.addEventListener('refresh', () => document.dispatchEvent(new Event('motion:refresh')));

  // The pinned atlas first: ScrollTrigger measures in creation order, and a
  // pin's spacer moves everything below it, so triggers further down the page
  // must be created after it to be measured with the spacer in place.
  const steps: (() => void)[] = [
    () => atlas(lenis),
    headings,
    blocks,
    wordFill,
    stack,
    timeline,
    paper,
    contact,
    marquee,
    casePages,
  ];
  if (fine) steps.push(() => cursor(ticker), rollLabels, tilt);
  // One step per task, handing the main thread back in between, so setting
  // all of this up never blocks a tap or a frame for long (on a slow phone
  // the whole set at once was a single long task).
  void (async () => {
    for (const step of steps) {
      step();
      await yieldToMain();
    }
    ScrollTrigger.refresh();
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
  })();
}

const yieldToMain = () =>
  new Promise<void>((resolve) => {
    const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
    if (s?.yield) s.yield().then(resolve);
    else setTimeout(resolve, 0);
  });

/* In-page links glide instead of jumping. The skip link keeps its native jump,
   which also moves keyboard focus. */
function anchors(lenis: Lenis) {
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href*="#"]');
    if (!a || a.classList.contains('skip') || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    // '#lab' and '/#lab' alike, as long as it points into this page: the
    // header's links carry the path so they also work from a case page.
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname) return;
    const id = decodeURIComponent(url.hash.slice(1));
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    glideTo(target, id);
  });
  // The logo on the home page flies back to the start rather than reloading
  // the page it is already on.
  document.querySelectorAll<HTMLAnchorElement>('a.brand').forEach((a) => {
    a.addEventListener('click', (e) => {
      const url = new URL(a.href, location.href);
      if (url.pathname !== location.pathname || url.hash || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      lenis.scrollTo(0, { duration: Math.min(2.6, Math.max(1.1, scrollY / 6000)) });
    });
  });

  function glideTo(target: HTMLElement, id: string) {
    // Lenis lands below the fixed header by itself: it reads the page's
    // scroll-padding-top, as a native jump would. The glide flies the camera
    // across the map on the way, longer for longer trips, within limits.
    const distance = Math.abs(target.getBoundingClientRect().top);
    lenis.scrollTo(target, {
      duration: Math.min(2.6, Math.max(1.1, distance / 6000)),
      onComplete: () => {
        history.pushState(null, '', `#${id}`);
        // Move focus with the view, so the next Tab starts from there; a
        // section takes focus only with a tabindex.
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      },
    });
  }
}

/* Section headings rise line by line out of a mask as they arrive. */
function headings() {
  // Section titles rise letter by letter and widen into place: the width
  // axis of the type opens from condensed to its set width, the way the name
  // in the hero leans under a press. Headings may carry a label, so the
  // letters are hidden from screen readers and the heading reads whole.
  document.querySelectorAll<HTMLElement>('.section-title').forEach((el) => {
    if (el.closest('.scene')) return;
    SplitText.create(el, {
      type: 'lines,chars',
      mask: 'lines',
      aria: 'auto',
      autoSplit: true,
      onSplit: (self) =>
        gsap.from(self.chars, {
          yPercent: 115,
          fontStretch: '75%',
          duration: 1.2,
          ease: 'expo.out',
          stagger: 0.028,
          scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none reverse' },
        }),
    });
  });
  const els = document.querySelectorAll<HTMLElement>('.stress__title, .onsale__title, .chapter__title');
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
    (el) => !el.closest('.scene') && !el.matches('.section-title, .contact__title, .about-grid__lead .big, .cap, .path__item, [data-reveal="split"]'),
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

/* The work atlas: the section holds and the cases slide past horizontally
   while the camera flies along their peaks. */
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

  // Wide screens pin the section with ScrollTrigger. Phones use CSS sticky
  // instead: the browser holds the section on its own scrolling thread, so it
  // does not shiver on touch scrolling the way a script-driven pin can.
  const mm = gsap.matchMedia();
  mm.add({ wide: '(min-width: 900px)', narrow: '(max-width: 899px)' }, (context) => {
    const wide = Boolean(context.conditions?.wide);
    el.classList.add('is-pinned');
    if (!wide) el.classList.add('is-sticky');
    const distance = () => Math.max(0, track.scrollWidth - innerWidth);
    // On a phone each case gets most of a screen of scrolling, so one flick
    // of the thumb does not skip past three of them.
    const run = () => Math.round((panels.length - 1) * document.documentElement.clientHeight * 0.85);
    const setRun = () => {
      if (!wide) el.style.setProperty('--atlas-run', `${run()}px`);
    };
    setRun();
    const tilt = wide ? 3 : 2;
    const skew = gsap.quickTo(track, 'skewX', { duration: 0.5, ease: 'power3.out' });
    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: el,
        start: 'top top',
        end: wide ? () => `+=${distance()}` : 'bottom bottom',
        pin: wide,
        scrub: wide ? 0.6 : 0.35,
        invalidateOnRefresh: true,
        anticipatePin: wide ? 1 : 0,
        onRefreshInit: setRun,
        // On a phone, settle on a case once the thumb lets go.
        snap: wide
          ? undefined
          : {
              // To each case, kept a hair inside the ends: exactly at the start
              // or end the trigger reads as inactive and the first and last
              // peaks would not light.
              snapTo: (v: number) => {
                const step = 1 / Math.max(1, panels.length - 1);
                return gsap.utils.clamp(0.002, 0.998, Math.round(v / step) * step);
              },
              duration: { min: 0.2, max: 0.5 },
              delay: 0.08,
              ease: 'power2.out',
              // The nearest case to where the scroll came to rest, not a guess
              // from the flick's speed, which can throw it to the far end.
              inertia: false,
              directional: false,
            },
        onToggle: (self) => {
          inside = self.isActive;
          if (!inside) setCurrent(-1);
        },
        onUpdate: (self) => {
          setCurrent(Math.round(self.progress * (panels.length - 1)));
          skew(gsap.utils.clamp(-tilt, tilt, self.getVelocity() / -500));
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
      el.classList.remove('is-pinned', 'is-sticky');
      el.style.removeProperty('--atlas-run');
      el.removeEventListener('focusin', onFocus);
      gsap.set(track, { clearProps: 'transform' });
    };
  });

  // Pointing at a case lights its peak; leaving hands back to the one in front.
  panels.forEach((p, i) => {
    p.addEventListener('pointerenter', () => focusCase(i));
    p.addEventListener('pointerleave', () => focusCase(inside ? current : -1));
  });

}

/* A statement that fills in word by word as you read down the page. Words
   not reached yet sit at 0.4 opacity: still above 3:1 against the ground at
   this size, so the line is readable before the fill gets to it. */
function wordFill() {
  document.querySelectorAll<HTMLElement>('.about-grid__lead .big').forEach((el) => {
    SplitText.create(el, {
      type: 'words',
      aria: 'none',
      autoSplit: true,
      onSplit: (self) =>
        gsap.fromTo(
          self.words,
          // On paper, ink needs a little more to clear 3:1.
          { opacity: el.closest('.section--paper') ? 0.5 : 0.4 },
          {
            opacity: 1,
            ease: 'none',
            stagger: 0.1,
            scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 45%', scrub: true },
          },
        ),
    });
  });
}

/* What I do: the four capabilities stack like cards. Each one sticks under
   the header (CSS) and the ones beneath sink back as the next arrives. */
function stack() {
  const cards = gsap.utils.toArray<HTMLElement>('.caps .cap');
  if (cards.length < 2) return;
  document.querySelector('.caps')?.classList.add('is-stacked');
  cards.forEach((card, i) => {
    const next = cards[i + 1];
    if (!next) return;
    // --shade darkens the card through a pseudo-element (CSS): cheaper than
    // a filter on a large element, which repaints the whole card each frame.
    gsap.fromTo(
      card,
      { scale: 1, '--shade': 0 },
      {
        scale: 0.92 - (cards.length - i) * 0.01,
        '--shade': 1,
        ease: 'none',
        scrollTrigger: { trigger: next, start: 'top 80%', end: 'top 25%', scrub: true },
      },
    );
  });
}

/* The career path draws its own line as you scroll it, and each step lights
   up when the line reaches it. */
function timeline() {
  const path = document.querySelector<HTMLElement>('.path');
  if (!path) return;
  const line = document.createElement('span');
  line.className = 'path__progress';
  line.setAttribute('aria-hidden', 'true');
  path.prepend(line);
  gsap.fromTo(line, { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: path, start: 'top 70%', end: 'bottom 70%', scrub: true } });
  path.querySelectorAll<HTMLElement>('.path__item').forEach((item) =>
    ScrollTrigger.create({
      trigger: item,
      start: 'top 70%',
      onEnter: () => item.classList.add('is-lit'),
      onLeaveBack: () => item.classList.remove('is-lit'),
    }),
  );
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
  // Rings and a label only: the system cursor stays visible, so the pointer
  // is never hidden behind a drawing of a pointer.
  el.innerHTML = '<span class="cursor__rings"><span></span><span></span></span><span class="cursor__label"></span>';
  document.body.append(el);
  const rings = el.querySelector<HTMLElement>('.cursor__rings')!;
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

/* Link and button labels roll on hover: each letter slides up and out while
   its copy rises in from below, one letter after the next. Only with a mouse.
   Screen readers keep the link's own words (aria-label); the two drawn copies
   are hidden from them. Labels a script rewrites (Add load / Stop the load)
   are left alone. */
function rollLabels() {
  document.querySelectorAll<HTMLElement>('.nav a, a.btn, .contact__links a').forEach((el) => {
    const node = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    if (!node) return;
    const text = node.textContent!.trim();
    if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', el.textContent!.replace(/\s+/g, ' ').trim().replace(/\s*[↗→↓]$/, ''));
    const line = (copy: boolean) => {
      const l = document.createElement('span');
      l.className = copy ? 'roll__line roll__line--copy' : 'roll__line';
      [...text].forEach((ch, i) => {
        const c = document.createElement('span');
        c.textContent = ch === ' ' ? '\u00a0' : ch;
        c.style.setProperty('--i', String(i));
        l.append(c);
      });
      return l;
    };
    const roll = document.createElement('span');
    roll.className = 'roll';
    roll.setAttribute('aria-hidden', 'true');
    roll.append(line(false), line(true));
    // Keep the spacing the text node had around it (an icon may follow).
    const lead = /^\s/.test(node.textContent!) ? ' ' : '';
    const trail = /\s$/.test(node.textContent!) ? ' ' : '';
    node.replaceWith(lead, roll, trail);
    el.classList.add('has-roll');
  });
}

/* Covers lean toward the pointer, a few degrees, with a soft glare where it
   points, as if they were cards in the hand. Only with a mouse. */
function tilt() {
  document.querySelectorAll<HTMLElement>('.atlas__cover, .lab-card__media').forEach((el) => {
    let raf = 0;
    let e: PointerEvent | null = null;
    const apply = () => {
      raf = 0;
      if (!e) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--ry', `${((x - 0.5) * 9).toFixed(2)}deg`);
      el.style.setProperty('--rx', `${((0.5 - y) * 7).toFixed(2)}deg`);
      el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
      el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
    };
    el.classList.add('has-tilt');
    el.addEventListener('pointermove', (ev) => {
      e = ev;
      if (!raf) raf = requestAnimationFrame(apply);
    });
    el.addEventListener('pointerleave', () => {
      e = null;
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    });
  });
}

/* The paper chapter arrives as a sheet: a little narrower than the page and
   set down slightly, it opens to the full width as it comes up. */
function paper() {
  const sheet = document.querySelector<HTMLElement>('.paper-sheet');
  if (!sheet?.parentElement) return;
  gsap.fromTo(
    sheet,
    // On a phone the text runs close to the edges, so the sheet starts wider.
    { scaleX: innerWidth < 700 ? 0.95 : 0.9, y: 48 },
    {
      scaleX: 1,
      y: 0,
      ease: 'none',
      scrollTrigger: { trigger: sheet.parentElement, start: 'top bottom', end: 'top 30%', scrub: true },
    },
  );
}

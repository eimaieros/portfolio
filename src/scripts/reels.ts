/**
 * Project reels: short screen recordings that play over a case's cover.
 *
 * The cover image is the frame at `data-at`, so a reel takes over without a
 * cut: it seeks there, starts, and only then fades in. Nothing is fetched until
 * a reel is about to be seen, and nothing at all with reduced motion or data
 * saving on; the image is the whole experience then.
 *
 * Three ways to play, from data-reel:
 *  - auto: while at least half of it is on screen (and, in the work atlas,
 *    while its case is the current one). It gets a pause button, because it
 *    moves for longer than five seconds without being asked to.
 *  - hover: inside a card link, only while that card is hovered or focused.
 *  - preview: while the work list's hover preview is showing it.
 */

type Mode = 'auto' | 'hover' | 'preview';

interface Reel {
  video: HTMLVideoElement;
  mode: Mode;
  at: number;
  toggle: HTMLButtonElement | null;
  panel: HTMLElement | null;
  atlas: HTMLElement | null;
  visible: boolean;
  wanted: boolean;
  userPaused: boolean;
  loaded: boolean;
  ready: Promise<void> | null;
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

function frugal(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return c?.saveData === true || /(^|-)2g$|^3g$/.test(c?.effectiveType ?? '');
}

/**
 * Reels that start on their own wait for the visitor to do something, or for
 * a few quiet seconds: a page that has only just loaded keeps its bandwidth
 * for what it needs, and the first thing anyone sees is the cover.
 */
const armed = new Promise<void>((resolve) => {
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    for (const type of ['scroll', 'pointermove', 'pointerdown', 'keydown', 'touchstart', 'wheel']) {
      removeEventListener(type, go, true);
    }
    resolve();
  };
  for (const type of ['scroll', 'pointermove', 'pointerdown', 'keydown', 'touchstart', 'wheel']) {
    addEventListener(type, go, { capture: true, passive: true });
  }
  setTimeout(go, 3500);
});

function source(r: Reel): string {
  const v = r.video;
  const width = (v.parentElement?.clientWidth || v.clientWidth || 800) * Math.min(devicePixelRatio || 1, 2);
  return (width > 1400 ? v.dataset.l : v.dataset.m) || v.dataset.m || '';
}

function load(r: Reel): Promise<void> {
  if (r.ready) return r.ready;
  const v = r.video;
  v.muted = true;
  v.defaultMuted = true;
  v.playsInline = true;
  (v as HTMLVideoElement & { disableRemotePlayback?: boolean }).disableRemotePlayback = true;
  v.preload = 'auto';
  v.src = source(r);
  r.loaded = true;
  r.ready = new Promise<void>((resolve) => {
    const seek = () => {
      if (r.at > 0 && r.at < (v.duration || 0)) {
        v.addEventListener('seeked', () => resolve(), { once: true });
        v.currentTime = r.at;
      } else resolve();
    };
    if (v.readyState >= 1) seek();
    else v.addEventListener('loadedmetadata', seek, { once: true });
    v.addEventListener('error', () => resolve(), { once: true });
  });
  return r.ready;
}

function label(r: Reel, playing: boolean) {
  if (!r.toggle) return;
  r.toggle.setAttribute('aria-label', playing ? 'Pause the recording' : 'Play the recording');
  r.toggle.dataset.state = playing ? 'playing' : 'paused';
}

function shouldPlay(r: Reel): boolean {
  if (r.userPaused || document.hidden) return false;
  // In the pinned atlas the current case is on screen by construction, and
  // only that one plays; elsewhere it is about what is on screen.
  if (r.mode === 'auto' && r.panel && r.atlas?.matches('.is-pinned, .is-sticky')) {
    return r.panel.classList.contains('is-active');
  }
  return r.wanted;
}

async function update(r: Reel) {
  const v = r.video;
  if (!shouldPlay(r)) {
    if (!v.paused) v.pause();
    return;
  }
  if (r.mode === 'auto') await armed;
  await load(r);
  // The answer may have changed while the reel was loading.
  if (!shouldPlay(r)) return;
  try {
    await v.play();
  } catch {
    // Autoplay refused (a power saving mode, say): the cover stays, and so
    // does the button, which counts as being asked.
    label(r, false);
  }
}

export function startReels(root: ParentNode = document): void {
  if (reduced.matches || frugal()) return;
  const videos = [...root.querySelectorAll<HTMLVideoElement>('video[data-reel]')];
  if (!videos.length) return;

  const reels: Reel[] = videos.map((video) => {
    const holder = video.parentElement;
    const panel = video.closest<HTMLElement>('[data-atlas-panel]');
    return {
      video,
      mode: (video.dataset.reel as Mode) || 'auto',
      at: Number(video.dataset.at) || 0,
      toggle: holder?.querySelector<HTMLButtonElement>('[data-reel-toggle]') ?? null,
      panel,
      atlas: panel?.closest<HTMLElement>('[data-atlas]') ?? null,
      visible: false,
      wanted: false,
      userPaused: false,
      loaded: false,
      ready: null,
    };
  });

  for (const r of reels) {
    const v = r.video;
    v.addEventListener('playing', () => {
      v.classList.add('is-on');
      if (r.toggle) r.toggle.hidden = false;
      label(r, true);
    });
    v.addEventListener('pause', () => label(r, false));

    if (r.toggle) {
      const ring = r.toggle.querySelector<SVGCircleElement>('.reel-toggle__ring');
      let last = 0;
      v.addEventListener('timeupdate', () => {
        if (!ring || !v.duration) return;
        const p = v.currentTime / v.duration;
        // On the wrap back to the start, jump instead of winding backwards.
        ring.style.transition = p < last ? 'none' : '';
        ring.style.strokeDashoffset = String(100 - p * 100);
        last = p;
      });
      r.toggle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (v.paused) {
          r.userPaused = false;
          r.wanted = true;
          void load(r).then(() => v.play()).catch(() => {});
        } else {
          r.userPaused = true;
          v.pause();
        }
      });
    }

    if (r.mode === 'hover') {
      const card = v.closest<HTMLElement>('a, [data-reel-card]');
      if (!card || !finePointer.matches) continue;
      const on = () => {
        r.wanted = true;
        void update(r);
      };
      const off = () => {
        r.wanted = false;
        void update(r);
      };
      card.addEventListener('pointerenter', on);
      card.addEventListener('pointerleave', off);
      card.addEventListener('focusin', on);
      card.addEventListener('focusout', off);
      // Start fetching a little before the pointer gets there.
      card.addEventListener('pointerover', () => void load(r), { once: true });
    }

    if (r.mode === 'preview') {
      const slot = v.parentElement;
      if (!slot) continue;
      new MutationObserver(() => {
        r.wanted = slot.dataset.on === 'true';
        void update(r);
      }).observe(slot, { attributes: true, attributeFilter: ['data-on'] });
    }
  }

  const auto = reels.filter((r) => r.mode === 'auto');
  if (auto.length && 'IntersectionObserver' in window) {
    const byVideo = new Map(auto.map((r) => [r.video, r]));
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const r = byVideo.get(entry.target as HTMLVideoElement);
          if (!r) continue;
          // Half of it on screen, or half the screen filled by it: a cover
          // taller than the window still counts once it dominates the view.
          r.visible =
            entry.isIntersecting &&
            (entry.intersectionRatio >= 0.5 || entry.intersectionRect.height >= innerHeight * 0.5);
          r.wanted = r.visible;
          void update(r);
        }
      },
      { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] },
    );
    // Fetch metadata a screen ahead, so playing starts promptly.
    const near = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const r = byVideo.get(entry.target as HTMLVideoElement);
          if (r) void armed.then(() => load(r));
          near.unobserve(entry.target);
        }
      },
      { rootMargin: '100% 0px' },
    );
    for (const r of auto) {
      io.observe(r.video);
      near.observe(r.video);
    }
    // In the pinned atlas only the current case plays.
    const panels = new Set(auto.map((r) => r.panel).filter((p): p is HTMLElement => !!p));
    if (panels.size) {
      const mo = new MutationObserver(() => auto.forEach((r) => r.panel && void update(r)));
      panels.forEach((p) => mo.observe(p, { attributes: true, attributeFilter: ['class'] }));
    }
  }

  document.addEventListener('visibilitychange', () => reels.forEach((r) => void update(r)));
  reduced.addEventListener?.('change', (e) => {
    if (!e.matches) return;
    for (const r of reels) {
      r.wanted = false;
      r.video.pause();
      r.video.classList.remove('is-on');
      if (r.toggle) r.toggle.hidden = true;
    }
  });
}

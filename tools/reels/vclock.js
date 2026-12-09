// Virtual clock for frame-exact screen recording. Injected before any page
// script. Time stands still between window.__advanceTo(ms) calls, so a frame
// can take as long as it likes to render and the recording stays smooth.
// Timers, requestAnimationFrame, Date, performance.now and CSS/WAAPI
// animations all follow virtual time. A busy-wait loop still ends: after many
// calls within one callback, now() starts creeping forward, and the time it
// burned pushes the next frame back, as a long task would.
(() => {
  if (window.__vclock) return;
  window.__vclock = true;
  const RealDate = Date;
  const realSetTimeout = window.setTimeout.bind(window);
  const epoch = RealDate.now();
  const FRAME = 1000 / 60;
  let vt = 0;
  let cur = 0;
  let calls = 0;

  const now = () => {
    if (++calls > 2000) cur += 0.01;
    if (cur < vt) cur = vt;
    return cur;
  };
  const clock = () => (cur > vt ? cur : vt);
  performance.now = now;

  function FakeDate(...args) {
    if (!new.target) return new RealDate(epoch + now()).toString();
    return args.length ? new RealDate(...args) : new RealDate(epoch + now());
  }
  FakeDate.prototype = RealDate.prototype;
  FakeDate.now = () => epoch + now();
  FakeDate.parse = RealDate.parse;
  FakeDate.UTC = RealDate.UTC;
  Object.defineProperty(FakeDate.prototype, 'constructor', { value: FakeDate, configurable: true, writable: true });
  window.Date = FakeDate;

  let seq = 1;
  const timers = new Map();
  const toFn = (fn) => (typeof fn === 'function' ? fn : () => (0, eval)(String(fn)));
  window.setTimeout = (fn, ms = 0, ...args) => {
    const id = seq++;
    timers.set(id, { at: clock() + Math.max(0, Number(ms) || 0), fn: toFn(fn), args, every: 0, order: id });
    return id;
  };
  window.setInterval = (fn, ms = 0, ...args) => {
    const id = seq++;
    const every = Math.max(4, Number(ms) || 0);
    timers.set(id, { at: clock() + every, fn: toFn(fn), args, every, order: id });
    return id;
  };
  window.clearTimeout = window.clearInterval = (id) => {
    timers.delete(id);
  };
  window.requestIdleCallback = (cb) =>
    window.setTimeout(() => cb({ didTimeout: false, timeRemaining: () => 12 }), 1);
  window.cancelIdleCallback = window.clearTimeout;

  const realRaf = window.requestAnimationFrame.bind(window);
  window.__realFrame = () => new Promise((resolve) => realRaf(() => resolve()));
  let rafSeq = 1;
  let rafs = new Map();
  window.requestAnimationFrame = (cb) => {
    const id = rafSeq++;
    rafs.set(id, cb);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    rafs.delete(id);
  };

  // Media follows virtual time too: play() only marks an element as playing,
  // and every frame seeks it to where it would be. 'play', 'playing' and
  // 'timeupdate' still reach the page.
  const media = new Set();
  const nativePause = HTMLMediaElement.prototype.pause;
  HTMLMediaElement.prototype.play = function () {
    if (!this.__v) this.__v = { playing: false, base: 0, start: 0 };
    media.add(this);
    if (!this.__v.playing) {
      this.__v.playing = true;
      this.__v.base = this.currentTime || 0;
      this.__v.start = vt;
      this.dispatchEvent(new Event('play'));
      Promise.resolve().then(() => this.dispatchEvent(new Event('playing')));
    }
    return Promise.resolve();
  };
  HTMLMediaElement.prototype.pause = function () {
    if (this.__v && this.__v.playing) {
      this.__v.playing = false;
      this.dispatchEvent(new Event('pause'));
    }
    return nativePause.call(this);
  };
  Object.defineProperty(HTMLMediaElement.prototype, 'paused', {
    configurable: true,
    get() {
      return !(this.__v && this.__v.playing);
    },
  });
  const seeks = [];
  function syncMedia() {
    for (const el of media) {
      if (!el.__v || !el.__v.playing || !el.duration) continue;
      let t = el.__v.base + (vt - el.__v.start) / 1000;
      if (el.loop) t %= el.duration;
      else t = Math.min(t, el.duration);
      if (Math.abs(el.currentTime - t) < 0.004) continue;
      seeks.push(new Promise((resolve) => {
        el.addEventListener('seeked', () => resolve(), { once: true });
        setTimeoutReal(resolve, 2500);
      }));
      el.currentTime = t;
      el.dispatchEvent(new Event('timeupdate'));
    }
  }
  const setTimeoutReal = realSetTimeout;

  const channel = new MessageChannel();
  const waiting = [];
  channel.port1.onmessage = () => waiting.shift()?.();
  const yieldReal = () =>
    new Promise((resolve) => {
      waiting.push(resolve);
      channel.port2.postMessage(0);
    });

  const seen = new WeakMap();
  function syncAnimations() {
    let list;
    try {
      list = document.getAnimations();
    } catch {
      return;
    }
    for (const a of list) {
      if (a.timeline && a.timeline !== document.timeline) continue;
      let start = seen.get(a);
      if (start === undefined) {
        if (a.playState !== 'running') continue;
        start = vt - (Number(a.currentTime) || 0);
        seen.set(a, start);
        try {
          a.pause();
        } catch {}
      }
      if (start === null) continue;
      const t = (vt - start) * (a.playbackRate || 1);
      let end = Infinity;
      try {
        end = a.effect ? a.effect.getComputedTiming().endTime : Infinity;
      } catch {}
      try {
        if (t >= end) {
          seen.set(a, null);
          a.finish();
        } else a.currentTime = t;
      } catch {}
    }
  }

  async function runDue() {
    for (let n = 0; n < 400; n++) {
      let pick = null;
      let pickId = 0;
      for (const [id, t] of timers) {
        if (t.at <= vt && (!pick || t.at < pick.at || (t.at === pick.at && t.order < pick.order))) {
          pick = t;
          pickId = id;
        }
      }
      if (!pick) return;
      if (pick.every) {
        pick.order = seq++;
      } else timers.delete(pickId);
      calls = 0;
      try {
        pick.fn(...pick.args);
      } catch (e) {
        console.error(e);
      }
      if (pick.every && timers.has(pickId)) pick.at = clock() + pick.every;
      if (cur > vt) vt = cur;
      await yieldReal();
    }
  }

  let nextFrame = FRAME;
  const curves = {
    linear: (t) => t,
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    out: (t) => 1 - Math.pow(1 - t, 3),
    quint: (t) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2),
  };
  // A scroll tween that advances with virtual frames, so scroll-driven pages
  // see one smooth scroll position per frame.
  window.__scrollTween = (to, ms, curve = 'inOut') => {
    window.__tween = { from: window.scrollY, to, start: vt, ms, curve };
  };
  function runFrame(time) {
    const tw = window.__tween;
    if (tw) {
      const p = Math.min(1, (time - tw.start) / tw.ms);
      window.scrollTo({ top: tw.from + (tw.to - tw.from) * (curves[tw.curve] || curves.inOut)(p), behavior: 'instant' });
      // Real scroll events wait for a real rendering frame; listeners that
      // cache positions need one per virtual frame.
      window.dispatchEvent(new Event('scroll'));
      document.dispatchEvent(new Event('scroll'));
      if (p >= 1) window.__tween = null;
    }
    const batch = rafs;
    rafs = new Map();
    for (const cb of batch.values()) {
      calls = 0;
      try {
        cb(time);
      } catch (e) {
        console.error(e);
      }
    }
    if (window.__afterFrame) {
      try {
        window.__afterFrame(time);
      } catch (e) {
        console.error(e);
      }
    }
  }

  window.__now = () => vt;
  window.__advanceTo = async (target) => {
    let last = -1;
    let stuck = 0;
    for (let guard = 0; guard < 20000; guard++) {
      await runDue();
      if (vt >= target) break;
      let next = Math.min(target, nextFrame);
      for (const t of timers.values()) if (t.at < next) next = Math.max(t.at, vt);
      stuck = vt === last ? stuck + 1 : 0;
      last = vt;
      if (stuck > 2) next = Math.min(target, nextFrame);
      if (next > vt) vt = next;
      if (vt >= nextFrame) {
        runFrame(vt);
        if (cur > vt) vt = cur;
        syncAnimations();
        nextFrame = (Math.floor(vt / FRAME + 1e-6) + 1) * FRAME;
        await yieldReal();
      }
    }
    syncAnimations();
    syncMedia();
    if (seeks.length) {
      await Promise.all(seeks.splice(0));
    }
    if (window.__beforeShot) {
      try {
        await window.__beforeShot();
      } catch (e) {
        console.error(e);
      }
    }
    // Let pending style and layout settle before the screenshot.
    await new Promise((r) => realSetTimeout(r, 0));
    return vt;
  };
})();

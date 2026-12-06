/**
 * One requestAnimationFrame loop for the whole page. Each subscriber returns
 * whether it still wants frames; when none do, the loop stops, so a page at
 * rest costs nothing. Every frame that does run is fed to framebudget.
 */
export type Tick = (dt: number, t: number) => boolean;

export interface Subscription {
  wake(): void;
  remove(): void;
}

export interface Ticker {
  add(fn: Tick): Subscription;
  onFrame(fn: (t: number) => void): void;
}

export function createTicker(): Ticker {
  const subs = new Map<number, { fn: Tick; on: boolean }>();
  const frameHooks: ((t: number) => void)[] = [];
  let id = 0;
  let raf = 0;
  let last = 0;

  const loop = (t: number) => {
    raf = 0;
    const dt = last ? Math.min((t - last) / 1000, 0.1) : 1 / 60;
    last = t;
    let any = false;
    for (const s of subs.values()) {
      if (!s.on) continue;
      s.on = s.fn(dt, t);
      any ||= s.on;
    }
    for (const hook of frameHooks) hook(t);
    if (any) raf = requestAnimationFrame(loop);
    else last = 0;
  };

  const start = () => {
    if (!raf) raf = requestAnimationFrame(loop);
  };

  return {
    add(fn) {
      const key = ++id;
      subs.set(key, { fn, on: true });
      start();
      return {
        wake() {
          const s = subs.get(key);
          if (s && !s.on) {
            s.on = true;
            start();
          } else if (s) start();
        },
        remove() {
          subs.delete(key);
        },
      };
    },
    onFrame(fn) {
      frameHooks.push(fn);
    },
  };
}

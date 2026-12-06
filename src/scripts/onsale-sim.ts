/**
 * The on-sale model behind the boxoffice demo, kept free of the DOM so it can
 * be run thousands of times outside the page.
 *
 * Two ways of taking a ticket:
 *
 *   naive  read the count, decide in application code, write the hold later
 *   safe   one conditional UPDATE: check and take in the same statement
 *
 * Events run at their own timestamps, not at frame boundaries, so the outcome
 * does not depend on the visitor's frame rate.
 */
export type Mode = 'naive' | 'safe';

export interface SaleConfig {
  capacity: number;
  buyers: number;
  /** Every buyer has arrived by this point. Most arrive early. */
  arrivalsMs: number;
  /** Unpaid holds expire after this long and go back on sale. */
  holdMs: number;
  payRate: number;
  /** Chance that a refused buyer refreshes and tries again. */
  retryRate: number;
  maxTries: number;
  /** Round trip to the database, ms. */
  dbMs: [number, number];
  /** Naive only: time the application spends between its read and its write. */
  appMs: [number, number];
}

export const DEFAULTS: SaleConfig = {
  capacity: 500,
  buyers: 2000,
  arrivalsMs: 3000,
  holdMs: 1200,
  payRate: 0.92,
  retryRate: 0.75,
  maxTries: 4,
  dbMs: [3, 30],
  appMs: [20, 160],
};

export interface SaleState {
  now: number;
  held: number;
  sold: number;
  requests: number;
  refused: number;
  /** Most tickets out at once beyond capacity (held + sold − capacity). */
  peakOver: number;
}

interface Event {
  at: number;
  run: () => void;
}

export interface Sale {
  readonly state: SaleState;
  /** Run every event up to `to` (ms since the sale opened). */
  advance(to: number): void;
  readonly done: boolean;
  /** Time of the last event, once the sale has finished. */
  readonly endsAt: number;
}

export function createSale(mode: Mode, cfg: SaleConfig = DEFAULTS, random: () => number = Math.random): Sale {
  const state: SaleState = { now: 0, held: 0, sold: 0, requests: 0, refused: 0, peakOver: 0 };
  const heap: Event[] = [];

  const schedule = (at: number, run: () => void) => {
    heap.push({ at, run });
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p].at <= heap[i].at) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };

  const pop = (): Event => {
    const top = heap[0];
    const tail = heap.pop()!;
    if (heap.length) {
      heap[0] = tail;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l].at < heap[m].at) m = l;
        if (r < heap.length && heap[r].at < heap[m].at) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };

  const between = (a: number, b: number) => a + random() * (b - a);

  const take = () => {
    state.held++;
    state.peakOver = Math.max(state.peakOver, state.held + state.sold - cfg.capacity);
    const pays = random() < cfg.payRate;
    schedule(state.now + (pays ? between(300, 1400) : cfg.holdMs), () => {
      state.held--;
      if (pays) state.sold++;
    });
  };

  const refuse = (tries: number) => {
    state.refused++;
    if (tries < cfg.maxTries && random() < cfg.retryRate) {
      schedule(state.now + between(300, 1000), () => attempt(tries + 1));
    }
  };

  const attempt = (tries: number) => {
    state.requests++;
    if (mode === 'safe') {
      // UPDATE ... SET held = held + 1 WHERE held + sold + 1 <= capacity
      schedule(state.now + between(...cfg.dbMs), () => {
        if (state.held + state.sold + 1 <= cfg.capacity) take();
        else refuse(tries);
      });
      return;
    }
    // SELECT held, sold ... then, after the application has thought about it,
    // UPDATE ... SET held = held + 1, with nothing checking the count again.
    schedule(state.now + between(...cfg.dbMs), () => {
      const looksFree = state.held + state.sold < cfg.capacity;
      schedule(state.now + between(...cfg.appMs), () => (looksFree ? take() : refuse(tries)));
    });
  };

  for (let i = 0; i < cfg.buyers; i++) {
    schedule(cfg.arrivalsMs * Math.pow(i / cfg.buyers, 1.8), () => attempt(1));
  }

  let last = 0;
  return {
    state,
    advance(to: number) {
      while (heap.length && heap[0].at <= to) {
        const ev = pop();
        state.now = ev.at;
        last = ev.at;
        ev.run();
      }
      state.now = Math.max(state.now, to);
    },
    get done() {
      return heap.length === 0;
    },
    get endsAt() {
      return last;
    },
  };
}

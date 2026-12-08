/**
 * The boxoffice on-sale, playable. The model lives in onsale-sim.ts; this file
 * only plays it back in real time and draws it.
 *
 * The board is the inventory, not a seat map: tickets are drawn in order, sold
 * first, then held, then free, so the line where capacity ends is a line on
 * the board. Anything past it is a ticket that does not exist.
 */
import { createSale, DEFAULTS, type Mode, type Sale } from './onsale-sim';

const CAP = DEFAULTS.capacity;
const COLS = 25;
const ROWS = CAP / COLS;
const OVER_ROWS = 5;

const fmt = new Intl.NumberFormat('en-GB');

export function startOnsale(root: HTMLElement): void {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-onsale-canvas]');
  const runBtn = root.querySelector<HTMLButtonElement>('[data-onsale-run]');
  const verdict = root.querySelector<HTMLElement>('[data-onsale-verdict]');
  const modeBtns = root.querySelectorAll<HTMLButtonElement>('[data-mode]');
  const stat = (k: string) => root.querySelector<HTMLElement>(`[data-stat="${k}"]`);
  const out = {
    requests: stat('requests'),
    held: stat('held'),
    sold: stat('sold'),
    refused: stat('refused'),
    oversold: stat('oversold'),
  };
  if (!canvas || !runBtn) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let mode: Mode = 'naive';
  let sale: Sale | null = null;
  let running = false;
  let t0 = 0;
  let raf = 0;
  let w = 0;
  let h = 0;
  let dpr = 1;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width * dpr));
    h = Math.max(1, Math.round(r.height * dpr));
    canvas.width = w;
    canvas.height = h;
    draw();
  };

  const draw = () => {
    const held = sale?.state.held ?? 0;
    const sold = sale?.state.sold ?? 0;
    ctx.clearRect(0, 0, w, h);

    const gap = Math.max(2, Math.round(2.5 * dpr));
    const band = Math.round(26 * dpr); // the capacity line and its labels
    const cell = Math.max(
      2,
      Math.floor(Math.min((w - gap * (COLS - 1)) / COLS, (h - band - gap * (ROWS + OVER_ROWS - 2)) / (ROWS + OVER_ROWS))),
    );
    const gridW = cell * COLS + gap * (COLS - 1);
    const ox = Math.floor((w - gridW) / 2);
    const overTop = ROWS * (cell + gap) - gap + band;
    const radius = Math.min(cell / 2, 2 * dpr);

    const taken = sold + held;
    const over = Math.max(0, taken - CAP);
    const shownOver = Math.min(over, OVER_ROWS * COLS);

    const round = typeof ctx.roundRect === 'function';
    const box = (x: number, y: number) => {
      if (!round) return ctx.fillRect(x, y, cell, cell); // Safari < 16, Firefox < 112
      ctx.beginPath();
      ctx.roundRect(x, y, cell, cell, radius);
      ctx.fill();
    };

    // Inside capacity: sold, then held, then free.
    for (let i = 0; i < CAP; i++) {
      ctx.fillStyle = i < sold ? 'rgba(237,235,230,0.9)' : i < taken ? '#ffb020' : 'rgba(237,235,230,0.09)';
      box(ox + (i % COLS) * (cell + gap), Math.floor(i / COLS) * (cell + gap));
    }

    // The capacity line.
    const lineY = ROWS * (cell + gap) - gap + band / 2;
    ctx.strokeStyle = over > 0 ? 'rgba(255,91,46,0.85)' : 'rgba(237,235,230,0.3)';
    ctx.lineWidth = Math.max(1, dpr);
    ctx.setLineDash([4 * dpr, 4 * dpr]);
    ctx.beginPath();
    ctx.moveTo(ox, lineY);
    ctx.lineTo(ox + gridW, lineY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `${Math.round(10.5 * dpr)}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textBaseline = 'middle';
    const tag = (text: string, x: number, align: 'left' | 'right', color: string) => {
      const tw = ctx.measureText(text).width;
      const pad = 6 * dpr;
      const bx = align === 'right' ? x - tw - pad * 2 : x;
      ctx.fillStyle = '#16161a';
      ctx.fillRect(bx, lineY - 8 * dpr, tw + pad * 2, 16 * dpr);
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.fillText(text, bx + pad, lineY + 0.5 * dpr);
    };
    tag(`Capacity ${CAP}`, ox + gridW, 'right', 'rgba(237,235,230,0.6)');
    if (over > 0) tag(`${fmt.format(over)} past capacity`, ox, 'left', '#ff5b2e');

    // Past capacity: sold first, then held, in red.
    const overSold = Math.min(Math.max(0, sold - CAP), shownOver);
    for (let i = 0; i < OVER_ROWS * COLS; i++) {
      ctx.fillStyle = i < overSold ? '#ff5b2e' : i < shownOver ? 'rgba(255,91,46,0.42)' : 'rgba(237,235,230,0.03)';
      box(ox + (i % COLS) * (cell + gap), overTop + Math.floor(i / COLS) * (cell + gap));
    }
  };

  const report = () => {
    const s = sale?.state;
    const held = s?.held ?? 0;
    const sold = s?.sold ?? 0;
    if (out.requests) out.requests.textContent = fmt.format(s?.requests ?? 0);
    if (out.held) out.held.textContent = fmt.format(held);
    if (out.sold) out.sold.textContent = `${fmt.format(sold)} / ${CAP}`;
    if (out.refused) out.refused.textContent = fmt.format(s?.refused ?? 0);
    const over = Math.max(0, sold + held - CAP);
    if (out.oversold) out.oversold.textContent = fmt.format(over);
    root.dataset.oversold = String(over > 0);
  };

  // The optional sound plays the sale as it happens (see sound.ts).
  let heard = { requests: 0, sold: 0 };
  const announce = () => {
    const s = sale?.state;
    if (!s) return;
    const over = Math.max(0, s.sold - CAP) - Math.max(0, heard.sold - CAP);
    const detail = { requests: s.requests - heard.requests, sold: s.sold - heard.sold - over, over };
    heard = { requests: s.requests, sold: s.sold };
    if (detail.requests > 0 || detail.sold > 0 || over > 0) document.dispatchEvent(new CustomEvent('sound:sale', { detail }));
  };

  const finish = () => {
    running = false;
    runBtn.removeAttribute('aria-disabled');
    runBtn.textContent = 'Run it again';
    root.dataset.running = 'false';
    if (!sale || !verdict) return;
    const { sold, refused } = sale.state;
    const over = sold - CAP;
    document.dispatchEvent(new CustomEvent('sound:verdict', { detail: over <= 0 }));
    if (mode === 'naive') {
      verdict.textContent =
        over > 0
          ? `Sold ${fmt.format(sold)} tickets when only ${CAP} existed. ${fmt.format(over)} ${over === 1 ? 'person' : 'people'} paid for a ticket that does not exist.`
          : `Sold ${CAP} of ${CAP}. This run got lucky: run it again.`;
    } else {
      verdict.textContent =
        sold === CAP
          ? `Sold ${CAP} of ${CAP} and refused ${fmt.format(refused)} requests. Oversold: none. Unpaid holds went back on sale, and people refreshing bought them.`
          : `Sold ${fmt.format(sold)} of ${CAP}, oversold none. ${CAP - sold} unpaid ${CAP - sold === 1 ? 'hold' : 'holds'} came back after the last buyer left.`;
    }
  };

  const frame = (t: number) => {
    if (!sale) return;
    if (t0 < 0) t0 = t;
    sale.advance(t - t0);
    draw();
    report();
    announce();
    if (sale.done) finish();
    else raf = requestAnimationFrame(frame);
  };

  const run = () => {
    // aria-disabled rather than disabled: a disabled button drops keyboard
    // focus, and the person who pressed it should stay where they were.
    if (running) return;
    running = true;
    cancelAnimationFrame(raf);
    sale = createSale(mode);
    heard = { requests: 0, sold: 0 };
    if (verdict) verdict.textContent = '';
    root.dataset.running = 'true';
    runBtn.setAttribute('aria-disabled', 'true');
    runBtn.textContent = 'On sale…';
    if (reduced.matches) {
      // No playback for people who asked for less motion: the result, at once.
      sale.advance(Number.POSITIVE_INFINITY);
      draw();
      report();
      finish();
      return;
    }
    t0 = -1;
    raf = requestAnimationFrame(frame);
  };

  modeBtns.forEach((btn) =>
    btn.addEventListener('click', () => {
      if (running) return;
      mode = btn.dataset.mode === 'safe' ? 'safe' : 'naive';
      modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      root.dataset.mode = mode;
    }),
  );
  runBtn.addEventListener('click', run);
  new ResizeObserver(size).observe(canvas);
  size();
  report();
}

/**
 * Optional sound, off unless the visitor turns it on: a low drone whose filter
 * opens with the traffic on screen (the spike, the case peaks), and a soft tick
 * on anything you can press. Synthesised with Web Audio, so there are no files
 * to download. The choice is remembered; the audio itself only starts after a
 * gesture on the page, as browsers require.
 */
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function startSound(button: HTMLButtonElement, flight: () => number): void {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let filter: BiquadFilterNode | null = null;
  let on = false;
  let timer = 0;
  let last: Element | null = null;
  try {
    on = localStorage.getItem('sound') === 'on';
  } catch {
    // Storage off: start silent.
  }

  const build = (c: AudioContext) => {
    master = c.createGain();
    master.gain.value = 0;
    master.connect(c.destination);
    filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    filter.Q.value = 0.8;
    filter.connect(master);
    // A low open fifth with its octaves, detuned a little so it breathes.
    const notes = [55, 82.41, 110, 164.81];
    const levels = [0.5, 0.26, 0.16, 0.07];
    notes.forEach((f, i) => {
      const o = c.createOscillator();
      o.type = i % 2 ? 'triangle' : 'sine';
      o.frequency.value = f;
      o.detune.value = (i - 1.5) * 5;
      const g = c.createGain();
      g.gain.value = levels[i];
      o.connect(g).connect(filter!);
      o.start();
    });
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.06;
    const depth = c.createGain();
    depth.gain.value = 70;
    lfo.connect(depth).connect(filter.frequency);
    lfo.start();
  };

  // The filter follows the load: the spike in the introduction, the peaks of the work.
  const follow = () => {
    if (!on || !ctx || !filter) return;
    const t = flight();
    const spike = smooth(0.38, 0.7, t) * (1 - smooth(1, 1.6, t));
    const peaks = smooth(1.6, 2, t) * (1 - smooth(3, 3.4, t)) * 0.7;
    filter.frequency.setTargetAtTime(240 + Math.max(spike, peaks) * 1100, ctx.currentTime, 0.5);
    timer = window.setTimeout(follow, 180);
  };

  const start = () => {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      build(ctx);
    }
    void ctx.resume();
    master?.gain.setTargetAtTime(0.055, ctx.currentTime, 0.9);
    clearTimeout(timer);
    follow();
  };

  const stop = () => {
    clearTimeout(timer);
    if (ctx && master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
  };

  const set = (value: boolean) => {
    on = value;
    button.setAttribute('aria-pressed', String(on));
    try {
      localStorage.setItem('sound', on ? 'on' : 'off');
    } catch {
      // Not remembered, still works for this page.
    }
    if (on) start();
    else stop();
  };

  const tick = (freq: number, dur: number, gain: number) => {
    if (!on || !ctx || ctx.state !== 'running') return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur + 0.02);
  };

  document.addEventListener('pointerover', (e) => {
    const t = (e.target as Element | null)?.closest?.('a, button');
    if (t && t !== last) tick(2200, 0.03, 0.012);
    last = t ?? null;
  });
  document.addEventListener('click', (e) => {
    if ((e.target as Element | null)?.closest?.('a, button')) tick(880, 0.07, 0.03);
  });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (on) void ctx.resume();
  });

  button.setAttribute('aria-pressed', String(on));
  button.addEventListener('click', () => set(!on));
  if (on) {
    // Remembered as on: resume with the first gesture on this page.
    const resume = () => {
      removeEventListener('pointerdown', resume);
      removeEventListener('keydown', resume);
      if (on) start();
    };
    addEventListener('pointerdown', resume);
    addEventListener('keydown', resume);
  }
}

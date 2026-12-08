/**
 * Optional sound, off unless the visitor turns it on. Every sound reports
 * something happening on the page instead of decorating it:
 *
 *   the introduction  a crowd that swells with the traffic as the line-up
 *                     drops, over the servers' pulse, quickening with the load
 *   the work          each case has its own note; the peak in front rings it
 *   the on-sale       every request ticks, every sale clicks, and every ticket
 *                     past capacity lands as a dull knock; the result resolves
 *                     or clashes
 *   the stress test   a hum that roughens with the frame time, two falling
 *                     notes when framebudget drops a tier and two rising ones
 *                     when it climbs back
 *
 * Phone speakers do not reproduce much below 200 Hz, so the low sounds carry
 * harmonics a phone can play. Synthesised with Web Audio, no files. The
 * choice is remembered; the audio itself starts only after a gesture on the
 * page, as browsers require.
 */
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// A pentatonic set, one note per featured case: together they make a chord.
const CASE_NOTES = [220, 261.63, 293.66, 329.63];

interface Engine {
  ctx: AudioContext;
  master: GainNode;
  analyser: AnalyserNode;
  crowd: GainNode;
  crowdTone: BiquadFilterNode;
  pulse: GainNode;
  pulseRate: OscillatorNode;
  hum: GainNode;
  humOsc: OscillatorNode;
  noise: AudioBuffer;
}

export function startSound(header: HTMLButtonElement, flight: () => number): void {
  let engine: Engine | null = null;
  let on = false;
  let timer = 0;
  let meterRaf = 0;
  let captionTimer = 0;
  let last: Element | null = null;
  let budget = 0; // grains allowed per step, so a busy on-sale stays a texture
  const buttons = [header, ...document.querySelectorAll<HTMLButtonElement>('[data-listen]')];
  const bars = [...document.querySelectorAll<HTMLElement>('.sound-toggle__bars')];
  try {
    on = localStorage.getItem('sound') === 'on';
  } catch {
    // Storage off: start silent.
  }

  const build = (): Engine | null => {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    // A tap for the bars in the buttons: they move with what you hear.
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.7;
    master.connect(analyser);

    // Pink-ish noise, the raw material of the crowd and the knocks.
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < data.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.95 * b2 + w * 0.048;
      data[i] = (b0 + b1 + b2 + w * 0.02) * 0.6;
    }

    // The crowd: looping noise through a band that opens with the load.
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const crowdTone = ctx.createBiquadFilter();
    crowdTone.type = 'bandpass';
    crowdTone.frequency.value = 500;
    crowdTone.Q.value = 0.7;
    const crowd = ctx.createGain();
    crowd.gain.value = 0;
    src.connect(crowdTone).connect(crowd).connect(master);
    src.start();

    // The servers' pulse: a low sawtooth, filtered to its first harmonics so
    // a phone can play it, swung in loudness by a slow oscillator whose rate
    // follows the load.
    const pulseTone = ctx.createOscillator();
    pulseTone.type = 'sawtooth';
    pulseTone.frequency.value = 55;
    const pulseColour = ctx.createBiquadFilter();
    pulseColour.type = 'lowpass';
    pulseColour.frequency.value = 420;
    pulseColour.Q.value = 0.8;
    const pulseAmp = ctx.createGain();
    pulseAmp.gain.value = 0;
    const pulseRate = ctx.createOscillator();
    pulseRate.frequency.value = 1;
    const swing = ctx.createGain();
    swing.gain.value = 0.5;
    const offset = ctx.createConstantSource();
    offset.offset.value = 0.5;
    pulseRate.connect(swing).connect(pulseAmp.gain);
    offset.connect(pulseAmp.gain);
    const pulse = ctx.createGain();
    pulse.gain.value = 0;
    pulseTone.connect(pulseColour).connect(pulseAmp).connect(pulse).connect(master);
    pulseTone.start();
    pulseRate.start();
    offset.start();

    // The stress test's hum.
    const humOsc = ctx.createOscillator();
    humOsc.type = 'sawtooth';
    humOsc.frequency.value = 70;
    const humTone = ctx.createBiquadFilter();
    humTone.type = 'lowpass';
    humTone.frequency.value = 900;
    const hum = ctx.createGain();
    hum.gain.value = 0;
    humOsc.connect(humTone).connect(hum).connect(master);
    humOsc.start();

    return { ctx, master, analyser, crowd, crowdTone, pulse, pulseRate, hum, humOsc, noise };
  };

  const running = () => on && engine !== null && engine.ctx.state === 'running';

  /** A short tone with a fast attack and an exponential tail. */
  const tone = (freq: number, dur: number, gain: number, type: OscillatorType = 'sine', when = 0) => {
    if (!running() || !engine) return;
    const { ctx, master } = engine;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  };

  /** A bell: the note plus inharmonic partials that fade first. */
  const bell = (freq: number, gain = 0.05) => {
    tone(freq, 1.8, gain);
    tone(freq * 2, 1.1, gain * 0.5);
    tone(freq * 2.76, 0.6, gain * 0.35);
    tone(freq * 5.4, 0.25, gain * 0.12);
  };

  /** A dull knock: a falling square through a lowpass, and a breath of noise. */
  const knock = (when = 0) => {
    if (!running() || !engine) return;
    const { ctx, master, noise } = engine;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.16);
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.045, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(lp).connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.26);
    const n = ctx.createBufferSource();
    n.buffer = noise;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.06, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    n.connect(ng).connect(master);
    n.start(t, Math.random());
    n.stop(t + 0.1);
  };

  // The introduction, read from the scroll position.
  const follow = () => {
    if (!on || !engine) return;
    const { ctx, crowd, crowdTone, pulse, pulseRate } = engine;
    const t = flight();
    const now = ctx.currentTime;
    const load = smooth(0.3, 0.66, t) * (1 - 0.55 * smooth(0.78, 1, t)) * (1 - smooth(1, 1.5, t));
    crowd.gain.setTargetAtTime(0.02 + load * 0.5, now, 0.35);
    crowdTone.frequency.setTargetAtTime(420 + load * 1500, now, 0.35);
    pulse.gain.setTargetAtTime(0.06 + load * 0.22, now, 0.4);
    pulseRate.frequency.setTargetAtTime(0.8 + load * 2.6, now, 0.5);
    budget = 6;
    timer = window.setTimeout(follow, 90);
  };

  // The bars in the buttons follow three bands of what is playing.
  const levels = new Uint8Array(128);
  const meter = () => {
    meterRaf = 0;
    if (!on || !engine || document.hidden) return;
    engine.analyser.getByteFrequencyData(levels);
    const band = (a: number, b: number) => {
      let sum = 0;
      for (let i = a; i < b; i++) sum += levels[i];
      return Math.min(1, sum / ((b - a) * 170));
    };
    const b1 = band(1, 5).toFixed(2);
    const b2 = band(5, 18).toFixed(2);
    const b3 = band(18, 60).toFixed(2);
    for (const el of bars) {
      el.style.setProperty('--b1', b1);
      el.style.setProperty('--b2', b2);
      el.style.setProperty('--b3', b3);
    }
    meterRaf = requestAnimationFrame(meter);
  };

  const start = (): Promise<void> => {
    if (!engine) engine = build();
    if (!engine) return Promise.resolve();
    const resumed = engine.ctx.resume();
    engine.master.gain.setTargetAtTime(0.8, engine.ctx.currentTime, 0.6);
    clearTimeout(timer);
    follow();
    bars.forEach((el) => el.classList.add('is-live'));
    if (!meterRaf) meterRaf = requestAnimationFrame(meter);
    return resumed;
  };

  const stop = () => {
    clearTimeout(timer);
    cancelAnimationFrame(meterRaf);
    meterRaf = 0;
    bars.forEach((el) => el.classList.remove('is-live'));
    if (engine) engine.master.gain.setTargetAtTime(0, engine.ctx.currentTime, 0.2);
  };

  /* ---- a line under the header that says what you are hearing ---- */

  let caption: HTMLElement | null = null;
  const say = (text: string) => {
    if (!caption) {
      caption = document.createElement('p');
      caption.className = 'sound-caption';
      caption.setAttribute('role', 'status');
      document.body.append(caption);
    }
    caption.textContent = text;
    caption.classList.add('is-shown');
    clearTimeout(captionTimer);
    captionTimer = window.setTimeout(() => caption?.classList.remove('is-shown'), 5200);
  };
  const explain = () => {
    const t = flight();
    if (t < 1.25) say('Sound on. The crowd is the traffic: scroll and hear it build.');
    else if (t < 3.25) say('Sound on. Each case rings its own note when its peak lights.');
    else say('Sound on. Run the on-sale or load this page: you hear what it does.');
  };

  const reflect = () => {
    for (const b of buttons) {
      b.setAttribute('aria-pressed', String(on));
      const label = b.querySelector('[data-listen-label]');
      if (label) label.textContent = on ? 'Sound on' : 'Hear it';
    }
  };

  const set = (value: boolean, from?: HTMLButtonElement) => {
    on = value;
    reflect();
    try {
      localStorage.setItem('sound', on ? 'on' : 'off');
    } catch {
      // Not remembered, still works for this page.
    }
    if (on) {
      // Confirm with the chord of the four cases, softly, once the audio runs.
      void start().then(() => CASE_NOTES.forEach((f, i) => tone(f * 2, 1.2, 0.025, 'sine', i * 0.07)));
      // A Hear it button says what that part of the page will sound like.
      if (from?.hasAttribute('data-listen') && from.title) say(`Sound on. ${from.title}.`);
      else explain();
    } else {
      stop();
      caption?.classList.remove('is-shown');
    }
  };

  /* ---- what the page reports ---- */

  // The case whose peak lights rings its note.
  let focused = -1;
  document.addEventListener('flight:focus', (e) => {
    const i = (e as CustomEvent<number>).detail;
    if (i === focused) return;
    focused = i;
    if (i >= 0 && i < CASE_NOTES.length) bell(CASE_NOTES[i]);
  });

  // The on-sale, as it happens.
  document.addEventListener('sound:sale', (e) => {
    const { requests, sold, over } = (e as CustomEvent<{ requests: number; sold: number; over: number }>).detail;
    for (let i = 0; i < Math.min(over, 2); i++) knock(i * 0.03);
    for (let i = 0; i < Math.min(sold, 2) && budget > 0; i++, budget--) tone(1250, 0.05, 0.03, 'triangle', i * 0.012);
    for (let i = 0; i < Math.min(requests, 3) && budget > 0; i++, budget--) tone(3400 + Math.random() * 600, 0.015, 0.012, 'sine', i * 0.01);
  });
  document.addEventListener('sound:verdict', (e) => {
    const ok = (e as CustomEvent<boolean>).detail;
    if (ok) [440, 554.37, 659.25, 880].forEach((f, i) => tone(f, 1.6, 0.04, 'sine', i * 0.09));
    else {
      tone(110, 1.4, 0.06, 'sawtooth');
      tone(116.54, 1.4, 0.06, 'sawtooth');
      knock(0.05);
    }
  });

  // The stress test: the hum follows the frame time; tiers have their cues.
  document.addEventListener('sound:stress', (e) => {
    if (!engine || !on) return;
    const { active, p95 } = (e as CustomEvent<{ active: boolean; p95: number }>).detail;
    const now = engine.ctx.currentTime;
    const rough = active ? Math.min(1, Math.max(0, (p95 - 14) / 40)) : 0;
    engine.hum.gain.setTargetAtTime(active ? 0.015 + rough * 0.06 : 0, now, 0.15);
    engine.humOsc.frequency.setTargetAtTime(55 + rough * 90, now, 0.2);
  });
  document.addEventListener('sound:tier', (e) => {
    const up = (e as CustomEvent<boolean>).detail;
    const pair = up ? [392, 523.25] : [523.25, 392];
    pair.forEach((f, i) => tone(f, 0.5, 0.05, 'triangle', i * 0.13));
  });

  // A tap on the map: a drop, its pitch rising as it lands.
  document.addEventListener('terrain:ripple', () => {
    if (!running() || !engine) return;
    const { ctx, master } = engine;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(1180, t + 0.05);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.4);
    tone(880, 0.9, 0.012, 'sine', 0.06);
  });

  // Anything you can press answers softly.
  document.addEventListener('pointerover', (e) => {
    const t = (e.target as Element | null)?.closest?.('a, button');
    if (t && t !== last) tone(2400, 0.025, 0.01);
    last = t ?? null;
  });
  document.addEventListener('click', (e) => {
    if ((e.target as Element | null)?.closest?.('a, button')) tone(880, 0.07, 0.03, 'triangle');
  });
  document.addEventListener('visibilitychange', () => {
    if (!engine) return;
    if (document.hidden) void engine.ctx.suspend();
    else if (on) {
      void engine.ctx.resume();
      if (!meterRaf) meterRaf = requestAnimationFrame(meter);
    }
  });

  reflect();
  for (const b of buttons) b.addEventListener('click', () => set(!on, b));
  if (on) {
    // Remembered as on: resume with the first gesture on this page.
    const resume = () => {
      removeEventListener('pointerdown', resume);
      removeEventListener('keydown', resume);
      if (on) void start();
    };
    addEventListener('pointerdown', resume);
    addEventListener('keydown', resume);
  }
}

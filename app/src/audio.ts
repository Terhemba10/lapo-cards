// Game audio, all made in code with the Web Audio API: no sound files, nothing to license.
// Browsers keep the audio context suspended until the player clicks, so `unlock()` runs on the first click.

const KEY = "lapo-sound";
export interface Prefs { music: boolean; fx: boolean }

function load(): Prefs {
  try { return { music: true, fx: true, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return { music: true, fx: true }; }
}
let prefs = load();
export const getPrefs = (): Prefs => ({ ...prefs });
export function setPref(key: keyof Prefs, value: boolean) {
  prefs = { ...prefs, [key]: value };
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* private mode: the choice lasts for this visit */ }
  if (key === "music") syncMusic();
  else if (value) sfx("tick");
}

type Out = AudioNode;
type Ctx = BaseAudioContext;
const noiseBuffers = new WeakMap<Ctx, AudioBuffer>();
const mtof = (n: number) => 440 * 2 ** ((n - 69) / 12);

function noiseBuffer(c: Ctx) {
  let b = noiseBuffers.get(c);
  if (!b) {
    b = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseBuffers.set(c, b);
  }
  return b;
}

/** A note with a quick attack and an exponential fade, optionally sliding to another pitch. */
function tone(c: Ctx, out: Out, t: number, freq: number, dur: number, o: { type?: OscillatorType; peak?: number; to?: number; attack?: number } = {}) {
  const osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  const a = o.attack ?? 0.006;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.peak ?? 0.2, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + a + dur + 0.05);
}

/** A burst of filtered noise: paper, shuffling, clicks. */
function noise(c: Ctx, out: Out, t: number, dur: number, o: { freq?: number; q?: number; peak?: number; type?: BiquadFilterType } = {}) {
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noiseBuffer(c);
  f.type = o.type ?? "bandpass";
  f.frequency.value = o.freq ?? 3000;
  f.Q.value = o.q ?? 1;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.peak ?? 0.2, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

/** Each sound writes itself at time `t` and returns its length in seconds. */
export const SOUNDS = {
  flip: (c: Ctx, o: Out, t: number) => {
    noise(c, o, t, 0.07, { freq: 5200, q: 0.8, peak: 0.16 });
    tone(c, o, t, 900, 0.06, { type: "triangle", to: 420, peak: 0.07 });
    return 0.12;
  },
  shuffle: (c: Ctx, o: Out, t: number) => {
    for (let i = 0; i < 9; i++) noise(c, o, t + i * 0.055 + Math.random() * 0.02, 0.07, { freq: 2200 + Math.random() * 3200, q: 0.9, peak: 0.1 });
    return 0.6;
  },
  /** The pack opens: the bigger the rarity, the bigger the sound. */
  reveal0: (c: Ctx, o: Out, t: number) => { tone(c, o, t, mtof(72), 0.25, { type: "triangle", peak: 0.16 }); tone(c, o, t + 0.09, mtof(76), 0.3, { type: "triangle", peak: 0.16 }); return 0.5; },
  reveal1: (c: Ctx, o: Out, t: number) => {
    [72, 76, 79].forEach((n, i) => tone(c, o, t + i * 0.08, mtof(n), 0.35, { type: "triangle", peak: 0.17 }));
    noise(c, o, t + 0.2, 0.3, { freq: 8000, q: 2, peak: 0.04, type: "highpass" });
    return 0.7;
  },
  reveal2: (c: Ctx, o: Out, t: number) => {
    [67, 72, 76, 79, 84].forEach((n, i) => tone(c, o, t + i * 0.075, mtof(n), 0.5, { type: "triangle", peak: 0.17 }));
    for (let i = 0; i < 6; i++) tone(c, o, t + 0.3 + i * 0.06, 2400 + Math.random() * 1800, 0.18, { peak: 0.04 });
    return 1.1;
  },
  reveal3: (c: Ctx, o: Out, t: number) => {
    tone(c, o, t, 70, 0.9, { type: "sine", to: 45, peak: 0.34 }); // a low boom
    [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => { tone(c, o, t + 0.12 + i * 0.09, mtof(n), 1.1, { type: "triangle", peak: 0.15 }); tone(c, o, t + 0.12 + i * 0.09, mtof(n + 12), 1.0, { peak: 0.05 }); });
    for (let i = 0; i < 14; i++) tone(c, o, t + 0.5 + i * 0.07, 2200 + Math.random() * 3000, 0.25, { peak: 0.045 });
    noise(c, o, t + 0.1, 0.9, { freq: 6000, q: 0.6, peak: 0.05, type: "highpass" });
    return 2.2;
  },
  stake: (c: Ctx, o: Out, t: number) => {
    tone(c, o, t, 1568, 0.16, { type: "triangle", peak: 0.15 });
    tone(c, o, t + 0.07, 2093, 0.26, { type: "triangle", peak: 0.13 });
    noise(c, o, t, 0.03, { freq: 4000, peak: 0.1 });
    return 0.4;
  },
  up: (c: Ctx, o: Out, t: number) => { tone(c, o, t, 392, 0.18, { type: "triangle", to: 659, peak: 0.16 }); return 0.25; },
  down: (c: Ctx, o: Out, t: number) => { tone(c, o, t, 659, 0.18, { type: "triangle", to: 392, peak: 0.16 }); return 0.25; },
  tick: (c: Ctx, o: Out, t: number) => { tone(c, o, t, 1250, 0.035, { type: "square", peak: 0.045 }); return 0.06; },
  tickLast: (c: Ctx, o: Out, t: number) => { tone(c, o, t, 1750, 0.06, { type: "square", peak: 0.07 }); return 0.1; },
  win: (c: Ctx, o: Out, t: number) => {
    [72, 76, 79, 84].forEach((n, i) => tone(c, o, t + i * 0.11, mtof(n), 0.5, { type: "triangle", peak: 0.19 }));
    tone(c, o, t + 0.44, mtof(88), 0.9, { peak: 0.08 });
    return 1.5;
  },
  lose: (c: Ctx, o: Out, t: number) => {
    [64, 62, 59, 55].forEach((n, i) => tone(c, o, t + i * 0.16, mtof(n), 0.45, { type: "triangle", peak: 0.15 }));
    return 1.1;
  },
  /** Refunds and draws: neither a win nor a loss. */
  even: (c: Ctx, o: Out, t: number) => { tone(c, o, t, mtof(69), 0.35, { type: "triangle", peak: 0.12 }); tone(c, o, t + 0.14, mtof(69), 0.4, { type: "triangle", peak: 0.1 }); return 0.7; },
  jackpot: (c: Ctx, o: Out, t: number) => {
    [60, 64, 67, 72, 76, 79, 84, 88].forEach((n, i) => tone(c, o, t + i * 0.1, mtof(n), 0.9, { type: "triangle", peak: 0.17 }));
    for (let i = 0; i < 22; i++) tone(c, o, t + 0.5 + i * 0.075 + Math.random() * 0.03, 1800 + Math.random() * 2600, 0.22, { type: "triangle", peak: 0.07 });
    tone(c, o, t + 0.9, mtof(96), 1.6, { peak: 0.07 });
    return 2.8;
  },
  sale: (c: Ctx, o: Out, t: number) => {
    tone(c, o, t, mtof(88), 0.5, { type: "triangle", peak: 0.15 });
    tone(c, o, t + 0.12, mtof(95), 0.7, { type: "triangle", peak: 0.13 });
    noise(c, o, t, 0.04, { freq: 6000, peak: 0.1 });
    return 0.9;
  },
} satisfies Record<string, (c: Ctx, o: Out, t: number) => number>;
export type SoundName = keyof typeof SOUNDS;

// ---------- music: a slow, quiet pad that plays during battles only ----------

const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am, F, C, G
const BAR = 4;
/** Music bus level: its loudness is about a quarter of the sound effects. */
export const MUSIC_LEVEL = 0.15;
/** One bar of pad and a soft arpeggio. */
export function musicBar(c: Ctx, out: Out, t: number, bar: number) {
  const chord = CHORDS[bar % 4];
  const lp = c.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 900;
  lp.connect(out);
  for (const n of chord) for (const detune of [-5, 5]) {
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = "triangle"; osc.frequency.value = mtof(n); osc.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.045, t + 1.4);
    g.gain.linearRampToValueAtTime(0.0001, t + BAR + 0.9);
    osc.connect(g).connect(lp);
    osc.start(t); osc.stop(t + BAR + 1);
  }
  [0, 1, 2, 1, 0, 2, 1, 2].forEach((k, i) => tone(c, lp, t + i * 0.5, mtof(chord[k] + 12), 0.9, { peak: 0.03, attack: 0.02 }));
}

// ---------- the player-facing controls ----------

let ctx: AudioContext | null = null;
let master: GainNode, fxBus: GainNode, musicBus: GainNode;
let battleOn = false, playing = false, bar = 0, nextBar = 0;
let timer: number | undefined, stopTimer: number | undefined;

/** Call on a click or tap. Creates the audio context the first time and wakes it after that. */
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); // stops overlapping sounds from clipping
    master = ctx.createGain(); master.gain.value = 0.8;
    fxBus = ctx.createGain(); musicBus = ctx.createGain(); musicBus.gain.value = 0.0001;
    fxBus.connect(master); musicBus.connect(master); master.connect(comp).connect(ctx.destination);
    document.addEventListener("visibilitychange", () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend(); else ctx.resume().then(syncMusic);
    });
  }
  if (ctx.state !== "running") ctx.resume().then(syncMusic).catch(() => {});
  else syncMusic();
}

export function sfx(name: SoundName | `reveal${0 | 1 | 2 | 3}`) {
  if (!ctx || ctx.state !== "running" || !prefs.fx) return;
  SOUNDS[name](ctx, fxBus, ctx.currentTime + 0.01);
}

/** The pack reveal for a rarity (0 common to 3 legendary). */
export const revealSound = (rarity: number) => sfx(`reveal${Math.min(3, Math.max(0, rarity)) as 0 | 1 | 2 | 3}`);

/** Music plays while the player has a live battle. Fades in over 2.5 s and out over 1.5 s. */
export function setBattle(on: boolean) {
  if (on === battleOn) return;
  battleOn = on;
  syncMusic();
}

function schedule() {
  if (!ctx) return;
  while (nextBar < ctx.currentTime + 2.5) { musicBar(ctx, musicBus, nextBar, bar++); nextBar += BAR; }
}

function syncMusic() {
  if (!ctx || ctx.state !== "running") return;
  const want = battleOn && prefs.music;
  const now = ctx.currentTime;
  if (want && !playing) {
    playing = true;
    clearTimeout(stopTimer);
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), now);
    musicBus.gain.linearRampToValueAtTime(MUSIC_LEVEL, now + 2.5);
    nextBar = Math.max(nextBar, now + 0.1);
    schedule();
    timer = window.setInterval(schedule, 1000);
  } else if (!want && playing) {
    playing = false;
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), now);
    musicBus.gain.linearRampToValueAtTime(0.0001, now + 1.5);
    stopTimer = window.setTimeout(() => { clearInterval(timer); nextBar = 0; }, 1700);
  }
}

let lastTick = -1;
/** Call often with the whole seconds left in the battle (or null). Ticks once per second for the last 10. */
export function tickWatcher(secondsLeft: number | null) {
  if (secondsLeft === null || secondsLeft > 10 || secondsLeft < 1) { lastTick = -1; return; }
  if (secondsLeft === lastTick) return;
  lastTick = secondsLeft;
  sfx(secondsLeft <= 3 ? "tickLast" : "tick");
}

/** One tick of the pack-reveal highlight. `step` 0 to 1 raises the pitch a little as the highlight speeds up or slows down. */
export function tickAt(pitch: number) {
  if (!ctx || ctx.state !== "running" || !prefs.fx) return;
  tone(ctx, fxBus, ctx.currentTime + 0.005, 700 + pitch * 500, 0.05, { type: "square", peak: 0.05 });
}

let drone: { stop: () => void } | null = null;
/** A low rising hum while the pack reveal is waiting for the random result. Follows the Effects switch. */
export function suspense(on: boolean) {
  if (!on) { drone?.stop(); drone = null; return; }
  if (drone || !ctx || ctx.state !== "running" || !prefs.fx) return;
  const c = ctx, t = c.currentTime;
  const osc = c.createOscillator(), osc2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
  osc.type = "sawtooth"; osc2.type = "sine";
  osc.frequency.setValueAtTime(82, t); osc.frequency.exponentialRampToValueAtTime(165, t + 5);
  osc2.frequency.setValueAtTime(123, t); osc2.frequency.exponentialRampToValueAtTime(247, t + 5);
  lp.type = "lowpass"; lp.frequency.value = 500;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.045, t + 1.2);
  osc.connect(lp); osc2.connect(lp); lp.connect(g).connect(fxBus);
  osc.start(t); osc2.start(t);
  const timer = window.setTimeout(() => drone?.stop(), 9000);
  drone = {
    stop() {
      clearTimeout(timer);
      const n = c.currentTime;
      g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), n); g.gain.exponentialRampToValueAtTime(0.0001, n + 0.12);
      osc.stop(n + 0.2); osc2.stop(n + 0.2);
      drone = null;
    },
  };
}

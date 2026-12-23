import { settings, loadSettings, saveSettings } from './settings';
import { platform } from './platform';

loadSettings();

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let musicTimer = 0;
let musicStep = 0;
let musicActive = false;
let musicDucked = false;

function effectiveMuted(): boolean {
  return platform.muted || settings.muted;
}

function syncGains(): void {
  if (!ctx || !masterGain || !musicGain || !sfxGain) return;
  const t = ctx.currentTime;
  const master = effectiveMuted() ? 0 : 1;
  masterGain.gain.setTargetAtTime(master, t, 0.03);
  musicGain.gain.setTargetAtTime(
    settings.musicVol * (musicDucked ? 0.25 : 0.42),
    t,
    0.05,
  );
  sfxGain.gain.setTargetAtTime(settings.sfxVol, t, 0.03);
}

platform.onMuteChange(() => {
  syncGains();
});

function ensureAudio(): AudioContext | null {
  try {
    if (!ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      musicGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(ctx.destination);
      syncGains();
    }
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  } catch {
    ctx = null;
    return null;
  }
}

const unlock = () => {
  ensureAudio();
};

addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock);

function note(
  f: number,
  at = 0,
  len = 0.12,
  type: OscillatorType = 'triangle',
  vol = 0.12,
) {
  const c = ctx;
  if (!c || !sfxGain || effectiveMuted() || settings.sfxVol <= 0.001) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(sfxGain);
  o.start(t);
  o.stop(t + len);
}

function slide(
  f0: number,
  f1: number,
  len = 0.18,
  type: OscillatorType = 'sine',
  vol = 0.12,
) {
  const c = ctx;
  if (!c || !sfxGain || effectiveMuted() || settings.sfxVol <= 0.001) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(sfxGain);
  o.start(t);
  o.stop(t + len);
}

// Gentle C-major pentatonic acoustic meadow loop (32 steps, ~11.5s cycle)
const MELODY: Array<number | null> = [
  523.25, null, 659.25, 783.99, null, 659.25, 587.33, null,
  440.0, null, 523.25, 659.25, 587.33, null, 523.25, null,
  698.46, null, 659.25, 587.33, 523.25, null, 440.0, null,
  392.0, null, 440.0, 523.25, 587.33, null, 659.25, null,
];
const BASS: Array<number | null> = [
  130.81, null, null, null, null, null, null, null,
  110.0, null, null, null, null, null, null, null,
  174.61, null, null, null, null, null, null, null,
  196.0, null, null, null, null, null, null, null,
];

function playMusicVoice(freq: number, len: number, vol: number, type: OscillatorType) {
  const c = ctx;
  if (!c || !musicGain || c.state !== 'running') return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0005, t + len);
  o.connect(g).connect(musicGain);
  o.start(t);
  o.stop(t + len + 0.02);
}

function tickMusic() {
  if (!musicActive || effectiveMuted() || settings.musicVol <= 0.001) return;
  if (!ctx || ctx.state !== 'running') return;
  const step = musicStep % MELODY.length;
  musicStep++;
  const m = MELODY[step];
  const b = BASS[step];
  if (m) playMusicVoice(m, 0.34, 0.14, 'sine');
  if (b) playMusicVoice(b, 1.3, 0.11, 'triangle');
}

const tune = (notes: number[], gap: number, type: OscillatorType = 'triangle') =>
  notes.forEach((f, i) => note(f, i * gap, 0.2, type));

let lastDrop = 0;

export const sfx = {
  unlock: () => {
    ensureAudio();
    syncGains();
  },
  startMusic() {
    musicActive = true;
    ensureAudio();
    syncGains();
    if (!musicTimer) {
      musicTimer = window.setInterval(tickMusic, 360);
    }
  },
  stopMusic() {
    musicActive = false;
    if (musicTimer) {
      window.clearInterval(musicTimer);
      musicTimer = 0;
    }
  },
  setMusicDucked(ducked: boolean) {
    musicDucked = ducked;
    syncGains();
  },
  setMusicVol(v: number) {
    settings.musicVol = Math.min(1, Math.max(0, v));
    saveSettings();
    syncGains();
  },
  setSfxVol(v: number) {
    settings.sfxVol = Math.min(1, Math.max(0, v));
    saveSettings();
    syncGains();
  },
  pick: (n: number, combo = 1) =>
    note(520 + Math.min(12, n) * 40 + Math.min(6, combo - 1) * 35, 0, 0.08),
  drop: (n: number) => {
    const t = performance.now();
    if (t - lastDrop > 80) {
      lastDrop = t;
      note(330 + Math.min(20, n) * 25, 0, 0.1, 'sine');
    }
  },
  buy: () => tune([523, 784], 0.07),
  order: () => tune([659, 784, 988], 0.09),
  level: () => tune([523, 659, 784, 1047, 1319], 0.09),
  frenzy: () => tune([392, 523, 659, 784, 1047, 1319], 0.06, 'square'),
  gold: () => tune([1047, 1319, 1568], 0.06),
  warn: () => tune([220, 196], 0.18, 'sawtooth'),
  dash: () => slide(320, 760, 0.15, 'triangle', 0.14),
  rally: () => tune([440, 554, 659, 880], 0.055, 'triangle'),
  bounce: () => slide(240, 880, 0.24, 'sine', 0.15),
  bonk: () => tune([392, 587, 784], 0.05, 'square'),
  nectar: () => tune([784, 988, 1175, 1568], 0.05, 'sine'),
  event: () => tune([523, 659, 784], 0.08, 'triangle'),
  story: () => tune([587, 880, 1175], 0.09, 'sine'),
  stageClear: () => tune([523, 659, 784, 1047, 1319, 1568], 0.075, 'triangle'),
  get muted() {
    return effectiveMuted();
  },
  get platformMuted() {
    return platform.muted;
  },
  toggle() {
    if (platform.muted) return true;
    settings.muted = !settings.muted;
    saveSettings();
    syncGains();
    return effectiveMuted();
  },
  setMuted(m: boolean) {
    if (platform.muted) return;
    settings.muted = m;
    saveSettings();
    syncGains();
  },
};

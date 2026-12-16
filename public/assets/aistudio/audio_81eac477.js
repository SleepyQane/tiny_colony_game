// Tiny synthesized sound effects: no files. Starts only after the first tap or key (autoplay rules).
let ctx = null, muted = false;
try { muted = localStorage.getItem('tinycolony.mute') === '1'; } catch (e) { /* storage blocked */ }
const unlock = () => { try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { ctx = null; } };
addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);

function note(f, at = 0, len = .12, type = 'triangle', vol = .12) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
}
const tune = (notes, gap, type) => notes.forEach((f, i) => note(f, i * gap, .2, type));
let lastDrop = 0;
export const sfx = {
  pick: n => note(520 + Math.min(12, n) * 45, 0, .08),
  drop: n => { const t = performance.now(); if (t - lastDrop > 80) { lastDrop = t; note(330 + Math.min(20, n) * 25, 0, .1, 'sine'); } },
  buy: () => tune([523, 784], .07),
  order: () => tune([659, 784, 988], .09),
  level: () => tune([523, 659, 784, 1047], .1),
  frenzy: () => tune([392, 523, 659, 784, 1047, 1319], .06, 'square'),
  gold: () => tune([1047, 1319, 1568], .06),
  warn: () => tune([220, 196], .18, 'sawtooth'),
  get muted() { return muted; },
  toggle() { muted = !muted; try { localStorage.setItem('tinycolony.mute', muted ? '1' : '0'); } catch (e) { /* ignore */ } return muted; }
};

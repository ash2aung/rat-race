// Small square-wave sounds, made here so there are no audio files to load or license.
let ctx;
let muted = localStorage.getItem('rat-race:muted') === '1';

export const isMuted = () => muted;
export function setMuted(on) {
  muted = on;
  localStorage.setItem('rat-race:muted', on ? '1' : '0');
}

// Browsers only allow sound after a press.
addEventListener('pointerdown', wake);
addEventListener('keydown', wake);
function wake() {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
}

function note(freq, start, length, volume = 0.05, slide = 1) {
  if (muted || ctx?.state !== 'running') return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(freq * slide, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length);
}

export const sounds = {
  count: () => note(330, 0, 0.12),
  go: () => note(660, 0, 0.3),
  cheese: () => [523, 659, 784].forEach((f, i) => note(f, i * 0.07, 0.12)),
  theirs: () => note(300, 0, 0.18, 0.035, 0.7),
  hiss: () => note(180, 0, 0.35, 0.05, 2.6),
  caught: () => [440, 330, 220, 147].forEach((f, i) => note(f, i * 0.07, 0.12)),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, i * 0.11, 0.18)),
  lose: () => [392, 330, 262].forEach((f, i) => note(f, i * 0.16, 0.22, 0.04)),
};

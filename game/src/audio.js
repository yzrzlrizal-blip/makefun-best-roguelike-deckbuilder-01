// Tiny WebAudio synth: no audio files, everything is an oscillator blip.
let ctx = null;
let muted = false;
export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }
function tone(freq, dur, type = 'triangle', gain = 0.08, slideTo = null) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  } catch (e) { /* audio is decoration; never break the game for it */ }
}
export const sfx = {
  play: () => tone(520, 0.09, 'triangle', 0.06, 760),
  hit: () => tone(180, 0.14, 'sawtooth', 0.07, 70),
  block: () => tone(300, 0.1, 'square', 0.045, 240),
  hurt: () => tone(140, 0.2, 'sawtooth', 0.09, 60),
  draw: () => tone(880, 0.05, 'sine', 0.03, 1180),
  coin: () => { tone(990, 0.07, 'sine', 0.05); setTimeout(() => tone(1320, 0.1, 'sine', 0.05), 60); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.07), i * 120)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.07), i * 160)),
  turn: () => tone(440, 0.08, 'sine', 0.04, 554),
};

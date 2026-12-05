// audio.js — generated WebAudio bleeps, no files, no network.
// One job: a scan that answers and a discovery that lands.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function blip(freq, dur, type, gain) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(gain || 0.05, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  o.connect(g); g.connect(ac.destination);
  o.start(); o.stop(ac.currentTime + dur);
}

export function soundScan() { blip(880, 0.35, 'sine', 0.06); setTimeout(() => blip(1320, 0.3, 'sine', 0.04), 90); }
export function soundFind() { blip(523, 0.18, 'triangle', 0.07); setTimeout(() => blip(784, 0.22, 'triangle', 0.07), 120); setTimeout(() => blip(1046, 0.3, 'triangle', 0.06), 260); }
export function soundTide() { blip(110, 0.8, 'sawtooth', 0.05); }
export function soundDock() { blip(660, 0.15, 'square', 0.04); setTimeout(() => blip(990, 0.2, 'square', 0.04), 110); }
export function soundBad() { blip(196, 0.4, 'sawtooth', 0.06); }

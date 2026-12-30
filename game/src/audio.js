// Synthesised sound only — no audio files. Slide rumble, broom swish, granite clack,
// and a little crowd when a called shot lands.
let ctx = null;
let muted = false;
let slideNodes = null;

export function toggleMute() { muted = !muted; if (muted) stopSlide(); return muted; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(c, seconds) {
  const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function startSlide() {
  const c = ensure(); if (!c || muted || slideNodes) return;
  const src = c.createBufferSource(); src.buffer = noiseBuffer(c, 2); src.loop = true;
  const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  const gain = c.createGain(); gain.gain.value = 0.0;
  gain.gain.linearRampToValueAtTime(0.05, c.currentTime + 0.25);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start();
  slideNodes = { src, gain, filter };
}

export function setSlide(speed, sweeping) {
  if (!slideNodes || !ctx) return;
  slideNodes.filter.frequency.value = 300 + speed * 0.9 + (sweeping ? 700 : 0);
  slideNodes.gain.gain.value = Math.min(0.09, speed / 6000) + (sweeping ? 0.035 : 0);
}

export function stopSlide() {
  if (!slideNodes || !ctx) return;
  const { src, gain } = slideNodes; slideNodes = null;
  gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.2);
  setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } }, 260);
}

export function clack(impact) {
  const c = ensure(); if (!c || muted) return;
  const osc = c.createOscillator(); osc.type = 'triangle';
  osc.frequency.value = 1900 + Math.min(900, impact * 3);
  const gain = c.createGain();
  const vol = Math.min(0.22, 0.03 + impact / 900);
  gain.gain.setValueAtTime(vol, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.09);
  osc.connect(gain).connect(c.destination);
  osc.start(); osc.stop(c.currentTime + 0.1);
}

export function swish() {
  const c = ensure(); if (!c || muted) return;
  const src = c.createBufferSource(); src.buffer = noiseBuffer(c, 0.18);
  const filter = c.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 2600;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.06, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.16);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start();
}

export function cheer(big) {
  const c = ensure(); if (!c || muted) return;
  [523, 659, 784].forEach((freq, i) => {
    const osc = c.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq;
    const gain = c.createGain();
    const t = c.currentTime + i * 0.09;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(big ? 0.09 : 0.05, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(gain).connect(c.destination);
    osc.start(t); osc.stop(t + 0.55);
  });
}

let ctx = null;
export let isMuted = false;

export function setMuted(val) { isMuted = val; }

function ensureCtx() {
  if (isMuted) return null;
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) ctx = new Ctx();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function playMechTick(freq = 640, dur = 0.032, vol = 0.075) {
  const c = ensureCtx();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.42, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain); gain.connect(c.destination);
  osc.start(t); osc.stop(t + dur);
}

export function playErrorBuzz() {
  const c = ensureCtx();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(160, t);
  gain.gain.setValueAtTime(0.06, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(gain); gain.connect(c.destination);
  osc.start(t); osc.stop(t + 0.16);
}

export function playStampThunk() {
  const c = ensureCtx();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  gain.gain.setValueAtTime(0.24, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(gain); gain.connect(c.destination);
  osc.start(t); osc.stop(t + 0.16);
  setTimeout(() => playMechTick(880, 0.04, 0.07), 110);
}

export function speakPhrase(text, lang, onToast) {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
    onToast?.('正在朗读...');
  }
}

export function playCabinetPlace() {
  const c = ensureCtx();
  if (!c) return;
  const t = c.currentTime;
  // Crisp mechanical latch click
  const osc1 = c.createOscillator();
  const g1 = c.createGain();
  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(920, t);
  osc1.frequency.exponentialRampToValueAtTime(340, t + 0.045);
  g1.gain.setValueAtTime(0.09, t);
  g1.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  osc1.connect(g1); g1.connect(c.destination);
  osc1.start(t); osc1.stop(t + 0.05);

  // Warm wooden niche settle thud
  const osc2 = c.createOscillator();
  const g2 = c.createGain();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(165, t + 0.09);
  osc2.frequency.exponentialRampToValueAtTime(58, t + 0.24);
  g2.gain.setValueAtTime(0.18, t + 0.09);
  g2.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
  osc2.connect(g2); g2.connect(c.destination);
  osc2.start(t + 0.09); osc2.stop(t + 0.26);
}

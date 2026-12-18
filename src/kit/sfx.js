// Small synthesized sound effects for the story (puffs, whooshes, pops, chimes). One AudioContext, created on the
// first user gesture (the Play button), everything generated with oscillators and filtered noise: no audio files.
let ctx = null;
let out = null;
let noise = null;
let muted = false;
let volume = 0.9;
const level = () => (muted ? 0 : 0.78 * volume);
export const audioCtx = () => ctx;

export function initSfx() {
  if (ctx) { if (ctx.state !== 'running' && !held) ctx.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  out = ctx.createGain();
  out.gain.value = level();
  out.connect(ctx.destination);
  const len = ctx.sampleRate * 2;
  noise = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noise.getChannelData(0);
  let b = 0;
  for (let i = 0; i < len; i++) { b = b * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = b; }
}

// ---- unlocking sound on phones -----------------------------------------------------------------------------------
// iOS only lets an AudioContext start INSIDE a touch / click handler (not in a promise that follows it), suspends it
// again when the page goes to the background, and mutes Web Audio while the ring / silent switch is on silent.
// So: every tap or key press (capture phase, before anything else) creates or resumes the context, and the page asks
// for the "playback" audio session (iOS 17+) or, on older iOS, keeps a silent <audio> element playing, which moves
// the page to the media channel that ignores the silent switch.
let silentEl = null;
function mediaChannel() {
  try {
    if (navigator.audioSession) { navigator.audioSession.type = 'playback'; return; }
  } catch (e) { /* fall through to the silent element */ }
  if (!/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !('ontouchend' in document)) return;
  if (!silentEl) {
    // 0.1 s of silence, 8 kHz mono 8-bit wav
    const n = 800; const b = new Uint8Array(44 + n);
    const dv = new DataView(b.buffer);
    const str = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
    str(0, 'RIFF'); dv.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); str(36, 'data'); dv.setUint32(40, n, true);
    b.fill(128, 44);
    silentEl = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' })));
    silentEl.loop = true;
    silentEl.setAttribute('playsinline', '');
  }
  if (silentEl.paused) silentEl.play().catch(() => {});
}
function onGesture() {
  mediaChannel();
  initSfx();
  if (ctx && ctx.state !== 'running' && !held) ctx.resume().catch(() => {});
}
let held = false; // the menu has paused the sound on purpose
/** Pause / resume all story sound (the menu). */
export function holdSound(on) {
  held = on;
  if (!ctx) return;
  if (on && ctx.state === 'running') ctx.suspend(); else if (!on && ctx.state !== 'running') ctx.resume().catch(() => {});
}
if (typeof window !== 'undefined') {
  for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(ev, onGesture, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && ctx.state !== 'running' && !held) ctx.resume().catch(() => {}); });
}

export function setSfxMuted(m) { muted = m; if (out) out.gain.value = level(); }
export function setSfxVolume(v) { volume = v; if (out) out.gain.value = level(); }

function air(dur, { from = 600, to = 1600, q = 0.8, gain = 0.5, attack = 0.05 } = {}) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur * 0.45);
  f.frequency.exponentialRampToValueAtTime(Math.max(120, from * 0.6), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(out);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}

function tone(freq, dur, { type = 'sine', gain = 0.18, delay = 0, slide = 1 } = {}) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.05);
}

export const sfx = {
  /** a soft little breath */
  little() { air(0.55, { from: 500, to: 1100, gain: 0.22, q: 0.7 }); },
  /** the soft-as-a-sigh breeze */
  sigh() { air(1.6, { from: 300, to: 800, gain: 0.25, q: 0.5, attack: 0.4 }); },
  /** WHOOOOSH */
  whoosh() { air(1.3, { from: 300, to: 2400, gain: 0.75, q: 0.6, attack: 0.04 }); tone(110, 0.5, { type: 'triangle', gain: 0.12, slide: 0.6 }); },
  /** cheeks filling up */
  inhale() { air(0.7, { from: 2000, to: 700, gain: 0.12, q: 1.4, attack: 0.3 }); },
  /** air out of the nose */
  nose() { air(0.18, { from: 1400, to: 900, gain: 0.18, q: 3 }); setTimeout(() => air(0.18, { from: 1300, to: 800, gain: 0.16, q: 3 }), 190); },
  pop() { tone(660, 0.12, { type: 'triangle', gain: 0.2, slide: 1.8 }); },
  /** dialogue tick */
  tick() { tone(880, 0.05, { type: 'sine', gain: 0.05 }); },
  /** success: a small rising arpeggio */
  chime() { [0, 4, 7, 12].forEach((s, i) => tone(523.25 * 2 ** (s / 12), 0.5, { gain: 0.1, delay: i * 0.09 })); },
  /** a giggle-ish wobble for Little Cloud */
  giggle() { [0, 1, 2].forEach((i) => tone(990 - i * 60, 0.09, { type: 'triangle', gain: 0.07, delay: i * 0.11, slide: 1.2 })); },
  /** the end */
  fanfare() { [0, 4, 7, 12, 16].forEach((s, i) => tone(392 * 2 ** (s / 12), 0.9, { gain: 0.09, delay: i * 0.14 })); },
};

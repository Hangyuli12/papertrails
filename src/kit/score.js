// Background music: the open book's seamless loops (public/books/<id>/music/<name>.mp3; its manifest gives the
// length of each), usually day and night, crossfaded. Plays through the story's AudioContext (sfx.js) once the first tap has unlocked it.
import { audioCtx } from './sfx.js';
import { BOOK_BASE } from './book.js';

const BASE = BOOK_BASE + 'music/';
let LOOPS = {}; // name -> seconds of music in the file
const DELAY = 1105 / 44100; // mp3 encoder delay at the start of the file

const bufs = {};
const voices = {}; // name -> { src, gain }
let out = null;
let level = 0.7;
let ducked = false;
let want = null; // 'day' | 'night'

function load(name) {
  if (!bufs[name]) {
    const ctx = audioCtx();
    bufs[name] = fetch(BASE + name + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((b) => (b ? ctx.decodeAudioData(b) : null)).catch(() => null);
  }
  return bufs[name];
}

async function start(name) {
  const ctx = audioCtx();
  const buf = await load(name);
  if (!buf || want !== name || voices[name]) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.loopStart = DELAY;
  src.loopEnd = DELAY + LOOPS[name];
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(gain).connect(out);
  src.start(ctx.currentTime + 0.05, DELAY);
  gain.gain.setTargetAtTime(1, ctx.currentTime, 1.2);
  voices[name] = { src, gain };
}

export const score = {
  /** The open book's loops: { day: seconds, night: seconds }. */
  setLoops(loops) { LOOPS = loops || {}; },
  /** Play the day or the night loop (crossfades); null stops. Needs the audio context (after the first tap). */
  play(name) {
    const ctx = audioCtx();
    if (!ctx || name === want || (name && !LOOPS[name])) return;
    if (!out) { out = ctx.createGain(); out.gain.value = level * 0.55; out.connect(ctx.destination); }
    want = name;
    for (const [k, v] of Object.entries(voices)) {
      if (k === name) continue;
      v.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.8);
      try { v.src.stop(ctx.currentTime + 4); } catch (e) { /* ignore */ }
      delete voices[k];
    }
    if (name) start(name);
  },
  /** Dip the music under a spoken line. */
  duck(on) {
    ducked = on;
    const ctx = audioCtx();
    if (out && ctx) out.gain.setTargetAtTime(level * 0.55 * (on ? 0.35 : 1), ctx.currentTime, on ? 0.12 : 0.5);
  },
  /** 0..1 (0 = silent). */
  setVolume(v) {
    level = v;
    const ctx = audioCtx();
    if (out && ctx) out.gain.setTargetAtTime(v * 0.55 * (ducked ? 0.35 : 1), ctx.currentTime, 0.15);
  },
};

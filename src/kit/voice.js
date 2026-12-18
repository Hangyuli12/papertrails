// Spoken lines: one take per line of the open book (its manifest lists them: id -> text). Played through the
// story's own AudioContext (sfx.js), which the Play button has already unlocked, so iPhone / iPad play them too.
// A line is found by its text: the story keeps its subtitles, voice.js strips the markup and matches.
import { audioCtx } from './sfx.js';
import { score } from './score.js';
import { BOOK_BASE } from './book.js';

const BASE = BOOK_BASE + 'voice/';
let LINES = {}; // id -> text (the open book's lines; public/books/<id>/voice/<id>.mp3)
let BY_TEXT = new Map();
const norm = (t) => t.replace(/<[^>]+>/g, '').toLowerCase().replace(/[^a-z ]+/g, '').replace(/\s+/g, ' ').trim();

const buffers = new Map(); // id -> Promise<AudioBuffer|null>
let gain = null;
let volume = 1;
let current = null;

function load(id) {
  if (!buffers.has(id)) {
    const ctx = audioCtx();
    if (!ctx) return Promise.resolve(null);
    buffers.set(id, fetch(BASE + id + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((b) => (b ? ctx.decodeAudioData(b) : null))
      .catch(() => null));
  }
  return buffers.get(id);
}

export const voice = {
  /** The open book's lines: { id: text }. */
  setLines(lines) { LINES = lines || {}; BY_TEXT = new Map(Object.entries(LINES).map(([id, t]) => [norm(t), id])); },
  /** The voice id for a line of text, or null. */
  idFor(text) { return BY_TEXT.get(norm(text)) || null; },
  /** Fetch and decode every line in the background (after the first tap, when the context exists). */
  preload() { for (const id of Object.keys(LINES)) load(id); },
  setVolume(v) { volume = v; if (gain) gain.gain.value = v; },
  /** Speak a line. Resolves when it has been said (at once if there is no take, no context or the volume is 0). */
  async say(text) {
    voice.stop();
    const id = voice.idFor(text);
    const ctx = audioCtx();
    if (!id || !ctx || volume <= 0) return false;
    const buf = await load(id);
    if (!buf) return false;
    if (!gain) { gain = ctx.createGain(); gain.gain.value = volume; gain.connect(ctx.destination); }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(gain);
    const me = { src, done: null };
    current = me;
    score.duck(true);
    await new Promise((resolve) => { me.done = resolve; src.onended = resolve; src.start(); });
    if (current === me) { current = null; score.duck(false); }
    return true;
  },
  /** Cut the line that is playing (the reader tapped on). */
  stop() {
    if (!current) return;
    const c = current; current = null;
    try { c.src.onended = null; c.src.stop(); } catch (e) { /* already ended */ }
    if (c.done) c.done();
    score.duck(false);
  },
  get speaking() { return !!current; },
};

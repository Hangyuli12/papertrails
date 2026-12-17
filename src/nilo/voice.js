// Spoken lines (Qwen3-TTS takes from the Cloud Valley film, plus three recorded for the game). Played through the
// story's own AudioContext (sfx.js), which the Play button has already unlocked, so iPhone / iPad play them too.
// A line is found by its text: the story keeps its subtitles, voice.js strips the markup and matches.
import { audioCtx } from './sfx.js';
import { score } from './score.js';

const BASE = import.meta.env.BASE_URL + 'nilo/voice/';
const LINES = {
  N1: 'Every morning in Cloud Valley, the windmill waited for one little dragon.',
  N3: 'But Nilo’s little puffs were never very little.',
  N4: 'Sometimes it blew away the baker’s hat, too!',
  N5: 'He filled his cheeks.',
  N6: 'Nilo took another breath.',
  N7: 'Nilo covered his mouth. Air puffed out of his nose.',
  N8: 'Nilo sat beside her.',
  N9: 'They waited for the wind. A ladybug climbed a leaf.',
  N10: 'Nilo blew on the dandelion. One seed came loose.',
  N11: 'It landed on his nose.',
  N12: 'Nilo held his breath. The seed fell off.',
  N13: 'Nilo breathed out. Up they went, side by side.',
  N14: 'This time, Nilo waited.',
  N15: 'And that was the littlest puff of all.',
  L1: 'A little one. Got it!',
  L2: 'Oops.',
  L3: 'Of course!',
  L4: 'Oops! I can fix that.',
  L5: 'Oh! I thought you wanted a push.',
  L6: 'I’m not very good at little puffs.',
  L7: 'I’d like that.',
  C1: 'I can’t find my family.',
  C2: 'I think they flew over that ridge. Would you mind—',
  C3: 'Wait!',
  C4: 'Will you come with me? I’m scared to go alone.',
  C5: 'I just wanted you.',
  C6: 'We could practice!',
  C7: 'Maybe a tiny puff. Just enough for one seed.',
  C8: 'Don’t sneeze!',
  C9: 'Could you blow a breeze as soft as a sigh?',
  C10: 'There they are!',
  C11: 'Would you mind—',
  C12: '—staying for the sunset?',
  B1: 'Good morning, Nilo! Just a little one today!',
  B2: 'My hat! …Not again.',
  B3: 'Thank you, Nilo!',
  G1: 'Under the stars, something white was caught in a little tree.',
  G2: 'The baker’s hat!',
  G3: 'Can you send it home? Gently…',
};
const norm = (t) => t.replace(/<[^>]+>/g, '').toLowerCase().replace(/[^a-z ]+/g, '').replace(/\s+/g, ' ').trim();
const BY_TEXT = new Map(Object.entries(LINES).map(([id, t]) => [norm(t), id]));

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

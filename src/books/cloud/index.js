// Nilo and the Lost Cloud - the book's manifest: everything the kit needs to know about this story.
// (The look of the world is in world.js, which has to run before the engine loads.)
import { createProps } from './props.js';
import { chapters, skipTo, free, onFreeAction } from './story.js';
import { LINES } from './lines.js';

export default {
  id: 'cloud',
  title: 'Nilo and the Lost Cloud',
  titleHtml: 'Nilo and the<br>Lost Cloud',
  subtitle: 'A pop-up story from Cloud Valley',
  readUrl: 'https://talepine.com',
  titleArt: [{ card: 'nilo_idle' }, { card: 'cloud_smile', small: true }],
  endArt: [{ card: 'nilo_happy' }, { card: 'cloud_happy', small: true }],

  // ---- the cast: the hero rides the engine's traveller, the buddy floats along ----
  hero: {
    id: 'nilo', name: 'Nilo', idle: 'nilo_idle', run: 'nilo_run',
    poses: ['nilo_idle', 'nilo_run', 'nilo_blow', 'nilo_sigh', 'nilo_puff', 'nilo_oops', 'nilo_hold', 'nilo_happy', 'nilo_shy', 'nilo_sit', 'nilo_fly', 'nilo_cloud'],
  },
  buddy: {
    id: 'cloud', name: 'Little Cloud', start: 'cloud_sad',
    poses: ['cloud_smile', 'cloud_sad', 'cloud_ask', 'cloud_happy', 'cloud_scared', 'cloud_gasp', 'cloud_tumble'],
  },
  /** Who can speak (dialogue bubble name and colour). */
  speakers: {
    nilo: { name: 'Nilo' },
    cloud: { name: 'Little Cloud', color: '#e07a97' },
    baker: { name: 'Baker', color: '#c46a3a' },
  },

  // ---- the signature action: Nilo's puff (tap = tiny, press and hold = big) ----
  action: {
    label: 'Puff',
    card: 'nilo_blow', // picture on the button
    loud: 'WHOOOOSH!', // lettering for a big one
    poses: { act: 'nilo_blow', soft: 'nilo_sigh', charge: 'nilo_puff', hold: 'nilo_hold' },
    charge(v) { v.sfx.inhale(); },
    perform(v, ev) {
      v.props.puff(ev.from, ev.dir, ev.strength, ev.camRight);
      if (ev.soft) v.sfx.sigh(); else if (ev.big) { v.sfx.whoosh(); v.ui.whoosh(); } else v.sfx.little();
    },
  },

  lines: LINES,
  music: { day: 64, night: 48 }, // seconds of music in public/books/cloud/music/<name>.mp3
  createProps,
  chapters,
  skipTo,
  free,
  onFreeAction,

  // ---- free play: ten little clouds to find ----
  stickers: {
    places: [[-10, 7], [-9, -3], [-7, -10], [-2, 7.5], [1, -6], [6, 7.5], [10, 2], [9.5, -6], [-5, 1.5], [3, -9]],
    cards: ['cloud_smile', 'cloud_happy'],
    scale: 0.3,
    plural: 'little clouds',
    found: 'You found a little cloud! ☁️',
    all: 'All ten little clouds! 🎉',
    tip: 'Ten <b>little clouds</b> are hiding in the valley. Can you find them all? ☁️',
    thanks: 'Ten little clouds are home again. Nilo and Little Cloud say thank you!',
    art: [{ card: 'nilo_happy' }, { card: 'family', small: true }],
  },
};

// The shelf: every story that can be played. To add one, make src/books/<id>/ (world.js, index.js, story.js,
// props.js) and public/books/<id>/ (cover.webp, cards, voice, music), then list it here. See src/books/README.md.
//   world  re-tunes the engine's CONFIG; runs before the engine loads, so it is imported here, not lazily
//   load   the rest of the book (cast, story, props), fetched only when that book is opened
import { world as cloudWorld } from './cloud/world.js';

export const BOOKS = {
  cloud: {
    title: 'Nilo and the Lost Cloud',
    place: 'Cloud Valley',
    world: cloudWorld,
    load: () => import('./cloud/index.js'),
  },
};

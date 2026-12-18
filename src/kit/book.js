// Which story is open. A book is picked by the address (?book=cloud); with no pick the shelf (kit/shelf.js) is shown.
// boot.js reads the id before the engine loads (a book re-tunes the engine's CONFIG); the rest of the kit reads the
// book's manifest (src/books/<id>/index.js) from here once stage.js has loaded it.
import { BOOKS } from '../books/index.js';

const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const asked = params.get('book');
const ids = Object.keys(BOOKS);

/** The id of the open book, or null when the shelf should be shown. A single book needs no shelf. */
export const BOOK_ID = BOOKS[asked] ? asked : ids.length === 1 ? ids[0] : null;
export const BASE = import.meta.env.BASE_URL;
/** Where the open book keeps its files (cards, voice, music): public/books/<id>/ */
export const BOOK_BASE = BASE + 'books/' + BOOK_ID + '/';

/** The open book's manifest (set by loadBook). */
export let book = null;
export async function loadBook() {
  book = (await BOOKS[BOOK_ID].load()).default;
  return book;
}

// ---- which books may be played ---------------------------------------------------------------------------------
// A little world opens once its book has been opened on talepine.com. The site writes the ids of the opened books
// to localStorage (same origin once the game lives under talepine.com); until that is wired, or on any other host,
// every book is open. ?unlock=1 opens everything (testing).
const OPENED_KEY = 'talepine.opened';
export function unlocked(id) {
  if (params.get('unlock') === '1') return true;
  try {
    const raw = localStorage.getItem(OPENED_KEY);
    if (raw == null) return true; // the site has not said anything: do not lock anybody out
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.includes(id) : true;
  } catch (e) { return true; }
}
/** Address of a book's little world (keeps test parameters out). */
export const bookUrl = (id) => `${location.pathname}?book=${encodeURIComponent(id)}`;

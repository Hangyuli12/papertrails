// Player settings and saved progress (localStorage; everything still works in private mode, it just is not kept).
import { BOOK_ID } from './book.js';

// Settings are shared by every book; progress is kept per book. Cloud Valley was the first and keeps its old keys.
const KEY = 'talepine.nilo.settings';
const PROGRESS = BOOK_ID === 'cloud' ? 'talepine.nilo.progress' : `talepine.play.${BOOK_ID}.progress`;

const DEFAULTS = {
  music: 0.7, // 0..1
  sfx: 0.9,
  voice: 1,
  subtitles: true,
  autoAdvance: true, // turn to the next line by itself once it has been read aloud
  quality: 'auto', // auto | low | med | high
  zoom: 1,
};

function read(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v && typeof v === 'object' ? { ...fallback, ...v } : { ...fallback }; } catch (e) { return { ...fallback }; }
}
function write(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* private mode */ } }

export const settings = read(KEY, DEFAULTS);
const listeners = [];
/** Change one setting, save, tell the listeners. */
export function setSetting(k, v) {
  settings[k] = v;
  write(KEY, settings);
  for (const l of listeners) l(k, v);
}
export function onSetting(fn) { listeners.push(fn); }

// ---- progress: the furthest chapter reached, the end, the stickers found, the tips already seen ----
const legacyDone = BOOK_ID === 'cloud' && (() => { try { return localStorage.getItem('talepine.nilo.storyDone') === '1'; } catch (e) { return false; } })();
export const progress = read(PROGRESS, { chapter: 1, done: legacyDone, stickers: [], tips: [] });
export function saveProgress(patch) { Object.assign(progress, patch); write(PROGRESS, progress); }
export function resetProgress() {
  Object.assign(progress, { chapter: 1, done: false, stickers: [], tips: [] });
  write(PROGRESS, progress);
  try { localStorage.removeItem('talepine.nilo.storyDone'); } catch (e) { /* ignore */ }
}
/** First time only: returns true once per tip id (and remembers it). */
export function firstTime(tip) {
  if (progress.tips.includes(tip)) return false;
  progress.tips.push(tip);
  write(PROGRESS, progress);
  return true;
}

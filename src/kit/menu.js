// The ⚙️ menu: pauses the game; volumes, subtitles, auto-advance, picture quality, chapters, start over.
import { settings, setSetting, progress, resetProgress } from './settings.js';
import { book, bookUrl } from './book.js';
import { BOOKS } from '../books/index.js';

const QUALITY = [['auto', 'Auto'], ['low', 'Smooth'], ['med', 'Standard'], ['high', 'Beautiful']];

/** Open the menu. hooks: { onClose(), onChapter(n), onTitle(), onShelf() }. Sound and reading controls on the first page; chapters, picture and start over on sub-pages. */
export function openMenu(ui, hooks) {
  const el = document.createElement('div');
  const CHAPTERS = book.chapters.map((c, i) => ({ n: i + 1, title: c.title }));
  const unlocked = progress.done ? CHAPTERS.length : Math.max(1, progress.chapter);
  const shelf = Object.keys(BOOKS).length > 1;
  const PAGES = {
    // the everyday controls sit on the first page; the rarely used ones are one tap away
    main: ['Paused', `<button class="nilo-btn wide" data-do="resume">▶ Keep playing</button>
      <div class="row"><label>🎵 Music</label><input type="range" min="0" max="1" step="0.05" data-k="music"></div>
      <div class="row"><label>🗣️ Voices</label><input type="range" min="0" max="1" step="0.05" data-k="voice"></div>
      <div class="row"><label>✨ Sounds</label><input type="range" min="0" max="1" step="0.05" data-k="sfx"></div>
      <div class="row">Show the words<button class="toggle" data-t="subtitles" aria-label="Subtitles"></button></div>
      <div class="row">Turn the page by itself<button class="toggle" data-t="autoAdvance" aria-label="Auto-advance"></button></div>
      <div class="grid">
        <button class="item" data-go="chapters"><i>📚</i>Chapters<u>›</u></button>
        <button class="item" data-go="picture"><i>🖼️</i>Picture<u>›</u></button>
        <button class="item" data-do="title"><i>🏠</i>Title page</button>
        ${shelf ? '<button class="item" data-do="shelf"><i>📖</i>Other stories</button>' : ''}
        <button class="item" data-go="reset"><i>↺</i>Start over<u>›</u></button></div>
      <p class="note ver">Version ${__NILO_BUILD__}</p>`],
    picture: ['Picture', `<div class="seg">${QUALITY.map(([k, l]) => `<button data-q="${k}">${l}</button>`).join('')}</div>
      <p class="note">Smooth is kinder to older phones. Changing it reloads the page.</p>`],
    chapters: ['Chapters', `<div class="chapters">${CHAPTERS.map((c) => `<button data-ch="${c.n}" ${c.n > unlocked ? 'disabled' : ''}><b>${c.n}</b> · ${c.n > unlocked ? '🔒' : c.title}</button>`).join('')}</div>`],
    reset: ['Start over?', `<p class="note big">This forgets your chapter${book.stickers ? ' and the ' + book.stickers.plural + ' you found' : ''}.</p>
      <div class="actions"><button class="nilo-btn alt" data-do="reset">Yes, start over</button><button class="nilo-btn plain" data-go="main">No</button></div>`],
  };
  let close = null;
  const done = (fn) => { close(); fn && fn(); };
  function show(name) {
    const [title, body] = PAGES[name];
    el.innerHTML = `<div class="nilo-card">
      ${name === 'main' ? '' : '<button class="back" data-go="main" aria-label="Back">‹</button>'}
      <button class="close" data-do="resume" aria-label="Close">✕</button>
      <h2>${title}</h2>${body}</div>`;
    for (const r of el.querySelectorAll('input[type=range]')) {
      r.value = String(settings[r.dataset.k]);
      r.addEventListener('input', () => setSetting(r.dataset.k, +r.value));
    }
    for (const t of el.querySelectorAll('.toggle')) {
      t.classList.toggle('on', !!settings[t.dataset.t]);
      t.addEventListener('click', () => { setSetting(t.dataset.t, !settings[t.dataset.t]); t.classList.toggle('on', !!settings[t.dataset.t]); });
    }
    for (const b of el.querySelectorAll('[data-q]')) {
      b.classList.toggle('on', settings.quality === b.dataset.q);
      b.addEventListener('click', () => { if (settings.quality === b.dataset.q) return; setSetting('quality', b.dataset.q); location.reload(); });
    }
    for (const b of el.querySelectorAll('[data-ch]')) b.addEventListener('click', () => done(() => hooks.onChapter(+b.dataset.ch)));
    for (const b of el.querySelectorAll('[data-go]')) b.addEventListener('click', () => show(b.dataset.go));
    for (const b of el.querySelectorAll('[data-do]')) {
      b.addEventListener('click', () => {
        const what = b.dataset.do;
        if (what === 'resume') done(hooks.onClose);
        else if (what === 'title') done(hooks.onTitle);
        else if (what === 'reset') { resetProgress(); done(hooks.onTitle); }
        else if (what === 'shelf') done(hooks.onShelf);
      });
    }
  }
  show('main');
  el.addEventListener('pointerdown', (e) => { if (e.target === el) done(hooks.onClose); });
  close = ui.panel(el);
  return close;
}

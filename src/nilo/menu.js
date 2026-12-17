// The ⚙️ menu: pauses the game; volumes, subtitles, auto-advance, picture quality, chapters, start over.
import { settings, setSetting, progress, resetProgress } from './settings.js';

export const CHAPTERS = [
  { n: 1, title: 'The windmill' },
  { n: 2, title: 'Little Cloud' },
  { n: 3, title: 'Dandelions' },
  { n: 4, title: 'The sunset' },
  { n: 5, title: 'The hat' },
];
const QUALITY = [['auto', 'Auto'], ['low', 'Smooth'], ['med', 'Standard'], ['high', 'Beautiful']];

/** Open the menu. hooks: { onClose(), onChapter(n), onTitle(), inStory } */
export function openMenu(ui, hooks) {
  const el = document.createElement('div');
  const unlocked = progress.done ? 5 : Math.max(1, progress.chapter);
  el.innerHTML = `<div class="nilo-card">
    <button class="close" aria-label="Close">✕</button>
    <h2>Paused</h2>
    <h3>Sound</h3>
    <div class="row"><label>Music</label><input type="range" min="0" max="1" step="0.05" data-k="music"></div>
    <div class="row"><label>Sounds</label><input type="range" min="0" max="1" step="0.05" data-k="sfx"></div>
    <div class="row"><label>Voices</label><input type="range" min="0" max="1" step="0.05" data-k="voice"></div>
    <h3>Reading</h3>
    <div class="row">Show the words<button class="toggle" data-t="subtitles" aria-label="Subtitles"></button></div>
    <div class="row">Turn the page by itself<button class="toggle" data-t="autoAdvance" aria-label="Auto-advance"></button></div>
    <h3>Picture</h3>
    <div class="seg">${QUALITY.map(([k, l]) => `<button data-q="${k}">${l}</button>`).join('')}</div>
    <p class="note">Smooth is kinder to older phones. Changing it reloads the page.</p>
    <h3>Chapters</h3>
    <div class="chapters">${CHAPTERS.map((c) => `<button data-ch="${c.n}" ${c.n > unlocked ? 'disabled' : ''}><b>${c.n}</b> · ${c.n > unlocked ? '🔒' : c.title}</button>`).join('')}</div>
    <div class="actions">
      <button class="nilo-btn resume">▶ Keep playing</button>
      <button class="nilo-btn plain title">Title page</button>
      <button class="nilo-btn plain reset">Start over</button>
    </div>
  </div>`;
  const $ = (q) => el.querySelector(q);
  const $$ = (q) => el.querySelectorAll(q);
  for (const r of $$('input[type=range]')) {
    r.value = String(settings[r.dataset.k]);
    r.addEventListener('input', () => setSetting(r.dataset.k, +r.value));
  }
  for (const t of $$('.toggle')) {
    t.classList.toggle('on', !!settings[t.dataset.t]);
    t.addEventListener('click', () => { setSetting(t.dataset.t, !settings[t.dataset.t]); t.classList.toggle('on', !!settings[t.dataset.t]); });
  }
  for (const b of $$('[data-q]')) {
    b.classList.toggle('on', settings.quality === b.dataset.q);
    b.addEventListener('click', () => {
      if (settings.quality === b.dataset.q) return;
      setSetting('quality', b.dataset.q);
      location.reload();
    });
  }
  let close = null;
  const done = (fn) => () => { close(); fn && fn(); };
  for (const b of $$('[data-ch]')) b.addEventListener('click', done(() => hooks.onChapter(+b.dataset.ch)));
  $('.close').addEventListener('click', done(hooks.onClose));
  $('.resume').addEventListener('click', done(hooks.onClose));
  $('.title').addEventListener('click', done(hooks.onTitle));
  const reset = $('.reset');
  reset.addEventListener('click', () => {
    if (!reset.dataset.sure) { reset.dataset.sure = '1'; reset.textContent = 'Tap again to start over'; return; }
    resetProgress();
    close();
    hooks.onTitle();
  });
  el.addEventListener('pointerdown', (e) => { if (e.target === el) done(hooks.onClose)(); });
  close = ui.panel(el);
  return close;
}

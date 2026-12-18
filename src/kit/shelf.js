// The shelf: pick a story. Shown when the address names no book and there is more than one. A book's little world
// opens once that book has been opened on talepine.com (book.js: unlocked); a locked one links to the book instead.
import { BOOKS } from '../books/index.js';
import { BASE, unlocked, bookUrl } from './book.js';

const CSS = `
.shelf { position: fixed; inset: 0; z-index: 25; overflow: auto; display: flex; flex-direction: column; align-items: center; padding: 28px 16px calc(28px + env(safe-area-inset-bottom));
  background: radial-gradient(ellipse at 50% 30%, #fffaf0, #b9d3f2); font: 700 17px/1.3 system-ui, sans-serif; color: #3d2c1e; }
.shelf h1 { font: 700 clamp(26px, 6vw, 40px)/1.1 Georgia, serif; color: #2f6b3a; margin: 8px 0 4px; text-align: center; }
.shelf p { margin: 0 0 22px; color: #6b5640; text-align: center; }
.shelf .books { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 16px; width: min(760px, 100%); }
.shelf a { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 16px 12px; border-radius: 22px; background: #fffdf6; text-decoration: none; color: inherit;
  box-shadow: 0 6px 0 #d9cdb6, 0 14px 24px rgba(60, 40, 10, 0.14); text-align: center; }
.shelf a:active { transform: translateY(3px); box-shadow: 0 3px 0 #d9cdb6; }
.shelf img { width: 110px; height: 110px; object-fit: contain; }
.shelf small { font-weight: 600; color: #8b6f52; }
.shelf a.locked img { filter: grayscale(1) opacity(0.55); }
`;

export function showShelf() {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const el = document.createElement('div');
  el.className = 'shelf';
  const h = document.createElement('h1'); h.textContent = 'Pick a story'; el.appendChild(h);
  const p = document.createElement('p'); p.textContent = 'Each one opens into a little pop-up world.'; el.appendChild(p);
  const grid = document.createElement('div'); grid.className = 'books'; el.appendChild(grid);
  for (const [id, b] of Object.entries(BOOKS)) {
    const open = unlocked(id);
    const a = document.createElement('a');
    a.href = open ? bookUrl(id) : (b.readUrl || 'https://talepine.com');
    if (!open) a.className = 'locked';
    const img = document.createElement('img'); img.src = `${BASE}books/${id}/cover.webp`; img.alt = '';
    const t = document.createElement('span'); t.textContent = b.title;
    const s = document.createElement('small'); s.textContent = open ? b.place : '🔒 Open the book first';
    a.append(img, t, s);
    grid.appendChild(a);
  }
  document.body.appendChild(el);
  const loader = document.getElementById('loader');
  if (loader) loader.remove();
}

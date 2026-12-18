// Plays a book's whole story by itself and checks that it reaches "The End".
//
//   npm run dev                                   (in another terminal)
//   node tests/play-story.mjs [book] [url]        book: an id from src/books/index.js (default: every book)
//                                                 url:  the dev server (default http://127.0.0.1:5173/)
//
// Needs Playwright (npm i -D playwright, or a machine that has it). The player is a little robot that only uses
// what a child has: it goes where the star is, taps the action button now and then (holds it when the story asks
// for a hold), and lets every line turn by itself (?autotalk=1). The story's own kindness to small hands (softer
// after three misses) is what gets the robot through the "gently" and "wait" parts, so a pass also shows that
// nobody can get stuck. The game is stepped by hand at 30 steps a second with no drawing, so a run takes a minute.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [bookArg, urlArg] = process.argv.slice(2);
const base = urlArg || 'http://127.0.0.1:5173/';
const books = bookArg ? [bookArg] : [...readFileSync(new URL('../src/books/index.js', import.meta.url), 'utf8').matchAll(/^  (\w+): \{$/gm)].map((m) => m[1]);
const LIMIT = 15 * 60; // game seconds before a run counts as stuck

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = false;
for (const book of books) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await page.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) { /* ignore */ } });
  await page.goto(`${base}?book=${book}&debug=1&autoplay=1&autotalk=1`);
  await page.waitForFunction(() => window.__pt, null, { timeout: 180000 });
  const result = await page.evaluate(async (LIMIT) => {
    const pt = window.__pt; const st = pt.stage;
    pt.loop.stop();
    const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', bubbles: true }));
    const chapters = st.book.chapters.length;
    let t = 0; let lastAct = -10; let down = false; let downAt = 0; const seen = [];
    const progress = () => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('.progress')) || '') || '{}');
    while (t < LIMIT) {
      for (let i = 0; i < 15; i++) { pt.update(1 / 30); t += 1 / 30; }
      await new Promise((r) => setTimeout(r, 0)); // let the story's promises run
      const ch = progress().chapter;
      if (ch && seen[seen.length - 1] !== ch) seen.push(ch);
      if (document.querySelector('.nilo-page')) return { ok: progress().done === true, t, seen, chapters, title: document.querySelector('.nilo-page h1').textContent };
      if (st.ui.talking) continue;
      if (!st.busy && st.target) st.teleport(st.target.x, st.target.z); // "walk" to the star
      if (down) {
        const need = st.actionMode === 'hold' ? st.holdNeed + 0.6 : 0.1; // hold when asked to, otherwise a quick tap
        if (t - downAt >= need) { key('keyup'); down = false; lastAct = t; }
      } else if (st.actionEnabled && t - lastAct > 3) { key('keydown'); down = true; downAt = t; }
    }
    return { ok: false, t, seen, chapters, stuck: { busy: st.busy, mode: st.actionMode, enabled: st.actionEnabled, goal: document.querySelector('.nilo-goal .text').textContent } };
  }, LIMIT);
  const ok = result.ok && errors.length === 0;
  failed = failed || !ok;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${book}: ${result.ok ? `"${result.title}" after ${Math.round(result.t)} game seconds, chapters ${result.seen.join(' ')}` : 'did not reach the end ' + JSON.stringify(result)}`);
  for (const e of errors) console.log('   error: ' + e);
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);

// Runs the open book: title page, the chapters in order (with the save and the menu's chapter jumps), the end page,
// then free play. Also the little toolbox a book's story is written with (say / narrate / walkPhase / tip ...).
// A chapter is an async function of the stage (stage.js): it waits on lines, walks, actions and tweens.
import * as THREE from 'three';
import { initSfx } from './sfx.js';
import { settings, progress, saveProgress, firstTime } from './settings.js';
import { book, BOOK_ID } from './book.js';

const JUMP_KEY = `talepine.play.${BOOK_ID}.jump`; // sessionStorage: the menu's chapter pick, read once after the reload
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const ease = (u) => u * u * (3 - 2 * u);
export const lerp = (a, b, u) => a + (b - a) * u;
const here = () => location.pathname + (new URLSearchParams(location.search).has('book') ? `?book=${BOOK_ID}` : '');

export async function runStory(v) {
  const { ui } = v;
  await v.wait(0); // first tick: the engine has placed the traveller by now
  window.dispatchEvent(new Event('nilo:ready'));
  const params = new URLSearchParams(location.search);
  const chapters = book.chapters;
  v.hooks.onChapter = (n) => { try { sessionStorage.setItem(JUMP_KEY, String(n)); } catch (e) { /* ignore */ } location.reload(); };
  v.hooks.onTitle = () => { location.href = here(); };
  let jump = 0;
  try { jump = +(sessionStorage.getItem(JUMP_KEY) || 0); sessionStorage.removeItem(JUMP_KEY); } catch (e) { /* ignore */ }
  v.busy = true;
  let start = params.get('chapter') ? +params.get('chapter') : jump || 1;
  if (params.get('autoplay') === '1' || jump) { /* tests / a chapter picked in the menu: no title page */ } else {
    const buttons = [];
    const mid = !progress.done && progress.chapter > 1 && progress.chapter <= chapters.length;
    if (mid) buttons.push({ label: `▶  Continue · ${chapters[progress.chapter - 1].title}`, value: 'continue' });
    buttons.push({ label: mid ? 'Start again' : '▶  Play', value: 'story', alt: mid });
    if (progress.done) buttons.push({ label: 'Explore', value: 'free', alt: true });
    const choice = await ui.page({ title: book.titleHtml || book.title, text: book.subtitle, art: book.titleArt, buttons });
    initSfx();
    if (choice === 'free') { v.voice.preload(); return freePlay(v, { fresh: true }); }
    if (choice === 'continue') start = progress.chapter;
  }
  initSfx();
  v.voice.preload();
  ui.hud(true, { free: false });
  start = Math.max(1, Math.min(chapters.length, start));
  if (start > 1) book.skipTo(v, start); // the world as it is at the start of that chapter
  for (let n = start; n <= chapters.length; n++) {
    saveProgress({ chapter: Math.max(progress.done ? 1 : progress.chapter, n) });
    await chapters[n - 1].run(v);
  }
  saveProgress({ done: true, chapter: 1 });
  v.sfx.fanfare();
  v.busy = true;
  ui.goal(null);
  ui.action.show(false);
  ui.hud(false);
  const next = await ui.page({
    title: 'The End',
    text: book.title,
    art: book.endArt,
    buttons: [{ label: 'Keep exploring', value: 'free' }, { label: 'Play again', value: 'again', alt: true }],
    link: true,
  });
  if (next === 'again') { location.href = here(); return; }
  return freePlay(v, { fresh: false });
}

/** Free play: the book sets its world (fresh = straight from the title page), then the kit opens the controls. */
async function freePlay(v, { fresh }) {
  const { ui } = v;
  const F = book.free;
  F.setup(v, { fresh });
  if (book.buddy) v.buddyMode = 'follow';
  v.free = true;
  v.busy = false;
  v.heroPose = null;
  v.target = null;
  v.actionEnabled = true;
  v.actionMode = 'normal';
  ui.action.show(true);
  ui.hud(true, { free: true });
  v.stickers.show(true);
  ui.goal(F.goal);
  await v.wait(5);
  ui.goal(null);
  if (book.stickers && v.stickers.found < v.stickers.total) {
    const hide = tip(v, 'stickers', book.stickers.tip, 'top', { always: true });
    await v.wait(6);
    hide();
  }
  const hideZoom = tip(v, 'zoom', v.touch ? 'Pinch, or tap <b>+</b> and <b>−</b>, to look closer or see more' : `Scroll, or press ${KEY('+')} and ${KEY('−')}, to look closer or see more`, 'zoom');
  await v.wait(6);
  hideZoom();
}

// ---- the story toolbox ----------------------------------------------------------------------------------------------
/** A line of dialogue; the speaker's card shows the matching pose while it is read. */
export async function say(v, who, text, card) {
  if (who === book.hero.id && card) v.heroPose = card;
  if (book.buddy && who === book.buddy.id && card) v.buddy.pose(card);
  v.sfx.tick();
  await talk(v, who, text, card);
}
const AUTOTALK = new URLSearchParams(location.search).get('autotalk') === '1';
/**
 * A line on screen, read aloud when there is a take for it. The reader taps on (which cuts the voice); with
 * "turn the page by itself" on, the line also goes on by itself a moment after the voice ends (or after a reading
 * pause when there is no voice). ?autotalk=1 (tests) turns every line after 1.5 s of game time.
 */
export function talk(v, who, text, card) {
  const voiced = !!v.voice.idFor(text) && v.soundOn && settings.voice > 0;
  const p = v.ui.say(who, text, card, { voiced, subtitles: settings.subtitles });
  let over = false;
  p.then(() => { over = true; v.voice.stop(); });
  if (AUTOTALK) { v.wait(1.5).then(() => { if (!over) v.ui.skip(); }); return p; }
  v.voice.say(text).then((spoken) => {
    if (over) return;
    v.ui.spoken();
    if (!settings.autoAdvance) return;
    const words = text.replace(/<[^>]+>/g, '').split(/\s+/).length;
    v.wait(spoken ? 0.9 : 1.6 + words * 0.32).then(() => { if (!over && settings.autoAdvance) v.ui.skip(); });
  });
  return p;
}
export const narrate = (v, text) => talk(v, 'narrator', text);

/** Turn the hero toward a world point (screen left / right). */
export function face(v, pos) {
  const r = new THREE.Vector3().setFromMatrixColumn(v.follow.camera.matrixWorld, 0);
  const p = v.position;
  v.hero.look((pos.x - p.x) * r.x + (pos.z - p.z) * r.z || 1);
}
export function camRight(v) { return new THREE.Vector3().setFromMatrixColumn(v.follow.camera.matrixWorld, 0).setY(0).normalize(); }

/** Wait for the next action (optionally only ones that pass `test`). */
export function nextAction(v, test = () => true) {
  return new Promise((resolve) => {
    const off = v.onAction((ev) => { if (ev.kind === 'act' && test(ev)) { off(); resolve(ev); } });
  });
}

/** The player walks: a goal banner and a star over `target` (a world point, or null). */
export function walkPhase(v, goal, target) {
  v.busy = false;
  v.focus = null;
  v.heroPose = null;
  v.ui.goal(goal);
  v.target = target;
}
/** The cast talks or a little scene plays: no walking; `focus` (a world point) is kept in the picture. */
export function talkPhase(v, focus = null) {
  v.busy = true;
  v.focus = focus;
  v.ui.goal(null);
  v.stopWalking();
  v.target = null;
}

/** A tip bubble (first time only unless always); hand = 'tap' | 'hold' on the action button. Returns a hide function. */
export function tip(v, id, html, at, { hand = null, always = false } = {}) {
  if (!always && !firstTime(id)) return () => {};
  v.ui.coach(html, at);
  if (hand) v.ui.handOnAction(hand === 'hold');
  return () => { v.ui.coach(null); v.ui.hand(null); };
}
export const KEY = (k) => `<kbd>${k}</kbd>`;

/** The standard "how to walk" tip with the tapping hand under the star; resolves a hide function. */
export function walkTip(v) {
  const from = v.position.clone();
  const hide = tip(v, 'walk', v.touch ? `Tap the ground near the <b>⭐</b> and ${book.hero.name} walks there` : `Click the ground near the <b>⭐</b>, or walk with ${KEY('W A S D')} or the arrow keys`, 'top', { always: true });
  let handOn = v.touch;
  v.until(() => {
    if (handOn) { const m = document.querySelector('.nilo-marker'); const r = m && m.getBoundingClientRect(); if (r && r.width) v.ui.hand(r.left + r.width / 2 + 8, r.top + r.height + 18); }
    return v.position.distanceTo(from) > 1.2;
  }).then(() => { handOn = false; hide(); });
  return hide;
}

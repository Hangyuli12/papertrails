// The stage: the open book's cast (a hero who rides the engine's traveller, an optional buddy who floats along)
// on top of the pop-up book, the overlay UI, the action button and the story. main.js calls createStage() once
// after the engine is built and stage.update(dt) every tick (after the game layer). Everything that belongs to
// one story (who the cast is, what the action does, the props, the chapters) comes from the book's manifest.
import * as THREE from 'three';
import { loadCards, createActor } from './cards.js';
import { createUI } from './ui.js';
import { initSfx, setSfxMuted, setSfxVolume, sfx, audioCtx, holdSound } from './sfx.js';
import { runStory } from './runner.js';
import { loadBook } from './book.js';
import { voice } from './voice.js';
import { score } from './score.js';
import { settings, setSetting, onSetting } from './settings.js';
import { openMenu } from './menu.js';
import { createStickers } from './stickers.js';
import { QUALITY } from '../core/config.js';
import { state } from '../core/state.js';

const HOLD_BIG = 0.38; // seconds held before an action counts as a big one
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export async function createStage({ scene, renderer, traveller, follow, world, wfc, daynight, game, controls, music, views }) {
  const book = await loadBook();
  const cards = await loadCards(renderer);
  voice.setLines(book.lines);
  score.setLoops(book.music);
  const ui = createUI();
  const HERO = book.hero; // { id, poses, idle, run }
  const BUDDY = book.buddy; // { id, poses, start } or null
  const ACT = book.action; // { poses: { act, soft, charge, hold }, perform(stage, ev) }

  // The paper traveller keeps doing the walking (collision, click-to-walk, camera); the hero's card rides on it.
  for (const c of traveller.group.children) c.visible = false;

  const hero = createActor(cards, HERO.poses, { name: 'hero' }).pose(HERO.idle);
  scene.add(hero.group);
  // a book without a buddy gets a hidden stand-in, so the stage has one code path
  const buddy = createActor(cards, BUDDY ? BUDDY.poses : [HERO.idle], { name: 'buddy' }).pose(BUDDY ? BUDDY.start : HERO.idle);
  scene.add(buddy.group);
  buddy.group.visible = false;
  const props = book.createProps({ scene, cards, world, wfc, traveller });

  // no walking while someone is talking or a little scene plays
  const engineModal = game.modal;
  game.modal = () => engineModal() || stage.busy;

  const camRight = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const _proj = new THREE.Vector3();
  let clock = 0;
  let stride = 0;
  const buddyPos = new THREE.Vector3();
  const timers = []; // { at, resolve } on the game clock
  const watches = []; // { test, resolve }
  const tweens = []; // { t, dur, fn, resolve }

  // ---- the action button (tap = a small one, press and hold = a big one) ------------------------------------------------------------------------------------------------
  const press = { down: false, held: 0, shaking: false };
  let listeners = [];
  ui.action.on(() => {
    if (!stage.actionEnabled) return;
    initSfx();
    press.down = true; press.held = 0; press.inhaled = false;
  }, () => {
    if (!press.down) return;
    press.down = false;
    ui.action.ring(0);
    if (stage.actionMode === 'hold') { for (const l of listeners) l({ kind: 'release', held: press.held }); stage.heroPose = null; return; }
    const big = press.held >= HOLD_BIG;
    const strength = big ? Math.min(1, 0.55 + press.held * 0.35) : 0.2;
    doAction(strength, stage.actionMode === 'soft');
  });

  function doAction(strength, soft = false) {
    const dir = hero.looking;
    camRight.setFromMatrixColumn(follow.camera.matrixWorld, 0);
    const from = hero.group.position.clone().add(new THREE.Vector3(0, hero.height * 0.55 + stage.heroLift, 0)).addScaledVector(camRight, dir * 0.3);
    const ev = { kind: 'act', strength, big: strength > 0.6, soft, dir, from, camRight: camRight.clone() };
    ACT.perform(stage, ev); // the book's own effect: sound, particles, lettering
    stage.posePulse(soft ? ACT.poses.soft : ACT.poses.act, soft ? 1.6 : 0.6 + strength * 0.6);
    for (const l of listeners) l(ev);
    if (stage.free && book.onFreeAction) book.onFreeAction(stage, ev); // free play: whatever is near answers
  }

  // Unless the player asked for Beautiful: a frame rate that cannot hold 60 wavers between 60 and 30, which reads
  // as stutter. After a few seconds under ~50 fps, draw every other screen refresh instead (a steady 30); if even
  // that is too much, render fewer pixels (down to 1x).
  const autoQ = settings.quality !== 'high' && !new URLSearchParams(location.search).has('debug');
  let lastT = 0; let frameMs = 16; let slowFor = 0; let warm = 0; let paced = false;
  function watchFrameRate() {
    if (!autoQ || window.__ptTesting) return; // the ?stats=1 test sets its own sizes
    const now = performance.now();
    const d = now - lastT; lastT = now;
    if (d <= 0 || d > 500 || document.hidden) return; // first frame, a hitch, a hidden tab: not a measurement
    frameMs += (d - frameMs) * 0.05;
    warm += d;
    if (warm < 4000) return;
    slowFor = frameMs > (paced ? 40 : 20) ? slowFor + d : 0;
    if (slowFor < 2500) return;
    const q = QUALITY[state.quality];
    if (!paced) {
      paced = true;
      window.dispatchEvent(new CustomEvent('nilo:pace', { detail: 2 }));
    } else if (q && q.maxDpr > 1) {
      q.maxDpr = Math.max(1, Math.min(q.maxDpr, window.devicePixelRatio || 1) - 0.25);
      window.dispatchEvent(new Event('resize'));
    }
    slowFor = 0; warm = 2000; frameMs = 33;
  }

  let pulseUntil = 0; let pulsePose = null;
  let idleT = 0; let nudging = false;
  let nightGlow = 0.04;
  const _cam = new THREE.Vector3();

  const stage = {
    book, cards, hero, buddy, props, ui, sfx,
    /** Pose override for the hero (story beats). null = automatic idle / run. */
    heroPose: null,
    heroLift: 0, // height above the ground (flying)
    buddyMode: 'hidden', // hidden | follow | free (story drives buddy.group directly)
    busy: false,
    free: false, // free play after the story
    actionEnabled: false,
    actionMode: 'normal', // normal | soft | hold
    get time() { return clock; },
    get position() { return traveller.position; },
    doAction,
    onAction(fn) { listeners.push(fn); return () => { listeners = listeners.filter((f) => f !== fn); }; },
    /** Show a pose for `sec` seconds, then back to whatever it was. */
    posePulse(p, sec) { pulsePose = p; pulseUntil = clock + sec; },
    wait(sec) { return new Promise((resolve) => timers.push({ at: clock + sec, resolve })); },
    until(test) { return new Promise((resolve) => watches.push({ test, resolve })); },
    tween(dur, fn) { return new Promise((resolve) => tweens.push({ t: 0, dur, fn, resolve })); },
    near(pos, r) { const p = traveller.position; return Math.hypot(p.x - pos.x, p.z - pos.z) < r; },
    /** Put the marker over a world point (null hides it). */
    target: null,
    teleport(x, z) { traveller.teleport(x, z); controls.clearTarget(); follow.snap(traveller); },
    stopWalking() { controls.clearTarget(); },
    buddySnap() { const p = traveller.position; buddyPos.set(p.x + 0.55, p.y + 0.72, p.z - 0.15); },
    get buddyPos() { return buddyPos; },
    daynight, music, views, follow, voice, settings, touch: TOUCH,
    soundOn: true,
    paused: false,
    holdNeed: 2.5, // seconds the button must be held in 'hold' mode
    focus: null, // a world point to keep in frame next to the hero while they talk
    stickers: null,
    /** Story hooks for the menu (chapter jumps, title page); set by story.js. */
    hooks: { onChapter: null, onTitle: null },
    /** The book's own per-tick work (set by a story when it needs one). */
    tick: null,
    update(dt) {
      clock += dt;
      watchFrameRate();
      const cam = follow.camera;
      const p = traveller.position;
      hero.group.position.set(p.x, p.y + stage.heroLift, p.z);

      // look where he walks, in screen space
      camRight.setFromMatrixColumn(cam.matrixWorld, 0);
      const mx = traveller.moveDir.x; const mz = traveller.moveDir.z;
      const speed = stage.busy ? 0 : traveller.speed || 0;
      const side = mx * camRight.x + mz * camRight.z;
      if (speed > 0.15 && Math.abs(side) > 0.2) hero.look(side);

      // holding the button: the hero charges up and trembles
      if (press.down) {
        press.held += dt;
        if (stage.actionMode === 'hold') {
          stage.heroPose = ACT.poses.hold;
          ui.action.ring(press.held / stage.holdNeed);
          for (const l of listeners) l({ kind: 'holding', held: press.held });
        } else if (press.held > HOLD_BIG * 0.8 && stage.actionMode === 'normal') {
          if (!press.inhaled) { press.inhaled = true; if (ACT.charge) ACT.charge(stage); }
          ui.action.ring((press.held - HOLD_BIG) / 1.2);
        }
      }
      const cheeks = press.down && stage.actionMode === 'normal' && press.held > HOLD_BIG * 0.8;

      // pose + paper walk: little hops on each step, a lean into the run
      const running = speed > 0.25;
      let pose = stage.heroPose || (running ? HERO.run : HERO.idle);
      if (cheeks) pose = ACT.poses.charge;
      else if (clock < pulseUntil && pulsePose) pose = pulsePose;
      hero.pose(pose);
      if (running) stride += dt * (6 + speed * 3.5); else stride = 0;
      const hop = running ? Math.abs(Math.sin(stride)) * 0.05 : 0;
      const breathe = running ? 1 : 1 + Math.sin(clock * 2.2) * 0.012;
      const shake = cheeks ? Math.sin(clock * 70) * 0.012 * Math.min(1, press.held) : 0;
      hero.bob.position.set(shake, hop + (stage.heroLift > 0.01 ? Math.sin(clock * 2.6) * 0.05 : 0), 0);
      const swell = cheeks ? 1 + Math.min(0.12, press.held * 0.06) : 1;
      hero.bob.scale.set((2 - breathe) * swell, breathe * swell, 1);
      hero.bob.rotation.z = running ? -0.08 * hero.looking + Math.sin(stride) * 0.04 : 0;
      hero.update(dt, cam);

      // the buddy floats beside and a little behind the hero, bobbing
      buddy.group.visible = stage.buddyMode !== 'hidden';
      if (stage.buddyMode === 'follow') {
        _p.set(p.x - camRight.x * 0.6 * hero.looking, p.y + 0.72 + stage.heroLift, p.z - camRight.z * 0.6 * hero.looking - 0.15);
        buddyPos.lerp(_p, 1 - Math.exp(-dt * 2.2));
        buddy.look(hero.looking);
      }
      if (stage.buddyMode !== 'free') buddy.group.position.copy(buddyPos);
      buddy.bob.position.y = Math.sin(clock * 1.7) * 0.04;
      if (stage.buddyMode !== 'free') buddy.bob.rotation.z = Math.sin(clock * 1.1) * 0.05;
      buddy.update(dt, cam);

      props.update(dt, cam);
      if (stage.tick) stage.tick(dt);
      stickers.update(dt, cam);
      if (audioCtx()) score.play(daynight.night && book.music.night ? 'night' : 'day');

      // dialogue framing: slide the look target toward whoever the hero is talking to, so both are in the picture
      if (stage.focus) {
        const dx = stage.focus.x - p.x; const dz = stage.focus.z - p.z;
        const rl = Math.hypot(camRight.x, camRight.z) || 1; const rx = camRight.x / rl; const rz = camRight.z / rl;
        const r = dx * rx + dz * rz; const u = -(dx * -rz + dz * rx); // ground "up the screen" = right turned 90 degrees
        views.frame(Math.max(-2.4, Math.min(2.4, r * 0.5)), Math.max(-1, Math.min(1.6, u * 0.4)));
      } else views.frame(0, 0);

      // a little nudge when nobody has moved for a while during a walk: the star ripples, a tip, the hand
      const walking = !stage.busy && stage.target && !ui.talking;
      if (walking && (traveller.speed || 0) < 0.1) idleT += dt; else idleT = 0;
      const nudge = idleT > 10;
      if (nudge !== nudging) {
        nudging = nudge;
        ui.nudgeMarker(nudge);
        if (nudge) ui.coach(TOUCH ? 'Tap the ground near the <b>⭐</b> to walk there' : 'Click near the <b>⭐</b>, or walk with <kbd>W A S D</kbd> / arrow keys', 'top');
        else { ui.coach(null); ui.hand(null); }
      }
      // night: the cards glow a little (the engine's own lights are tuned for its warm prints)
      nightGlow += ((daynight.night ? 0.42 : 0.04) - nightGlow) * (1 - Math.exp(-dt * 1.2));
      cards.glow(nightGlow);

      // game-clock waits, watches and tweens (the story is written with them)
      for (let i = timers.length - 1; i >= 0; i--) if (clock >= timers[i].at) { const t = timers.splice(i, 1)[0]; t.resolve(); }
      for (let i = watches.length - 1; i >= 0; i--) if (watches[i].test()) { const w = watches.splice(i, 1)[0]; w.resolve(); }
      for (let i = tweens.length - 1; i >= 0; i--) {
        const tw = tweens[i];
        tw.t += dt;
        const u = Math.min(1, tw.t / tw.dur);
        tw.fn(u);
        if (u >= 1) { tweens.splice(i, 1); tw.resolve(); }
      }

      // the goal marker: over its target, clamped to the screen edge when off screen
      if (stage.target && !stage.busy) {
        _proj.copy(stage.target).project(cam);
        const w = window.innerWidth; const h = window.innerHeight;
        let x = (_proj.x * 0.5 + 0.5) * w; let y = (-_proj.y * 0.5 + 0.5) * h;
        if (_proj.z > 1) { x = w - x; y = h - 40; }
        x = Math.min(w - 96, Math.max(40, x)); y = Math.min(h - 150, Math.max(130, y)); // clear of the corner buttons
        ui.marker(x, y, true);
        if (nudging && TOUCH) ui.hand(x + 10, y + 30);
      } else ui.marker(0, 0, false);
    },
  };
  stage.buddySnap();

  const stickers = createStickers({ scene, cards, props, stage, ui, sfx });
  stage.stickers = stickers;

  // ---- sound levels (settings) and the 🔊 button (mutes everything) ------------------------------------------------
  function applySound() {
    const on = stage.soundOn;
    setSfxMuted(!on);
    setSfxVolume(settings.sfx);
    voice.setVolume(on ? settings.voice : 0);
    score.setVolume(on ? settings.music : 0);
    if (music.on) music.toggle(); // the engine's felt piano gives way to the book's own score (score.js)
  }
  applySound();
  onSetting((k) => { if (k === 'music' || k === 'sfx' || k === 'voice') applySound(); });

  // ---- zoom: + / − buttons, mouse wheel, pinch, + / - keys ----------------------------------------------------------
  const ZSTEP = 1.22;
  function zoomTo(z) {
    const v = views.setZoom(z);
    ui.zoomLimits(v <= 0.63, v >= 1.74);
    setSetting('zoom', Math.round(v * 100) / 100);
  }
  zoomTo(settings.zoom || 1);
  const canvas = renderer.domElement;
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (stage.paused) return;
    zoomTo(views.zoom * Math.pow(1.0015, e.deltaY * (e.deltaMode === 1 ? 30 : 1)));
  }, { passive: false });
  const fingers = new Map();
  let pinch = null; let releasing = false;
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || e.target !== canvas) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      // second finger: this is a pinch, not a walk. Let go of the first finger's steering, keep this one away from it.
      e.stopImmediatePropagation();
      const [a, b] = [...fingers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: views.zoom };
      releasing = true;
      for (const id of fingers.keys()) window.dispatchEvent(new PointerEvent('pointerup', { pointerId: id, pointerType: 'touch' }));
      releasing = false;
      controls.clearTarget();
    }
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && fingers.size >= 2) {
      e.stopImmediatePropagation();
      const [a, b] = [...fingers.values()];
      zoomTo(pinch.z * pinch.d / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)));
    }
  }, true);
  const lift = (e) => { if (releasing) return; fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null; };
  window.addEventListener('pointerup', lift, true);
  window.addEventListener('pointercancel', lift, true);

  // ---- the ⚙️ menu pauses the game ------------------------------------------------------------------------------------
  let closeMenu = null;
  function menu() {
    if (closeMenu) { const c = closeMenu; closeMenu = null; c(); resume(); return; }
    stage.paused = true;
    holdSound(true);
    closeMenu = openMenu(ui, {
      onClose: () => { closeMenu = null; resume(); },
      onChapter: (n) => { closeMenu = null; resume(); stage.hooks.onChapter && stage.hooks.onChapter(n); },
      onTitle: () => { closeMenu = null; resume(); stage.hooks.onTitle && stage.hooks.onTitle(); },
      onShelf: () => { location.href = location.pathname; },
    });
  }
  function resume() {
    stage.paused = false;
    holdSound(false);
  }
  stage.menu = menu;
  ui.onHud({
    onSound() { stage.soundOn = !stage.soundOn; applySound(); return stage.soundOn; },
    onSun() { daynight.toggle(); return daynight.night; },
    onMenu: menu,
    onZoom: (dir) => zoomTo(views.zoom * (dir < 0 ? 1 / ZSTEP : ZSTEP)),
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' && !document.querySelector('.nilo-page')) menu();
    else if (stage.paused) return;
    else if (e.code === 'KeyM') ui.soundIcon((stage.soundOn = !stage.soundOn, applySound(), stage.soundOn));
    else if (e.code === 'Equal' || e.code === 'NumpadAdd') zoomTo(views.zoom / ZSTEP);
    else if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoomTo(views.zoom * ZSTEP);
  });

  // the story runs on its own; it only talks to the stage API above
  stage.story = runStory(stage).catch((err) => console.error('[kit] story', err));
  return stage;
}

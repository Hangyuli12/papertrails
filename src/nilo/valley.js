// Cloud Valley composition root: the cast (Nilo, Little Cloud, the baker's windmill ...) on top of the pop-up book,
// the overlay UI, the Puff mechanic and the story. main.js calls createValley() once after the engine is built and
// valley.update(dt) every tick (after the game layer).
import * as THREE from 'three';
import { loadCards, createActor } from './cards.js';
import { createProps } from './props.js';
import { createUI } from './ui.js';
import { initSfx, setSfxMuted, setSfxVolume, sfx, audioCtx, holdSound } from './sfx.js';
import { runStory } from './story.js';
import { voice } from './voice.js';
import { score } from './score.js';
import { settings, setSetting, onSetting } from './settings.js';
import { openMenu } from './menu.js';
import { createStickers } from './stickers.js';
import { QUALITY } from '../core/config.js';
import { state } from '../core/state.js';

const NILO_POSES = ['nilo_idle', 'nilo_run', 'nilo_blow', 'nilo_sigh', 'nilo_puff', 'nilo_oops', 'nilo_hold', 'nilo_happy', 'nilo_shy', 'nilo_sit', 'nilo_fly', 'nilo_cloud'];
const CLOUD_POSES = ['cloud_smile', 'cloud_sad', 'cloud_ask', 'cloud_happy', 'cloud_scared', 'cloud_gasp', 'cloud_tumble'];
const HOLD_BIG = 0.38; // seconds held before a puff counts as a big one
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export async function createValley({ scene, renderer, traveller, follow, world, wfc, daynight, game, controls, music, views }) {
  const cards = await loadCards(renderer);
  const ui = createUI();

  // The paper traveller keeps doing the walking (collision, click-to-walk, camera); Nilo's card rides on it.
  for (const c of traveller.group.children) c.visible = false;

  const nilo = createActor(cards, NILO_POSES, { name: 'nilo' }).pose('nilo_idle');
  scene.add(nilo.group);
  const cloud = createActor(cards, CLOUD_POSES, { name: 'little-cloud' }).pose('cloud_sad');
  scene.add(cloud.group);
  cloud.group.visible = false;
  const props = createProps({ scene, cards, world, wfc, traveller });

  // no walking while someone is talking or a little scene plays
  const engineModal = game.modal;
  game.modal = () => engineModal() || valley.busy;

  const camRight = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const _proj = new THREE.Vector3();
  let clock = 0;
  let stride = 0;
  const cloudPos = new THREE.Vector3();
  const timers = []; // { at, resolve } on the game clock
  const watches = []; // { test, resolve }
  const tweens = []; // { t, dur, fn, resolve }

  // ---- the Puff ------------------------------------------------------------------------------------------------
  const puffState = { down: false, held: 0, shaking: false };
  let puffListeners = [];
  ui.puff.on(() => {
    if (!valley.puffEnabled) return;
    initSfx();
    puffState.down = true; puffState.held = 0; puffState.inhaled = false;
  }, () => {
    if (!puffState.down) return;
    puffState.down = false;
    ui.puff.ring(0);
    if (valley.puffMode === 'hold') { for (const l of puffListeners) l({ kind: 'release', held: puffState.held }); valley.niloPose = null; return; }
    const big = puffState.held >= HOLD_BIG;
    const strength = big ? Math.min(1, 0.55 + puffState.held * 0.35) : 0.2;
    doPuff(strength, valley.puffMode === 'sigh');
  });

  function doPuff(strength, sigh = false) {
    const dir = nilo.looking;
    camRight.setFromMatrixColumn(follow.camera.matrixWorld, 0);
    const mouth = nilo.group.position.clone().add(new THREE.Vector3(0, nilo.height * 0.55 + valley.niloLift, 0)).addScaledVector(camRight, dir * 0.3);
    props.puff(mouth, dir, strength, camRight);
    if (sigh) sfx.sigh(); else if (strength > 0.6) { sfx.whoosh(); ui.whoosh(); } else sfx.little();
    valley.posePulse(sigh ? 'nilo_sigh' : 'nilo_blow', sigh ? 1.6 : 0.6 + strength * 0.6);
    const ev = { kind: 'puff', strength, big: strength > 0.6, sigh, dir, from: mouth, camRight: camRight.clone() };
    for (const l of puffListeners) l(ev);
    reactToPuff(ev);
  }

  /** Free play: whatever is in front of Nilo answers a puff. */
  function reactToPuff(ev) {
    if (!valley.free) return;
    const p = traveller.position;
    // the windmill
    if (Math.hypot(p.x - props.at.windmill.x, p.z - props.at.windmill.z) < 4) props.spinSails(ev.strength);
    for (const d of props.dandelions) {
      if (Math.hypot(p.x - d.pos.x, p.z - d.pos.z) > 1.8) continue;
      d.wobble = 0.4 + ev.strength;
      props.releaseSeeds(d.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), ev.big ? 12 : 1, ev.camRight.clone().multiplyScalar(ev.dir * (0.4 + ev.strength)));
    }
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

  const valley = {
    cards, nilo, cloud, props, ui, sfx,
    /** Pose override for Nilo (story beats). null = automatic idle / run. */
    niloPose: null,
    niloLift: 0, // height above the ground (flying)
    cloudMode: 'hidden', // hidden | follow | free (story drives cloud.group directly)
    busy: false,
    free: false, // free play after the story
    puffEnabled: false,
    puffMode: 'normal', // normal | sigh | hold
    get time() { return clock; },
    get position() { return traveller.position; },
    doPuff,
    onPuff(fn) { puffListeners.push(fn); return () => { puffListeners = puffListeners.filter((f) => f !== fn); }; },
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
    cloudSnap() { const p = traveller.position; cloudPos.set(p.x + 0.55, p.y + 0.72, p.z - 0.15); },
    get cloudPos() { return cloudPos; },
    daynight, music, views, follow, voice, settings, touch: TOUCH,
    soundOn: true,
    paused: false,
    holdNeed: 2.5, // seconds the Puff must be held in 'hold' mode
    focus: null, // a world point to keep in frame next to Nilo while they talk
    stickers: null,
    /** Story hooks for the menu (chapter jumps, title page); set by story.js. */
    hooks: { onChapter: null, onTitle: null },
    update(dt) {
      clock += dt;
      watchFrameRate();
      const cam = follow.camera;
      const p = traveller.position;
      nilo.group.position.set(p.x, p.y + valley.niloLift, p.z);

      // look where he walks, in screen space
      camRight.setFromMatrixColumn(cam.matrixWorld, 0);
      const mx = traveller.moveDir.x; const mz = traveller.moveDir.z;
      const speed = valley.busy ? 0 : traveller.speed || 0;
      const side = mx * camRight.x + mz * camRight.z;
      if (speed > 0.15 && Math.abs(side) > 0.2) nilo.look(side);

      // holding the Puff: cheeks fill up and he trembles
      if (puffState.down) {
        puffState.held += dt;
        if (valley.puffMode === 'hold') {
          valley.niloPose = 'nilo_hold';
          ui.puff.ring(puffState.held / valley.holdNeed);
          for (const l of puffListeners) l({ kind: 'holding', held: puffState.held });
        } else if (puffState.held > HOLD_BIG * 0.8 && valley.puffMode === 'normal') {
          if (!puffState.inhaled) { puffState.inhaled = true; sfx.inhale(); }
          ui.puff.ring((puffState.held - HOLD_BIG) / 1.2);
        }
      }
      const cheeks = puffState.down && valley.puffMode === 'normal' && puffState.held > HOLD_BIG * 0.8;

      // pose + paper walk: little hops on each step, a lean into the run
      const running = speed > 0.25;
      let pose = valley.niloPose || (running ? 'nilo_run' : 'nilo_idle');
      if (cheeks) pose = 'nilo_puff';
      else if (clock < pulseUntil && pulsePose) pose = pulsePose;
      nilo.pose(pose);
      if (running) stride += dt * (6 + speed * 3.5); else stride = 0;
      const hop = running ? Math.abs(Math.sin(stride)) * 0.05 : 0;
      const breathe = running ? 1 : 1 + Math.sin(clock * 2.2) * 0.012;
      const shake = cheeks ? Math.sin(clock * 70) * 0.012 * Math.min(1, puffState.held) : 0;
      nilo.bob.position.set(shake, hop + (valley.niloLift > 0.01 ? Math.sin(clock * 2.6) * 0.05 : 0), 0);
      const swell = cheeks ? 1 + Math.min(0.12, puffState.held * 0.06) : 1;
      nilo.bob.scale.set((2 - breathe) * swell, breathe * swell, 1);
      nilo.bob.rotation.z = running ? -0.08 * nilo.looking + Math.sin(stride) * 0.04 : 0;
      nilo.update(dt, cam);

      // Little Cloud floats beside and a little behind him, bobbing
      cloud.group.visible = valley.cloudMode !== 'hidden';
      if (valley.cloudMode === 'follow') {
        _p.set(p.x - camRight.x * 0.6 * nilo.looking, p.y + 0.72 + valley.niloLift, p.z - camRight.z * 0.6 * nilo.looking - 0.15);
        cloudPos.lerp(_p, 1 - Math.exp(-dt * 2.2));
        cloud.look(nilo.looking);
      }
      if (valley.cloudMode !== 'free') cloud.group.position.copy(cloudPos);
      cloud.bob.position.y = Math.sin(clock * 1.7) * 0.04;
      if (valley.cloudMode !== 'free') cloud.bob.rotation.z = Math.sin(clock * 1.1) * 0.05;
      cloud.update(dt, cam);

      props.update(dt, cam);
      stickers.update(dt, cam);
      if (audioCtx()) score.play(daynight.night ? 'night' : 'day');

      // dialogue framing: slide the look target toward whoever Nilo is talking to, so both are in the picture
      if (valley.focus) {
        const dx = valley.focus.x - p.x; const dz = valley.focus.z - p.z;
        const rl = Math.hypot(camRight.x, camRight.z) || 1; const rx = camRight.x / rl; const rz = camRight.z / rl;
        const r = dx * rx + dz * rz; const u = -(dx * -rz + dz * rx); // ground "up the screen" = right turned 90 degrees
        views.frame(Math.max(-2.4, Math.min(2.4, r * 0.5)), Math.max(-1, Math.min(1.6, u * 0.4)));
      } else views.frame(0, 0);

      // a little nudge when nobody has moved for a while during a walk: the star ripples, a tip, the hand
      const walking = !valley.busy && valley.target && !ui.talking;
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
      if (valley.target && !valley.busy) {
        _proj.copy(valley.target).project(cam);
        const w = window.innerWidth; const h = window.innerHeight;
        let x = (_proj.x * 0.5 + 0.5) * w; let y = (-_proj.y * 0.5 + 0.5) * h;
        if (_proj.z > 1) { x = w - x; y = h - 40; }
        x = Math.min(w - 96, Math.max(40, x)); y = Math.min(h - 150, Math.max(130, y)); // clear of the corner buttons
        ui.marker(x, y, true);
        if (nudging && TOUCH) ui.hand(x + 10, y + 30);
      } else ui.marker(0, 0, false);
    },
  };
  valley.cloudSnap();

  const stickers = createStickers({ scene, cards, props, valley, ui, sfx });
  valley.stickers = stickers;

  // ---- sound levels (settings) and the 🔊 button (mutes everything) ------------------------------------------------
  function applySound() {
    const on = valley.soundOn;
    setSfxMuted(!on);
    setSfxVolume(settings.sfx);
    voice.setVolume(on ? settings.voice : 0);
    score.setVolume(on ? settings.music : 0);
    if (music.on) music.toggle(); // the engine's felt piano gives way to the Cloud Valley score (score.js)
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
    if (valley.paused) return;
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
    valley.paused = true;
    holdSound(true);
    closeMenu = openMenu(ui, {
      onClose: () => { closeMenu = null; resume(); },
      onChapter: (n) => { closeMenu = null; resume(); valley.hooks.onChapter && valley.hooks.onChapter(n); },
      onTitle: () => { closeMenu = null; resume(); valley.hooks.onTitle && valley.hooks.onTitle(); },
    });
  }
  function resume() {
    valley.paused = false;
    holdSound(false);
  }
  valley.menu = menu;
  ui.onHud({
    onSound() { valley.soundOn = !valley.soundOn; applySound(); return valley.soundOn; },
    onSun() { daynight.toggle(); return daynight.night; },
    onMenu: menu,
    onZoom: (dir) => zoomTo(views.zoom * (dir < 0 ? 1 / ZSTEP : ZSTEP)),
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' && !document.querySelector('.nilo-page')) menu();
    else if (valley.paused) return;
    else if (e.code === 'KeyM') ui.soundIcon((valley.soundOn = !valley.soundOn, applySound(), valley.soundOn));
    else if (e.code === 'Equal' || e.code === 'NumpadAdd') zoomTo(views.zoom / ZSTEP);
    else if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoomTo(views.zoom * ZSTEP);
  });

  // the story runs on its own; it only talks to the valley API above
  valley.story = runStory(valley).catch((err) => console.error('[nilo] story', err));
  return valley;
}

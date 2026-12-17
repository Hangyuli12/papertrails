// Cloud Valley composition root: the cast (Nilo, Little Cloud, the baker's windmill ...) on top of the pop-up book,
// the overlay UI, the Puff mechanic and the story. main.js calls createValley() once after the engine is built and
// valley.update(dt) every tick (after the game layer).
import * as THREE from 'three';
import { loadCards, createActor } from './cards.js';
import { createProps } from './props.js';
import { createUI } from './ui.js';
import { initSfx, setSfxMuted, sfx } from './sfx.js';
import { runStory } from './story.js';

const NILO_POSES = ['nilo_idle', 'nilo_run', 'nilo_blow', 'nilo_sigh', 'nilo_puff', 'nilo_oops', 'nilo_hold', 'nilo_happy', 'nilo_shy', 'nilo_sit', 'nilo_fly', 'nilo_cloud'];
const CLOUD_POSES = ['cloud_smile', 'cloud_sad', 'cloud_ask', 'cloud_happy', 'cloud_scared', 'cloud_gasp', 'cloud_tumble'];
const HOLD_BIG = 0.38; // seconds held before a puff counts as a big one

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

  let pulseUntil = 0; let pulsePose = null;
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
    daynight, music, views, follow,
    soundOn: true,
    update(dt) {
      clock += dt;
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
          ui.puff.ring(puffState.held / 2.5);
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
        x = Math.min(w - 40, Math.max(40, x)); y = Math.min(h - 150, Math.max(90, y));
        ui.marker(x, y, true);
      } else ui.marker(0, 0, false);
    },
  };
  valley.cloudSnap();

  ui.hud(false, {
    onSound() { valley.soundOn = !valley.soundOn; setSfxMuted(!valley.soundOn); if (music.on !== valley.soundOn) music.toggle(); return valley.soundOn; },
    onSun() { daynight.toggle(); return daynight.night; },
  });

  // the story runs on its own; it only talks to the valley API above
  valley.story = runStory(valley).catch((err) => console.error('[nilo] story', err));
  return valley;
}

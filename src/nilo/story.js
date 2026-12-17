// Nilo and the Lost Cloud - the playable story (five little chapters) and free play afterwards.
// Lines in the book are kept word for word; the rest follows the film script (Talepine, 2026-12-16).
// Everything here talks to the valley API (valley.js): say / wait / until / tween / puff events.
import * as THREE from 'three';
import { initSfx } from './sfx.js';
import { settings, progress, saveProgress, firstTime } from './settings.js';
import { CHAPTERS } from './menu.js';

const JUMP_KEY = 'talepine.nilo.jump'; // sessionStorage: the menu's chapter pick, read once after the reload
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (u) => u * u * (3 - 2 * u);
const lerp = (a, b, u) => a + (b - a) * u;

export async function runStory(v) {
  const { ui } = v;
  await v.wait(0); // first tick: the engine has placed the traveller by now
  window.dispatchEvent(new Event('nilo:ready'));
  const params = new URLSearchParams(location.search);
  v.hooks.onChapter = (n) => { try { sessionStorage.setItem(JUMP_KEY, String(n)); } catch (e) { /* ignore */ } location.reload(); };
  v.hooks.onTitle = () => { location.href = location.pathname; };
  let jump = 0;
  try { jump = +(sessionStorage.getItem(JUMP_KEY) || 0); sessionStorage.removeItem(JUMP_KEY); } catch (e) { /* ignore */ }
  v.busy = true;
  let start = params.get('chapter') ? +params.get('chapter') : jump || 1;
  if (params.get('autoplay') === '1' || jump) { /* tests / a chapter picked in the menu: no title page */ } else {
    const buttons = [];
    const mid = !progress.done && progress.chapter > 1;
    if (mid) buttons.push({ label: `▶  Continue · ${CHAPTERS[progress.chapter - 1].title}`, value: 'continue' });
    buttons.push({ label: mid ? 'Start again' : '▶  Play', value: 'story', alt: mid });
    if (progress.done) buttons.push({ label: 'Explore', value: 'free', alt: true });
    const choice = await ui.page({
      title: 'Nilo and the<br>Lost Cloud',
      text: 'A pop-up story from Cloud Valley',
      art: [{ card: 'nilo_idle' }, { card: 'cloud_smile', small: true }],
      buttons,
    });
    initSfx();
    if (choice === 'free') { v.voice.preload(); return freePlay(v, { fresh: true }); }
    if (choice === 'continue') start = progress.chapter;
  }
  initSfx();
  v.voice.preload();
  ui.hud(true, { free: false });
  const chapter = (n) => saveProgress({ chapter: Math.max(progress.done ? 1 : progress.chapter, n) });
  if (start <= 1) { chapter(1); await chapterWindmill(v); } else skipTo(v, start);
  if (start <= 2) { chapter(2); await chapterLittleCloud(v); }
  if (start <= 3) { chapter(3); await chapterDandelions(v); }
  if (start <= 4) { chapter(4); await chapterSunset(v); }
  chapter(5);
  await chapterHat(v);
  saveProgress({ done: true, chapter: 1 });
  v.sfx.fanfare();
  v.busy = true;
  ui.goal(null);
  ui.puff.show(false);
  ui.hud(false);
  const next = await ui.page({
    title: 'The End',
    text: 'Nilo and the Lost Cloud',
    art: [{ card: 'nilo_happy' }, { card: 'cloud_happy', small: true }],
    buttons: [{ label: 'Keep exploring', value: 'free' }, { label: 'Play again', value: 'again', alt: true }],
    link: true,
  });
  if (next === 'again') { location.href = location.pathname; return; }
  return freePlay(v, { fresh: false });
}

// ---- helpers ------------------------------------------------------------------------------------------------------
/** A line of dialogue; the speaker's card shows the matching pose while it is read. */
async function say(v, who, text, card) {
  if (who === 'nilo' && card) v.niloPose = card;
  if (who === 'cloud' && card) v.cloud.pose(card);
  v.sfx.tick();
  await talk(v, who, text, card);
}
const AUTOTALK = new URLSearchParams(location.search).get('autotalk') === '1';
/**
 * A line on screen, read aloud when there is a take for it. The reader taps on (which cuts the voice); with
 * "turn the page by itself" on, the line also goes on by itself a moment after the voice ends (or after a reading
 * pause when there is no voice). ?autotalk=1 (tests) turns every line after 1.5 s of game time.
 */
function talk(v, who, text, card) {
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
const narrate = (v, text) => talk(v, 'narrator', text);

/** Turn Nilo toward a world point (screen left / right). */
function face(v, pos) {
  const r = new THREE.Vector3().setFromMatrixColumn(v.follow.camera.matrixWorld, 0);
  const p = v.position;
  v.nilo.look((pos.x - p.x) * r.x + (pos.z - p.z) * r.z || 1);
}
function camRight(v) { return new THREE.Vector3().setFromMatrixColumn(v.follow.camera.matrixWorld, 0).setY(0).normalize(); }

/** Wait for the next puff (optionally only ones that pass `test`). */
function nextPuff(v, test = () => true) {
  return new Promise((resolve) => {
    const off = v.onPuff((ev) => { if (ev.kind === 'puff' && test(ev)) { off(); resolve(ev); } });
  });
}

function walkPhase(v, goal, target) {
  v.busy = false;
  v.focus = null;
  v.niloPose = null;
  v.ui.goal(goal);
  v.target = target;
}
function talkPhase(v, focus = null) {
  v.busy = true;
  v.focus = focus;
  v.ui.goal(null);
  v.stopWalking();
  v.target = null;
}

/** A tip bubble (first time only unless always); hand = 'tap' | 'hold' on the Puff button. Returns a hide function. */
function tip(v, id, html, at, { hand = null, always = false } = {}) {
  if (!always && !firstTime(id)) return () => {};
  v.ui.coach(html, at);
  if (hand) v.ui.handOnPuff(hand === 'hold');
  return () => { v.ui.coach(null); v.ui.hand(null); };
}
const KEY = (k) => `<kbd>${k}</kbd>`;

/** Fly the hat along an arc from a to b (world points), spinning. */
function flyHat(v, a, b, dur, lift = 2.5) {
  const hat = v.props.hat;
  hat.group.visible = true;
  return v.tween(dur, (u) => {
    const e = ease(u);
    hat.group.position.set(lerp(a.x, b.x, e), lerp(a.y, b.y, e) + Math.sin(u * Math.PI) * lift, lerp(a.z, b.z, e));
    hat.bob.rotation.z = Math.sin(u * 14) * 0.5 * (1 - u * 0.6);
  });
}
const hatOnTree = (v) => v.props.hatTree.position.clone().add(V3(0.05, 0.86, 0.05));
const hatAtMill = (v) => v.props.at.windmill.clone().add(V3(0.02, 1.16, 0.12));

function skipTo(v, chapter) {
  // a shortcut for testing: ?chapter=N sets the world up as it is at the start of chapter N
  const { props } = v;
  props.hat.group.position.copy(hatOnTree(v));
  props.hat.group.visible = true;
  props.mill.pose('windmill');
  if (chapter >= 3) { v.cloudMode = 'follow'; v.cloud.pose('cloud_smile'); v.cloudSnap(); }
  if (chapter >= 4) for (const d of props.dandelions) d.done = true;
  if (chapter >= 5) {
    v.daynight.set(1, true);
    props.family.group.visible = true;
    props.family.group.position.copy(familySpot(v));
    v.teleport(props.at.hill.x, props.at.hill.z);
    v.cloudSnap();
  }
}

// ---- 1. The windmill ------------------------------------------------------------------------------------------------
async function chapterWindmill(v) {
  const { ui, props } = v;
  props.mill.pose('windmill_wave');
  v.teleport(props.at.home.x, props.at.home.z);
  await v.wait(1.2); // the book opens
  await narrate(v, 'Every morning in Cloud Valley, the windmill waited for one little dragon.');
  walkPhase(v, 'Walk to the <b>windmill</b>', props.at.windmill.clone().setY(2.1));
  const from = v.position.clone();
  const hideWalk = tip(v, 'walk', v.touch ? 'Tap the ground near the <b>⭐</b> and Nilo walks there' : `Click the ground near the <b>⭐</b>, or walk with ${KEY('W A S D')} or the arrow keys`, 'top', { always: true });
  let handOn = v.touch;
  v.until(() => {
    if (handOn) { const m = document.querySelector('.nilo-marker'); const r = m && m.getBoundingClientRect(); if (r && r.width) v.ui.hand(r.left + r.width / 2 + 8, r.top + r.height + 18); }
    return v.position.distanceTo(from) > 1.2;
  }).then(() => { handOn = false; hideWalk(); });
  await v.until(() => v.near(props.at.windmill, 2.7));
  hideWalk();
  talkPhase(v, props.at.windmill);
  face(v, props.at.windmill);
  await say(v, 'baker', 'Good morning, Nilo! Just a <b>little</b> one today!', 'baker_wave');
  await say(v, 'nilo', 'A little one. Got it!', 'nilo_happy');
  v.niloPose = null;
  ui.goal('Tap <b>Puff</b> to blow the windmill');
  v.puffEnabled = true;
  ui.puff.show(true);
  ui.puff.glow(true);
  const hidePuff = tip(v, 'puff', 'Tap <b>Puff</b> to blow!' + (v.touch ? '' : ` (or press ${KEY('Space')})`), 'puff', { hand: 'tap', always: true });
  await nextPuff(v);
  hidePuff();
  ui.puff.glow(false);
  v.puffEnabled = false;
  ui.goal(null);
  // ...but he wants to do it really well: a second, much bigger breath
  await v.wait(0.5);
  v.niloPose = 'nilo_puff';
  v.sfx.inhale();
  await v.tween(1.0, (u) => { v.nilo.bob.scale.set(1 + u * 0.12, 1 + u * 0.12, 1); v.nilo.bob.position.x = Math.sin(u * 60) * 0.015 * u; });
  v.niloPose = null;
  v.doPuff(1);
  props.spinSails(1.4);
  props.mill.pose('windmill');
  const flight = flyHat(v, hatAtMill(v), hatOnTree(v), 4.2, 3.2);
  await v.wait(1.4);
  await narrate(v, 'But Nilo’s little puffs were never very little.');
  await flight;
  await narrate(v, 'Sometimes it blew away the baker’s hat, too!');
  props.mill.pose('windmill'); // no hat now
  await say(v, 'baker', 'My hat! …Not again.', 'baker_wave');
  await say(v, 'nilo', 'Oops.', 'nilo_oops');
  v.niloPose = null;
}

// ---- 2. Little Cloud -------------------------------------------------------------------------------------------------
async function chapterLittleCloud(v) {
  const { ui, cloud } = v;
  const p = v.position;
  const r = camRight(v);
  // she drifts down from the sky, a little away from him
  v.cloudMode = 'free';
  cloud.pose('cloud_sad');
  const side = -v.nilo.looking || 1;
  const rest = () => V3(p.x, 0.72, p.z).addScaledVector(r, side * 0.95);
  const from = rest().add(V3(side * 2.5, 3.5, -1.5));
  cloud.group.position.copy(from);
  cloud.group.visible = true;
  v.cloudMode = 'free';
  await v.tween(3, (u) => cloud.group.position.lerpVectors(from, rest(), ease(u)));
  face(v, cloud.group.position);
  cloud.look(-side);
  await say(v, 'cloud', 'I can’t find my family.', 'cloud_sad');
  await say(v, 'cloud', 'I think they flew over that ridge. Would you mind—', 'cloud_ask');
  await say(v, 'nilo', 'Of course!', 'nilo_happy');
  v.niloPose = 'nilo_puff';
  v.sfx.inhale();
  await narrate(v, 'He filled his cheeks.');
  v.niloPose = null;
  v.doPuff(1);
  // she tumbles away and hangs upside down in the air
  cloud.pose('cloud_tumble');
  const a = cloud.group.position.clone();
  const b = a.clone().addScaledVector(r, side * 2.2).add(V3(0, 1.1, -0.6));
  await v.tween(1.3, (u) => { cloud.group.position.lerpVectors(a, b, ease(u)); cloud.bob.rotation.z = -side * u * Math.PI * 3; });
  cloud.bob.rotation.z = Math.PI;
  await say(v, 'nilo', 'Oops! I can fix that.', 'nilo_shy');
  v.niloPose = 'nilo_puff';
  v.sfx.inhale();
  await narrate(v, 'Nilo took another breath.');
  cloud.bob.rotation.z = 0;
  await say(v, 'cloud', 'Wait!', 'cloud_gasp');
  v.niloPose = 'nilo_oops';
  v.sfx.nose();
  await narrate(v, 'Nilo covered his mouth. Air puffed out of his nose.');
  // she rights herself and floats back, close
  cloud.pose('cloud_ask');
  const c = cloud.group.position.clone();
  await v.tween(1.6, (u) => cloud.group.position.lerpVectors(c, rest(), ease(u)));
  await say(v, 'cloud', 'Will you come with me? I’m scared to go alone.', 'cloud_ask');
  await say(v, 'nilo', 'Oh! I thought you wanted a push.', 'nilo_shy');
  await say(v, 'cloud', 'I just wanted <i>you.</i>', 'cloud_happy');
  v.niloPose = 'nilo_sit';
  await narrate(v, 'Nilo sat beside her.');
  await say(v, 'nilo', 'I’m not very good at little puffs.', 'nilo_shy');
  await say(v, 'cloud', 'We could practice!', 'cloud_smile');
  v.niloPose = null;
  v.cloudSnap();
  v.cloudPos.copy(cloud.group.position);
  v.cloudMode = 'follow';
}

// ---- 3. Dandelions: tiny puffs ----------------------------------------------------------------------------------------
async function chapterDandelions(v) {
  const { ui, props, cloud } = v;
  talkPhase(v);
  await narrate(v, 'They waited for the wind. A ladybug climbed a leaf.');
  await say(v, 'cloud', 'Maybe a tiny puff. Just enough for <i>one seed.</i>', 'cloud_ask');
  cloud.pose('cloud_smile');
  const left = () => props.dandelions.filter((d) => !d.done);
  const goalText = () => `Give each dandelion a <b>tiny</b> puff (${3 - left().length}/3)`;
  const nearest = () => {
    const p = v.position;
    let best = null; let bd = 1e9;
    for (const d of left()) { const dd = Math.hypot(d.pos.x - p.x, d.pos.z - p.z); if (dd < bd) { bd = dd; best = d; } }
    return best;
  };
  walkPhase(v, goalText(), null);
  v.puffEnabled = true;
  ui.puff.show(true);
  const hideTiny = tip(v, 'tiny', '<b>Quick tap</b> = a tiny puff 🌬️<br><b>Press and hold</b> = a BIG puff 💨', 'puff', { hand: 'tap', always: true });
  v.wait(7).then(hideTiny);
  let lastSeedFrom = null;
  let tooBig = 0; // after three big puffs in a row the next one is softened for him: nobody gets stuck here
  while (left().length) {
    const d0 = nearest();
    v.target = d0.pos.clone().setY(0.62);
    const ev = await nextPuff(v);
    const p = v.position;
    const d = left().find((q) => Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < 1.9);
    if (!d) {
      if (Math.hypot(p.x - props.at.windmill.x, p.z - props.at.windmill.z) < 4) props.spinSails(ev.strength);
      continue;
    }
    const head = d.pos.clone().add(V3(0, 0.45, 0));
    const wind = ev.camRight.clone().multiplyScalar(ev.dir * (0.4 + ev.strength));
    d.wobble = 0.4 + ev.strength;
    if (ev.big && tooBig < 3) {
      tooBig++;
      if (tooBig === 3) tip(v, 'tiny-help', 'Just a <b>quick tap</b>. Don’t hold the button down', 'puff', { hand: 'tap', always: true });
      props.releaseSeeds(head, 14, wind);
      cloud.pose('cloud_scared');
      v.sfx.pop();
      ui.toast('Whoa! Too big! Try a <b>tiny</b> puff.');
      await v.wait(1.4);
      cloud.pose('cloud_smile');
      continue;
    }
    tooBig = 0;
    ui.coach(null); ui.hand(null);
    d.done = true;
    lastSeedFrom = head;
    v.sfx.chime();
    cloud.pose('cloud_happy');
    if (left().length) {
      props.releaseSeeds(head, 1, wind, 5);
      ui.toast(`One seed! ✨ (${3 - left().length}/3)`);
      ui.goal(goalText());
      await v.wait(1.2);
      cloud.pose('cloud_smile');
    }
  }
  // the last seed comes back... and lands on his nose
  talkPhase(v);
  ui.goal(null);
  ui.puff.show(false);
  await narrate(v, 'Nilo blew on the dandelion. One seed came loose.');
  const nose = () => v.nilo.group.position.clone().add(V3(v.nilo.looking * 0.2, v.nilo.height * 0.62, 0.08));
  const seed = props.seedTo(lastSeedFrom, nose);
  v.niloPose = 'nilo_idle';
  await v.wait(2.6);
  await narrate(v, 'It landed on his <i>nose.</i>');
  await say(v, 'cloud', 'Don’t <i>sneeze!</i>', 'cloud_gasp');
  v.niloPose = null;
  ui.goal('<b>Hold</b> the Puff button to hold your breath!');
  ui.puff.show(true);
  ui.puff.glow(true);
  v.puffMode = 'hold';
  const hideHold = tip(v, 'hold', 'Press and <b>keep holding</b> Puff until the ring is full' + (v.touch ? '' : ` (or hold ${KEY('Space')})`), 'puff', { hand: 'hold', always: true });
  v.holdNeed = 2.5;
  await new Promise((resolve) => {
    let early = 0;
    const off = v.onPuff((ev) => {
      if (ev.kind === 'holding' && ev.held >= v.holdNeed) { off(); resolve(); }
      if (ev.kind === 'release' && ev.held < v.holdNeed) {
        v.sfx.nose(); ui.toast('Ah… ah… keep holding!');
        if (++early >= 3) v.holdNeed = 1.2; // little fingers: a shorter hold after three tries
      }
    });
  });
  hideHold();
  ui.puff.glow(false);
  ui.puff.show(false);
  v.puffMode = 'normal';
  seed && seed.drop();
  ui.goal(null);
  talkPhase(v);
  v.niloPose = 'nilo_hold';
  await narrate(v, 'Nilo held his breath. The seed fell off.');
  v.niloPose = 'nilo_happy';
  cloud.pose('cloud_happy');
  v.sfx.giggle();
  await v.wait(1.2);
  v.niloPose = null;
}

// ---- 4. As soft as a sigh: the sunset ------------------------------------------------------------------------------------
const familySpot = (v) => V3(v.props.at.hill.x + 1.6, 3.1, v.props.BOUNDS.z0 - 0.6);

async function chapterSunset(v) {
  const { ui, props, cloud } = v;
  await say(v, 'cloud', 'Could you blow a <i>breeze</i> as soft as a sigh?', 'cloud_ask');
  await say(v, 'cloud', 'Let’s go to the hill by the purple ridge.', 'cloud_smile');
  walkPhase(v, 'Go to the <b>hill</b> by the purple ridge', props.at.hill.clone().setY(0.6));
  ui.puff.show(false);
  await v.until(() => v.near(props.at.hill, 1.7));
  talkPhase(v);
  ui.goal('Tap <b>Puff</b>, as soft as a sigh');
  v.puffMode = 'sigh';
  v.puffEnabled = true;
  ui.puff.show(true);
  ui.puff.glow(true);
  let sighFails = 0;
  const hideSigh = tip(v, 'sigh', 'Just one <b>quick, soft tap</b>', 'puff', { hand: 'tap', always: true });
  for (;;) {
    const ev = await nextPuff(v);
    if (ev.strength <= 0.6 || ++sighFails > 3) break;
    hideSigh();
    cloud.pose('cloud_scared');
    ui.toast('Softer… like a sigh.');
    await v.wait(1);
    cloud.pose('cloud_smile');
  }
  hideSigh();
  ui.puff.glow(false);
  ui.puff.show(false);
  v.puffEnabled = false;
  v.puffMode = 'normal';
  ui.goal(null);
  // up they go, side by side, and the sky turns to evening
  v.views.lockZoom(true);
  v.views.set(5);
  const grade = v.daynight.grade;
  v.tween(5, (u) => grade.setSunset(ease(u))); // the sky turns to evening
  v.niloPose = 'nilo_fly';
  const ridgeTop = V3(props.at.hill.x, 0, props.BOUNDS.z0 + 0.3);
  const start = v.position.clone();
  const lift = v.tween(3.2, (u) => {
    const e = ease(u);
    v.niloLift = e * 2.3;
    v.teleport(lerp(start.x, ridgeTop.x, e), lerp(start.z, ridgeTop.z, e));
  });
  await narrate(v, 'Nilo breathed out. Up they went, <i>side by side.</i>');
  await lift;
  // the family, in a row above the ridge
  const fam = props.family;
  const fs = familySpot(v);
  fam.group.visible = true;
  const fa = fs.clone().add(V3(4, 0.6, -1));
  await v.tween(2.4, (u) => fam.group.position.lerpVectors(fa, fs, ease(u)));
  cloud.pose('cloud_happy');
  await say(v, 'cloud', 'There they are!', 'cloud_happy');
  v.cloudMode = 'free';
  const c0 = cloud.group.position.clone();
  const c1 = fs.clone().add(V3(-0.75, 0.05, 0.25));
  await v.tween(1.8, (u) => cloud.group.position.lerpVectors(c0, c1, ease(u)));
  face(v, cloud.group.position);
  cloud.look(-v.nilo.looking);
  v.niloPose = 'nilo_fly';
  await say(v, 'cloud', 'Would you mind—', 'cloud_ask');
  // the second "Would you mind—": this time Nilo has to wait
  ui.goal('Shh… what should Nilo do?');
  v.puffEnabled = true;
  ui.puff.show(true);
  let pressedAt = -1;
  const off = v.onPuff((ev) => { if (ev.kind === 'puff') pressedAt = v.time; });
  let jumped = 0;
  for (;;) {
    const t0 = v.time;
    const need = jumped >= 3 ? 1.5 : 4.5; // after three tries the wait is short
    await v.until(() => v.time - t0 > need || pressedAt >= t0);
    if (pressedAt >= t0) {
      jumped++;
      if (jumped === 2) ui.coach('Shh… <b>don’t press anything.</b> Just wait for her', 'top');
      v.niloPose = 'nilo_oops';
      v.sfx.nose();
      v.sfx.giggle();
      ui.toast('Not yet… let her finish!');
      await v.wait(1.4);
      v.niloPose = 'nilo_fly';
      continue;
    }
    break;
  }
  off();
  ui.coach(null);
  v.puffEnabled = false;
  ui.puff.show(false);
  ui.goal(null);
  v.niloPose = 'nilo_hold';
  await narrate(v, 'This time, <i>Nilo waited.</i>');
  await say(v, 'cloud', '—staying for the sunset?', 'cloud_happy');
  await say(v, 'nilo', 'I’d like that.', 'nilo_happy');
  // he rides a little cloud of his own while the sun goes down
  v.niloPose = 'nilo_cloud';
  v.sfx.chime();
  await v.wait(3.5);
  v.daynight.set(1); // the sun goes down behind the ridge
  await v.wait(2);
  grade.setSunset(0);
  // back down to the hill
  const top = v.position.clone();
  await v.tween(2.4, (u) => {
    const e = ease(u);
    v.niloLift = (1 - e) * 2.3;
    v.teleport(lerp(top.x, props.at.hill.x, e), lerp(top.z, props.at.hill.z, e));
  });
  v.niloLift = 0;
  v.views.set(0);
  v.views.lockZoom(false);
  v.niloPose = null;
  // Little Cloud comes along again (the family waits above the ridge)
  const c2 = cloud.group.position.clone();
  v.cloudSnap();
  const c3 = v.cloudPos.clone();
  await v.tween(1.6, (u) => cloud.group.position.lerpVectors(c2, c3, ease(u)));
  v.cloudPos.copy(cloud.group.position);
  v.cloudMode = 'follow';
}

// ---- 5. The hat goes home ----------------------------------------------------------------------------------------------
async function chapterHat(v) {
  const { ui, props, cloud } = v;
  talkPhase(v);
  v.daynight.set(1);
  await narrate(v, 'Under the stars, something white was caught in a little tree.');
  await say(v, 'nilo', 'The baker’s hat!', 'nilo_oops');
  await say(v, 'cloud', 'Can you send it home? <i>Gently…</i>', 'cloud_ask');
  let hatFails = 0;
  walkPhase(v, 'Blow the hat home. <b>Gently!</b>', hatOnTree(v).add(V3(0, 0.3, 0)));
  v.puffEnabled = true;
  ui.puff.show(true);
  for (;;) {
    const ev = await nextPuff(v);
    if (!v.near(props.hatTree.position, 2.2)) continue;
    if (ev.big && ++hatFails <= 3) {
      // too strong: it flips round the branch and stays
      const h = props.hat;
      await v.tween(0.8, (u) => { h.bob.rotation.z = Math.sin(u * Math.PI * 2) * 1.2; h.bob.position.y = Math.sin(u * Math.PI) * 0.25; });
      cloud.pose('cloud_scared');
      ui.toast('Too strong! Softer…');
      await v.wait(1);
      cloud.pose('cloud_smile');
      continue;
    }
    break;
  }
  talkPhase(v);
  ui.puff.show(false);
  v.puffEnabled = false;
  ui.goal(null);
  // the littlest puff carries it all the way back
  props.mill.pose('windmill_laugh');
  const going = flyHat(v, hatOnTree(v), hatAtMill(v), 5, 2.2);
  await v.wait(4.4);
  await going;
  props.hat.group.visible = false;
  v.sfx.chime();
  await say(v, 'baker', 'Thank you, Nilo!', 'baker_laugh');
  v.niloPose = 'nilo_happy';
  cloud.pose('cloud_happy');
  await narrate(v, 'And that was the littlest puff of all.');
  v.niloPose = null;
}

// ---- free play -----------------------------------------------------------------------------------------------------------
async function freePlay(v, { fresh }) {
  const { ui, props, cloud } = v;
  if (fresh) {
    props.mill.pose('windmill_wave');
    props.hat.group.visible = false;
    props.family.group.visible = true;
    props.family.group.position.copy(familySpot(v));
    cloud.pose('cloud_smile');
    v.cloudSnap();
  }
  v.cloudMode = 'follow';
  v.free = true;
  v.busy = false;
  v.niloPose = null;
  v.target = null;
  v.puffEnabled = true;
  v.puffMode = 'normal';
  for (const d of props.dandelions) d.done = false;
  ui.puff.show(true);
  ui.hud(true, { free: true });
  v.stickers.show(true);
  ui.goal('Explore Cloud Valley! Puff at the windmill and the dandelions.');
  await v.wait(5);
  ui.goal(null);
  if (v.stickers.found < 10) {
    const hide = tip(v, 'stickers', 'Ten <b>little clouds</b> are hiding in the valley. Can you find them all? ☁️', 'top', { always: true });
    await v.wait(6);
    hide();
  }
  const hideZoom = tip(v, 'zoom', v.touch ? 'Pinch, or tap <b>+</b> and <b>−</b>, to look closer or see more' : `Scroll, or press ${KEY('+')} and ${KEY('−')}, to look closer or see more`, 'zoom');
  await v.wait(6);
  hideZoom();
}

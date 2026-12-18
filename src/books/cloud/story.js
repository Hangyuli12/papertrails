// Nilo and the Lost Cloud - the playable story (five little chapters) and what free play looks like afterwards.
// Lines in the book are kept word for word; the rest follows the film script (Talepine, 2026-12-16).
// Written with the kit's toolbox (kit/runner.js) against the stage API (kit/stage.js).
import { V3, ease, lerp, say, narrate, face, camRight, nextAction, walkPhase, talkPhase, tip, walkTip, KEY } from '../../kit/runner.js';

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

/** The world as it is at the start of chapter N (the menu's chapter jump, Continue, ?chapter=N). */
export function skipTo(v, chapter) {
  const { props } = v;
  props.hat.group.position.copy(hatOnTree(v));
  props.hat.group.visible = true;
  props.mill.pose('windmill');
  if (chapter >= 3) { v.buddyMode = 'follow'; v.buddy.pose('cloud_smile'); v.buddySnap(); }
  if (chapter >= 4) for (const d of props.dandelions) d.done = true;
  if (chapter >= 5) {
    v.daynight.set(1, true);
    props.family.group.visible = true;
    props.family.group.position.copy(familySpot(v));
    v.teleport(props.at.hill.x, props.at.hill.z);
    v.buddySnap();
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
  const hideWalk = walkTip(v);
  await v.until(() => v.near(props.at.windmill, 2.7));
  hideWalk();
  talkPhase(v, props.at.windmill);
  face(v, props.at.windmill);
  await say(v, 'baker', 'Good morning, Nilo! Just a <b>little</b> one today!', 'baker_wave');
  await say(v, 'nilo', 'A little one. Got it!', 'nilo_happy');
  v.heroPose = null;
  ui.goal('Tap <b>Puff</b> to blow the windmill');
  v.actionEnabled = true;
  ui.action.show(true);
  ui.action.glow(true);
  const hidePuff = tip(v, 'puff', 'Tap <b>Puff</b> to blow!' + (v.touch ? '' : ` (or press ${KEY('Space')})`), 'action', { hand: 'tap', always: true });
  await nextAction(v);
  hidePuff();
  ui.action.glow(false);
  v.actionEnabled = false;
  ui.goal(null);
  // ...but he wants to do it really well: a second, much bigger breath
  await v.wait(0.5);
  v.heroPose = 'nilo_puff';
  v.sfx.inhale();
  await v.tween(1.0, (u) => { v.hero.bob.scale.set(1 + u * 0.12, 1 + u * 0.12, 1); v.hero.bob.position.x = Math.sin(u * 60) * 0.015 * u; });
  v.heroPose = null;
  v.doAction(1);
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
  v.heroPose = null;
}

// ---- 2. Little Cloud -------------------------------------------------------------------------------------------------
async function chapterLittleCloud(v) {
  const { ui, buddy: cloud } = v;
  const p = v.position;
  const r = camRight(v);
  // she drifts down from the sky, a little away from him
  v.buddyMode = 'free';
  cloud.pose('cloud_sad');
  const side = -v.hero.looking || 1;
  const rest = () => V3(p.x, 0.72, p.z).addScaledVector(r, side * 0.95);
  const from = rest().add(V3(side * 2.5, 3.5, -1.5));
  cloud.group.position.copy(from);
  cloud.group.visible = true;
  v.buddyMode = 'free';
  await v.tween(3, (u) => cloud.group.position.lerpVectors(from, rest(), ease(u)));
  face(v, cloud.group.position);
  cloud.look(-side);
  await say(v, 'cloud', 'I can’t find my family.', 'cloud_sad');
  await say(v, 'cloud', 'I think they flew over that ridge. Would you mind—', 'cloud_ask');
  await say(v, 'nilo', 'Of course!', 'nilo_happy');
  v.heroPose = 'nilo_puff';
  v.sfx.inhale();
  await narrate(v, 'He filled his cheeks.');
  v.heroPose = null;
  v.doAction(1);
  // she tumbles away and hangs upside down in the air
  cloud.pose('cloud_tumble');
  const a = cloud.group.position.clone();
  const b = a.clone().addScaledVector(r, side * 2.2).add(V3(0, 1.1, -0.6));
  await v.tween(1.3, (u) => { cloud.group.position.lerpVectors(a, b, ease(u)); cloud.bob.rotation.z = -side * u * Math.PI * 3; });
  cloud.bob.rotation.z = Math.PI;
  await say(v, 'nilo', 'Oops! I can fix that.', 'nilo_shy');
  v.heroPose = 'nilo_puff';
  v.sfx.inhale();
  await narrate(v, 'Nilo took another breath.');
  cloud.bob.rotation.z = 0;
  await say(v, 'cloud', 'Wait!', 'cloud_gasp');
  v.heroPose = 'nilo_oops';
  v.sfx.nose();
  await narrate(v, 'Nilo covered his mouth. Air puffed out of his nose.');
  // she rights herself and floats back, close
  cloud.pose('cloud_ask');
  const c = cloud.group.position.clone();
  await v.tween(1.6, (u) => cloud.group.position.lerpVectors(c, rest(), ease(u)));
  await say(v, 'cloud', 'Will you come with me? I’m scared to go alone.', 'cloud_ask');
  await say(v, 'nilo', 'Oh! I thought you wanted a push.', 'nilo_shy');
  await say(v, 'cloud', 'I just wanted <i>you.</i>', 'cloud_happy');
  v.heroPose = 'nilo_sit';
  await narrate(v, 'Nilo sat beside her.');
  await say(v, 'nilo', 'I’m not very good at little puffs.', 'nilo_shy');
  await say(v, 'cloud', 'We could practice!', 'cloud_smile');
  v.heroPose = null;
  v.buddySnap();
  v.buddyPos.copy(cloud.group.position);
  v.buddyMode = 'follow';
}

// ---- 3. Dandelions: tiny puffs ----------------------------------------------------------------------------------------
async function chapterDandelions(v) {
  const { ui, props, buddy: cloud } = v;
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
  v.actionEnabled = true;
  ui.action.show(true);
  const hideTiny = tip(v, 'tiny', '<b>Quick tap</b> = a tiny puff 🌬️<br><b>Press and hold</b> = a BIG puff 💨', 'action', { hand: 'tap', always: true });
  v.wait(7).then(hideTiny);
  let lastSeedFrom = null;
  let tooBig = 0; // after three big puffs in a row the next one is softened for him: nobody gets stuck here
  while (left().length) {
    const d0 = nearest();
    v.target = d0.pos.clone().setY(0.62);
    const ev = await nextAction(v);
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
      if (tooBig === 3) tip(v, 'tiny-help', 'Just a <b>quick tap</b>. Don’t hold the button down', 'action', { hand: 'tap', always: true });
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
  ui.action.show(false);
  await narrate(v, 'Nilo blew on the dandelion. One seed came loose.');
  const nose = () => v.hero.group.position.clone().add(V3(v.hero.looking * 0.2, v.hero.height * 0.62, 0.08));
  const seed = props.seedTo(lastSeedFrom, nose);
  v.heroPose = 'nilo_idle';
  await v.wait(2.6);
  await narrate(v, 'It landed on his <i>nose.</i>');
  await say(v, 'cloud', 'Don’t <i>sneeze!</i>', 'cloud_gasp');
  v.heroPose = null;
  ui.goal('<b>Hold</b> the Puff button to hold your breath!');
  ui.action.show(true);
  ui.action.glow(true);
  v.actionMode = 'hold';
  const hideHold = tip(v, 'hold', 'Press and <b>keep holding</b> Puff until the ring is full' + (v.touch ? '' : ` (or hold ${KEY('Space')})`), 'action', { hand: 'hold', always: true });
  v.holdNeed = 2.5;
  await new Promise((resolve) => {
    let early = 0;
    const off = v.onAction((ev) => {
      if (ev.kind === 'holding' && ev.held >= v.holdNeed) { off(); resolve(); }
      if (ev.kind === 'release' && ev.held < v.holdNeed) {
        v.sfx.nose(); ui.toast('Ah… ah… keep holding!');
        if (++early >= 3) v.holdNeed = 1.2; // little fingers: a shorter hold after three tries
      }
    });
  });
  hideHold();
  ui.action.glow(false);
  ui.action.show(false);
  v.actionMode = 'normal';
  seed && seed.drop();
  ui.goal(null);
  talkPhase(v);
  v.heroPose = 'nilo_hold';
  await narrate(v, 'Nilo held his breath. The seed fell off.');
  v.heroPose = 'nilo_happy';
  cloud.pose('cloud_happy');
  v.sfx.giggle();
  await v.wait(1.2);
  v.heroPose = null;
}

// ---- 4. As soft as a sigh: the sunset ------------------------------------------------------------------------------------
const familySpot = (v) => V3(v.props.at.hill.x + 1.6, 3.1, v.props.BOUNDS.z0 - 0.6);

async function chapterSunset(v) {
  const { ui, props, buddy: cloud } = v;
  await say(v, 'cloud', 'Could you blow a <i>breeze</i> as soft as a sigh?', 'cloud_ask');
  await say(v, 'cloud', 'Let’s go to the hill by the purple ridge.', 'cloud_smile');
  walkPhase(v, 'Go to the <b>hill</b> by the purple ridge', props.at.hill.clone().setY(0.6));
  ui.action.show(false);
  await v.until(() => v.near(props.at.hill, 1.7));
  talkPhase(v);
  ui.goal('Tap <b>Puff</b>, as soft as a sigh');
  v.actionMode = 'soft';
  v.actionEnabled = true;
  ui.action.show(true);
  ui.action.glow(true);
  let sighFails = 0;
  const hideSigh = tip(v, 'sigh', 'Just one <b>quick, soft tap</b>', 'action', { hand: 'tap', always: true });
  for (;;) {
    const ev = await nextAction(v);
    if (ev.strength <= 0.6 || ++sighFails > 3) break;
    hideSigh();
    cloud.pose('cloud_scared');
    ui.toast('Softer… like a sigh.');
    await v.wait(1);
    cloud.pose('cloud_smile');
  }
  hideSigh();
  ui.action.glow(false);
  ui.action.show(false);
  v.actionEnabled = false;
  v.actionMode = 'normal';
  ui.goal(null);
  // up they go, side by side, and the sky turns to evening
  v.views.lockZoom(true);
  v.views.set(5);
  const grade = v.daynight.grade;
  v.tween(5, (u) => grade.setSunset(ease(u))); // the sky turns to evening
  v.heroPose = 'nilo_fly';
  const ridgeTop = V3(props.at.hill.x, 0, props.BOUNDS.z0 + 0.3);
  const start = v.position.clone();
  const lift = v.tween(3.2, (u) => {
    const e = ease(u);
    v.heroLift = e * 2.3;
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
  v.buddyMode = 'free';
  const c0 = cloud.group.position.clone();
  const c1 = fs.clone().add(V3(-0.75, 0.05, 0.25));
  await v.tween(1.8, (u) => cloud.group.position.lerpVectors(c0, c1, ease(u)));
  face(v, cloud.group.position);
  cloud.look(-v.hero.looking);
  v.heroPose = 'nilo_fly';
  await say(v, 'cloud', 'Would you mind—', 'cloud_ask');
  // the second "Would you mind—": this time Nilo has to wait
  ui.goal('Shh… what should Nilo do?');
  v.actionEnabled = true;
  ui.action.show(true);
  let pressedAt = -1;
  const off = v.onAction((ev) => { if (ev.kind === 'act') pressedAt = v.time; });
  let jumped = 0;
  for (;;) {
    const t0 = v.time;
    const need = jumped >= 3 ? 1.5 : 4.5; // after three tries the wait is short
    await v.until(() => v.time - t0 > need || pressedAt >= t0);
    if (pressedAt >= t0) {
      jumped++;
      if (jumped === 2) ui.coach('Shh… <b>don’t press anything.</b> Just wait for her', 'top');
      v.heroPose = 'nilo_oops';
      v.sfx.nose();
      v.sfx.giggle();
      ui.toast('Not yet… let her finish!');
      await v.wait(1.4);
      v.heroPose = 'nilo_fly';
      continue;
    }
    break;
  }
  off();
  ui.coach(null);
  v.actionEnabled = false;
  ui.action.show(false);
  ui.goal(null);
  v.heroPose = 'nilo_hold';
  await narrate(v, 'This time, <i>Nilo waited.</i>');
  await say(v, 'cloud', '—staying for the sunset?', 'cloud_happy');
  await say(v, 'nilo', 'I’d like that.', 'nilo_happy');
  // he rides a little cloud of his own while the sun goes down
  v.heroPose = 'nilo_cloud';
  v.sfx.chime();
  await v.wait(3.5);
  v.daynight.set(1); // the sun goes down behind the ridge
  await v.wait(2);
  grade.setSunset(0);
  // back down to the hill
  const top = v.position.clone();
  await v.tween(2.4, (u) => {
    const e = ease(u);
    v.heroLift = (1 - e) * 2.3;
    v.teleport(lerp(top.x, props.at.hill.x, e), lerp(top.z, props.at.hill.z, e));
  });
  v.heroLift = 0;
  v.views.set(0);
  v.views.lockZoom(false);
  v.heroPose = null;
  // Little Cloud comes along again (the family waits above the ridge)
  const c2 = cloud.group.position.clone();
  v.buddySnap();
  const c3 = v.buddyPos.clone();
  await v.tween(1.6, (u) => cloud.group.position.lerpVectors(c2, c3, ease(u)));
  v.buddyPos.copy(cloud.group.position);
  v.buddyMode = 'follow';
}

// ---- 5. The hat goes home ----------------------------------------------------------------------------------------------
async function chapterHat(v) {
  const { ui, props, buddy: cloud } = v;
  talkPhase(v);
  v.daynight.set(1);
  await narrate(v, 'Under the stars, something white was caught in a little tree.');
  await say(v, 'nilo', 'The baker’s hat!', 'nilo_oops');
  await say(v, 'cloud', 'Can you send it home? <i>Gently…</i>', 'cloud_ask');
  let hatFails = 0;
  walkPhase(v, 'Blow the hat home. <b>Gently!</b>', hatOnTree(v).add(V3(0, 0.3, 0)));
  v.actionEnabled = true;
  ui.action.show(true);
  for (;;) {
    const ev = await nextAction(v);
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
  ui.action.show(false);
  v.actionEnabled = false;
  ui.goal(null);
  // the littlest puff carries it all the way back
  props.mill.pose('windmill_laugh');
  const going = flyHat(v, hatOnTree(v), hatAtMill(v), 5, 2.2);
  await v.wait(4.4);
  await going;
  props.hat.group.visible = false;
  v.sfx.chime();
  await say(v, 'baker', 'Thank you, Nilo!', 'baker_laugh');
  v.heroPose = 'nilo_happy';
  cloud.pose('cloud_happy');
  await narrate(v, 'And that was the littlest puff of all.');
  v.heroPose = null;
}


// ---- free play -----------------------------------------------------------------------------------------------------------
export const free = {
  goal: 'Explore Cloud Valley! Puff at the windmill and the dandelions.',
  /** fresh = straight from the title page (the story did not just run in this page). */
  setup(v, { fresh }) {
    const { props, buddy: cloud } = v;
    if (fresh) {
      props.mill.pose('windmill_wave');
      props.hat.group.visible = false;
      props.family.group.visible = true;
      props.family.group.position.copy(familySpot(v));
      cloud.pose('cloud_smile');
      v.buddySnap();
    }
    for (const d of props.dandelions) d.done = false;
  },
};

/** Free play: whatever is in front of Nilo answers a puff. */
export function onFreeAction(v, ev) {
  const { props } = v;
  const p = v.position;
  if (Math.hypot(p.x - props.at.windmill.x, p.z - props.at.windmill.z) < 4) props.spinSails(ev.strength);
  for (const d of props.dandelions) {
    if (Math.hypot(p.x - d.pos.x, p.z - d.pos.z) > 1.8) continue;
    d.wobble = 0.4 + ev.strength;
    props.releaseSeeds(d.pos.clone().add(V3(0, 0.3, 0)), ev.big ? 12 : 1, ev.camRight.clone().multiplyScalar(ev.dir * (0.4 + ev.strength)));
  }
}

export const chapters = [
  { title: 'The windmill', run: chapterWindmill },
  { title: 'Little Cloud', run: chapterLittleCloud },
  { title: 'Dandelions', run: chapterDandelions },
  { title: 'The sunset', run: chapterSunset },
  { title: 'The hat', run: chapterHat },
];

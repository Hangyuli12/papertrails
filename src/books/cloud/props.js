// Cloud Valley scenery and story props on top of the endless page:
//  * the valley bounds (an invisible fence) and the purple ridge / green rim that frame it,
//  * the baker's windmill (tower card + turning sails), dandelions, the ladybug, the hat, Little Cloud's family,
//  * small paper effects: wind swirls (a puff) and drifting dandelion seeds.
// Landmarks snap to the nearest open meadow cell of the generated page, so the layout survives engine changes.
import * as THREE from 'three';
import { createActor } from '../../kit/cards.js';
import { createScenery } from '../../kit/scenery.js';

/** Playable area (world units). North (-Z) ends at the purple ridge. */
export const BOUNDS = { x0: -12.5, x1: 12.5, z0: -14.2, z1: 9.5 };
const RIDGE_Z = -15.6;

/** Desired spots (world units); each snaps to the nearest open cell. */
const SPOTS = {
  windmill: [4.5, -1.5],
  meet: [2.2, 1.2], // where Little Cloud comes down
  dandelion1: [-4.5, -1.0],
  dandelion2: [-3.0, 4.5],
  dandelion3: [5.5, 4.0],
  hill: [0.5, -11.5], // the sunset hill below the ridge
  hatTree: [4.5, -12.5],
  home: [-0.5, 2.5], // where the story starts
};

export function createProps({ scene, cards, world, wfc, traveller }) {
  const scenery = createScenery({ scene, cards, world, wfc, traveller, bounds: BOUNDS });
  const { openSpot, popup, stand } = scenery;
  const at = {};
  for (const k of ['windmill', 'hill', 'hatTree', 'dandelion1', 'dandelion2', 'dandelion3', 'home', 'meet']) at[k] = openSpot(SPOTS[k], k === 'meet' ? 1 : 2);
  // small offsets inside the cells (towards the camera / path side)
  at.windmill.z -= 0.2;
  at.meet.x += 0.3;
  scenery.block(at.windmill.x, at.windmill.z, 0.62);
  scenery.block(at.hatTree.x, at.hatTree.z, 0.28);

  // the purple ridge: two rows of overlapping peaks along the north edge
  // Overlapping peaks must never share a plane (they z-fought and flickered), so each card sits at its own depth.
  for (let i = 0, x = -19; x <= 19; i++, x += 4.6) stand(i % 2 ? 'ridge_b' : 'ridge_a', x, RIDGE_Z - 1.2 - (i % 3) * 0.22, { scale: 1.25, radius: 16 });
  for (let i = 0, x = -16.5; x <= 17; i++, x += 5.2) stand(i % 2 ? 'ridge_a' : 'ridge_b', x, RIDGE_Z - (i % 3) * 0.2, { scale: 0.85, radius: 14 });
  // a green rim east and west: trees and rolling hills, facing the camera
  for (let z = -13; z <= 9; z += 2.4) {
    const k = Math.round(z * 3.1) & 3;
    stand(k & 1 ? 'tree_a' : 'tree_b', BOUNDS.x0 - 1.1 - (k & 2) * 0.2, z, { scale: 0.9 + (k & 1) * 0.15, radius: 10 });
    stand(k & 1 ? 'tree_b' : 'tree_a', BOUNDS.x1 + 1.1 + (k & 2) * 0.2, z + 1.1, { scale: 0.9 + (k & 2) * 0.08, radius: 10 });
  }
  for (let i = 0, x = -12; x <= 12; i++, x += 4.2) stand(i % 2 ? 'hill_a' : 'hill_b', x, RIDGE_Z + 1.4 + (i % 2) * 0.18, { scale: 1.0, radius: 12 });

  // ---- the windmill: the baker's stone tower with turning sails -----------------------------------------------
  const mill = createActor(cards, ['windmill', 'windmill_wave', 'windmill_laugh'], { name: 'windmill' }).pose('windmill_wave');
  mill.group.position.copy(at.windmill);
  scene.add(mill.group);
  const sailsPivot = new THREE.Group();
  const sails = cards.mesh('sails');
  const sailsH = cards.meta.sails.height;
  sails.position.y = -sailsH / 2;
  sailsPivot.add(sails);
  sailsPivot.position.set(0, cards.meta.windmill.height * 0.79, 0.06);
  mill.bob.add(sailsPivot);
  popup(mill.group, { radius: 12 });
  let sailSpeed = 0.25; let sailSpin = 0; let sailBoost = 0;

  // ---- the hat (sits on the baker's head inside the art; this is the one that flies) ---------------------------
  const hat = createActor(cards, ['hat'], { name: 'hat' }).pose('hat');
  hat.group.visible = false;
  scene.add(hat.group);

  // the little tree on the ridge where the hat ends up
  const hatTree = stand('tree_a', at.hatTree.x, at.hatTree.z, { scale: 0.55, radius: 12 });

  // ---- dandelions + the ladybug ---------------------------------------------------------------------------------
  const dandelions = ['dandelion1', 'dandelion2', 'dandelion3'].map((k, i) => {
    const a = createActor(cards, ['dandelion'], { name: k }).pose('dandelion');
    a.group.position.copy(at[k]).add(new THREE.Vector3(0.35, 0, 0.3));
    scene.add(a.group);
    popup(a.group, { radius: 9, delay: 0.1 * i });
    return { actor: a, pos: a.group.position, wobble: 0, done: false, seeds: 1 };
  });
  const ladybug = createActor(cards, ['ladybug'], { name: 'ladybug' }).pose('ladybug');
  ladybug.group.position.copy(dandelions[0].pos).add(new THREE.Vector3(-0.32, 0, 0.12));
  scene.add(ladybug.group);
  popup(ladybug.group, { radius: 8 });

  // ---- Little Cloud's family (shown at sunset, floating above the ridge) --------------------------------------
  const family = createActor(cards, ['family'], { name: 'family' }).pose('family');
  family.group.visible = false;
  scene.add(family.group);

  // ---- paper wind swirls -------------------------------------------------------------------------------------------
  const swirlTex = new THREE.CanvasTexture(drawSwirl());
  swirlTex.colorSpace = THREE.SRGBColorSpace;
  const swirlMat = new THREE.MeshBasicMaterial({ map: swirlTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const swirlGeo = new THREE.PlaneGeometry(1, 0.5);
  const swirls = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(swirlGeo, swirlMat.clone());
    m.visible = false;
    m.renderOrder = 5;
    scene.add(m);
    swirls.push({ m, t: 1, life: 1 });
  }
  /** A puff from (x,y,z) toward screen dir (+1 right / -1 left), strength 0..1 */
  function puff(from, dir, strength, camRight) {
    const n = strength > 0.6 ? 5 : strength > 0.25 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const s = swirls.find((q) => q.t >= q.life) || swirls[0];
      s.t = -i * 0.08; s.life = 0.7 + strength * 0.7;
      s.from = from.clone().add(new THREE.Vector3(0, (i - n / 2) * 0.12 * strength, 0));
      s.vel = camRight.clone().multiplyScalar(dir * (1.2 + strength * 4.5));
      s.size = 0.35 + strength * 0.9;
      s.dir = dir;
      s.spin = (Math.random() - 0.5) * 0.6;
    }
  }

  // ---- dandelion seeds ----------------------------------------------------------------------------------------------
  const seedTex = new THREE.CanvasTexture(drawSeed());
  seedTex.colorSpace = THREE.SRGBColorSpace;
  const seedMat = new THREE.MeshBasicMaterial({ map: seedTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const seedGeo = new THREE.PlaneGeometry(0.11, 0.15);
  const seeds = [];
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(seedGeo, seedMat);
    m.visible = false;
    scene.add(m);
    seeds.push({ m, t: 1, life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), target: null });
  }
  /** Release `count` seeds from dandelion head `from`, drifting along `wind` (world vector). */
  function releaseSeeds(from, count, wind, life = 3.5) {
    for (let i = 0; i < count; i++) {
      const s = seeds.find((q) => q.t >= q.life);
      if (!s) break;
      s.t = 0; s.life = life * (0.8 + Math.random() * 0.4);
      s.p.copy(from).add(new THREE.Vector3((Math.random() - 0.5) * 0.1, Math.random() * 0.08, (Math.random() - 0.5) * 0.1));
      s.v.copy(wind).multiplyScalar(0.5 + Math.random() * 0.8).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.25 + Math.random() * 0.35, (Math.random() - 0.5) * 0.4));
      s.target = null;
      s.m.visible = true;
    }
  }
  /** One seed that floats to `target` (a world point that may move, e.g. Nilo's nose) and stays there. */
  function seedTo(from, targetFn) {
    const s = seeds.find((q) => q.t >= q.life);
    if (!s) return null;
    s.t = 0; s.life = 1e9; s.p.copy(from); s.v.set(0, 0.3, 0); s.target = targetFn; s.m.visible = true;
    return { drop() { s.target = null; s.life = s.t + 2.5; s.v.set(0.2, -0.05, 0.1); } };
  }

  const _cam = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  let clock = 0;

  const props = {
    at, mill, hat, family, dandelions, ladybug, hatTree, sailsPivot, puff, releaseSeeds, seedTo, BOUNDS, openSpot,
    /** Spin the sails up (strength 0..1). */
    spinSails(k) { sailBoost = Math.max(sailBoost, k); },
    update(dt, camera) {
      clock += dt;
      camera.getWorldPosition(_cam);
      camera.getWorldQuaternion(_q);
      scenery.update(dt);
      // sails
      sailBoost = Math.max(0, sailBoost - dt * 0.12);
      sailSpeed = 0.25 + sailBoost * 9;
      sailSpin += sailSpeed * dt;
      sailsPivot.rotation.z = -sailSpin;
      mill.update(dt, camera);
      // dandelions sway, harder after a puff
      for (const d of dandelions) {
        d.wobble = Math.max(0, d.wobble - dt * 0.8);
        d.actor.bob.rotation.z = Math.sin(clock * (1.6 + d.wobble * 9)) * (0.03 + d.wobble * 0.25);
        d.actor.update(dt, camera);
      }
      ladybug.bob.position.y = Math.max(0, Math.sin(clock * 0.9)) * 0.05;
      ladybug.update(dt, camera);
      hat.update(dt, camera);
      family.bob.position.y = Math.sin(clock * 1.2) * 0.08;
      family.update(dt, camera);
      // swirls: drift, grow, curl, fade; always face the camera
      for (const s of swirls) {
        if (s.t >= s.life) { s.m.visible = false; continue; }
        s.t += dt;
        if (s.t < 0) continue;
        const u = s.t / s.life;
        s.m.visible = true;
        s.m.position.copy(s.from).addScaledVector(s.vel, s.t * (1 - u * 0.4));
        s.m.position.y += Math.sin(u * Math.PI * 2) * 0.05;
        s.m.quaternion.copy(_q);
        s.m.rotateZ(s.spin * u);
        const k = s.size * (0.5 + u);
        s.m.scale.set(k * s.dir, k, 1);
        s.m.material.opacity = Math.min(1, u * 6) * (1 - u) * 1.2;
      }
      // seeds
      for (const s of seeds) {
        if (s.t >= s.life) { s.m.visible = false; continue; }
        s.t += dt;
        if (s.target) {
          const t = s.target();
          s.p.lerp(t, 1 - Math.exp(-dt * 1.4));
        } else {
          s.v.y += (0.06 - s.v.y) * dt * 0.8; // drag toward a slow rise
          s.v.x *= 1 - dt * 0.3; s.v.z *= 1 - dt * 0.3;
          s.p.addScaledVector(s.v, dt);
        }
        s.m.position.copy(s.p);
        s.m.position.x += Math.sin(clock * 2 + s.life) * 0.01;
        s.m.quaternion.copy(_q);
        s.m.rotateZ(Math.sin(clock * 1.7 + s.life * 3) * 0.4);
        s.m.material.opacity = 1;
        const fade = s.life - s.t;
        s.m.visible = fade > 0;
        s.m.scale.setScalar(Math.min(1, fade * 2));
      }
    },
  };
  return props;
}

// a curly white paper wind stroke (two strands), drawn once
function drawSwirl() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const strand = (y, amp, curl, w) => {
    g.beginPath();
    g.moveTo(8, y);
    g.bezierCurveTo(70, y - amp, 120, y + amp, 175, y);
    // the curl at the tip
    const cx = 175 + curl; const cy = y - curl;
    g.arc(cx, cy, curl * 1.4, Math.PI * 0.75, Math.PI * 2.6);
    g.lineWidth = w + 5; g.strokeStyle = 'rgba(120,150,190,0.45)'; g.lineCap = 'round'; g.stroke();
    g.lineWidth = w; g.strokeStyle = '#ffffff'; g.stroke();
  };
  strand(70, 26, 16, 7);
  strand(98, 14, 9, 5);
  return c;
}

// a dandelion seed: a fluffy white umbrella on a thin stalk
function drawSeed() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 88;
  const g = c.getContext('2d');
  g.strokeStyle = '#d9d2c0'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(32, 40); g.lineTo(32, 80); g.stroke();
  g.fillStyle = '#b39b6a'; g.beginPath(); g.ellipse(32, 80, 3, 6, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 1.6;
  for (let i = 0; i < 14; i++) {
    const a = Math.PI + (i / 13) * Math.PI;
    g.beginPath(); g.moveTo(32, 40); g.lineTo(32 + Math.cos(a) * 28, 40 + Math.sin(a) * 30); g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath(); g.arc(32, 22, 20, Math.PI, 0); g.fill();
  return c;
}

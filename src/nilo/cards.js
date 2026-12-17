// Cloud Valley character cards: thick die-cut stickers of the book art (public/nilo/*.webp + cards.json, built by
// tools/nilo/build_cards.py). A card is the art's outline extruded to card thickness: printed front and back, a pale
// paper core on the cut edge, a real cast shadow. Origin = bottom centre of the art, card in the XY plane, facing +Z.
import * as THREE from 'three';

const BASE = import.meta.env.BASE_URL + 'nilo/';
const THICK = 0.014;

export async function loadCards(renderer) {
  const meta = await (await fetch(BASE + 'cards.json')).json();
  const loader = new THREE.TextureLoader();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const edge = new THREE.MeshLambertMaterial({ color: '#f7f2e8' });
  const cache = {};

  await Promise.all(Object.entries(meta).map(([name, m]) => new Promise((resolve) => {
    loader.load(BASE + m.file, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = aniso;
      const H = m.height;
      const W = H * m.aspect;
      const shape = new THREE.Shape(m.outline.map(([u, v]) => new THREE.Vector2((u - 0.5) * W, v * H)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: THICK, bevelEnabled: false, curveSegments: 1 });
      geo.translate(0, 0, -THICK / 2);
      // caps sample the art by position (front: as printed; back: the same print seen from behind = mirrored)
      const pos = geo.getAttribute('position');
      const uv = geo.getAttribute('uv');
      for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / W + 0.5, pos.getY(i) / H);
      uv.needsUpdate = true;
      geo.computeVertexNormals();
      // a little self-light (emissive = the print) so the cast stays readable at night; valley.js scales it
      const face = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.FrontSide, emissiveMap: tex, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0 });
      cache[name] = { name, geo, mats: [face, edge], height: H, width: W, facing: m.facing };
      resolve();
    }, undefined, () => { console.warn('[nilo] card failed', name); resolve(); });
  })));

  /** A new mesh of card `name` (shared geometry + materials). */
  function mesh(name) {
    const c = cache[name];
    if (!c) throw new Error('[nilo] no card ' + name);
    const m = new THREE.Mesh(c.geo, c.mats);
    m.name = 'card:' + name;
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.card = c;
    return m;
  }
  /** Self-light of every card print (0 by day, ~0.5 at night). */
  function glow(k) { for (const c of Object.values(cache)) c.mats[0].emissiveIntensity = k; }
  return { meta: cache, mesh, glow, has: (n) => !!cache[n] };
}

/**
 * A paper actor: one card per pose, swapped instantly (like a puppet show), always turned to the camera, flipped like
 * a paper standee when it changes direction. Poses are card names; `facing` in cards.json says where each art looks.
 *   actor.group        position it in the world
 *   actor.pose(name)   show that pose        actor.look(+1 | -1)   look right / left (screen space)
 *   actor.update(dt, camera)
 */
export function createActor(cards, poses, { name = 'actor', shadow = true } = {}) {
  const group = new THREE.Group();
  group.name = name;
  const turn = new THREE.Group(); // faces the camera
  const flip = new THREE.Group(); // paper flip (turns round about Y)
  const bob = new THREE.Group(); // hop, sway, squash
  group.add(turn); turn.add(flip); flip.add(bob);
  const meshes = {};
  for (const p of poses) {
    const m = cards.mesh(p);
    m.castShadow = shadow;
    m.visible = false;
    bob.add(m);
    meshes[p] = m;
  }
  let current = null;
  let want = 1; // +1 = look right on screen
  let flipNow = 0; // flip angle (0 = as printed, PI = turned round)
  const _v = new THREE.Vector3();

  const actor = {
    group, bob, flip, meshes,
    get poseName() { return current; },
    get looking() { return want; },
    pose(p) {
      if (p === current || !meshes[p]) return actor;
      if (current) meshes[current].visible = false;
      meshes[p].visible = true;
      current = p;
      return actor;
    },
    look(dir) { if (dir) want = dir > 0 ? 1 : -1; return actor; },
    /** Height of the current pose card (world units). */
    get height() { return current ? meshes[current].userData.card.height : 0.5; },
    update(dt, camera) {
      // turn to the camera around Y
      camera.getWorldPosition(_v);
      turn.rotation.y = Math.atan2(_v.x - group.position.x, _v.z - group.position.z);
      // a 'front' pose never flips; a 'left' art is mirrored when it should look right
      const card = current && meshes[current].userData.card;
      let target = want;
      if (card && card.facing === 'front') target = 1;
      else if (card && card.facing === 'left') target = -want;
      // the standee turns round (the back of the card carries the same print, mirrored)
      const goal = target > 0 ? 0 : Math.PI;
      flipNow += (goal - flipNow) * (1 - Math.exp(-dt * 12));
      if (Math.abs(goal - flipNow) < 1e-3) flipNow = goal;
      flip.rotation.y = flipNow;
    },
  };
  return actor;
}

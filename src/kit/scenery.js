// Scenery helpers every book's props are built with, on top of the endless page:
//  * openSpot: landmarks snap to the nearest open cell of the generated page, so a layout survives engine changes,
//  * the world's bounds (an invisible fence) and solid props (round blockers),
//  * pop-up cards: anything stood up with stand() / popup() rises like the tiles do when the hero comes near.
import * as THREE from 'three';
import { TILE_SIZE } from '../core/config.js';

/**
 * bounds = { x0, x1, z0, z1 } playable area (world units); open = tile ids a landmark may stand on.
 * Returns { openSpot, block, popup, stand, rim, update(dt) }.
 */
export function createScenery({ scene, cards, world, wfc, traveller, bounds, open = ['meadow', 'meadow_flowers'] }) {
  const OPEN = new Set(open);
  const taken = [];
  /** The nearest open cell to (x, z), at least `min` cells from every spot handed out before. */
  function openSpot([x, z], min = 2) {
    const cx0 = Math.round(x / TILE_SIZE); const cz0 = Math.round(z / TILE_SIZE);
    for (let r = 0; r < 8; r++) {
      let best = null; let bd = 1e9;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const cx = cx0 + dx; const cz = cz0 + dz;
        const cell = wfc.get(cx, cz);
        if (!OPEN.has(cell.tileId)) continue;
        if (taken.some(([tx, tz]) => Math.abs(tx - cx) < min && Math.abs(tz - cz) < min)) continue;
        const d = (cx * TILE_SIZE - x) ** 2 + (cz * TILE_SIZE - z) ** 2;
        if (d < bd) { bd = d; best = [cx, cz]; }
      }
      if (best) { taken.push(best); return new THREE.Vector3(best[0] * TILE_SIZE, 0, best[1] * TILE_SIZE); }
    }
    return new THREE.Vector3(x, 0, z);
  }

  // ---- collision: an invisible fence round the world + a few solid props ------------------------------------
  const blockers = [];
  const baseClearance = world.clearance;
  function clearance(x, z) {
    let c = baseClearance(x, z);
    const edge = Math.min(x - bounds.x0, bounds.x1 - x, z - bounds.z0, bounds.z1 - z);
    if (edge < c) c = edge;
    for (const b of blockers) {
      const d = Math.hypot(x - b.x, z - b.z) - b.r;
      if (d < c) c = d;
    }
    return c;
  }
  world.clearance = clearance;
  world.isWalkable = (x, z) => clearance(x, z) > 0;

  // ---- pop-up scenery ---------------------------------------------------------------------------------------
  const pops = [];
  /** Make `obj` rise (hinged at its base) when the hero is within `radius`. */
  function popup(obj, { radius = 11, delay = 0 } = {}) {
    obj.userData.pop = { u: 0, v: 0, radius, delay, t: 0 };
    pops.push(obj);
    return obj;
  }
  const rim = new THREE.Group();
  rim.name = 'valley-rim';
  scene.add(rim);
  /** Stand a card up at (x, z) as pop-up scenery. */
  function stand(name, x, z, { scale = 1, rotY = 0, radius } = {}) {
    const holder = new THREE.Group(); // hinge at the base
    const m = cards.mesh(name);
    m.scale.setScalar(scale);
    holder.add(m);
    holder.position.set(x, 0, z);
    holder.rotation.y = rotY;
    rim.add(holder);
    return popup(holder, { radius });
  }

  return {
    openSpot, popup, stand, rim,
    /** A solid round prop the hero walks round. */
    block(x, z, r) { blockers.push({ x, z, r }); },
    update(dt) {
      const p = traveller.position;
      for (const o of pops) {
        const s = o.userData.pop;
        const d = Math.hypot(o.position.x - p.x, o.position.z - p.z);
        const want = d < s.radius ? 1 : 0;
        if (want && s.u === 0 && s.t < s.delay) { s.t += dt; continue; }
        // a damped spring with a small overshoot, like the tiles
        const a = (want - s.u) * 60 - s.v * 9;
        s.v += a * dt; s.u += s.v * dt;
        if (want === 0 && s.u < 0.001) { s.u = 0; s.v = 0; s.t = 0; }
        o.rotation.x = -(1 - s.u) * Math.PI * 0.5;
        o.visible = s.u > 0.002;
      }
    },
  };
}

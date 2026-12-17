// Free play: ten little cloud stickers hidden round Cloud Valley. Walk into one to collect it; all ten open a page
// with a link to the book. Found ones are remembered (settings.js progress).
import * as THREE from 'three';
import { createActor } from './cards.js';
import { progress, saveProgress } from './settings.js';

// rough places (world x, z); each snaps to the nearest open meadow cell
const PLACES = [[-10, 7], [-9, -3], [-7, -10], [-2, 7.5], [1, -6], [6, 7.5], [10, 2], [9.5, -6], [-5, 1.5], [3, -9]];
export const STICKER_TOTAL = PLACES.length;

export function createStickers({ scene, cards, props, valley, ui, sfx }) {
  const list = PLACES.map(([x, z], i) => {
    const pos = props.openSpot([x, z], 1).add(new THREE.Vector3(0.3, 0, 0.25));
    const a = createActor(cards, ['cloud_smile', 'cloud_happy'], { name: 'sticker-' + i }).pose(i % 2 ? 'cloud_happy' : 'cloud_smile');
    a.group.scale.setScalar(0.3); // smaller than Little Cloud herself
    a.group.position.copy(pos);
    a.group.visible = false;
    scene.add(a.group);
    return { i, a, pos, found: progress.stickers.includes(i), t: Math.random() * 6, gone: 0 };
  });
  let on = false;
  let celebrating = false;
  const count = () => list.filter((s) => s.found).length;

  const api = {
    get found() { return count(); },
    /** Where the stickers still to find are (tests). */
    get left() { return list.filter((s) => !s.found).map((s) => s.pos); },
    /** Show the stickers that are still to find (free play). */
    show(v) {
      on = v;
      for (const s of list) s.a.group.visible = v && !s.found;
      ui.stickers(v ? count() : null, STICKER_TOTAL);
    },
    update(dt, cam) {
      if (!on) return;
      const p = valley.position;
      for (const s of list) {
        if (s.found && s.gone <= 0) continue;
        s.t += dt;
        const g = s.a.group;
        if (s.found) {
          // collected: a little hop up and away
          s.gone -= dt;
          g.position.y += dt * 2.2;
          g.scale.setScalar(0.3 * Math.max(0.01, s.gone / 0.6));
          if (s.gone <= 0) g.visible = false;
        } else {
          g.position.y = 0.32 + Math.sin(s.t * 2.1) * 0.06;
          s.a.bob.rotation.z = Math.sin(s.t * 1.3) * 0.12;
          if (!valley.busy && Math.hypot(p.x - s.pos.x, p.z - s.pos.z) < 0.75) collect(s);
        }
        s.a.update(dt, cam);
      }
    },
  };

  function collect(s) {
    s.found = true; s.gone = 0.6;
    saveProgress({ stickers: list.filter((q) => q.found).map((q) => q.i) });
    sfx.pop(); sfx.chime();
    const n = count();
    ui.stickers(n, STICKER_TOTAL);
    ui.toast(n < STICKER_TOTAL ? `You found a little cloud! ☁️ ${n} / ${STICKER_TOTAL}` : 'All ten little clouds! 🎉', 2600);
    if (n === STICKER_TOTAL && !celebrating) {
      celebrating = true;
      sfx.fanfare();
      valley.busy = true;
      valley.wait(1.2).then(() => ui.page({
        title: 'You found them all!',
        text: 'Ten little clouds are home again. Nilo and Little Cloud say thank you!',
        art: [{ card: 'nilo_happy' }, { card: 'family', small: true }],
        buttons: [{ label: 'Keep exploring', value: 'free' }],
        link: true,
      })).then(() => { valley.busy = false; });
    }
  }
  return api;
}

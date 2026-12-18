// Free play: little stickers hidden round the world (the book's manifest says which cards, where, and the words).
// Walk into one to collect it; all of them open a page with a link to the book. Found ones are remembered
// (settings.js progress). A book without `stickers` has none.
import * as THREE from 'three';
import { createActor } from './cards.js';
import { progress, saveProgress } from './settings.js';

import { book } from './book.js';

export function createStickers({ scene, cards, props, stage, ui, sfx }) {
  const S = book.stickers || { places: [], cards: [], scale: 0.3 };
  const PLACES = S.places; // rough places (world x, z); each snaps to the nearest open cell
  const STICKER_TOTAL = PLACES.length;
  const SCALE = S.scale || 0.3;
  const list = PLACES.map(([x, z], i) => {
    const pos = props.openSpot([x, z], 1).add(new THREE.Vector3(0.3, 0, 0.25));
    const a = createActor(cards, S.cards, { name: 'sticker-' + i }).pose(S.cards[i % S.cards.length]);
    a.group.scale.setScalar(SCALE); // smaller than the cast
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
    total: STICKER_TOTAL,
    /** Where the stickers still to find are (tests). */
    get left() { return list.filter((s) => !s.found).map((s) => s.pos); },
    /** Show the stickers that are still to find (free play). */
    show(v) {
      on = v && STICKER_TOTAL > 0;
      if (!STICKER_TOTAL) return;
      for (const s of list) s.a.group.visible = v && !s.found;
      ui.stickers(v ? count() : null, STICKER_TOTAL);
    },
    update(dt, cam) {
      if (!on) return;
      const p = stage.position;
      for (const s of list) {
        if (s.found && s.gone <= 0) continue;
        s.t += dt;
        const g = s.a.group;
        if (s.found) {
          // collected: a little hop up and away
          s.gone -= dt;
          g.position.y += dt * 2.2;
          g.scale.setScalar(SCALE * Math.max(0.01, s.gone / 0.6));
          if (s.gone <= 0) g.visible = false;
        } else {
          g.position.y = 0.32 + Math.sin(s.t * 2.1) * 0.06;
          s.a.bob.rotation.z = Math.sin(s.t * 1.3) * 0.12;
          if (!stage.busy && Math.hypot(p.x - s.pos.x, p.z - s.pos.z) < 0.75) collect(s);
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
    ui.toast(n < STICKER_TOTAL ? `${S.found} ${n} / ${STICKER_TOTAL}` : S.all, 2600);
    if (n === STICKER_TOTAL && !celebrating) {
      celebrating = true;
      sfx.fanfare();
      stage.busy = true;
      stage.wait(1.2).then(() => ui.page({
        title: 'You found them all!',
        text: S.thanks,
        art: S.art,
        buttons: [{ label: 'Keep exploring', value: 'free' }],
        link: true,
      })).then(() => { stage.busy = false; });
    }
  }
  return api;
}

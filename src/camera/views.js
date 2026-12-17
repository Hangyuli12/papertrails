// Camera views cycled with V. Each view is a set of overrides for the follow camera (follow.setPose); the change
// is eased over ~0.9 s so the lens glides instead of cutting.
import { CONFIG } from '../core/config.js';
import { state } from '../core/state.js';

export const VIEWS = [
  { name: 'journey', cam: {} }, // the default gameplay framing
  { name: 'close', cam: { distance: 6.4, pitchDeg: 30, fov: 30, screenUp: 0.35, yawDeg: 0 } }, // beside the traveller
  { name: 'wide', cam: { distance: 14.5, pitchDeg: 47, fov: 27, screenUp: 1.0, yawDeg: 0, reach: 0.9 } }, // the whole spread
  { name: 'low', cam: { distance: 7.6, pitchDeg: 25, fov: 32, screenUp: 0.5, yawDeg: -24, reach: 0.4 } }, // low side-on diorama shot
  { name: 'postcard', cam: { distance: 9.6, pitchDeg: 30, fov: 30, screenUp: 0.55, yawDeg: 26, reach: 0.5 } }, // three-quarter from the other side
];
// reach = extra reveal radius in tiles (world.js reads state.viewReach): a far view sees past the ring of risen tiles
const KEYS = ['distance', 'pitchDeg', 'yawDeg', 'fov', 'screenUp', 'screenRight', 'reach', 'targetHeight'];

const ZOOM_MIN = 0.62;
const ZOOM_MAX = 1.75;

export function createViews({ follow }) {
  const C = CONFIG.camera;
  const base = {};
  for (const k of KEYS) base[k] = C[k] ?? 0;
  const cur = { ...base };
  const from = { ...base };
  const to = { ...base };
  let index = 0;
  let t = 1;
  const DUR = 0.9;

  function go(i) {
    index = ((i % VIEWS.length) + VIEWS.length) % VIEWS.length;
    for (const k of KEYS) { from[k] = cur[k]; to[k] = VIEWS[index].cam[k] ?? base[k]; }
    t = 0;
  }
  // Cloud Valley: a player zoom (buttons / wheel / pinch) and a framing offset (dialogue) on top of the active view.
  let zoomGoal = 1; let zoom = 1; let zoomLocked = false;
  const frameGoal = { r: 0, u: 0 }; const frame = { r: 0, u: 0 };
  let posed = false;
  const out = {};
  return {
    get index() { return index; },
    get name() { return VIEWS[index].name; },
    next() { go(index + 1); return VIEWS[index].name; },
    set(i, snap = false) { go(i); if (snap) { t = 0.9999; } },
    /** Player zoom: < 1 closer, > 1 further out. */
    get zoom() { return zoomGoal; },
    setZoom(z) { zoomGoal = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z)); return zoomGoal; },
    zoomBy(f) { return this.setZoom(zoomGoal * f); },
    /** While locked (scripted shots) the player zoom eases back to 1. */
    lockZoom(on) { zoomLocked = !!on; },
    /** Slide the look target by (right, up) ground units (to keep two characters in frame). */
    frame(r = 0, u = 0) { frameGoal.r = r; frameGoal.u = u; },
    update(dt) {
      if (t < 1) {
        t = Math.min(1, t + dt / DUR);
        const e = t * t * (3 - 2 * t);
        for (const k of KEYS) cur[k] = from[k] + (to[k] - from[k]) * e;
        state.viewReach = cur.reach || 0;
      }
      const a = 1 - Math.exp(-dt * 5);
      zoom += ((zoomLocked ? 1 : zoomGoal) - zoom) * a;
      const b = 1 - Math.exp(-dt * 2.2);
      frame.r += (frameGoal.r - frame.r) * b; frame.u += (frameGoal.u - frame.u) * b;
      if (Math.abs(zoom - 1) < 1e-3 && (zoomLocked || zoomGoal === 1)) zoom = 1;
      if (Math.abs(frame.r) < 1e-3 && frameGoal.r === 0) frame.r = 0;
      if (Math.abs(frame.u) < 1e-3 && frameGoal.u === 0) frame.u = 0;
      const plain = t >= 1 && index === 0 && zoom === 1 && frame.r === 0 && frame.u === 0;
      if (plain) { if (posed) { follow.setPose(null); state.viewReach = 0; posed = false; } return; }
      for (const k of KEYS) out[k] = cur[k];
      out.distance = cur.distance * zoom;
      out.pitchDeg = Math.min(58, cur.pitchDeg + (zoom - 1) * 16);
      out.reach = (cur.reach || 0) + Math.max(0, zoom - 1) * 1.4;
      out.screenRight = (cur.screenRight || 0) + frame.r;
      out.screenUp = (cur.screenUp || 0) * zoom + frame.u;
      state.viewReach = out.reach;
      follow.setPose(out);
      posed = true;
    },
  };
}

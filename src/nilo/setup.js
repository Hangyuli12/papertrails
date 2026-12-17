// Nilo and the Lost Cloud - Cloud Valley mode. Imported FIRST by main.js: it re-tunes the shared CONFIG before any
// engine module bakes its tables (biome grade, page tints), so the engine itself stays untouched.
import { CONFIG, QUALITY } from '../core/config.js';
import { settings } from './settings.js';
import { forceBiome } from '../core/biomes.js';

// One spring biome everywhere (pink blossom trees, gardens, ponds) - the closest of the five to Cloud Valley.
forceBiome('blossom');

// A pastoral valley: no towns, no churches; the baker's windmill is our own landmark card.
const W = CONFIG.wfc.weights;
Object.assign(W, {
  house: 0.05, village: 0.02, village_b: 0.02, village_green: 0.05, church: 0, manor: 0, market_square: 0, barn_farm: 0,
  windmill: 0, blossom_gazebo: 0.15, lantern_post: 0.25,
  meadow: 3.2, meadow_flowers: 2.4, blossom_garden: 1.0, grove: 0.7, hills: 0.9, forest: 0.35, blossom_orchard: 0.3, rocks: 0.6, pond: 0.8,
});
// fewer rivers: the valley is one meadow with a stream, not a delta
CONFIG.wfc.riverSpacing = 7;
CONFIG.wfc.brookChance = 0.15;
CONFIG.wfc.startHamlet = 0.05;

// ---- the Cloud Valley look: clear morning light, sky-blue haze, juicy greens (the felt book, not autumn gold) ----
import { GRADE, SUNSET } from '../render/biomegrade.js';
GRADE.blossom.day = {
  lights: {
    key: { color: '#fff4e2', intensity: 3.0, elevationDeg: 62 },
    fill: { color: '#b9d3f2', intensity: 1.2 },
    hemi: { sky: '#eaf4ff', ground: '#9cc070', intensity: 0.62 },
    gobo: { key: 0.12, tint: 0.04 },
    shadow: { lightSize: 0.3, leak: '#4f6f9c' },
    fade: { color: '#a9c8e8', colorRight: '#9dbce0', start: 6.5, end: 13.5, amount: 0.66 },
    background: '#9fc0e2',
  },
  post: {
    exposure: 0.84, contrast: 1.06, saturation: 1.14, tint: [0.98, 1.0, 1.04], shadowTint: '#18284a', aoTint: '#2e4a3c',
    greenDesat: 0.0, vignette: 0.08, edgeRimColor: '#ffffff',
  },
};
const T = CONFIG.world.biomeTint.blossom;
T.ground = { hue: 18, sat: 1.35, tint: '#7fc25a', amount: 0.42, gain: 1.6, lift: 0.6, keepWater: 0.9 };
T.prop = { hue: 0, sat: 1.06, tint: '#ffffff', amount: 0.0, gain: 1.0, lift: 0.35, keepWater: 0.9 };

// ---- framing: a little closer than the endless-walk toy, the cast must read on a phone ----
Object.assign(CONFIG.camera, { distance: 8.4, pitchDeg: 38, screenUp: 0.45 });

// a camera view for the flight over the ridge (index 5; views.set(5))
import { VIEWS } from '../camera/views.js';
VIEWS.push({ name: 'flight', cam: { distance: 7.2, pitchDeg: 22, fov: 34, screenUp: 0.25, targetHeight: 2.0, yawDeg: 0, reach: 0.4 } });

// the evening of the story: low golden-pink sun, lilac shadows, peach haze (render/biomegrade.js blends it in)
Object.assign(SUNSET, {
  lights: {
    key: { color: '#ffb48a', intensity: 2.6, elevationDeg: 26 },
    fill: { color: '#b49ad8', intensity: 1.0 },
    hemi: { sky: '#ffd2c0', ground: '#a07890', intensity: 0.55 },
    shadow: { leak: '#7a4c7c' },
    fade: { color: '#f0a890', colorRight: '#d898a8', amount: 0.5 },
    background: '#e8a0a0',
  },
  post: { exposure: 0.86, saturation: 1.1, tint: [1.08, 0.95, 0.95], shadowTint: '#3a1838', aoTint: '#4a2840' },
});

// Picture quality. The menu can pick one for good (Smooth = low, Standard = med, Beautiful = high); on Auto, phones
// get the light 'low' stack (no bloom / AO / MSAA, small shadow map) with fewer shadow and blur samples, lighter texture filtering, shadows drawn every other frame and a 1.25 pixel ratio
// instead of the engine's low, tablets and small laptops 'med', everything else 'high'. If the frame rate cannot hold 60, valley.js settles
// on a steady 30 (smoother to the eye than a rate that wavers in between) and only then lowers the pixel ratio.
const coarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
const small = typeof screen !== 'undefined' ? Math.min(screen.width, screen.height) : 2000;
if (coarse) Object.assign(QUALITY.low, { maxDpr: 1.25, shadowTaps: [3, 4], dofTaps: 8, artAnisotropy: 2, shadowEvery: 2 });
if (settings.quality !== 'auto' && QUALITY[settings.quality]) CONFIG.DEFAULT_QUALITY = settings.quality;
else if (coarse && small < 600) CONFIG.DEFAULT_QUALITY = 'low';
else if (coarse || (typeof screen !== 'undefined' && Math.max(screen.width, screen.height) < 1100)) CONFIG.DEFAULT_QUALITY = 'med';

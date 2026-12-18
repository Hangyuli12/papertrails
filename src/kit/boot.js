// Imported FIRST by main.js: the open book re-tunes the shared CONFIG before any engine module bakes its tables
// (biome grade, page tints), so the engine itself stays untouched. Also picks the picture quality.
import { CONFIG, QUALITY } from '../core/config.js';
import { settings } from './settings.js';
import { BOOKS } from '../books/index.js';
import { BOOK_ID } from './book.js';

if (BOOK_ID) BOOKS[BOOK_ID].world();

// Picture quality. The menu can pick one for good (Smooth = low, Standard = med, Beautiful = high); on Auto, phones
// get the light 'low' stack (no bloom / AO / MSAA, small shadow map) with fewer shadow and blur samples, lighter
// texture filtering, shadows drawn every other frame and a 1.25 pixel ratio instead of the engine's low, tablets and
// small laptops 'med', everything else 'high'. If the frame rate cannot hold 60, stage.js settles on a steady 30
// (smoother to the eye than a rate that wavers in between) and only then lowers the pixel ratio.
const coarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
const small = typeof screen !== 'undefined' ? Math.min(screen.width, screen.height) : 2000;
if (coarse) Object.assign(QUALITY.low, { maxDpr: 1.25, shadowTaps: [3, 4], dofTaps: 8, artAnisotropy: 2, shadowEvery: 2 });
if (settings.quality !== 'auto' && QUALITY[settings.quality]) CONFIG.DEFAULT_QUALITY = settings.quality;
else if (coarse && small < 600) CONFIG.DEFAULT_QUALITY = 'low';
else if (coarse || (typeof screen !== 'undefined' && Math.max(screen.width, screen.height) < 1100)) CONFIG.DEFAULT_QUALITY = 'med';

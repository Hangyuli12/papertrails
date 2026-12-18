# Nilo and the Lost Cloud · Cloud Valley

A playable pop-up story for [Talepine](https://talepine.com): walk Nilo the little dragon through Cloud Valley,
puff the baker's windmill, help Little Cloud find her family, learn the littlest puff of all, and stay for the sunset.
After the story the valley stays open to explore.

Built on **[Papertrails](https://github.com/xikhar/papertrails)** by Shikhar (MIT, see `LICENSE`): the endless pop-up book,
the paper tiles, the light and the camera are his engine. This fork adds the Cloud Valley mode on top.

## Play

```
npm ci
npm run dev      # http://127.0.0.1:5273
npm run build    # static site in dist/
```

Controls: tap / click the ground to walk (or WASD / arrow keys). **Puff** button (or Space): tap for a little puff,
hold for a big one. Zoom with + / − (buttons or keys), the mouse wheel or a pinch. ⚙️ or Esc opens the menu (pauses):
music / sounds / voices volume, show the words, turn the page by itself, picture quality, chapters, start over.
N = day / night (free play), V = camera view, M = sound on / off. Progress, settings and the cloud stickers found are
kept in localStorage.

Voices: `public/books/cloud/voice/*.mp3` (Qwen3-TTS takes from the Cloud Valley film plus three made for the game,
source files in `tools/books/cloud/voice-in/`); the story finds a take by the line's text (`src/books/cloud/lines.js`).
Music: two loops made by `tools/books/cloud/make_music.py` (numpy + scipy + ffmpeg).

URL options: `?book=<id>` picks the story, `?chapter=1..5` start at a chapter, `?autotalk=1` dialogue turns by
itself, `?quality=low|med|high`, `?autoplay=1` skips the title page, `?debug=1` exposes `window.__pt` for scripted
stepping, `?stats=1` shows the frame rate and a test that times the picture part by part.

## How it is put together

The engine is shared, the stories sit on top of it, and a story is data plus a short script.
**To add a story, read [`src/books/README.md`](src/books/README.md).**

| Where | What |
| --- | --- |
| `src/kit/` | Everything the stories share: `boot.js` (first import of `main.js`: the open book re-tunes the engine, picture quality), `stage.js` (the hero rides the engine's traveller, the buddy follows, the action button, zoom, menu, frame-rate pacing), `runner.js` (title page, chapters, saving, end page, free play, and the story toolbox), `cards.js` (thick die-cut cards and the paper actor), `scenery.js` (open spots, bounds, pop-up cards), `ui.js`, `menu.js`, `settings.js`, `voice.js`, `score.js`, `sfx.js`, `stickers.js`, `shelf.js` (pick a story), `stats.js` |
| `src/books/index.js` | The shelf: the list of stories |
| `src/books/cloud/` | Nilo and the Lost Cloud: `world.js` (one spring biome, a pastoral tile mix, the felt-book light, a sunset grade, camera framing), `index.js` (cast, the Puff, stickers), `lines.js`, `props.js` (the ridge and rim, the baker's windmill, dandelions, ladybug, hat, wind swirls, seeds), `story.js` (five chapters and free play) |
| `public/books/cloud/` | Cover, cards, voices, music |
| `tools/books/` | `build.sh <book>` (cards + voices in one go), `build_cards.py`, `build_voice.py`, `slim_assets.py`, `recolor_atlas.py` (autumn atlas to spring greens); `cloud/` holds that book's cut-outs, card list, recorded takes and `make_music.py` |
| `tests/play-story.mjs` | A robot plays a whole story to "The End" |

Engine edits are small: `src/core/biomes.js` (force one biome), `src/render/biomegrade.js` (optional sunset blend),
`src/camera/views.js` (views may set `targetHeight`, zoom, framing), `src/core/loop.js` (stride), `src/assets/loader.js`
(lighter files), `src/main.js` (wiring).

Story text: *Nilo and the Lost Cloud* © Talepine. Character art from the Talepine book.

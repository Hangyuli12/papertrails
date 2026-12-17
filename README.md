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
hold for a big one. N = day / night, V = camera view, M = music.

URL options: `?chapter=1..5` start at a chapter, `?autotalk=1` dialogue turns by itself, `?quality=low|med|high`,
`?debug=1` exposes `window.__pt` for scripted stepping.

## What the Cloud Valley mode changes

| Where | What |
| --- | --- |
| `src/nilo/setup.js` | First import of `main.js`: one spring biome everywhere, a pastoral tile mix, the felt-book light grade, a sunset grade, camera framing |
| `src/nilo/cards.js` | Thick die-cut character cards (book art extruded to card thickness) and the paper "actor" (pose swap, turn-round flip) |
| `src/nilo/props.js` | Valley bounds, the purple ridge and green rim, the baker's windmill, dandelions, ladybug, hat, wind swirls, seeds |
| `src/nilo/valley.js` | Composition root: Nilo rides the engine's traveller, Little Cloud follows, the Puff mechanic, goal marker |
| `src/nilo/story.js` | The five chapters (windmill, Little Cloud, dandelions, sunset, the hat) and free play |
| `src/nilo/ui.js`, `sfx.js` | Overlay UI (title, dialogue, goal, Puff button, end page) and synthesized sound effects |
| `tools/nilo/` | `build_cards.py` (cards from the book art in `tools/nilo/src`), `recolor_atlas.py` (autumn atlas to spring greens) |

Engine edits are small: `src/core/biomes.js` (force one biome), `src/render/biomegrade.js` (optional sunset blend),
`src/camera/views.js` (views may set `targetHeight`), `src/main.js` (wiring).

Story text: *Nilo and the Lost Cloud* © Talepine. Character art from the Talepine book.

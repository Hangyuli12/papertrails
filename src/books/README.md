# Adding a story

Every story is one folder here plus one folder of files. The kit (`src/kit/`) does everything the stories share:
the stage, the dialogue, the action button, voices, music, the menu, saving, stickers, the shelf.

```
src/books/<id>/world.js    the look of the world: tile mix, biome, light, camera. Runs before the engine loads.
src/books/<id>/index.js    the manifest: title, cast, the action, lines, music, stickers (see cloud/index.js)
src/books/<id>/lines.js    every spoken line: id -> text
src/books/<id>/props.js    the scenery and story props (built with kit/scenery.js: openSpot, stand, popup, block)
src/books/<id>/story.js    the chapters, skipTo(chapter), what free play looks like
public/books/<id>/         cover.webp, the cards + cards.json, voice/<line id>.mp3, music/<name>.mp3
tools/books/<id>/          cards.spec.json, src/ (cut-outs), voice-in/ (recorded takes)
```

Then list the book in `src/books/index.js`. With more than one book the address picks it (`?book=<id>`); with no
pick the shelf is shown.

## The manifest

| key | what |
|---|---|
| `title`, `titleHtml`, `subtitle`, `titleArt`, `endArt`, `readUrl` | the title page and the end page |
| `hero` | `{ id, name, idle, run, poses }`: card names; the hero rides the engine's traveller |
| `buddy` | `{ id, name, start, poses }` or `null`: floats along beside the hero |
| `speakers` | `{ id: { name, color } }`: who can speak; `say(v, id, text, card)` |
| `action` | the one big button: `label`, `card` (its picture), `loud` (lettering for a big one), `poses: { act, soft, charge, hold }`, `perform(stage, ev)` (the effect), `charge(stage)` |
| `lines`, `music` | `lines.js`; `{ day: seconds, night: seconds }` |
| `createProps`, `chapters`, `skipTo`, `free`, `onFreeAction` | from `props.js` and `story.js` |
| `stickers` | free play's hide-and-seek: `places`, `cards`, `scale` and the words; leave out for none |

## The action

One button, three ways to use it, the same in every story: a quick tap is a small one (`ev.strength` 0.2), press
and hold is a big one (`ev.big`), and the story can ask for a hold (`stage.actionMode = 'hold'`, `stage.holdNeed`
seconds) or a soft one (`'soft'`). What it *is* (a puff, a hug, a roar) is the book's `action`.

## Writing a chapter

A chapter is an async function of the stage, written with the toolbox in `kit/runner.js`:

```js
async function chapterOne(v) {
  await narrate(v, 'Once upon a time…');
  walkPhase(v, 'Walk to the <b>tree</b>', v.props.at.tree);   // goal banner + a star over the spot
  await v.until(() => v.near(v.props.at.tree, 2));
  talkPhase(v, v.props.at.tree);                              // no walking; keep the tree in the picture
  await say(v, 'owl', 'Hello!', 'owl_wave');
  v.actionEnabled = true; v.ui.action.show(true);
  const ev = await nextAction(v);                             // the next tap / hold of the button
}
```

Rules that keep small hands from getting stuck: every miss counts, and after three the story lets it pass.

## Files, voices, test

```
sh tools/books/build.sh <id>          cards + cover + voices (lists lines that have no take yet)
node tests/play-story.mjs <id>        a robot plays the whole story to "The End" (dev server running)
```

Useful addresses: `?book=<id>&chapter=N&autoplay=1` (start at a chapter, no title page), `&autotalk=1` (lines turn
by themselves), `&debug=1` (`window.__pt`), `&stats=1` (frame rate read-out and test), `&unlock=1` (shelf: open all).

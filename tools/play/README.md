# Play the harbor with no browser

One command answers "does Living Harbor still work?":

```
npm run check:all3
```

It prints pass or fail for the ten LANDING-ALL3 checks. Checks 1 to 4 run the tests, the types, the lint and the
build. Checks 5 to 9 play the real `DioramaEngine` and the real `useHarborSpine` in Node, with a clock that moves
by hand, so a week in the harbor takes seconds. Check 10 looks at git.

- `npm run play` runs only checks 5 to 9, in about ten seconds.
- `npm run play -- --pictures` also saves what the camera saw in `tools/play/pictures/` (not committed).

What it can't tell you: how the scene looks on a graphics card, and how the page around it is laid out. Open the
game for those.

## Write your own

```js
import { openGame } from './game.mjs';
const game = await openGame({ pictures: 'tools/play/pictures' });
game.engine.focusCamera('14-first', 'storefront');
await game.advance(4000);                     // four seconds pass
const shot = game.look('my-picture');         // saved as my-picture.png
shot.share(game.engine.stageVisualGroup);     // how much of the picture the sign fills, 0 to 1
game.spine.sleepUntilTomorrow();              // a day passes
```

`game.hud` is what the panels show, `game.spine` is what `App.tsx` gets from the hook, `game.sent` is everything the
game tried to send over the network (nothing leaves this machine).

Words on signs are painted when `@napi-rs/canvas` is on the machine (point `PLAY_CANVAS` at a folder that has it).
Without it signs are blank in the pictures and every check still runs.

## The files

| File | Does |
| --- | --- |
| `check-all3.mjs` | the ten checks |
| `game.mjs` | opens the game, moves time, takes pictures |
| `virtual.mjs` | a page without a browser: window, document, clock, saved storage |
| `build.mjs` | bundles the game, with three's renderer and React swapped for small stand-ins |
| `page.mjs` | builds the game so it runs from any folder, to try a version on a private page |
| `hooks.mjs` | runs a React hook with no page |
| `eye.mjs` | draws the scene in software and says what is in view |

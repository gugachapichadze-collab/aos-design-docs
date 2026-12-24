# Never eat the hat

A browser game about eating khinkali correctly while the broth tries to ruin your shirt. The knot is the *kudi* (ქუდი, "hat"). It stays on the plate.

## Art direction
An oil painting on black oilcloth that happens to be alive. One warm lamp, cold rim light, a blue *lurji supra* cloth. People are flat painted boards with real eyes; the khinkali is the only fully three-dimensional thing in the room, because it is the only thing anyone is looking at. Nobody at the table ever jokes. The table is right and you are holding a fork.

## Build and run
`npm install`, `node tools/build.mjs`, then open `dist/index.html`. Everything is in that one file: art, fonts, sound.

## Where things are
`src/data.js` tables, ranks, house rules, difficulty. `src/script.js` every spoken line. `src/game.js` the eating loop. `src/bosses.js`, `src/khinkali.js`, `src/rig.js` (people), `src/audio.js` (all synthesised), `src/scenery.js` (all painted in code).

## Checks
`CASE=<case> node tools/play.mjs $PWD/tools/check.mjs <outdir> <width> <height>` with `finish`, `drift`, `tonight`, `charms:0`, `charms:1`, `balance:.8`.
`node tools/env.mjs <storage|keys|touch|away> <outdir>` uses the real loop and real input.

Run `finish` and `drift` at 390 844 as well as 1280 720. Both have caught bugs that only one shape showed.

These checks cannot hear the sound or measure a real graphics card. Settings has a frame-rate readout for that.

# Handplant

A VR skateboarding game that runs in the browser: **https://tburke1234.github.io/handplant/**

You have a head, a body and two long arms, and no legs. Your hands stand on the
board. Reach one down to push the ground, stamp to jump, flick to flip, and land
80 tricks at a skatepark by the sea.

## Play

Open the link in Chrome or Safari, on a computer or phone, or in a VR headset's
own browser and press **Play in VR**.

| Move | In the headset | Keyboard | Phone |
| --- | --- | --- | --- |
| Push | Reach one hand down beside the board, sweep it back | Hold W | Left stick up |
| Turn | Lean, twist the board with both hands, or left stick | A and D | Left stick |
| Jump | Stamp both hands on the board, or yank it up | Hold Space, let go | Hold Jump, let go |
| Flip | In the air, hold a trigger and flick that hand any of 8 ways, or left stick | Arrow keys in the air | Swipe on Jump in the air |
| Grab | Squeeze the grip on the edge of the board | Hold E | Hold Grab |
| Let go of the board | Take your hands off in the air | Hold Q | Hold Let go |
| Handplant | Grab an edge in mid air | Hold F | Hold Plant |
| Backflip | | G | Flip |
| Manual | Both hands to the tail or nose | Up or down arrow | |
| Slide to a stop | Twist the board hard | S | Left stick down |
| Turn your view | Right stick | | |
| Restart / reset height | A or X / B or Y | R | Restart |

## How it is made

Plain files, no build step: serve the folder with any web server (`npm start`).

- `game/park.js` is the park as one distance function. The board, the hands and
  the camera all collide with it, and `game/world.js` draws the same numbers.
- `game/skater.js` is the ride, `game/tricks.js` the trick list, and
  `game/driver.js` turns keys and touches into arms.
- `game/scene.js` and `game/avatar.js` draw it. The park's light is ray-traced
  ahead of time by `tools/art` and stored in `assets`. Changing the shape of the
  park means baking it again: `sky.c`, then `bake.mjs`, then `pack.py`.

`npm test` checks the ride. `tools/test-xr.mjs` plays the VR mode on an emulated
Quest 3, and `tools/test-flat.mjs keys|touch` plays the screen version. Those two
need Playwright, the `iwer` package and a local server on port 8080.

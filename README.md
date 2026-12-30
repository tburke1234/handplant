# Handplant

A VR skateboarding game that runs in the browser: **https://tburke1234.github.io/handplant/**

You have a head, a body and two long arms, and no legs. Your hands stand on the
board. Reach one down to push the ground, hit the tail to jump, flick to flip,
and land 80 tricks at a skatepark by the sea. Get off the board and you can run
and climb with your hands.

## Games

| Game | What you do |
| --- | --- |
| Free skate | The whole park to yourself. Find every trick |
| Obby | Nine obstacles high over the beach, with checkpoints and a best time |
| Tag | Skate away from whoever is it. Least time as it wins |
| Battle | Pistols, bows and swords. Knock the others off their boards, first to 7 wins |
| Snowboard | Race three others down a mountain. First to the bottom wins. Backflips and frontflips turn all of you over, not just the board |
| Surf | Waves roll in, stand up, break and crash. Some are small, some are five metres tall, and big ones score more. Catch one and go with it straight to the beach, or turn along it and ride the wall until it shuts down, then swim or paddle out to the next. Turns, airs, rubber ducks and barrels score. Now and then the sea pulls back, rocks and an old shipwreck come out of the water, and a tsunami twice as tall rolls in for five times the points |
| Boogie board | You start on the sand with the board under your arm. Run at the wet sand (the longer you run, the faster), then jump: A in the headset or throw the board down with your arm, Space on a PC, Jump on a phone. The board lands flat in front of you, you land on it standing, and the faster you ran the further you skim. Or wade out, turn to the beach, and lie on it while the white water takes you in. The waves here are their own kind: little, close together, and they crash near the sand. Paddle further out to catch one before it breaks |
| Sandbox | Do anything, on the mountain or in the park: jumps, rails, speed pads, trampolines, riders, weapons, beach balls, moon gravity, super speed |
| Points race | Gates, tricks and places all score. Highest points wins |

Pick one in the menu. In the headset, click the left stick for the list, point at a
line and pull the trigger. The other riders are played by the computer.

In a battle, X swaps weapon in the headset, 1 to 3 or the mouse wheel on a computer,
and the buttons at the top on a phone. Three hits and you are off the board. In the
headset the weapons are really in your hands: one hand holds
it and the other stays on the board. Squeeze the other hand to swap. A swinging sword sends shots back.

Surfing in the headset, a wave only takes you if you paddle for it with both hands, and
standing still on it lets the foam catch up. Look up the wave and down it to stay ahead.

On the snowboard, jump, then push the left stick back (or press arrow down, or swipe
down on Jump) for a backflip, and up for a frontflip. Do it again in the air for a double.

In the sandbox, click the left stick in VR for the list of things. On a computer each
thing has a key, shown on the left. On a phone, tap Add things. What you build lands
ahead of you and is still there next time. Up to three riders come along; they are
peaceful until you hit one with a weapon. In VR you can catch, throw and bat the
beach balls with your hands. Restart (or a right stick click) takes you back up the hill.

## Play

Open the link in Chrome or Safari, on a computer or phone, or in a VR headset's
own browser and press **Play in VR**.

| Move | In the headset | Computer | Phone |
| --- | --- | --- | --- |
| Push | Swing an arm back, or hold the left stick up. Stick back brakes | Hold a mouse button, swing the mouse back | Left stick up |
| Turn | Look where you want to go | Look where you want to go, or A and D | Left stick |
| Jump | A, or pull both hands up fast | Space | Hold Jump, let go |
| Flip | In the air, flick a hand or the left stick | In the air, hold a mouse button and flick, or arrow keys | Swipe on Jump in the air |
| Grab the board, the ground or a wall | Only off the board: hold the back trigger, or squeeze the side button | E | Grab |
| Get off or on | Only a crash gets you off. Touch the board or press B to get on | B | Get off |
| Pistol | Point a hand, hold the trigger | Hold the right mouse button or X | Hold Shoot |
| Bow | Hold a trigger, pull that hand back, let go | Hold the right mouse button, let go | Hold Draw, let go |
| Sword | Swing it. The trigger leaps at somebody | Right mouse button | Swing |
| Turn your view | Right stick | Mouse | Drag |
| Restart | Click the right stick | R | Restart |

## How it is made

Plain files, no build step: serve the folder with any web server (`npm start`).

- `game/park.js` is the park as one distance function. The board, the hands and
  the camera all collide with it, and `game/world.js` draws the same numbers.
- `game/skater.js` is the ride, `game/tricks.js` the trick list, and
  `game/driver.js` turns keys and touches into arms.
- `game/build.js` is the sandbox: the pieces you put down, take away and keep.
  `game/built.js` draws them, and `game/balls.js` is the beach balls.
- `game/modes.js` holds the rules of the games, `game/bot.js` the other riders and
  `game/stage.js` what you see of them.
- `game/arms.js` has the numbers for each weapon and `game/weapons.js` draws them.
- `game/wave.js` is the wave as a solid thing, `game/sea.js` draws it.
- `game/course.js` is the obby and `game/hill.js` the mountain, as solid shapes.
  `game/places.js` and `game/snow.js` draw them. The mountain's sun and shade come
  from `tools/art/bake-snow.mjs`, then `pack-snow.py`.
- `game/logo.js` is the logo, a skateboard that flips over into a duck, traced
  from a drawn video. `game/intro.js` plays it on the way in, and
  `game/music.js` is the tune. Add `#quick` to the address to go straight in.
- `game/duck.js` is the ducks, sculpted by `tools/art/things.py`.
- `game/scene.js` and `game/avatar.js` draw the park and the rider. The park's
  light is ray-traced ahead of time by `tools/art` and stored in `assets`.
  Changing the shape of the park means baking it again: `sky.c`, then `bake.mjs`, then `pack.py`.

`npm test` checks the ride and the rules of every game. `tools/test-xr.mjs`
plays the VR mode on an emulated Quest 3, `tools/test-flat.mjs keys|touch` plays
the screen version, `tools/test-games.mjs keys|touch|xr` starts every
game, `tools/test-battle.mjs keys|touch|xr` tries the weapons,
`tools/test-waves.mjs keys|touch|xr` goes surfing,
`tools/test-beach.mjs keys|touch|xr` takes the boogie board to the beach, and
`tools/test-build.mjs keys|touch|xr` builds in the sandbox. Those need Playwright, the `iwer` package and a local server on port 8080.

## Sounds

The duck is a real one: a mallard recorded by Jonathon Jongsma in Powderhorn Park,
Minneapolis ([xeno-canto 62258](https://xeno-canto.org/62258), from
[Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Anas_platyrhynchos_-_Mallard_-_XC62258.ogg)),
under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). `assets/quack.mp3` is
that recording cut into its four quacks and made louder, and is shared under the same licence.
Every other sound is made by the game as it plays.

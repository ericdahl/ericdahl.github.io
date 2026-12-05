# Fletchwood: a forest archery course

A first-person archery game that runs in the browser, built with [Babylon.js](https://www.babylonjs.com/). A trail winds through a sunlit forest past eight shooting stations. Clear every target at a station, then follow the light to the next one before the clock runs out. Good shots and cleared stations buy you more time.

Everything is made in code: the forest and terrain are generated from a seed, textures are painted on a 2D canvas at start-up, models are built from primitives and sounds are synthesised with Web Audio. There are no model, image or sound files. On a phone it has touch controls, and "Add to Home Screen" gives it an app icon and a full-screen window.

## Playing

| | Keyboard and mouse | Touch |
| --- | --- | --- |
| Draw the bow | hold left click | hold DRAW (drag it to aim while drawing) |
| Shoot | let go | let go |
| Lower the bow without shooting | right click, Q or E | a quick tap instead of a hold |
| Aim | mouse | drag on the right side of the screen |
| Walk / run | W A S D (or arrows) / Shift | left stick (push it all the way to run) |
| Jump | Space | JUMP |
| Restart | R | |
| Pause / mute | Esc or P / M | |

**The bow.** A full draw takes about a second. The further back you draw, the faster and flatter the arrow flies. Letting go straight away, after only a light pull, just lowers the bow. You walk slowly while drawing, and the view zooms in a little as you reach full draw. Held at full draw for more than a couple of seconds, your arm tires and the aim starts to shake, shown by the reticle turning red. After each shot it takes a moment to nock the next arrow.

**Arrows** are simulated, not instant: they drop under gravity, drift with the station's wind (shown top left), and stick in whatever they hit. Trees and foliage stop them, so pick your line.

**Targets.**

- *Boards*: ringed bosses on stands, from 13 m out to about 40 m.
- *Swingers*: bosses hanging from a frame, swinging side to side.
- *Sliders*: bosses running back and forth along a rail.
- *Bells*: small brass bells on a frame. Hit them anywhere.

**Scoring.** Each ring is worth points and time: gold 10 points and +4 s, red 8 and +3 s, blue 6 and +2 s, black 4 and +1 s, white 2 and +0.5 s. A bell is 15 points and +3 s. Points go up with distance (beyond 12 m), by half again for moving targets, and by 10% for each hit in a row, up to double. A miss ends the streak. Clearing a station adds 10 s. Finish the course and every second left on the clock is worth 20 points. Medals: bronze from 400 points, silver from 1,500, gold from 2,500. Your best score is kept on this device.

Settings (on the title screen, and the pause menu): mouse sensitivity, volume, invert Y and graphics quality. **High** adds sun shadows, light shafts, bloom and denser grass and flowers. Touch devices start on Low.

URL options, mostly for testing: `?seed=42` builds a different course, `?time=120` sets the starting clock, `?freeze` stops the clock, `?quality=low`, and `?nolock` plays without capturing the mouse (for automated tests).

## How it works

The game is split into a **simulation** that knows nothing about Babylon.js and a **renderer** that draws it.

**Simulation** (`src/sim/`). It runs at a fixed 120 Hz, so it behaves the same at any frame rate. The page feeds it input and reads its state, and it reports what happened (draws, releases, hits, stations cleared, warnings) as a list of events that the renderer, HUD and audio react to. It is deterministic for a given seed, which is what the unit tests rely on.

- *The course* (`course.ts`) is generated from the seed. A trail starts at one edge and wanders through eight stations about 45 m apart, smoothed with a Catmull-Rom spline. The terrain is fractal noise, flattened along the trail and around each station's clearing. Each station's targets are set out to one side of the trail. Trees are scattered on a jittered grid, thinned by noise into groves and glades, and kept off the trail, out of the clearings and out of every line of fire from a station to its targets. Rocks and fallen logs follow the same rules.
- *The bow* (`bow.ts`) is a small state machine: ready, drawing, nocking. Draw speed eases out, and the aim sways with breathing, more while still drawing or moving, and more again once the arm tires.
- *Arrows* (`game.ts`) are stepped with gravity and wind and traced each tick against the active station's targets (a plane test against the boss's face, or a sphere for bells), tree trunks (vertical cylinders), canopies and rocks (spheres), and the ground (a binary search along the step). A hit on a target is scored by ring from the distance to the centre.
- *Targets* (`targets.ts`) move on closed-form paths, a pendulum or a sine along a rail, so their position at any moment is exact. The same paths let the tests solve for the aim that hits a moving target.
- *The player* (`player.ts`) walks over the height field and is pushed out of trunks, rocks, logs and target stands, all held in a spatial hash.

**Renderer** (`src/render/`). This is Babylon.js with no editor or asset pipeline.

- The terrain is one flat-shaded mesh built from the simulation's own height field, using the same triangle split so arrows and feet meet the ground you see. Each face is coloured from noise: greens and dry gold, a dirt trail, worn station clearings, rocky slopes.
- Trees, rocks, logs, grass, ferns, bushes and flowers are thin instances, one draw call per part, with per-instance tints. Canopies are lumpy icospheres and stacked cones, shaded darker underneath.
- The sky is a dome coloured per vertex, from warm haze at the horizon to blue overhead, brighter around the sun, with fog matched to the horizon. On High, a shadow map follows you, and light shafts are drawn from a sun disc.
- The bow is drawn in its own rendering group, so it never pokes into trees. Its limbs are tubes rebuilt each frame to bend as you draw, and the string springs and quivers after a shot.
- Arrows leave a faint trail. Arrows that hit a target are parented to it, so they swing, slide and sink with it. Hits throw straw, bark, dirt, leaves or sparks, and golds and bells sparkle.
- Dust motes drift in the sunlight, leaves fall, and a glowing wisp floats ahead along the trail to the next station, which is also marked by a beam of light.

**HUD and audio.** The HUD is plain DOM over the canvas: the clock, station and targets left, wind, score and streak, a reticle whose ring closes as you draw, points that float up from each hit, and a marker for the next station that sticks to the screen edge when it's behind you. Sounds come from oscillators and filtered noise with envelopes: wind gusts, birdsong, footsteps, the creak of the bow as you draw, the twang of the string, a thunk in straw, a knock on bark and a ringing bell. Sounds from the world are panned and attenuated relative to where you're facing.

## Development

```
npm install
npm run dev        # http://localhost:5208
npm test           # course generation, bow, scoring, arrows and stations (vitest)
npm run e2e        # Playwright, desktop and phone viewports
npm run build      # typecheck + static build to dist/
node scripts/icons.mjs   # re-render the PNG icons from public/icon.svg
```

Set `PW_CHROMIUM=/path/to/chrome` to run Playwright with an already-installed Chromium. The end-to-end tests run WebGL on SwiftShader (Chromium's CPU renderer). They check that the forest draws and the camera drifts, that the countdown starts the clock, that holding the mouse button (or the DRAW button on a phone) and letting go shoots an arrow into a target, that this works when the browser sends no mousedown, that a quick tap and a right click lower the bow without shooting, that clearing a station opens the next, that walking works, that running out of time shows the results, that the last target finishes the course with a time bonus, and that pausing stops the clock. They drive the game through `window.fletchwood`, which the page exposes for that.

The unit tests include a bot that aims with the same ballistic solver and hits every target on several seeds, which checks that no tree blocks a shot the course asks for.

It's Vite and TypeScript, like the other apps and games here, and the GitHub Pages workflow builds and publishes it with them. Babylon.js is imported module by module so only what's used is bundled.

- `src/main.ts`: start-up, screens, settings, the frame loop and the fixed-step simulation clock
- `src/sim/game.ts`: the game state and rules: arrows, hits, scoring, the clock and stations
- `src/sim/course.ts`, `terrain.ts`, `noise.ts`: the generated trail, terrain, stations and forest
- `src/sim/bow.ts`, `player.ts`, `targets.ts`: tuning numbers and the logic for each
- `src/render/renderer.ts`: engine, scene, shadows, post-processing, camera, events to effects
- `src/render/env.ts`, `terrain.ts`, `forest.ts`, `targets.ts`, `arrows.ts`, `viewmodel.ts`, `fx.ts`, `textures.ts`: what each draws
- `src/hud.ts`, `src/audio.ts`, `src/input.ts`: the HUD, synthesised sound, and keyboard/mouse/touch input

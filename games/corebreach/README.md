# Corebreach: a sci-fi arena shooter

A first-person shooter that runs in the browser, built with [Babylon.js](https://www.babylonjs.com/). You are the last technician in a reactor hall on an orbital station. Station security has gone rogue, and drones keep pouring out of the spawn bays. Hold out for as many waves as you can.

Everything is made in code: the level from boxes, textures drawn on a 2D canvas at start-up, models from primitives and sounds synthesised with Web Audio. There are no model, image or sound files. On a phone it has touch controls, and "Add to Home Screen" gives it an app icon and a full-screen window.

## Playing

| | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | W A S D (or arrows) | left stick |
| Aim | mouse | drag on the right side of the screen |
| Pulse fire | hold left click | hold FIRE (drag it to aim while firing) |
| Rail shot | right click or E | RAIL |
| Jump | Space | JUMP |
| Dash | Shift or Q | DASH |
| Pause | Esc or P | |
| Mute | M | |

**The rifle** runs on heat, not ammo. Pulse shots add a little heat each, and spread grows while you keep firing, move or jump, as the crosshair shows. The **rail shot** hits hard, goes straight through every drone in a line and adds a lot of heat. It is only available below 60% heat, marked in violet on the heat bar. At 100% the rifle locks up until it has cooled to 25%.

**You** have a shield and hull. The shield takes damage first and comes back about three seconds after you were last hit. Hull doesn't regenerate, and health cells dropped by destroyed drones repair it. Dashing gives a quick burst of speed on a cooldown. The green **jump pads** throw you up onto the corner decks.

**The drones:**

- **Wasps** (amber) are quick and light. They circle at mid range and snipe with single bolts.
- **Seekers** (red, spiked) appear from wave 3. They fly straight at you and explode, and also explode when shot, hurting anything nearby, including other drones. Shoot them early.
- **Sentinels** (violet) appear from wave 4. They are slow, armoured gunships that fire three-bolt bursts and always drop a health cell.

Bolts are projectiles, not instant hits, so you can strafe and dash to dodge them. Each wave is bigger than the last, with more drones in the room at once, and enemy damage creeps up by 4% a wave. Clearing a wave is worth 250 × the wave number. Your best score is kept on this device.

Settings (on the title screen, and the pause menu): mouse sensitivity, volume, invert Y and graphics quality. **Low** renders at a lower resolution with a cheaper glow and without film grain, chromatic aberration or bloom. Touch devices start on Low.

URL options, mostly for testing: `?seed=42` fixes the random seed, `?wave=5` starts at a later wave, `?god` takes no damage, `?quality=low`, and `?nolock` plays without capturing the mouse (for automated tests).

## How it works

The game is split into a **simulation** that knows nothing about Babylon.js and a **renderer** that draws it.

**Simulation** (`src/sim/`). It runs at a fixed 120 Hz, so it behaves the same at any frame rate. The page feeds it input and reads its state, and it reports what happened (shots, hits, kills, explosions, damage) as a list of events. The renderer, HUD and audio play effects from those events. The simulation is deterministic for a given seed, which is what the unit tests rely on.

- *Collision* uses axis-aligned boxes only. The player is an upright box moved one axis at a time, stepping up ledges up to 0.5 m (the reactor plinth) and broken into small substeps so fast moves can't tunnel through thin walls. The round reactor core collides as three overlapping boxes forming an octagon. Drones are spheres pushed out of boxes. Shots are rays tested against boxes (slab test) and spheres.
- *Movement* is Quake-style: ground friction plus acceleration toward the direction you want to go, a little air control, coyote time and buffered jumps.
- *Drone AI* is steering behaviour. Wasps and sentinels orbit you at a preferred distance and height, sometimes changing direction and range. Seekers fly straight at you. All of them keep apart from each other and slide off walls by looking ahead along their velocity. Before firing they check line of sight, and they aim at where you'll be in about half the bolt's flight time, with some scatter.
- *Waves* are queues of drones released a few at a time from spawn bays that aren't right next to you, with a few seconds' break between waves.

**Renderer** (`src/render/`). This is Babylon.js with no editor or asset pipeline.

- The level's boxes become meshes with world-aligned UVs (so tiles line up across boxes), merged into one mesh per material. Light strips, doors, signs, ceiling trusses, the reactor and the jump pads are decoration with no collision.
- `StandardMaterial` with a hemispheric fill, a pulsing cyan light in the reactor, coloured corner lights and two flash lights for muzzle flashes and explosions. Emissive surfaces feed a `GlowLayer`, and a `DefaultRenderingPipeline` adds ACES tone mapping, FXAA, a vignette and, on High, bloom, film grain and chromatic aberration that spikes when you're hit.
- The rifle is drawn in its own rendering group with the depth buffer cleared, so it never pokes into walls. It is lit by its own light, and its coils change from cyan to amber to red as it heats up.
- Short-lived effects (tracers, spark bursts, fireballs, shockwaves, warp-in beams) come from fixed pools of meshes and particle systems that are reused round-robin.

**HUD and audio.** The HUD is plain DOM over the canvas. It is updated only when a value changes, and its crosshair gap shows the true spread. Damage arcs point at the shooter and turn as you turn. Sounds come from oscillators and filtered noise with envelopes. Sounds from the world are panned and attenuated relative to where you're facing, and there's a reactor hum that gets louder near the core.

## Development

```
npm install
npm run dev        # http://localhost:5207
npm test           # collision, movement, weapon heat, waves, drones and scoring (vitest)
npm run e2e        # Playwright, desktop and phone viewports
npm run build      # typecheck + static build to dist/
node scripts/icons.mjs   # re-render the PNG icons from public/icon.svg
```

Set `PW_CHROMIUM=/path/to/chrome` to run Playwright with an already-installed Chromium. The end-to-end tests run WebGL on SwiftShader (Chromium's CPU renderer). They check that the scene draws and animates, that a wave starts and drones warp in, that holding fire or tapping FIRE destroys a drone and scores, that the rail shot one-shots a wasp, that the keyboard and the touch stick move you, that pausing freezes the game, and that dying shows the debrief and Redeploy starts a fresh run. They drive the game through `window.corebreach`, which the page exposes for that.

It's Vite and TypeScript, like the other apps and games here, and the GitHub Pages workflow builds and publishes it with them. Babylon.js is imported module by module so only what's used is bundled.

- `src/main.ts`: start-up, screens, settings, the frame loop and the fixed-step simulation clock
- `src/sim/game.ts`: the game state and rules: shooting, drones, bolts, waves, pickups, scoring
- `src/sim/player.ts`, `weapon.ts`, `drones.ts`, `waves.ts`: tuning numbers and the logic for each
- `src/sim/collision.ts`: boxes, rays, spheres and body movement
- `src/sim/level.ts`: the arena layout
- `src/render/renderer.ts`: engine, scene, lights, post-processing, camera effects, events to effects
- `src/render/world.ts`, `drones.ts`, `viewmodel.ts`, `fx.ts`, `textures.ts`: what each draws
- `src/hud.ts`, `src/audio.ts`, `src/input.ts`: the HUD, synthesised sound, and keyboard/mouse/touch input

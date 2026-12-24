# Particles: a million GPU particles you stir by hand

A full-screen particle toy that shows what WebGPU compute shaders can do. Up to about a million particles drift through a curl-noise flow field, and you stir them with your fingers, the mouse, or by waving at the camera. It runs entirely in the browser on the GPU. "Add to Home Screen" gives it an app icon and a full-screen window.

## Using it

Touch the screen (or click and drag) and the particles are pulled toward your finger. Every finger is its own force, so two hands make two whirlpools. Moving drags particles along with you, and a fast flick leaves a pair of swirls behind that fade over a second.

The bar at the bottom:

- **Preset name**: steps to the next preset. The five each have their own motion, palette and lighting:
  - **Galaxy**: two spiral arms and a bright core, slowly turning around the centre.
  - **Ink in water**: drops of dark ink spreading on paper, lazily, with inertia, so a stroke keeps going after your finger stops. This is the one light-background preset.
  - **Fireflies**: a few hundred soft blinking lights wandering in the dark.
  - **Aurora**: curtains rising from a wavering band, green at the bottom to violet at the top.
  - **Sandstorm**: fast, turbulent streaks blown across the screen, wrapping round at the edges.
- **Repel**: fingers push instead of pull. On a computer, holding Shift or using the right mouse button repels too.
- **Stir**: turns on the camera. Motion in front of it becomes a force field, so waving a hand pushes the particles the way it moves. The image is mirrored, like a mirror. A faint ghost of the camera picture shows under the particles; it can be turned off in settings.
- **Random**: any preset with any palette, sliders nudged around the preset's own values.
- **Tune**: the settings panel. Presets, eight palettes, and sliders for flow speed, noise scale (small swirls or big ones), trail length and particle size. Settings are remembered on this device.

The badge in the top-left corner says which renderer is running, **WebGPU** or **WebGL2**. Tap it to show the frame rate and particle count.

Keys: 1–5 choose a preset, R is random, Space pauses, H hides the controls, F shows the frame rate.

### How many particles

The starting count depends on the device: about a million (2²⁰) with WebGPU on a computer, 262,144 on a phone or tablet, and a quarter of those with WebGL2. If frames take longer than about 22 ms on average, the count steps down by 20–50% and the app waits for fresh timings before judging again. It never steps back up, because a browser can't tell a fast GPU from one that is just keeping up with the display. Each particle's brightness scales with the count, so a step down doesn't dim the picture.

Rendering stops while the tab is hidden, and the camera is switched off until you come back.

URL options, mostly for testing: `?renderer=webgl` forces the WebGL2 version, `?count=200000` sets the starting count, `?preset=aurora` picks a preset, `?stats` shows the readout.

## How it works

Each particle is 32 bytes (position, velocity, age, lifetime, a random seed) in a GPU storage buffer. Every frame:

1. **Simulate** (compute shader, 256 particles per workgroup). The flow is the curl of two octaves of 3D simplex noise, using the noise's analytic gradient. The curl of a scalar field has no divergence, so particles swirl without bunching up or thinning out. Each particle steers its velocity toward the flow, plus the preset's wind and orbit, plus pointer forces: attraction with a little sideways spin, a push for repel, and a wake of drag and counter-rotating swirl from each pointer's velocity. When a particle's life ends, or it leaves the screen, it respawns where the preset says (the spiral arms, an ink drop, the aurora band, anywhere).
2. **Trails**. The previous frame, in a half-float texture, is multiplied down by a blend constant. The trail length sets a half-life in seconds, so trails look the same at 60 or 120 Hz.
3. **Draw**. Each particle is an instanced quad, stretched along its velocity for the streakier presets and added into the trail texture.
4. **Present**. A full-screen pass tone-maps the sum (1 − e^−x). Ink in water does it the other way round: particles add the complement of their colour, and the paper colour is multiplied by e^−x, which is how dye absorbs light.

**Stir mode** keeps the camera on the GPU as well. Each new camera frame is imported as an external texture (no copy), shrunk to a 128-pixel-wide mirrored luminance image, and compared with the previous one by a second compute shader. That shader runs Lucas–Kanade optical flow over 5×5 windows and blends the result with the last field so a wave keeps pushing for a moment. The particle shader samples that field like any other force. On browsers that can't import video frames, the frame is copied into a texture instead.

**WebGL2 fallback.** Without WebGPU, or if the adapter or device can't be had, the same simulation runs with transform feedback. A vertex shader reads every particle from one buffer and writes its next state to another, with rasterising switched off, then the buffers swap. The shaders are the same simulation written twice (WGSL and GLSL), with the same uniform layout. Optical flow runs as a fragment shader into 8-bit textures. It starts with fewer particles.

**Device loss.** If the GPU device or WebGL context is lost (a driver reset, the system reclaiming memory), the app starts again on a fresh canvas with the count it had reached. After three WebGPU losses in a minute it settles for WebGL2. If it keeps happening it stops and says so.

## Privacy

The picture never leaves the device. The only thing the app sends is a ping to `ericdahl.app` when the app opens and once a minute while it's in use, to count visits. The ping carries the app's name and a random id that lasts until the page closes; the server's log also records your IP address and browser. The camera starts only when you tap Stir, and its frames go straight from the video element to a GPU texture. They aren't drawn to a page canvas, stored or uploaded. If camera access is blocked, the app says how to allow it. Settings are kept in `localStorage`.

## Development

```
npm install
npm run dev        # http://localhost:5204
npm test           # presets, buffer layouts, adaptive count, pointer forces (vitest)
npm run e2e        # Playwright, phone and desktop viewports, WebGPU and WebGL2
npm run build      # typecheck + static build to dist/
node scripts/icons.mjs   # re-render the PNG icons from public/icon.svg
```

Set `PW_CHROMIUM=/path/to/chrome` to run Playwright with an already-installed Chromium.

The end-to-end tests run both renderers on SwiftShader, Chromium's CPU implementation of Vulkan. That needs `--enable-unsafe-webgpu --use-webgpu-adapter=swiftshader`, and also `--use-angle=vulkan --use-vulkan=swiftshader`: with ANGLE on its own SwiftShader backend, a WebGPU canvas loses its device on the first frame. The fake camera flags give stir mode a moving test pattern. The tests check that the canvas isn't blank and changes from frame to frame. They also check that a held pointer brightens the area around it and a repelling one darkens it, that the camera produces a nonzero motion field read back from the GPU, that both renderers recover from a simulated device loss, and that the WebGL2 fallback and error messages appear when WebGPU, WebGL2 or the camera are missing. SwiftShader is slow, so the tests use a few thousand particles.

It's Vite and TypeScript with no framework, like the other apps and games here, and the GitHub Pages workflow builds and publishes it with them. Source:

- `src/main.ts`: the page, controls, frame loop, renderer start-up and recovery
- `src/webgpu.ts`: the WebGPU renderer
- `src/webgl.ts`: the WebGL2 transform-feedback renderer
- `src/shaders/wgsl.ts` and `src/shaders/glsl.ts`: the simulation, drawing and optical-flow shaders
- `src/layout.ts`: particle and uniform buffer layouts, and packing the per-frame uniforms
- `src/presets.ts`: presets, palettes, settings, trail and brightness maths
- `src/adaptive.ts`: starting count and the step-down controller
- `src/forces.ts`: fingers and mouse as force sources
- `src/camera.ts`: the camera for stir mode

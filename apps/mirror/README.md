# Mirror: webcam fun-house shaders

A fun-house mirror for the camera. The live video runs through a WebGL2 fragment shader, and you swipe between eleven of them: ASCII art, a kaleidoscope, slit-scan, thermal vision and more. It takes photos and short clips. It's phone-first, works on a laptop webcam too, and "Add to Home Screen" gives it an app icon.

## Using it

Tap **Start camera** and allow the camera. The browser only asks once you tap, never on page load.

- **Changing effect.** Swipe left or right on the picture, or use the arrow keys or the ‹ › buttons. The name shows briefly in the middle. The strip of live thumbnails along the bottom jumps straight to one.
- **Sliders.** Each effect has one or two. Double-click a slider to put it back to its default. Slider positions are remembered for each effect.
- **Controls.** They fade after a few seconds. Tap the picture (or move the mouse) to bring them back, and tap again to hide them.
- **Switch camera** (right of the shutter) swaps front and back. It only appears when there is more than one camera. The front camera is mirrored, like a mirror; the back camera isn't.
- **Shutter** saves a PNG of exactly what is on screen, at the resolution it was drawn. On a phone it opens the share sheet, so it can go straight to Photos or a message. On a computer it downloads.
- **Record** (left of the shutter) records a silent clip of the effect, up to 15 seconds. A red pill shows the time, and tapping the button again stops early. iPhones and Safari get MP4, which Photos accepts. Chrome, Android and Firefox get WebM. If a clip runs to the 15-second limit, a "Save" button appears, because the share sheet needs a fresh tap.

The effects:

| Effect | Sliders | What it does |
| --- | --- | --- |
| Funhouse | Bulge, Wobble | A curved mirror: magnify or pinch the middle, plus a slow wave. |
| ASCII | Columns, Colour | Each cell becomes a character of matching darkness, in green phosphor or the camera's own colour. |
| Kaleidoscope | Segments, Spin | A wedge of the picture reflected round the centre, slowly turning. |
| Slit-scan | Delay, Shape | Each row (or column, or ring) shows a different moment, up to about 1.5 seconds back, so moving things smear and bend. |
| Thermal | Contrast, Sensor | False colour from brightness and how red a thing is, so skin reads warm, on a coarse, smoothly upscaled sensor. |
| Comic book | Dots, Ink | Flat colours, halftone dots in the shadows, ink outlines. |
| Ghost trails | Trail, Drift | Anything that moves leaves a fading copy that shifts through the rainbow. Drift makes the trails stream outwards. |
| Glitch | Amount, Scanlines | Torn bands, split colour channels, swapped blocks and CRT scanlines. |
| Mirror tunnel | Depth, Twist | The picture framed inside itself, again and again, flying slowly inwards. |
| Time echo | Gap | Red is now, green a few frames ago and blue twice that, so movement leaves colour fringes. |
| Neon | Glow, Backdrop | Edges as glowing tubes, coloured by their direction. |

## How it works

- **Frames.** `requestVideoFrameCallback` draws one frame per camera frame, where the browser has it. Elsewhere `requestAnimationFrame` is used.
- **The pipeline.** Each frame is uploaded to a texture, then drawn into an offscreen texture cropped to the screen's shape (and mirrored for the front camera). The current effect's shader draws from that.
- **The past.** Slit-scan and time echo keep the last 48 frames in a ring of layers in one 2D texture array, at up to 480 pixels on the long side. The shader picks layers by "frames ago" and blends neighbours for fractions.
- **Feedback.** Ghost trails reads its own previous output, from one of two textures that swap each frame.
- **ASCII glyphs.** The glyph atlas is drawn at startup with the system's monospace font. About 90 characters are measured for how much ink they use, and 16 evenly spaced darknesses are kept, so the ramp suits whichever font the device has.
- **Steady frame rate.** If frames come in well behind the camera for a second, the render resolution drops a step. After a few seconds on time it creeps back up. Device pixels are capped at 2× and the long side at 1600 pixels.
- **Background tabs.** Rendering stops while the tab is hidden. A recording in progress stops there, and the clip is kept.
- **Thumbnails.** They are drawn at 96×96, one effect every few frames, and read back through a pixel buffer and a fence, so the GPU never waits for them.

## Privacy and storage

The video never leaves the device: there's no server and no upload. The only thing the app sends is a ping to `ericdahl.app` when the app opens and once a minute while it's in use, to count visits. The ping carries the app's name and a random id that lasts until the page closes; the server's log also records your IP address and browser. Photos and clips go only where you send them from the share sheet, or to your downloads. `localStorage` keeps which effect was last on, the slider positions and which camera, and nothing else.

## Development

```
npm install
npm run dev        # http://localhost:5203 (camera needs localhost or HTTPS)
npm test           # effect registry, frame ring, recorder formats, resolution maths (vitest)
npm run e2e        # Playwright, phone and desktop viewports, fake camera, SwiftShader WebGL2
npm run build      # typecheck + static build to dist/
node scripts/icons.mjs   # re-render the PNG icons from public/icon.svg
```

Set `PW_CHROMIUM=/path/to/chrome` to run Playwright with an already-installed Chromium. The e2e tests launch it with a fake camera (Chromium's moving test pattern). They walk through every effect, checking that each compiles and draws a picture that isn't blank and differs from the plain camera and from the other effects. They also cover the thumbnail strip, saved sliders, the PNG snapshot, a recorded clip, the idle fade, a blocked camera and a browser without WebGL2.

It's Vite and TypeScript with no framework, like the other apps and games here, and the GitHub Pages workflow builds and publishes it with them. Source:

- `src/shaders.ts`: all the GLSL. The shared prelude has the uniforms and helpers; each effect's shader follows.
- `src/effects.ts`: the carousel: names, sliders and what each shader needs.
- `src/renderer.ts`: WebGL2 setup, the capture pass, the frame ring, feedback buffers, thumbnails and readback.
- `src/ring.ts`: frame ring indexing (the shader mirrors it).
- `src/quality.ts`: adaptive resolution and the cover crop.
- `src/glyphs.ts`: the ASCII glyph atlas.
- `src/media.ts`: recorder format, file names, camera error messages, share or download.
- `src/main.ts`: camera, render loop, gestures, controls, snapshot and recording.

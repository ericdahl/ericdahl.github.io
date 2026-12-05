import { expect, test, type Page } from '@playwright/test';

interface Snapshot {
  mode: string;
  status: string;
  notes: string[];
  midi: number[];
  gain: number;
  level: number;
  audio: string;
  hands: { role: string; fist: boolean; pinch: number; level?: number }[];
  touches: number;
  loop: string;
  layout: { notes: number; continuous: boolean };
}

const snap = (page: Page) => page.evaluate(() => (window as unknown as { __theremin: { snapshot(): Snapshot } }).__theremin.snapshot());

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
});

/** Holds the mouse down at fractions of the viewport, moving there in small steps. */
async function drag(page: Page, path: [number, number][], stepMs = 25) {
  const vp = page.viewportSize()!;
  const [x0, y0] = path[0];
  await page.mouse.move(vp.width * x0, vp.height * y0);
  await page.mouse.down();
  for (const [x, y] of path.slice(1)) {
    await page.mouse.move(vp.width * x, vp.height * y, { steps: 4 });
    await page.waitForTimeout(stepMs);
  }
}

test('the start screen explains itself', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Theremin · play music with your hands');
  await expect(page.getByRole('heading', { name: 'Theremin' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start with camera' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play by touch' })).toBeVisible();
  // Nothing makes sound before a tap.
  expect((await snap(page)).audio).toBe('none');
});

test('touch mode: dragging plays notes, right is higher, letting go is silent', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Play by touch' }).click();
  await expect(page.getByRole('status')).toContainText('Drag anywhere');

  await drag(page, [
    [0.15, 0.4],
    [0.17, 0.4],
  ]);
  await expect.poll(async () => (await snap(page)).notes.length).toBe(1);
  await expect(page.getByRole('status')).toBeHidden();
  const low = await snap(page);
  expect(low.audio).toBe('running');
  await expect.poll(async () => (await snap(page)).level).toBeGreaterThan(0.01);
  await expect(page.locator('#note')).toHaveText(low.notes[0]);

  await page.mouse.move(page.viewportSize()!.width * 0.85, page.viewportSize()!.height * 0.4, { steps: 8 });
  await expect.poll(async () => (await snap(page)).midi[0]).toBeGreaterThan(low.midi[0] + 7);
  const high = await snap(page);
  expect(high.layout.continuous).toBe(false);
  expect(Number.isInteger(high.midi[0])).toBe(true); // snapped to the scale

  // Higher on screen is louder.
  const quiet = (await snap(page)).gain;
  await page.mouse.move(page.viewportSize()!.width * 0.85, page.viewportSize()!.height * 0.15, { steps: 8 });
  await expect.poll(async () => (await snap(page)).gain).toBeGreaterThan(quiet + 0.2);

  await page.mouse.up();
  await expect.poll(async () => (await snap(page)).touches).toBe(0);
  await expect.poll(async () => (await snap(page)).level, { timeout: 5000 }).toBeLessThan(0.02);
});

test('touch mode: two fingers play two notes', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'phone', 'multi-touch needs a touch screen');
  await page.goto('/');
  await page.getByRole('button', { name: 'Play by touch' }).click();
  const cdp = await context.newCDPSession(page);
  const vp = page.viewportSize()!;
  const points = [
    { x: vp.width * 0.2, y: vp.height * 0.4, id: 1 },
    { x: vp.width * 0.8, y: vp.height * 0.4, id: 2 },
  ];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
  for (let i = 0; i < 5; i++) {
    points[1].y -= 6;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points });
    await page.waitForTimeout(30);
  }
  await expect.poll(async () => (await snap(page)).notes.length).toBe(2);
  const s = await snap(page);
  expect(s.touches).toBe(2);
  expect(s.midi[1]).toBeGreaterThan(s.midi[0]);
  await expect(page.locator('#note')).toHaveText(`${s.notes[0]} · ${s.notes[1]}`);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await snap(page)).touches).toBe(0);
});

test('settings: continuous scale, key and instrument stick after a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Play by touch' }).click();
  await page.getByRole('radio', { name: 'Choir' }).click();
  await expect(page.getByRole('radio', { name: 'Choir' })).toHaveAttribute('aria-checked', 'true');

  await page.getByRole('button', { name: 'Settings' }).click();
  const sheet = page.getByRole('dialog', { name: 'Sound and scale' });
  await expect(sheet).toBeVisible();
  await sheet.getByLabel('Key').selectOption({ label: 'D' });
  await sheet.getByLabel('Scale').selectOption({ label: 'Major' });
  expect((await snap(page)).layout.notes).toBe(15); // two octaves of D major
  await sheet.getByLabel('Scale').selectOption({ label: 'Continuous' });
  await sheet.getByRole('radio', { name: '1 octave' }).click();
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('button', { name: /Scale: continuous/ })).toBeVisible();

  await drag(page, [
    [0.33, 0.4],
    [0.34, 0.4],
  ]);
  await expect.poll(async () => (await snap(page)).notes.length).toBe(1);
  const s = await snap(page);
  expect(s.layout).toEqual({ notes: 13, continuous: true });
  expect(Number.isInteger(s.midi[0])).toBe(false); // free pitch, between notes
  await page.mouse.up();

  await page.reload();
  await page.getByRole('button', { name: 'Play by touch' }).click();
  expect((await snap(page)).layout).toEqual({ notes: 13, continuous: true });
  await expect(page.getByRole('radio', { name: 'Choir' })).toHaveAttribute('aria-checked', 'true');
});

test('looper: record a phrase, hear it play back, clear it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Play by touch' }).click();
  await page.getByRole('button', { name: 'Record a loop' }).click();
  expect((await snap(page)).loop).toBe('recording');
  await drag(
    page,
    Array.from({ length: 20 }, (_, i) => [0.2 + i * 0.03, 0.35] as [number, number]),
    40,
  );
  await page.mouse.up();
  await page.getByRole('button', { name: 'Stop recording and play the loop' }).click();
  expect((await snap(page)).loop).toBe('playing');
  // Nobody is touching, yet the loop keeps sounding.
  await expect.poll(async () => (await snap(page)).level, { timeout: 5000 }).toBeGreaterThan(0.01);
  expect((await snap(page)).touches).toBe(0);

  await page.getByRole('button', { name: 'Clear the loop' }).click();
  expect((await snap(page)).loop).toBe('empty');
  await expect.poll(async () => (await snap(page)).level, { timeout: 5000 }).toBeLessThan(0.02);
});

test('camera mode starts with the fake camera and loads the hand tracker', async ({ page }) => {
  const logs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') logs.push(m.text());
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start with camera' }).click();
  await expect(page.getByRole('status')).toContainText(/Starting the camera|Loading the hand tracker/);
  await expect.poll(async () => (await snap(page)).status, { timeout: 60_000 }).toBe('ready');
  const s = await snap(page);
  expect(s.mode).toBe('camera');
  expect(s.audio).toBe('running');
  // Chromium's fake camera shows no hands, so the hint stays up.
  await expect(page.getByRole('status')).toContainText('Raise your right hand to play');
  await expect(page.getByRole('button', { name: 'Switch to touch mode' })).toBeVisible();
  expect(logs).toEqual([]);

  // Back to touch mode stops the camera.
  await page.getByRole('button', { name: 'Switch to touch mode' }).click();
  expect((await snap(page)).mode).toBe('touch');
  expect(await page.evaluate(() => (document.querySelector('video') as HTMLVideoElement).srcObject)).toBeNull();
});

test('a blocked camera falls back to touch mode with an explanation', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start with camera' }).click();
  await expect(page.getByRole('alert')).toContainText('Camera access was blocked');
  expect((await snap(page)).mode).toBe('touch');
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByRole('alert')).toBeHidden();
});

// Sample hand photos from MediaPipe's own test assets, drawn into a canvas that stands in
// for the camera. Fetched at run time (like the model) rather than kept in the repo.
const ASSETS = 'https://storage.googleapis.com/mediapipe-assets/';

async function cameraWithPhotos(page: Page, scene: { src: string; x: number; y: number; w: number; h: number }[]) {
  await page.route('**/__fx/*', async (route) => {
    const name = route.request().url().split('/').pop();
    await route.fulfill({ response: await route.fetch({ url: ASSETS + name }) });
  });
  await page.addInitScript((initial) => {
    const w = window as unknown as { __scene: typeof initial };
    w.__scene = initial;
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 480;
      const g = c.getContext('2d')!;
      const images = new Map<string, HTMLImageElement>();
      const paint = () => {
        g.fillStyle = '#e8e6e1';
        g.fillRect(0, 0, c.width, c.height);
        for (const s of w.__scene) {
          let img = images.get(s.src);
          if (!img) images.set(s.src, (img = Object.assign(new Image(), { src: s.src })));
          if (img.complete && img.naturalWidth) g.drawImage(img, s.x, s.y, s.w, s.h);
        }
        setTimeout(paint, 33);
      };
      paint();
      return c.captureStream(30);
    };
  }, scene);
}

test('camera mode: a raised hand plays, higher is higher, a fist mutes', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the portrait crop is too narrow for two photos side by side');
  // In the raw (unmirrored) frame, the left side shows up on the right of the screen: the pitch hand.
  await cameraWithPhotos(page, [{ src: '/__fx/victory.jpg', x: 20, y: 40, w: 200, h: 210 }]);
  await page.goto('/');
  await page.getByRole('button', { name: 'Start with camera' }).click();
  await expect.poll(async () => (await snap(page)).status, { timeout: 60_000 }).toBe('ready');

  await expect.poll(async () => (await snap(page)).hands.map((h) => h.role), { timeout: 15_000 }).toEqual(['pitch']);
  await expect.poll(async () => (await snap(page)).notes.length).toBe(1);
  const high = await snap(page);
  expect(high.gain).toBeGreaterThan(0.5); // one hand alone plays at a steady volume
  await expect.poll(async () => (await snap(page)).level).toBeGreaterThan(0.01);
  await expect(page.locator('#note')).toHaveText(high.notes[0]);

  // Move the hand down: the note drops.
  await page.evaluate(() => ((window as unknown as { __scene: { y: number }[] }).__scene[0].y = 230));
  await expect.poll(async () => (await snap(page)).midi[0] ?? 0, { timeout: 10_000 }).toBeLessThan(high.midi[0] - 4);

  // A fist on the other side mutes.
  await page.evaluate(() =>
    (window as unknown as { __scene: object[] }).__scene.push({ src: '/__fx/fist.jpg', x: 420, y: 200, w: 200, h: 210 }),
  );
  await expect.poll(async () => (await snap(page)).hands.find((h) => h.role === 'volume')?.fist, { timeout: 10_000 }).toBe(true);
  await expect.poll(async () => (await snap(page)).gain).toBeLessThan(0.01);
  expect((await snap(page)).notes).toEqual([]);
});

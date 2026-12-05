import { expect, test } from '@playwright/test';
import { changed, droneInFront, frames, grab, hook, lit } from './helpers';

// ?nolock lets the mouse aim and fire without pointer lock, which headless Chromium can't grant.
let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
});
test.afterEach(() => {
  expect(errors).toEqual([]);
});

test('title screen draws the reactor hall behind the menu', async ({ page }) => {
  await page.goto('/?nolock&seed=1');
  await expect(page.getByRole('heading', { name: 'COREBREACH' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Deploy' })).toBeVisible();
  await frames(page, 4);
  const a = await grab(page);
  await frames(page, 6);
  const b = await grab(page);
  expect(lit(a)).toBeGreaterThan(0.1); // not a blank canvas
  expect(changed(a, b)).toBeGreaterThan(0.002); // the camera drifts
});

test('deploying starts wave 1 and drones warp in', async ({ page }) => {
  await page.goto('/?nolock&seed=2&god');
  await page.getByRole('button', { name: 'Deploy' }).click();
  expect(await hook(page, (h) => h.state)).toBe('playing');
  await expect(page.locator('.hud')).toBeVisible();
  await expect(page.locator('.vitals .health b')).toHaveText('100');
  await expect.poll(() => hook(page, (h) => h.game.drones.length), { timeout: 60_000 }).toBeGreaterThan(0);
  await expect(page.locator('.remaining')).toContainText('HOSTILES');
  await expect(page.locator('.wave b')).toHaveText('1');
});

test('holding fire on a drone destroys it and scores', async ({ page, isMobile }) => {
  await page.goto('/?nolock&seed=3&god');
  await page.getByRole('button', { name: 'Deploy' }).click();
  await droneInFront(page, 'wasp', 0, 2.5, -17);
  if (isMobile) {
    const fire = page.getByRole('button', { name: 'Fire' });
    await expect(fire).toBeVisible();
    const box = (await fire.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const pt = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
    await expect.poll(() => hook(page, (h) => h.game.stats.kills), { timeout: 30_000 }).toBe(1);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.mouse.move(640, 360);
    await page.mouse.down();
    await expect.poll(() => hook(page, (h) => h.game.stats.kills), { timeout: 30_000 }).toBe(1);
    await page.mouse.up();
  }
  const s = await hook(page, (h) => h.game.stats);
  expect(s.score).toBe(100);
  expect(s.shotsHit).toBeGreaterThanOrEqual(4);
  await expect(page.locator('.scorebox > b')).toHaveText('100');
  expect(await hook(page, (h) => h.game.weapon.heat)).toBeGreaterThan(0);
});

test('left click fires even in browsers that send no mousedown after a pointerdown', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse only');
  // Firefox and Safari don't send mousedown/mouseup when pointerdown was cancelled.
  // Swallow them here so the game has to rely on pointer events, as it does there.
  await page.addInitScript(() => {
    for (const t of ['mousedown', 'mouseup']) addEventListener(t, (e) => e.stopImmediatePropagation(), true);
  });
  await page.goto('/?nolock&seed=8&god');
  await page.getByRole('button', { name: 'Deploy' }).click();
  await droneInFront(page, 'wasp', 0, 2.5, -17);
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await expect.poll(() => hook(page, (h) => h.game.stats.kills), { timeout: 30_000 }).toBe(1);
  await page.mouse.up();
  // Releasing stops the fire.
  const fired = await hook(page, (h) => h.game.stats.shotsFired);
  await page.waitForTimeout(500);
  expect(await hook(page, (h) => h.game.stats.shotsFired)).toBe(fired);
  // Right click (with left held, too) fires the rail shot.
  await droneInFront(page, 'wasp', 0, 2.5, -17);
  await page.mouse.down();
  await page.mouse.down({ button: 'right' });
  await expect.poll(() => hook(page, (h) => h.game.stats.kills), { timeout: 30_000 }).toBe(2);
  await page.mouse.up({ button: 'right' });
  await page.mouse.up();
});

test('the rail shot kills a wasp in one hit', async ({ page, isMobile }) => {
  await page.goto('/?nolock&seed=4&god');
  await page.getByRole('button', { name: 'Deploy' }).click();
  await droneInFront(page, 'wasp', 0, 2.5, -17);
  await frames(page, 2);
  if (isMobile) await page.getByRole('button', { name: 'Rail shot' }).tap();
  else await page.keyboard.press('KeyE');
  await expect.poll(() => hook(page, (h) => h.game.stats.kills), { timeout: 20_000 }).toBe(1);
  expect(await hook(page, (h) => h.game.stats.shotsFired)).toBe(1);
});

test('moving with the keyboard or stick walks the player forward', async ({ page, isMobile }) => {
  await page.goto('/?nolock&seed=5&god');
  await page.getByRole('button', { name: 'Deploy' }).click();
  const z0 = await hook(page, (h) => h.game.player.feet.z);
  if (isMobile) {
    const box = (await page.locator('.touch .stick').boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 7 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx, y: cy - 60, id: 7 }] });
    await expect.poll(() => hook(page, (h) => h.game.player.feet.z), { timeout: 20_000 }).toBeGreaterThan(z0 + 2);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.keyboard.down('KeyW');
    await expect.poll(() => hook(page, (h) => h.game.player.feet.z), { timeout: 20_000 }).toBeGreaterThan(z0 + 2);
    await page.keyboard.up('KeyW');
  }
});

test('pausing stops the game and resume carries on', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard pause');
  await page.goto('/?nolock&seed=6&god');
  await page.getByRole('button', { name: 'Deploy' }).click();
  await page.keyboard.press('KeyP');
  await expect(page.getByRole('heading', { name: 'PAUSED' })).toBeVisible();
  const t = await page.evaluate(() => (window as unknown as { corebreach: { game: { stats: { time: number } } } }).corebreach.game.stats.time);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => (window as unknown as { corebreach: { game: { stats: { time: number } } } }).corebreach.game.stats.time)).toBe(t);
  await page.getByRole('button', { name: 'Resume' }).click();
  expect(await hook(page, (h) => h.state)).toBe('playing');
});

test('dying shows the debrief and Redeploy starts a fresh run', async ({ page }) => {
  await page.goto('/?nolock&seed=7');
  await page.getByRole('button', { name: 'Deploy' }).click();
  // Three seekers next to you: their blasts finish you off.
  await page.evaluate(() => {
    const cb = (window as unknown as { corebreach: { game: { phaseTimer: number; player: { health: number; shield: number }; spawnDrone(k: string, p: object): { warp: number } } } }).corebreach;
    cb.game.phaseTimer = 999;
    cb.game.player.shield = 0;
    cb.game.player.health = 20;
    for (const x of [-1, 0, 1]) cb.game.spawnDrone('seeker', { x, y: 2, z: -21 }).warp = 0;
  });
  await expect(page.getByRole('heading', { name: 'SIGNAL LOST' })).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-stats]')).toContainText('Wave reached');
  await page.getByRole('button', { name: 'Redeploy' }).click();
  expect(await hook(page, (h) => h.state)).toBe('playing');
  expect(await hook(page, (h) => [h.game.player.health, h.game.stats.kills, h.game.over])).toEqual([100, 0, false]);
});

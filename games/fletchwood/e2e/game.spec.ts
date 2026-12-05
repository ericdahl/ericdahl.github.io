import { expect, test } from '@playwright/test';
import { begin, changed, frames, grab, hook, lit, shoot, trackTargets } from './helpers';

// ?nolock lets the mouse aim and shoot without pointer lock, which headless Chromium can't grant.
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

test('title screen draws the forest behind the menu', async ({ page }) => {
  await page.goto('/?nolock');
  await expect(page.getByRole('heading', { name: 'Fletchwood' })).toBeVisible();
  await page.waitForFunction(() => (window as unknown as { fletchwood?: { frames: number } }).fletchwood?.frames, null, { timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Take up the bow' })).toBeVisible();
  await frames(page, 4);
  const a = await grab(page);
  await frames(page, 8);
  const b = await grab(page);
  expect(lit(a)).toBeGreaterThan(0.3); // a sunny forest, not a blank canvas
  expect(changed(a, b)).toBeGreaterThan(0.002); // the camera drifts along the trail
});

test('starting counts down, then the clock runs', async ({ page }) => {
  await begin(page);
  await expect(page.locator('.hud')).toBeVisible();
  await expect(page.locator('[data-station]')).toHaveText('STATION 1/8');
  await expect(page.locator('[data-pips] i')).toHaveCount(3);
  const t = await hook(page, (h) => h.game.timeLeft);
  await page.waitForTimeout(1500);
  expect(await hook(page, (h) => h.game.timeLeft)).toBeLessThan(t);
});

test('holding to draw and releasing shoots an arrow into a target', async ({ page, isMobile }) => {
  await begin(page, '&freeze');
  await trackTargets(page, 0);
  await shoot(page, 1300, isMobile);
  await expect.poll(() => hook(page, (h) => h.game.stats.hits), { timeout: 30_000 }).toBe(1);
  const s = await hook(page, (h) => h.game.stats);
  expect(s.arrows).toBe(1);
  expect(s.score).toBeGreaterThan(0);
  await expect(page.locator('[data-pips] i.on')).toHaveCount(1);
  await expect(page.locator('[data-score]')).not.toHaveText('0');
});

test('left click shoots even in browsers that send no mousedown after a pointerdown', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse only');
  // Firefox and Safari don't send mousedown/mouseup when pointerdown was cancelled.
  // Swallow them here so the game has to rely on pointer events, as it does there.
  await page.addInitScript(() => {
    for (const t of ['mousedown', 'mouseup']) addEventListener(t, (e) => e.stopImmediatePropagation(), true);
  });
  await begin(page, '&freeze');
  await trackTargets(page, 0);
  await shoot(page, 1300);
  await expect.poll(() => hook(page, (h) => h.game.stats.hits), { timeout: 30_000 }).toBe(1);
});

test('a quick tap lowers the bow without shooting, and right click lets down a draw', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse only');
  await begin(page, '&freeze');
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await expect.poll(() => hook(page, (h) => h.game.bow.state)).toBe('drawing');
  await page.mouse.up();
  await frames(page, 3);
  expect(await hook(page, (h) => [h.game.stats.arrows, h.game.bow.state])).toEqual([0, 'ready']);
  // Draw fully, then cancel with the right button.
  await page.mouse.down();
  await expect.poll(() => hook(page, (h) => h.game.bow.pull), { timeout: 20_000 }).toBe(1);
  await page.mouse.down({ button: 'right' });
  await expect.poll(() => hook(page, (h) => h.game.bow.state)).toBe('ready');
  await page.mouse.up({ button: 'right' });
  await page.mouse.up();
  await frames(page, 3);
  expect(await hook(page, (h) => h.game.stats.arrows)).toBe(0);
});

test('clearing a station adds time and opens the next one', async ({ page, isMobile }) => {
  test.skip(isMobile, 'covered on desktop');
  test.setTimeout(150_000);
  await begin(page, '&freeze');
  await trackTargets(page, 0);
  for (let i = 1; i <= 3; i++) {
    await shoot(page, 1250);
    await expect.poll(() => hook(page, (h) => h.game.stats.hits), { timeout: 30_000 }).toBe(i);
    // Wait for the next arrow to be nocked.
    await expect.poll(() => hook(page, (h) => h.game.bow.state), { timeout: 10_000 }).toBe('ready');
  }
  expect(await hook(page, (h) => [h.game.station, h.game.stats.stations])).toEqual([1, 1]);
  await expect(page.locator('[data-station]')).toHaveText('STATION 2/8');
  await expect(page.locator('.banner')).toContainText('STATION CLEAR');
});

test('walking with the keyboard or stick moves you along', async ({ page, isMobile }) => {
  await begin(page);
  const p0 = await hook(page, (h) => h.game.player.pos);
  const moved = async () => {
    const p = await hook(page, (h) => h.game.player.pos);
    return Math.hypot(p.x - p0.x, p.z - p0.z);
  };
  if (isMobile) {
    const box = (await page.locator('.touch .stick').boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 7 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx, y: cy - 40, id: 7 }] });
    await expect.poll(moved, { timeout: 20_000 }).toBeGreaterThan(2);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.keyboard.down('KeyW');
    await expect.poll(moved, { timeout: 20_000 }).toBeGreaterThan(2);
    await page.keyboard.up('KeyW');
  }
});

test('running out of time shows the results, and you can run it again', async ({ page }) => {
  await begin(page, '&time=2');
  await expect(page.getByRole('heading', { name: 'Out of time' })).toBeVisible({ timeout: 40_000 });
  await expect(page.locator('[data-stats]')).toContainText('Stations cleared');
  await page.getByRole('button', { name: 'Run it again' }).click();
  expect(await hook(page, (h) => [h.state, h.game.over, h.game.stats.arrows])).toEqual(['playing', false, 0]);
});

test('hitting the last target finishes the course with a time bonus', async ({ page, isMobile }) => {
  test.skip(isMobile, 'covered on desktop');
  await begin(page, '&freeze');
  // Skip ahead: everything is down but the finale's last target.
  await page.evaluate(() => {
    type T = { hit: boolean; station: number; id: number };
    const f = (window as unknown as { fletchwood: { game: { station: number; course: { targets: T[] } } } }).fletchwood;
    const all = f.game.course.targets;
    const last = all.filter((t) => t.station === 7).pop()!;
    for (const t of all) if (t !== last) t.hit = true;
    f.game.station = 7;
  });
  await trackTargets(page, 7);
  await shoot(page, 1300);
  await expect(page.getByRole('heading', { name: 'Course complete' })).toBeVisible({ timeout: 40_000 });
  await expect(page.locator('[data-stats]')).toContainText('Time bonus');
  expect(await hook(page, (h) => [h.game.finished, h.game.stats.stations])).toEqual([true, 1]);
});

test('pausing stops the clock and resume carries on', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard pause');
  await begin(page);
  await page.keyboard.press('KeyP');
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  const t = await hook(page, (h) => h.game.timeLeft);
  await page.waitForTimeout(600);
  expect(await hook(page, (h) => h.game.timeLeft)).toBe(t);
  await page.getByRole('button', { name: 'Resume' }).click();
  expect(await hook(page, (h) => h.state)).toBe('playing');
});

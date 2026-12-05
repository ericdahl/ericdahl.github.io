import { expect, test, type Page } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';

/** Real stroke data for a few characters, saved from hanzi-writer-data. */
const FIXTURES: Record<string, { strokes: string[]; medians: number[][][] }> = {};
for (const f of readdirSync(new URL('./fixtures/', import.meta.url))) {
  FIXTURES[f.replace(/\.json$/, '')] = JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8'));
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
  // never reach jsDelivr from tests: serve the fixtures, 404 for anything else
  await page.route('https://cdn.jsdelivr.net/npm/hanzi-writer-data@*/**', (route) => {
    const name = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop()!.replace(/\.json$/, ''));
    const data = FIXTURES[name];
    return data ? route.fulfill({ json: data, headers: { 'access-control-allow-origin': '*' } }) : route.fulfill({ status: 404, body: 'not found' });
  });
});

/** Page coordinates of a fixture stroke's median, mapped the way hanzi-writer positions it. */
async function strokePath(page: Page, char: string, stroke: number): Promise<{ x: number; y: number }[]> {
  const board = page.locator('.board');
  const box = (await board.boundingBox())!;
  const size = Number(await board.getAttribute('data-size'));
  const pad = Number(await board.getAttribute('data-padding'));
  const scale = (size - 2 * pad) / 1024;
  return FIXTURES[char].medians[stroke].map(([x, y]) => ({ x: box.x + pad + x * scale, y: box.y + size - pad - (y + 124) * scale }));
}

/** Draw along the points: touch events on the phone project, the mouse on desktop. */
async function draw(page: Page, points: { x: number; y: number }[], touch: boolean): Promise<void> {
  // fill in between the median points so the stroke has a realistic number of samples
  const path: { x: number; y: number }[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    for (let k = 1; k <= 4; k++) {
      path.push({ x: points[i - 1].x + ((points[i].x - points[i - 1].x) * k) / 4, y: points[i - 1].y + ((points[i].y - points[i - 1].y) * k) / 4 });
    }
  }
  if (touch) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: path[0].x, y: path[0].y }] });
    for (const p of path.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(path[0].x, path[0].y);
    await page.mouse.down();
    for (const p of path.slice(1)) await page.mouse.move(p.x, p.y);
    await page.mouse.up();
  }
  await page.waitForTimeout(60);
}

async function drawStroke(page: Page, char: string, stroke: number, touch: boolean): Promise<void> {
  await draw(page, await strokePath(page, char, stroke), touch);
}

test('home lists the Tīngdú, poem and HSK decks', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.deck-card')).toHaveCount(17); // 10 stories, 4 poems, HSK 1-2, free practice
  await expect(page.locator('.deck-card').first()).toContainText('我的一家');
  await expect(page.locator('.today .stat').first()).toContainText('0due today');
  await expect(page.getByRole('link', { name: /Start here/ })).toBeVisible();
});

test('free practice: watch, trace and write from memory; wrong strokes are rejected; the schedule updates', async ({ page }, info) => {
  const touch = info.project.name === 'phone';
  await page.goto('/#/free');
  await page.getByLabel('Characters to practise').fill('人, 大!');
  await expect(page.locator('.tiles .tile')).toHaveCount(2);
  await page.getByRole('button', { name: 'Practise 2' }).click();

  // 人 is new, so it starts by watching the stroke order
  await expect(page.locator('.progress-text')).toHaveText('1 / 2');
  await expect(page.locator('.board')).toHaveAttribute('data-char', '人');
  await expect(page.locator('.step.on')).toContainText('Watch');
  await expect(page.locator('.gloss')).toHaveText('person; people');
  await expect(page.locator('.prompt .pinyin')).toHaveText('rén');
  await expect(page.locator('.board-numbers .num')).toHaveCount(2, { timeout: 8000 });

  // trace: the outline is there and strokes are checked
  await page.getByRole('button', { name: 'Trace it' }).click();
  await expect(page.locator('.status')).toHaveText('Stroke 1 of 2');
  await drawStroke(page, '人', 0, touch);
  await expect(page.locator('.status')).toHaveText('Stroke 2 of 2');
  await drawStroke(page, '人', 1, touch);
  await expect(page.locator('.status')).toHaveText('Traced!');

  // write from memory: the character is blanked out of the example words
  await page.getByRole('button', { name: 'Write from memory' }).click();
  await expect(page.locator('.step.on')).toContainText('Write');
  await expect(page.locator('.examples .blank').first()).toBeVisible();
  // a wrong stroke first (the second stroke drawn first) is rejected
  await drawStroke(page, '人', 1, touch);
  await expect(page.locator('.status')).toContainText('not quite');
  await expect(page.locator('.status')).toContainText('Stroke 1 of 2');
  await drawStroke(page, '人', 0, touch);
  await expect(page.locator('.status')).toHaveText('Stroke 2 of 2');
  await drawStroke(page, '人', 1, touch);
  await expect(page.locator('.result')).toHaveAttribute('data-result', 'hints');
  await expect(page.locator('.result')).toContainText('1 wrong stroke');
  await expect(page.locator('.result')).toContainText('Next review tomorrow');

  // 大: skip straight to writing it, cleanly
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('.board')).toHaveAttribute('data-char', '大');
  await page.getByRole('tab', { name: /Write/ }).click();
  for (let i = 0; i < 3; i++) await drawStroke(page, '大', i, touch);
  await expect(page.locator('.result')).toHaveAttribute('data-result', 'clean');
  await expect(page.locator('.result')).toContainText('All 3 strokes, none wrong');

  // writing it again is practice only
  await page.getByRole('button', { name: 'Write again' }).click();
  for (let i = 0; i < 3; i++) await drawStroke(page, '大', i, touch);
  await expect(page.locator('.result')).toContainText('Practice only');

  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.locator('.summary-big')).toHaveText('1 of 2 clean');
  await expect(page.locator('.streak-line')).toContainText('1-day streak');

  // the character page shows the schedule and the history
  await page.locator('.sum-char', { hasText: '大' }).click();
  await expect(page.locator('.facts')).toContainText('1 of 6 · every 1 day');
  await expect(page.locator('.facts')).toContainText('tomorrow');
  await expect(page.locator('.hist tbody tr')).toHaveCount(1);
  await expect(page.locator('.hist tbody tr')).toContainText('Clean');

  await page.goto('/#/char/人');
  await expect(page.locator('.hist tbody tr')).toContainText('With hints');

  // home: two characters learning, nothing due until tomorrow, streak lit; survives a reload
  await page.goto('/');
  await page.reload();
  await expect(page.locator('.today .stat').nth(0)).toContainText('0due today');
  await expect(page.locator('.today .stat').nth(1)).toContainText('1day streak');
  await expect(page.locator('.today .stat.streak')).toHaveClass(/lit/);
  await expect(page.locator('.today .stat').nth(2)).toContainText('2learning');
});

test('a character due for review starts at Write, from the home screen', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('hanzi.v1')) return;
    const d = new Date(Date.now() - 3 * 86_400_000);
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem(
      'hanzi.v1',
      JSON.stringify({ v: 1, added: { 我: day }, reviews: [{ char: '我', at: d.toISOString(), date: day, result: 'clean', misses: 0, shown: 0, strokes: 7 }], settings: {} }),
    );
  });
  await page.goto('/');
  await expect(page.locator('.today .stat').first()).toContainText('1due today');
  await page.getByRole('link', { name: /Start/ }).click();
  await expect(page.locator('.board')).toHaveAttribute('data-char', '我');
  await expect(page.locator('.step.on')).toContainText('Write');
  await expect(page.locator('.examples .blank').first()).toBeVisible();
  await expect(page.locator('.status')).toHaveText('Stroke 1 of 7');
  // asking for a hint flashes the next stroke and counts it as shown
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.locator('.misses')).toHaveText('1 shown');
  await page.getByRole('button', { name: 'Show me' }).click();
  await expect(page.locator('.result')).toHaveAttribute('data-result', 'failed');
  await expect(page.locator('.result')).toContainText('Next review tomorrow');
});

test('learning new characters from a Tīngdú deck', async ({ page }) => {
  await page.goto('/#/deck/01-my-family');
  await expect(page.locator('.tile')).toHaveCount(64);
  await expect(page.locator('.tile').first()).toHaveClass(/b-none/);
  await page.getByRole('button', { name: /Learn 5 new/ }).click();
  await expect(page.locator('.progress-text')).toHaveText('1 / 5');
  await expect(page.locator('.board')).toHaveAttribute('data-char', '我');
  await expect(page.locator('.examples')).toContainText('我叫乐乐。');
  await expect(page.locator('.examples')).toContainText('My Family');
  await page.getByRole('link', { name: 'End practice' }).click();
  // the five are now in the queue: new and due
  await expect(page.locator('.tile.b-new')).toHaveCount(5);
  await expect(page.locator('.tile.due')).toHaveCount(5);
  // a character with no stroke data says so and can be skipped
  await page.goto('/#/practise/的?back=%23%2F');
  await expect(page.locator('.status')).toContainText('no stroke data');
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible();
});

test('export to JSON Lines, reset, and import it back', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('hanzi.v1')) return;
    localStorage.setItem(
      'hanzi.v1',
      JSON.stringify({
        v: 1,
        added: { 人: '2026-12-01', 大: '2026-12-01' },
        reviews: [
          { char: '人', at: '2026-12-01T09:00:00.000Z', date: '2026-12-01', result: 'clean', misses: 0, shown: 0, strokes: 2 },
          { char: '大', at: '2026-12-01T09:01:00.000Z', date: '2026-12-01', result: 'failed', misses: 4, shown: 2, strokes: 3 },
        ],
        settings: {},
      }),
    );
  });
  await page.goto('/#/data');
  await expect(page.locator('.data-main')).toContainText('2 characters and 2 reviews');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download .jsonl' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^hanzi-\d{4}-\d{2}-\d{2}\.jsonl$/);
  const text = readFileSync(await download.path(), 'utf8');
  const lines = text.trim().split('\n').map((l) => JSON.parse(l));
  expect(lines[0]).toMatchObject({ type: 'meta', app: 'hanzi', characters: 2, reviews: 2 });
  expect(lines.filter((l) => l.type === 'card')).toEqual([
    expect.objectContaining({ char: '人', pinyin: 'rén', box: 1, due: '2026-12-02' }),
    expect.objectContaining({ char: '大', pinyin: 'dà', box: 1, due: '2026-12-02' }),
  ]);
  expect(lines.filter((l) => l.type === 'review')).toHaveLength(2);

  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete all progress' }).click();
  await expect(page.locator('.today .stat').nth(2)).toContainText('0learning');

  await page.goto('/#/data');
  await page.getByLabel('Import file').setInputFiles({ name: 'hanzi.jsonl', mimeType: 'text/plain', buffer: Buffer.from(text) });
  await expect(page.locator('.data-main')).toContainText('Imported 2 reviews and 2 new characters');
  // importing the same file again adds nothing
  await page.getByLabel('Import file').setInputFiles({ name: 'hanzi.jsonl', mimeType: 'text/plain', buffer: Buffer.from(text) });
  await expect(page.locator('.data-main')).toContainText('Imported 0 reviews and 0 new characters');
  await page.goto('/#/char/大');
  await expect(page.locator('.hist tbody tr')).toContainText('Not yet');
});

test('drawing on the square does not scroll the page', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'touch scrolling is a phone concern');
  await page.goto('/#/practise/大');
  await expect(page.locator('.board')).toHaveAttribute('data-char', '大');
  await page.getByRole('tab', { name: /Write/ }).click();
  const before = await page.evaluate(() => window.scrollY);
  const box = (await page.locator('.board').boundingBox())!;
  // a long upward swipe across the square, the gesture that would normally scroll
  await draw(page, [
    { x: box.x + box.width / 2, y: box.y + box.height - 10 },
    { x: box.x + box.width / 2, y: box.y + 10 },
  ], true);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  expect(await page.locator('.board').evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');
});

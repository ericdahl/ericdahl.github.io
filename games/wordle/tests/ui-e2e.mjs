// UI test in headless Chromium: typing and colouring tiles, suggestions, the answer
// list, contradictions, pasting typed rows and pasting a screenshot.
// Run: node tests/ui-e2e.mjs   (needs the `playwright` package and Chromium)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let f = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (f.endsWith(path.sep)) f += 'index.html';
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(`http://localhost:${server.address().port}/`);

const text = (s) => page.locator(s).innerText();
const tile = (r, c) => page.locator(`.row:nth-child(${r + 1}) .tile:nth-child(${c + 1})`);
const rows = () => page.evaluate(() => window.__coach.rows.filter((r) => r.word).map((r) => r.word + ':' + r.marks.join('')));
let n = 0;
const step = async (name, fn) => { await fn(); n++; console.log('ok  ', name); };

try {
  await step('empty board offers an opener', async () => {
    assert.match(await text('#status'), /2,315 possible answers/);
    await page.click('#btn-show-guess');
    await page.waitForSelector('#guess .big-word');
    assert.equal((await text('#guess .big-word')).toLowerCase(), 'roate');
    await page.check('#opt-only');
    await page.waitForFunction(() => document.querySelector('#guess .big-word')?.textContent === 'raise');
    await page.uncheck('#opt-only');
  });

  await step('type a guess and colour it by tapping tiles', async () => {
    await page.keyboard.type('crane');
    await tile(0, 2).click();                 // A: grey -> yellow
    await tile(0, 4).click(); await tile(0, 4).click(); // E: -> green
    assert.deepEqual(await rows(), ['crane:00102']);
    assert.match(await text('#status'), /possible answers?/);
    assert.match(await text('#know'), /Not in the word/);
    // keyboard shows what's known
    assert.match(await page.locator('.key', { hasText: /^e$/i }).getAttribute('class'), /correct/);
    assert.match(await page.locator('.key', { hasText: /^c$/i }).getAttribute('class'), /absent/);
  });

  await step('suggestions are hidden again for the new row, and Use puts a word on the board', async () => {
    assert.equal(await page.locator('#guess').isHidden(), true);
    await page.click('#btn-show-guess');
    await page.waitForSelector('#guess .big-word');
    const w = (await text('#guess .big-word')).toLowerCase();
    await page.click('#guess button[data-use]');
    assert.deepEqual(await rows(), ['crane:00102', w + ':00000']);
  });

  await step('the answer list only fits the colours', async () => {
    await page.keyboard.press('Control+z');
    assert.deepEqual(await rows(), ['crane:00102']);
    await page.click('#btn-show-answers');
    await page.waitForFunction(() => window.__coach.result?.sorted);
    const words = await page.locator('#answers .chip:not(.rare)').allInnerTexts();
    assert.ok(words.length > 3);
    for (const w of words) assert.match(w.toLowerCase(), /^[^crn][^crn][^crna][^crn]e$/);
    assert.ok(words.some((w) => w.toLowerCase().includes('a')));
  });

  await step('contradicting colours are flagged on the row', async () => {
    await page.keyboard.type('crane');      // same word, all grey: contradicts row 1
    assert.match(await text('#status'), /No word fits/);
    assert.equal(await page.locator('.row.broken').count(), 1);
    assert.equal(await page.locator('.row:nth-child(2)').getAttribute('class'), 'row done broken');
    for (let i = 0; i < 5; i++) await page.keyboard.press('Backspace');
    assert.doesNotMatch(await text('#status'), /No word fits/);
  });

  await step('pasting typed rows (letters or share emoji) loads them', async () => {
    await page.evaluate(() => {
      const dt = new DataTransfer();
      dt.setData('text/plain', 'rouse bbbbg\nPAINT 01000\ncheap ⬛⬛🟨🟨⬛\nchalk ⬛⬛🟩⬛⬛\nblade bbgbg');
      document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
    });
    assert.deepEqual(await rows(), ['rouse:00002', 'paint:01000', 'cheap:00110', 'chalk:00200', 'blade:00202']);
    assert.match(await text('#status'), /2 possible answers/);
    await page.click('#btn-show-answers');
    await page.waitForFunction(() => window.__coach.result?.sorted);
    assert.deepEqual((await page.locator('#answers .chip:not(.rare)').allInnerTexts()).map((s) => s.toLowerCase()).sort(), ['amaze', 'weave']);
  });

  await step('winning row ends the game', async () => {
    await page.keyboard.type('weave');
    for (let c = 0; c < 5; c++) { await tile(5, c).click(); await tile(5, c).click(); }
    assert.match(await text('#status'), /Solved in 6/);
    assert.equal(await page.locator('#guess-card').isHidden(), true);
  });

  await step('pasting a screenshot reads the board', async () => {
    await page.click('#btn-clear');
    await page.evaluate(async () => {
      const blob = await (await fetch('tests/fixtures/nyt-dark.png')).blob();
      const dt = new DataTransfer();
      dt.items.add(new File([blob], 'shot.png', { type: 'image/png' }));
      document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
    });
    await page.waitForSelector('#banner:not([hidden])');
    assert.deepEqual(await rows(), ['rouse:00002', 'paint:01000', 'cheap:00110', 'chalk:00200', 'blade:00202']);
    assert.match(await text('#banner'), /Read five guesses/);
    await page.click('#banner button[data-b="ok"]');
    assert.equal(await page.locator('#banner').isHidden(), true);
  });

  await step('right-click a tile to retype its letter; the typing cursor then moves on', async () => {
    await tile(1, 0).click({ button: 'right' });
    await page.keyboard.type('f');
    assert.equal((await rows())[1], 'faint:01000');
    await page.keyboard.press('Control+z');
    assert.equal((await rows())[1], 'paint:01000');
  });

  await step('the board survives a reload', async () => {
    await page.reload();
    assert.equal((await rows()).length, 5);
  });

  assert.deepEqual(errors, []);
} catch (e) {
  console.log('FAIL', e.message);
  process.exitCode = 1;
}
console.log(`${n} steps passed${errors.length ? '; page errors: ' + errors.join(' | ') : ''}`);
await browser.close();
server.close();

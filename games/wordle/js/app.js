import {
  ABSENT, CORRECT, NA, wordAt, isWord, candidates, completeRows, firstContradiction,
  knowledge, solved,
} from './wordle.js';
import { analyse } from './hints.js';

const $ = (s) => document.querySelector(s);
const STORE = 'wordle-coach-v1';
const ROWS = 6;
const ORD = ['1st', '2nd', '3rd', '4th', '5th'];
const NUM = ['no', 'one', 'two', 'three', 'four', 'five'];

// ------------------------------------------------------------------ state

const emptyRow = () => ({ letters: ['', '', '', '', ''], marks: [0, 0, 0, 0, 0] });
let rows = Array.from({ length: ROWS }, emptyRow);
let sel = { r: 0, c: 0 };
let onlyAnswers = false;
let setup = null;          // { preview, uncertain: Set('r,c'), n } after a screenshot import
let reveal = { guess: false, answers: false };
let revealKey = '';
let undoStack = [];

const asWordRows = () => rows.map((r) => ({ word: r.letters.join(''), marks: r.marks }));
const rowDone = (r) => r.letters.every(Boolean);

function snapshot() { return JSON.stringify({ rows, sel }); }
function pushUndo() {
  undoStack.push(snapshot());
  if (undoStack.length > 300) undoStack.shift();
}
function undo() {
  const s = undoStack.pop();
  if (!s) { toast('Nothing to undo.'); return; }
  ({ rows, sel } = JSON.parse(s));
  setup = null;
  changed();
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify({ rows, onlyAnswers })); } catch { /* storage unavailable */ }
}
function load() {
  try {
    const o = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (!o) return;
    if (Array.isArray(o.rows) && o.rows.length === ROWS) rows = o.rows;
    onlyAnswers = !!o.onlyAnswers;
    const firstOpen = rows.findIndex((r) => !rowDone(r));
    sel = { r: firstOpen < 0 ? ROWS - 1 : firstOpen, c: Math.max(0, rows[firstOpen < 0 ? ROWS - 1 : firstOpen].letters.findIndex((l) => !l)) };
  } catch { /* ignore */ }
}
function changed() {
  save();
  render();
}

// ------------------------------------------------------------------ board + keyboard DOM

const boardEl = $('#board');
const tileEls = [];
const rowEls = [];
for (let r = 0; r < ROWS; r++) {
  const row = document.createElement('div');
  row.className = 'row';
  row.setAttribute('role', 'row');
  const tiles = [];
  for (let c = 0; c < 5; c++) {
    const t = document.createElement('div');
    t.className = 'tile';
    t.setAttribute('role', 'gridcell');
    t.dataset.r = r; t.dataset.c = c;
    row.appendChild(t);
    tiles.push(t);
  }
  boardEl.appendChild(row);
  rowEls.push(row);
  tileEls.push(tiles);
}
// Tap a lettered tile: change its colour (the typing cursor stays put, so the next guess
// doesn't land on it). Tap an empty tile, long-press or right-click any tile: type there.
let pressTimer = 0, longPressed = false;
const tileOf = (e) => e.target.closest('.tile');
function selectTile(t) {
  sel = { r: +t.dataset.r, c: +t.dataset.c };
  render();
}
boardEl.addEventListener('pointerdown', (e) => {
  const t = tileOf(e);
  longPressed = false;
  clearTimeout(pressTimer);
  if (t && e.pointerType !== 'mouse') pressTimer = setTimeout(() => { longPressed = true; selectTile(t); toast('Type a letter to replace it.'); }, 450);
});
for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) boardEl.addEventListener(ev, () => clearTimeout(pressTimer));
boardEl.addEventListener('contextmenu', (e) => {
  const t = tileOf(e);
  if (!t) return;
  e.preventDefault();
  if (!longPressed) selectTile(t);
});
boardEl.addEventListener('click', (e) => {
  const t = tileOf(e);
  if (!t || longPressed) { longPressed = false; return; }
  const r = +t.dataset.r, c = +t.dataset.c;
  if (rows[r].letters[c]) cycle(r, c);
  else selectTile(t);
});

const kb = $('#keyboard');
const keyEls = {};
['qwertyuiop', 'asdfghjkl', '+zxcvbnm-'].forEach((line) => {
  const row = document.createElement('div');
  row.className = 'krow';
  for (const ch of line) {
    const b = document.createElement('button');
    b.className = 'key';
    if (ch === '+') { b.textContent = 'Enter'; b.dataset.k = 'Enter'; b.classList.add('wide'); }
    else if (ch === '-') { b.textContent = '⌫'; b.dataset.k = 'Backspace'; b.classList.add('wide'); b.setAttribute('aria-label', 'Backspace'); }
    else { b.textContent = ch; b.dataset.k = ch; keyEls[ch] = b; }
    row.appendChild(b);
  }
  kb.appendChild(row);
});
// keep focus off the on-screen keys, so a physical Enter / Space never re-presses one
kb.addEventListener('mousedown', (e) => e.preventDefault());
boardEl.addEventListener('mousedown', (e) => e.preventDefault());
kb.addEventListener('click', (e) => {
  const b = e.target.closest('.key');
  if (b) key(b.dataset.k);
});

// ------------------------------------------------------------------ editing

function cycle(r, c) {
  pushUndo();
  rows[r].marks[c] = (rows[r].marks[c] + 1) % 3;
  touched(r, c);
  changed();
}
function touched(r, c) {
  if (setup) {
    setup.uncertain.delete(`${r},${c}`);
  }
}
function key(k) {
  const { r, c } = sel;
  if (/^[a-z]$/i.test(k)) {
    pushUndo();
    rows[r].letters[c] = k.toLowerCase();
    rows[r].marks[c] = ABSENT;
    touched(r, c);
    if (c < 4) sel = { r, c: c + 1 };
    else if (r < ROWS - 1) sel = { r: r + 1, c: 0 };
    changed();
  } else if (k === 'Backspace') {
    pushUndo();
    if (rows[r].letters[c]) rows[r].letters[c] = '';
    else {
      const p = c > 0 ? { r, c: c - 1 } : r > 0 ? { r: r - 1, c: 4 } : null;
      if (p) { sel = p; rows[p.r].letters[p.c] = ''; rows[p.r].marks[p.c] = ABSENT; }
    }
    changed();
  } else if (k === 'Enter') {
    if (r < ROWS - 1) sel = { r: r + 1, c: 0 };
    render();
  } else if (k === ' ') {
    if (rows[r].letters[c]) cycle(r, c);
  } else if (k.startsWith('Arrow')) {
    const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[k];
    sel = { r: Math.min(ROWS - 1, Math.max(0, r + d[0])), c: Math.min(4, Math.max(0, c + d[1])) };
    render();
  }
}

/** Put a word in the next empty row, ready to colour in. */
function useWord(word) {
  let r = rows.findIndex((row) => row.letters.every((l) => !l));
  if (r < 0) { toast('The board is full. Clear a row first.'); return; }
  const firstOpen = rows.findIndex((row) => !rowDone(row));
  if (firstOpen >= 0 && firstOpen < r) r = firstOpen;
  pushUndo();
  rows[r] = { letters: [...word], marks: [0, 0, 0, 0, 0] };
  sel = { r, c: 0 };
  changed();
  toast(`Added ${word.toUpperCase()}. Play it, then tap the tiles to match your colours.`, 4000);
}

// ------------------------------------------------------------------ analysis

let worker = null;
try {
  worker = new Worker(new URL('./solver-worker.js', import.meta.url), { type: 'module' });
  worker.onerror = () => { worker = null; lastKey = ''; render(); };
  worker.onmessage = (e) => {
    if (e.data.id !== reqId) return;
    result = e.data.result;
    renderCards();
  };
} catch { worker = null; }

let reqId = 0, lastKey = '', result = null;
let A = null; // synchronous analysis of the current board

function analyseNow() {
  const wr = asWordRows();
  const done = completeRows(wr);
  const cands = candidates(wr);
  const likely = cands.filter((i) => i < NA).length;
  const k = knowledge(wr);
  const broken = cands.length ? -1 : firstContradiction(wr);
  const isSolved = solved(wr);
  A = { done, cands, likely, rare: cands.length - likely, k, broken, isSolved };

  const key = JSON.stringify(done) + '|' + onlyAnswers;
  const rk = JSON.stringify(done);
  if (rk !== revealKey) { revealKey = rk; reveal = { guess: false, answers: false }; }
  if (key !== lastKey) {
    lastKey = key;
    result = null;
    const id = ++reqId;
    const msg = { id, cands: done.length ? cands : [], onlyAnswers, opening: !done.length };
    if (isSolved || (done.length && !cands.length)) { result = { best: [], bestAnswer: null, sorted: [] }; return; }
    if (worker) worker.postMessage(msg);
    else setTimeout(() => { if (id === reqId) { result = analyse(msg.cands, onlyAnswers, msg.opening); renderCards(); } }, 30);
  }
}

// ------------------------------------------------------------------ rendering

function render() {
  analyseNow();
  const wr = asWordRows();
  // the row that breaks things: index among all rows
  let brokenRow = -1;
  if (A.broken >= 0) {
    let n = -1;
    brokenRow = wr.findIndex((r) => r.word.length === 5 && ++n === A.broken);
  }
  for (let r = 0; r < ROWS; r++) {
    const row = rows[r];
    const done = rowDone(row);
    rowEls[r].classList.toggle('done', done);
    rowEls[r].classList.toggle('broken', r === brokenRow);
    rowEls[r].classList.toggle('unknown', done && !isWord(row.letters.join('')));
    rowEls[r].title = done && !isWord(row.letters.join('')) ? 'Not in the word list' : '';
    for (let c = 0; c < 5; c++) {
      const t = tileEls[r][c];
      const l = row.letters[c];
      t.textContent = l;
      t.className = 'tile' + (l ? ' filled' : '') + ' m' + row.marks[c]
        + (sel.r === r && sel.c === c ? ' sel' : '')
        + (setup && setup.uncertain.has(`${r},${c}`) ? ' uncertain' : '');
      t.setAttribute('aria-label', l ? `${l.toUpperCase()}, ${['grey', 'yellow', 'green'][row.marks[c]]}` : 'empty');
    }
  }
  for (const [ch, el] of Object.entries(keyEls)) el.className = 'key' + (A.k.keys[ch] ? ' ' + A.k.keys[ch] : '');
  renderBanner();
  renderCards();
}

function renderBanner() {
  const b = $('#banner');
  if (!setup) { b.hidden = true; return; }
  b.hidden = false;
  const unsure = setup.uncertain.size;
  b.className = 'banner ' + (unsure ? 'warn' : 'ok');
  b.innerHTML = `${setup.preview ? `<img src="${setup.preview}" alt="Board as read from your screenshot">` : ''}
    <div class="b-body"><p><b>Read ${NUM[setup.n] || setup.n} guess${setup.n === 1 ? '' : 'es'} from your screenshot.</b>
    ${unsure ? `Tiles outlined in orange were hard to read, so check them.` : 'Compare with the image to make sure.'}
    Tap a tile to fix its colour; long-press (or right-click) it to retype the letter.</p>
    <div class="row-btns"><button class="primary" data-b="ok">Looks right</button><button data-b="undo">Undo import</button></div></div>`;
}
$('#banner').addEventListener('click', (e) => {
  if (e.target.tagName === 'IMG') { e.target.classList.toggle('zoom'); return; }
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.b === 'ok') { setup = null; render(); }
  if (b.dataset.b === 'undo') undo();
});

const letter = (ch, cls) => `<span class="lt ${cls}">${ch}</span>`;
const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : /(s|x|ch|sh)$/.test(w) ? 'es' : 's'}`;
const listOr = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' or ' + xs[xs.length - 1]);
const pct = (x) => (x < 10 ? x.toFixed(1) : Math.round(x)).toString();

function renderCards() {
  if (!A) return;
  const { done, cands, likely, rare, k, isSolved } = A;
  const hasRows = done.length > 0;
  $('#empty-help').hidden = hasRows || rows.some((r) => r.letters.some(Boolean));

  // status
  const st = $('#status');
  st.className = 'card status';
  if (isSolved) {
    const n = done.findIndex((r) => r.marks.every((m) => m === CORRECT)) + 1;
    st.classList.add('win');
    st.innerHTML = `Solved in ${n}! 🎉<div class="sub">The word was ${done[n - 1].word.toUpperCase()}.</div>`;
  } else if (hasRows && !cands.length) {
    st.classList.add('bad');
    const w = done[A.broken]?.word.toUpperCase();
    st.innerHTML = `No word fits these colours.<div class="sub">${A.broken > 0
      ? `Row ${A.broken + 1} (${w}) contradicts the rows above it. Check its colours: tap a tile to change it.`
      : `Check the colours of ${w}: tap a tile to change it.`}</div>`;
  } else if (!hasRows) {
    st.innerHTML = `${NA.toLocaleString()} possible answers<div class="sub">Type your first guess, or paste a screenshot of your game.</div>`;
  } else {
    const head = likely === 1 && !rare ? 'Just one word left!' : likely ? `${plural(likely, 'possible answer')}` : `${plural(rare, 'uncommon word')} fit`;
    const sub = likely && rare ? `plus ${plural(rare, 'rare word')} the game accepts` : !likely ? 'None of the usual answer words fit, so it may be a rarer word (or a colour is off).' : '';
    st.innerHTML = head + (sub ? `<div class="sub">${sub}</div>` : '');
  }

  // what you know
  const showKnow = hasRows && !isSolved && cands.length > 0;
  $('#know-card').hidden = !showKnow;
  if (showKnow) $('#know').innerHTML = knowHTML(k, done);

  // next guess
  const showGuess = !isSolved && (!hasRows || cands.length > 0);
  $('#guess-card').hidden = !showGuess;
  $('#opt-only').checked = onlyAnswers;
  if (showGuess) {
    $('#guess-hidden').hidden = reveal.guess;
    $('#guess').hidden = !reveal.guess;
    if (reveal.guess) $('#guess').innerHTML = result ? guessHTML(result, cands, hasRows) : '<p class="small muted"><span class="spin"></span>Working out the best guess…</p>';
  }

  // possible answers
  const showAns = hasRows && !isSolved && cands.length > 0;
  $('#answers-card').hidden = !showAns;
  if (showAns) {
    $('#answers-teaser').textContent = likely && rare ? `${plural(likely, 'likely word')} and ${plural(rare, 'rare one')} still fit.`
      : likely ? `${plural(likely, 'word')} still fit${likely === 1 ? 's' : ''}.` : `${plural(rare, 'rare word')} still fit${rare === 1 ? 's' : ''}.`;
    $('#answers-hidden').hidden = reveal.answers;
    $('#answers').hidden = !reveal.answers;
    if (reveal.answers) $('#answers').innerHTML = answersHTML(result?.sorted || cands);
  }
}

function knowHTML(k, done) {
  const out = [];
  out.push(`<div class="pattern" aria-label="Known positions">${k.greens.map((g) => `<span class="${g ? 'g' : ''}">${g}</span>`).join('')}</div>`);
  const facts = [];
  const elsewhere = [];
  const counts = [];
  for (const [ch, e] of Object.entries(k.present).sort()) {
    const greens = k.greens.filter((g) => g === ch).length;
    if (e.min > greens) {
      const not = e.notAt.map((p) => ORD[p]);
      elsewhere.push(`${letter(ch, 'p')}${not.length ? ` <span class="small">not ${listOr(not)}</span>` : ''}`);
    }
    if (e.exact) counts.push(`exactly ${NUM[e.min] || e.min} ${ch.toUpperCase()}`);
    else if (e.min >= 2) counts.push(`at least ${NUM[e.min] || e.min} ${ch.toUpperCase()}s`);
  }
  if (elsewhere.length) facts.push(`<li><b>Also in the word:</b> ${elsewhere.join(' · ')}</li>`);
  if (counts.length) facts.push(`<li><b>Repeats:</b> ${counts.join(', ')}</li>`);
  if (k.absent.length) facts.push(`<li><b>Not in the word:</b> ${k.absent.map((c) => letter(c, 'a')).join('')}</li>`);
  const used = new Set(done.flatMap((r) => [...r.word.toLowerCase()]));
  const unused = [...'abcdefghijklmnopqrstuvwxyz'].filter((c) => !used.has(c));
  if (unused.length) facts.push(`<li><b>Not tried yet:</b> ${unused.map((c) => letter(c, 'u')).join('')}</li>`);
  out.push(`<ul class="facts">${facts.join('')}</ul>`);
  return out.join('');
}

function guessHTML(res, cands, hasRows) {
  const { best, bestAnswer } = res;
  if (!best.length) return '<p class="small muted">No suggestion.</p>';
  const top = best[0];
  const target = hasRows ? (A.likely || A.rare) : NA;
  const desc = (g) => {
    if (target === 1) return 'This is the only word left.';
    if (target === 2 && g.isCand) return 'Two words are left and this is one of them: if it isn\'t right, you\'ll know the answer.';
    const left = g.expected;
    const can = g.isCand ? 'It could be the answer' : `It can't be the answer`;
    return `${can}, and it splits the ${target.toLocaleString()} ${hasRows && !A.likely ? 'words' : 'likely answers'} into ${g.groups} colour patterns: on average ${pct(left)} word${left === 1 ? '' : 's'} will be left (at worst ${g.worst}).`;
  };
  let h = `<div class="suggest"><span class="big-word">${top.word}</span><button class="primary" data-use="${top.word}">Use</button></div>
    <p class="why">${desc(top)}</p>`;
  if (bestAnswer && !top.isCand && target > 1) {
    h += `<p class="why">Going for the win instead? <b class="w">${bestAnswer.word.toUpperCase()}</b> could be the answer (leaves ${pct(bestAnswer.expected)} on average). <button data-use="${bestAnswer.word}">Use</button></p>`;
  }
  if (best.length > 1 && target > 2) {
    h += `<details class="more"><summary>More options</summary><table class="opts"><thead><tr><th>Guess</th><th>Avg. left</th><th>Worst</th><th>Could win</th></tr></thead><tbody>
      ${best.map((g) => `<tr data-use="${g.word}"><td class="w">${g.word}</td><td>${pct(g.expected)}</td><td>${g.worst}</td><td>${g.isCand ? '✓' : ''}</td></tr>`).join('')}
      </tbody></table><p class="small muted">Tap a word to put it on the board.</p></details>`;
  }
  return h;
}

function answersHTML(list) {
  const MAX = 150;
  const likely = list.filter((i) => i < NA), rare = list.filter((i) => i >= NA);
  const chips = (xs, cls) => xs.slice(0, MAX).map((i) => `<button class="chip ${cls}" data-use="${wordAt(i)}">${wordAt(i)}</button>`).join('')
    + (xs.length > MAX ? `<span class="small muted">+${(xs.length - MAX).toLocaleString()} more</span>` : '');
  let h = '';
  if (likely.length) h += `<div class="words-head">${likely.length > 1 ? 'Best guesses first' : 'The answer is almost certainly'}</div><div class="words">${chips(likely, '')}</div>`;
  if (rare.length) {
    const body = `<div class="words">${chips(rare, 'rare')}</div>`;
    h += likely.length
      ? `<details class="more"><summary>${plural(rare.length, 'rare word')} the game also accepts</summary>${body}</details>`
      : `<div class="words-head">Rarer words the game accepts</div>${body}`;
  }
  return h + '<p class="small muted" style="margin-top:8px">Tap a word to put it on the board.</p>';
}

// ------------------------------------------------------------------ side actions

$('#btn-show-guess').addEventListener('click', () => { reveal.guess = true; renderCards(); });
$('#btn-show-answers').addEventListener('click', () => { reveal.answers = true; renderCards(); });
$('#opt-only').addEventListener('change', (e) => { onlyAnswers = e.target.checked; changed(); });
document.querySelector('.side-col').addEventListener('click', (e) => {
  const el = e.target.closest('[data-use]');
  if (el) useWord(el.dataset.use);
});
$('#btn-undo').addEventListener('click', undo);
$('#btn-clear').addEventListener('click', () => {
  if (!rows.some((r) => r.letters.some(Boolean))) return;
  pushUndo();
  rows = Array.from({ length: ROWS }, emptyRow);
  sel = { r: 0, c: 0 };
  setup = null;
  changed();
  toast('Cleared. ↶ brings it back.');
});

document.addEventListener('keydown', (e) => {
  const t = e.target;
  if (t.closest?.('textarea, dialog') || (t.tagName === 'INPUT' && (t.type !== 'checkbox' || e.key === ' '))) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[a-z]$/i.test(e.key) || ['Backspace', 'Enter', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
    if ((e.key === 'Enter' || e.key === ' ') && t.closest?.('button')) return;
    e.preventDefault();
    key(e.key);
  }
});

// ------------------------------------------------------------------ import

const dlg = $('#import-dlg');
function openImport() { dlg.showModal(); $('#drop').focus(); }
function closeImport() { if (dlg.open) dlg.close(); }
$('#btn-import').addEventListener('click', openImport);
$('#link-import').addEventListener('click', (e) => { e.preventDefault(); openImport(); });
$('#file').addEventListener('change', (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (f) importImage(f);
});

const MARK_CHARS = { g: 2, '2': 2, '🟩': 2, '🟧': 2, y: 1, '1': 1, '🟨': 1, '🟦': 1, b: 0, x: 0, '0': 0, '-': 0, '.': 0, '_': 0, w: 0, '⬛': 0, '⬜': 0 };
/** "crane bbygb" lines -> rows, or null if nothing parses. */
function parseRows(txt) {
  const out = [];
  for (const line of txt.split(/\r?\n/)) {
    const m = line.trim().match(/^([a-z]{5})[\s:=,-]+(.+)$/i);
    if (!m) continue;
    const marks = Array.from(m[2].replace(/\s|️/g, '').toLowerCase()).map((ch) => MARK_CHARS[ch]);
    if (marks.length !== 5 || marks.some((x) => x === undefined)) continue;
    out.push({ letters: [...m[1].toLowerCase()], marks });
  }
  return out.length ? out.slice(0, ROWS) : null;
}
function loadRows(list, how) {
  pushUndo();
  rows = Array.from({ length: ROWS }, (_, r) => list[r] || emptyRow());
  const r = Math.min(ROWS - 1, list.length);
  sel = { r, c: 0 };
  setup = how;
  changed();
}
$('#btn-load-rows').addEventListener('click', () => {
  const list = parseRows($('#rows-text').value);
  if (!list) { toast('Write each guess as the word then 5 colours, e.g. "crane bbygb".', 4000); return; }
  closeImport();
  loadRows(list, null);
  toast(`Loaded ${plural(list.length, 'guess')}.`);
});

let ocrMod = null;
async function importImage(blob) {
  closeImport();
  document.body.classList.add('busy');
  toast('Reading image…', 10000);
  try {
    ocrMod = ocrMod || (await import('./ocr.js'));
    const img = await ocrMod.loadImage(blob);
    await new Promise((r) => setTimeout(r, 20));
    const res = ocrMod.recognize(img);
    const list = res.rows.slice(0, ROWS).map((r) => ({ letters: [...r.word], marks: r.marks }));
    const uncertain = new Set();
    res.rows.slice(0, ROWS).forEach((r, ri) => r.uncertain.forEach((k) => uncertain.add(`${ri},${k}`)));
    loadRows(list, { preview: res.preview, uncertain, n: list.length });
    toast(uncertain.size ? 'Check the outlined tiles against your screenshot.' : `Read ${plural(list.length, 'guess')}.`, 3500);
  } catch (err) {
    console.error(err);
    toast(err.message || 'Could not read that image.', 5000);
  } finally {
    document.body.classList.remove('busy');
  }
}

document.addEventListener('paste', (e) => {
  const items = [...(e.clipboardData?.items || [])];
  const imgItem = items.find((it) => it.type.startsWith('image/'));
  if (imgItem) {
    e.preventDefault();
    importImage(imgItem.getAsFile());
    return;
  }
  if (e.target.closest && e.target.closest('textarea')) return;
  const list = parseRows(e.clipboardData?.getData('text') || '');
  if (list) { e.preventDefault(); closeImport(); loadRows(list, null); toast(`Loaded ${plural(list.length, 'guess')}.`); }
});

const drop = $('#drop');
document.body.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
document.body.addEventListener('dragleave', () => drop.classList.remove('over'));
document.body.addEventListener('drop', (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  const f = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith('image/'));
  if (f) importImage(f);
});

// ------------------------------------------------------------------ toast

let toastTimer = 0;
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ------------------------------------------------------------------ boot

load();
render();

window.__coach = { get rows() { return asWordRows(); }, get analysis() { return A; }, get result() { return result; }, importImage, parseRows };

/* Fletch — a sunset archery range.
   Drag backward anywhere to draw the bow; release to loose.
   Speeds and gravity scale with the lane, so the same angle and power
   land on the same part of the range at any window size. */
(function () {
  'use strict';

  const canvas = document.getElementById('range');
  const ctx = canvas.getContext('2d', { alpha: false });

  const GRAVITY = 980;
  const MIN_SPEED = 460;
  const MAX_SPEED = 1280;
  const REST_AIM = -16 * Math.PI / 180;
  const DEG = Math.PI / 180;

  const ROUNDS = [
    { name: 'The Meadow', hint: 'Still air. Learn the arc.', dist: 0.34, size: 92, wind: 0, gust: 0, move: 0, speed: 0, preview: 1, phase: 0.4 },
    { name: 'Long Field', hint: 'Farther out, with a mild tailwind.', dist: 0.52, size: 80, wind: 70, gust: 8, move: 0, speed: 0, preview: 0.85, phase: 1.1 },
    { name: 'Headwind', hint: 'The wind holds the arrow back.', dist: 0.46, size: 78, wind: -170, gust: 14, move: 0, speed: 0, preview: 0.68, phase: 2.2 },
    { name: 'Wanderer', hint: 'It drifts. The ends of the sway are slow.', dist: 0.46, size: 74, wind: 24, gust: 12, move: 110, speed: 0.8, preview: 0.48, phase: 0.8 },
    { name: 'Gust Alley', hint: 'The wind turns. Time the release.', dist: 0.64, size: 66, wind: 8, gust: 110, move: 64, speed: 0.95, preview: 0.34, phase: 1.7 },
    { name: 'Last Light', hint: 'Long, quick, and restless. Catch the pause.', dist: 0.76, size: 58, wind: -36, gust: 140, move: 130, speed: 1.15, preview: 0.24, phase: 2.5 },
  ];

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);

  const hud = $('hud');
  const scoreEl = $('score');
  const bestEl = $('best');
  const streakEl = $('streak');
  const endnumEl = $('endnum');
  const roundnameEl = $('roundname');
  const pipsEl = $('pips');
  const windEl = $('wind');
  const muteBtn = $('mute');
  const restartBtn = $('restart');
  const banner = $('banner');
  const bannerKicker = $('banner-kicker');
  const bannerTitle = $('banner-title');
  const bannerHint = $('banner-hint');
  const hintEl = $('hint');
  const statusEl = $('status');
  const overlay = $('overlay');
  const menu = $('menu');
  const results = $('results');
  const playBtn = $('play');
  const againBtn = $('again');
  const menuBest = $('menu-best');
  const endScore = $('end-score');
  const endDetail = $('end-detail');
  const endBest = $('end-best');

  let W = 0;
  let H = 0;
  let dpr = 1;
  let layout = null;

  let mode = 'menu';
  let roundIndex = 0;
  let arrowsLeft = 3;
  let shotScores = [];
  let score = 0;
  let best = loadNum('fletch.best');
  let bestAtStart = best;
  let streak = 0;
  let hits = 0;
  let bullseyes = 0;
  let cleanEnds = 0;
  let taught = false;
  let muted = loadStr('fletch.muted') === '1';

  let aim = REST_AIM;
  let power = 0;
  let invalidAim = false;
  let drag = null;
  let stringBuzz = 0;
  let arrow = null;
  let trail = [];
  let stuck = [];
  let particles = [];
  let popups = [];
  let shake = 0;
  let wobble = 0;
  let matchTime = 0;
  let animTime = 0;
  let timer = 0;
  let windLabel = '';
  let flowers = [];

  function loadNum(key) {
    try { return Number(localStorage.getItem(key)) || 0; } catch (err) { return 0; }
  }
  function loadStr(key) {
    try { return localStorage.getItem(key) || ''; } catch (err) { return ''; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, String(value)); } catch (err) { /* private mode */ }
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function currentRound() {
    return ROUNDS[Math.min(roundIndex, ROUNDS.length - 1)];
  }

  function resize() {
    const nw = window.innerWidth;
    const nh = window.innerHeight;
    if (layout && mode === 'fly' && nw === W && Math.abs(nh - H) < 90) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(nw * dpr));
    canvas.height = Math.max(1, Math.round(nh * dpr));
    W = nw;
    H = nh;
    const portrait = H > W * 1.05;
    // On a tall phone the menu sits on the grass, so keep the line of fire above it.
    const groundY = portrait ? H * 0.5 : Math.min(H * 0.84, H - 24);
    let s = portrait ? 0.78 : 1;
    s = Math.min(s, Math.max(0.5, (groundY - 86) / 150));
    s = clamp(s, 0.55, 1.25);
    const gripX = clamp(W * (portrait ? 0.26 : 0.18), 96, 250);
    const gripY = groundY - 112 * s;
    const maxDrag = clamp(gripX - 22, 64, 136);
    const reach = Math.max(140, W - gripX - 64);
    layout = {
      groundY,
      s,
      gripX,
      gripY,
      maxDrag,
      unit: reach / 820,
      targetY: gripY - 16 * s,
      reach,
    };
    const rng = mulberry32(11);
    const count = Math.max(8, Math.floor(W / 36));
    flowers = [];
    for (let i = 0; i < count; i++) {
      flowers.push({
        x: rng() * W,
        y: groundY + 10 + rng() * Math.max(12, H - groundY - 16),
        r: 1.4 + rng() * 2.1,
        color: ['#f2c14e', '#f7f1e6', '#e07a7a', '#d9d4ea'][(rng() * 4) | 0],
      });
    }
  }

  function windAccel(t) {
    const r = currentRound();
    if (mode === 'menu') return Math.sin(t * 0.7) * 36 * layout.unit;
    const wobbleAmt = Math.sin(t * 1.15 + r.phase) + 0.35 * Math.sin(t * 2.55 + r.phase * 1.7);
    return (r.wind + r.gust * wobbleAmt) * layout.unit;
  }

  function targetSpec(t) {
    const r = currentRound();
    const unit = layout.unit;
    const minR = W < 720 ? Math.max(32, W * 0.09) : 26;
    const maxR = W < 720 ? Math.min(72, W * 0.2) : 108;
    const radius = clamp(r.size * Math.max(unit, W < 720 ? 0.5 : 0), minR, maxR);
    const moving = mode !== 'menu';
    const amp = moving ? r.move * unit : 0;
    const bob = moving && roundIndex === ROUNDS.length - 1
      ? Math.sin(t * r.speed * 1.3 + 1.2) * 28 * unit
      : 0;
    const left = layout.gripX + 78 * layout.s + amp + radius * 0.3;
    const right = W - 18 - radius - amp;
    const span = Math.max(radius, right - left);
    const base = left + clamp(r.dist, 0, 1) * span;
    const swing = amp ? Math.sin(t * r.speed + r.phase) * amp : 0;
    return {
      x: base + swing,
      y: layout.targetY + bob,
      r: radius,
    };
  }

  function bowGeometry() {
    const s = layout.s;
    const grip = { x: layout.gripX, y: layout.gripY };
    const tilt = aim * 0.22;
    const c = Math.cos(tilt);
    const sn = Math.sin(tilt);
    const rot = (x, y) => ({
      x: grip.x + x * c - y * sn,
      y: grip.y + x * sn + y * c,
    });
    const flex = (8 + power * 18) * s;
    const up = rot(flex, -92 * s);
    const lo = rot(flex, 78 * s);
    const ax = Math.cos(aim);
    const ay = Math.sin(aim);
    const pull = (16 + power * 102) * s;
    let nock = { x: grip.x - ax * pull, y: grip.y - ay * pull };
    if (stringBuzz > 0.02) {
      const mag = Math.sin(animTime * 58) * stringBuzz * 5 * s;
      nock = { x: nock.x - ay * mag, y: nock.y + ax * mag };
    }
    return { grip, up, lo, nock };
  }

  function arrowLength() {
    return 108 * layout.s;
  }

  function launchSpeed(p) {
    const eased = Math.pow(clamp(p, 0, 1), 0.88);
    return (MIN_SPEED + (MAX_SPEED - MIN_SPEED) * eased) * layout.unit;
  }

  function arrowTip() {
    const n = bowGeometry().nock;
    const len = arrowLength();
    return {
      x: n.x + Math.cos(aim) * len,
      y: n.y + Math.sin(aim) * len,
    };
  }

  function simulate(tip, angle, pwr, t0) {
    let x = tip.x;
    let y = tip.y;
    const speed = launchSpeed(pwr);
    let vx = Math.cos(angle) * speed;
    let vy = Math.sin(angle) * speed;
    const dt = 1 / 60;
    const pts = [];
    for (let i = 0; i < 200; i++) {
      vx += windAccel(t0 + i * dt) * dt;
      vy += GRAVITY * layout.unit * dt;
      x += vx * dt;
      y += vy * dt;
      pts.push({ x, y });
      if (y >= layout.groundY) break;
    }
    return pts;
  }

  function ringScore(dist, radius) {
    const n = dist / radius;
    if (n > 1) return 0;
    const scores = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
    return scores[Math.min(9, Math.floor(n * 10))];
  }

  function ringColor(scoreValue) {
    if (scoreValue >= 9) return '#f2c14e';
    if (scoreValue >= 7) return '#e15a4a';
    if (scoreValue >= 5) return '#6aa2f5';
    if (scoreValue >= 3) return '#c5c8ce';
    return '#f4f0e6';
  }

  function pipClass(scoreValue) {
    if (scoreValue >= 9) return 'gold';
    if (scoreValue >= 7) return 'red';
    if (scoreValue >= 5) return 'blue';
    if (scoreValue >= 3) return 'dark';
    if (scoreValue >= 1) return 'white';
    return 'miss';
  }

  const audio = (function () {
    let actx = null;
    let noiseBuf = null;
    function ac() {
      if (muted) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!actx) {
        actx = new AC();
        const buf = actx.createBuffer(1, Math.floor(actx.sampleRate * 0.4), actx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        noiseBuf = buf;
      }
      if (actx.state === 'suspended') actx.resume();
      return actx;
    }
    function tone(freq, dur, type, vol, slideTo) {
      const c = ac();
      if (!c) return;
      const t = c.currentTime;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(40, freq), t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(c.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
    function noise(dur, vol, freq) {
      const c = ac();
      if (!c || !noiseBuf) return;
      const t = c.currentTime;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      const g = c.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(c.destination);
      src.start(t);
      src.stop(t + dur);
    }
    return {
      unlock: ac,
      release() { noise(0.08, 0.16, 1600); tone(520, 0.15, 'triangle', 0.07, 150); },
      hit(s) {
        noise(0.07, 0.1, 480);
        tone(150 + s * 34, 0.12, 'sine', 0.06);
        if (s === 10) tone(880, 0.2, 'sine', 0.045);
      },
      miss() { noise(0.14, 0.09, 260); },
      ui() { tone(640, 0.05, 'sine', 0.035); },
      fanfare() {
        tone(523, 0.1, 'sine', 0.045);
        setTimeout(() => tone(659, 0.12, 'sine', 0.045), 90);
        setTimeout(() => tone(784, 0.2, 'sine', 0.05), 180);
      },
    };
  })();

  function buzz(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (err) { /* ignore */ }
  }

  function popup(text, x, y, color, size) {
    popups.push({ text, x, y, color, size, age: 0, life: 1.15 });
  }

  function burst(x, y, color, n) {
    const count = reduceMotion ? Math.ceil(n / 3) : n;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 30 + Math.random() * 110;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: 0.35 + Math.random() * 0.35,
        age: 0,
        color,
        size: 1.5 + Math.random() * 2.2,
      });
    }
  }

  function setBanner(kicker, title, hint) {
    bannerKicker.textContent = kicker;
    bannerTitle.textContent = title;
    bannerHint.textContent = hint;
    banner.hidden = false;
  }

  function clearBanner() {
    banner.hidden = true;
  }

  function renderPips() {
    pipsEl.replaceChildren();
    for (let i = 0; i < 3; i++) {
      const mark = document.createElement('i');
      if (i < shotScores.length) mark.className = pipClass(shotScores[i]);
      pipsEl.appendChild(mark);
    }
  }

  function syncScore() {
    scoreEl.textContent = String(score);
    bestEl.textContent = best > 0 ? `Best ${best}` : 'Best —';
    menuBest.textContent = best > 0 ? `Best ${best}` : 'No score yet';
    if (streak >= 2) {
      streakEl.hidden = false;
      streakEl.textContent = `Streak ${streak}`;
    } else {
      streakEl.hidden = true;
    }
  }

  function addPoints(n) {
    score += n;
    if (score > best) {
      best = score;
      save('fletch.best', best);
    }
    syncScore();
  }

  function paintMute() {
    muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    muteBtn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  }

  function syncChrome() {
    const playing = mode !== 'menu';
    hud.hidden = !playing;
    overlay.classList.toggle('show', mode === 'menu' || mode === 'gameover');
    menu.hidden = mode !== 'menu';
    results.hidden = mode !== 'gameover';
    const round = currentRound();
    endnumEl.textContent = `${roundIndex + 1}/${ROUNDS.length}`;
    roundnameEl.textContent = round.name;
    renderPips();
    syncScore();
    if (mode === 'draw' && invalidAim && power > 0.05) showHint('Pull back to draw the bow.');
    else if (mode === 'ready' && roundIndex === 0 && !taught) showHint('Drag backward anywhere to draw. Release to loose.');
    else if (mode !== 'draw') showHint('');
  }

  function startMatch() {
    drag = null;
    arrow = null;
    trail = [];
    stuck = [];
    particles = [];
    popups = [];
    score = 0;
    streak = 0;
    hits = 0;
    bullseyes = 0;
    cleanEnds = 0;
    shotScores = [];
    bestAtStart = best;
    roundIndex = 0;
    matchTime = 0;
    shake = 0;
    aim = REST_AIM;
    power = 0;
    syncScore();
    startRound();
  }

  function startRound() {
    arrowsLeft = 3;
    shotScores = [];
    stuck = [];
    arrow = null;
    trail = [];
    const round = currentRound();
    mode = 'intro';
    timer = 1.45;
    setBanner(`End ${roundIndex + 1} of ${ROUNDS.length}`, round.name, round.hint);
    statusEl.textContent = `End ${roundIndex + 1}, ${round.name}. ${round.hint}`;
    syncChrome();
  }

  function showEndcard() {
    mode = 'endcard';
    timer = 1.65;
    const clean = shotScores.length === 3 && shotScores.every((s) => s >= 8);
    const marks = shotScores.map((s) => (s === 0 ? 'Miss' : String(s))).join('   ·   ');
    setBanner(`End ${roundIndex + 1}`, currentRound().name, clean ? `${marks}    +12 clean end` : marks);
  }

  function showGameOver() {
    mode = 'gameover';
    clearBanner();
    drag = null;
    const fresh = score > bestAtStart && score > 0;
    endScore.textContent = String(score);
    const bits = [`${hits} of ${ROUNDS.length * 3} on the target`];
    if (bullseyes) bits.push(`${bullseyes} bullseye${bullseyes === 1 ? '' : 's'}`);
    if (cleanEnds) bits.push(`${cleanEnds} clean end${cleanEnds === 1 ? '' : 's'}`);
    endDetail.textContent = bits.join(' · ');
    endBest.textContent = fresh ? 'New best' : (best > 0 ? `Best ${best}` : 'No score yet');
    statusEl.textContent = fresh ? `Finished with ${score}. New best.` : `Finished with ${score}.`;
    syncChrome();
    if (fresh) audio.fanfare();
    againBtn.focus();
  }

  function advance() {
    if (mode === 'intro') {
      mode = 'ready';
      clearBanner();
      syncChrome();
      return;
    }
    if (mode === 'settle') {
      if (arrowsLeft > 0) {
        mode = 'ready';
        syncChrome();
        return;
      }
      if (roundIndex < ROUNDS.length - 1) {
        showEndcard();
        return;
      }
      showGameOver();
      return;
    }
    if (mode === 'endcard') {
      roundIndex += 1;
      startRound();
    }
  }

  function applyDrag() {
    if (!drag) return;
    const dx = drag.x - drag.originX;
    const dy = drag.y - drag.originY;
    const dist = Math.hypot(dx, dy);
    power = clamp(dist / layout.maxDrag, 0, 1);
    if (dist < 8) {
      invalidAim = true;
      showHint(roundIndex === 0 && !taught ? 'Drag backward anywhere to draw. Release to loose.' : '');
      return;
    }
    let a = Math.atan2(-dy, -dx);
    if (Math.cos(a) <= 0.08) {
      invalidAim = true;
      showHint('Pull back to draw the bow.');
      return;
    }
    const lowest = 8 * DEG;
    const highest = -78 * DEG;
    if (a > lowest) a = lowest;
    if (a < highest) a = highest;
    aim = a;
    invalidAim = false;
    showHint('');
  }

  function showHint(text) {
    if (!text) {
      hintEl.hidden = true;
      return;
    }
    hintEl.hidden = false;
    hintEl.textContent = text;
  }

  function loose() {
    if (invalidAim || power < 0.12) {
      mode = 'ready';
      syncChrome();
      return;
    }
    const tip = arrowTip();
    const speed = launchSpeed(power);
    arrow = {
      x: tip.x,
      y: tip.y,
      vx: Math.cos(aim) * speed,
      vy: Math.sin(aim) * speed,
      age: 0,
    };
    trail = [{ x: tip.x, y: tip.y }];
    arrowsLeft -= 1;
    taught = true;
    stringBuzz = 1;
    mode = 'fly';
    audio.release();
    buzz(10);
    syncChrome();
  }

  function finishShot(ring, x, y, spec) {
    shotScores.push(ring);
    if (ring > 0) {
      hits += 1;
      if (ring === 10) bullseyes += 1;
      streak += 1;
      const bonus = streak >= 3 ? Math.min(8, (streak - 2) * 2) : 0;
      addPoints(ring + bonus);
      popup(ring === 10 ? 'BULLSEYE' : `+${ring}`, x, y - 18, ringColor(ring), ring === 10 ? 26 : 22);
      if (bonus) popup(`STREAK +${bonus}`, x, y - 46, '#f2c14e', 14);
      statusEl.textContent = bonus ? `${ring} points, streak bonus ${bonus}` : `${ring} points`;
      audio.hit(ring);
      buzz(ring === 10 ? 18 : 8);
      if (!reduceMotion && ring >= 9) shake = ring === 10 ? 8 : 3.5;
      burst(x, y, ringColor(ring), ring === 10 ? 18 : 9);
      wobble = 1;
    } else {
      streak = 0;
      syncScore();
      popup('MISS', x, y - 16, '#f7f1e6', 18);
      statusEl.textContent = 'Miss';
      audio.miss();
    }
    if (shotScores.length === 3 && shotScores.every((s) => s >= 8)) {
      cleanEnds += 1;
      addPoints(12);
      const where = spec || targetSpec(matchTime);
      popup('CLEAN END +12', where.x, where.y - where.r - 18, '#f2c14e', 16);
      statusEl.textContent += '. Clean end, plus 12';
    }
    arrow = null;
    trail = [];
    mode = 'settle';
    timer = 0.6;
    renderPips();
    syncChrome();
  }

  function stepArrow(dt) {
    const prevX = arrow.x;
    const prevY = arrow.y;
    arrow.vx += windAccel(matchTime) * dt;
    arrow.vy += GRAVITY * layout.unit * dt;
    arrow.x += arrow.vx * dt;
    arrow.y += arrow.vy * dt;
    arrow.age += dt;
    trail.push({ x: arrow.x, y: arrow.y });
    if (trail.length > 12) trail.shift();

    const spec = targetSpec(matchTime);
    // Score the closest point of this step to the boss. The rim crossing would
    // always be the outer ring, even when the shaft passes through the gold.
    if (arrow.vx > 0) {
      const dx = arrow.x - prevX;
      const dy = arrow.y - prevY;
      const len2 = dx * dx + dy * dy;
      if (len2 > 1e-6) {
        const t = ((spec.x - prevX) * dx + (spec.y - prevY) * dy) / len2;
        if (t >= 0 && t <= 1) {
          const hx = prevX + dx * t;
          const hy = prevY + dy * t;
          const dist = Math.hypot(hx - spec.x, hy - spec.y);
          if (dist <= spec.r) {
            stuck.push({
              lx: (hx - spec.x) / spec.r,
              ly: (hy - spec.y) / spec.r,
              angle: Math.atan2(arrow.vy, arrow.vx),
            });
            finishShot(ringScore(dist, spec.r), hx, hy, spec);
            return;
          }
        }
      }
    }
    if (arrow.vy > 0 && prevY < layout.groundY && arrow.y >= layout.groundY) {
      const t = (layout.groundY - prevY) / (arrow.y - prevY || 1);
      const x = prevX + (arrow.x - prevX) * t;
      stuck.push({
        ground: true,
        x,
        y: layout.groundY,
        angle: Math.atan2(arrow.vy, arrow.vx),
      });
      finishShot(0, x, layout.groundY - 8, spec);
      return;
    }
    if (arrow.age > 4.4 || arrow.x > W + 600 || arrow.y > H + 400 || arrow.x < -400) {
      finishShot(0, clamp(arrow.x, 40, W - 40), clamp(arrow.y, 40, layout.groundY), spec);
    }
  }

  function update(dt) {
    animTime += dt;
    if (mode !== 'menu' && mode !== 'gameover') matchTime += dt;
    if (mode !== 'draw') {
      const k = mode === 'fly' ? 16 : 8;
      const blend = 1 - Math.exp(-dt * k);
      aim += (REST_AIM - aim) * blend;
      power += (0 - power) * blend;
    }
    stringBuzz *= Math.exp(-dt * 8);
    shake *= Math.exp(-dt * 7);
    wobble *= Math.exp(-dt * 6);
    if (mode === 'intro' || mode === 'endcard' || mode === 'settle') {
      timer -= dt;
      if (timer <= 0) advance();
    }
    if (mode === 'fly' && arrow) stepArrow(dt);
    for (const p of particles) {
      p.age += dt;
      p.vy += 280 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    particles = particles.filter((p) => p.age < p.life);
    for (const p of popups) {
      p.age += dt;
      p.y -= 26 * dt;
    }
    popups = popups.filter((p) => p.age < p.life);

    if (layout && mode !== 'menu') {
      const accel = windAccel(matchTime);
      const unit = layout.unit || 1;
      const mph = Math.round(accel / unit / 7);
      let next = 'Calm';
      let kind = 'calm';
      if (mph >= 2) { next = `Tail ${mph}`; kind = 'tail'; }
      else if (mph <= -2) { next = `Head ${-mph}`; kind = 'head'; }
      if (next !== windLabel) {
        windLabel = next;
        windEl.textContent = next;
        windEl.classList.remove('tail', 'head', 'calm');
        windEl.classList.add(kind);
      }
    }
  }

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, layout.groundY);
    g.addColorStop(0, '#12182a');
    g.addColorStop(0.42, '#3c5278');
    g.addColorStop(0.7, '#d98462');
    g.addColorStop(0.86, '#f2b27a');
    g.addColorStop(1, '#f6d7a6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const sx = W * 0.72;
    const sy = Math.max(54, layout.groundY * 0.34);
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, Math.max(W, H) * 0.48);
    glow.addColorStop(0, 'rgba(255, 236, 200, 0.95)');
    glow.addColorStop(0.07, 'rgba(255, 196, 120, 0.45)');
    glow.addColorStop(0.2, 'rgba(230, 120, 70, 0.14)');
    glow.addColorStop(1, 'rgba(230, 120, 70, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, layout.groundY + 20);
    ctx.beginPath();
    ctx.fillStyle = '#fff6dc';
    ctx.arc(sx, sy, clamp(W * 0.028, 16, 42), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 244, 230, 0.16)';
    const drift = reduceMotion ? 0 : animTime;
    const wrap = (x) => ((x % (W + 180)) + (W + 180)) % (W + 180) - 80;
    drawCloud(wrap(W * 0.16 + Math.sin(drift * 0.05) * 20), H * 0.14, 1);
    drawCloud(wrap(W * 0.48 + drift * 8), H * 0.1, 0.72);
    drawCloud(wrap(W * 0.86 + drift * 5), H * 0.2, 0.5);

    if (!reduceMotion) {
      drawBird((animTime * 18) % (W + 80) - 40, H * 0.16 + Math.sin(animTime) * 6, Math.sin(animTime * 6) * 3);
      drawBird((animTime * 14 + 200) % (W + 80) - 40, H * 0.22, Math.sin(animTime * 5 + 1) * 3);
    }

    hill(layout.groundY - Math.min(90, H * 0.12), 26, 0.0042, 0.6, '#667890');
    treeline(layout.groundY - Math.min(78, H * 0.1), '#4d6274', 26);
    hill(layout.groundY - Math.min(46, H * 0.06), 18, 0.006, 1.4, '#3e6554');
    hill(layout.groundY - 8, 10, 0.008, 0.2, '#234736');
  }

  function drawCloud(cx, cy, s) {
    ctx.beginPath();
    ctx.arc(cx, cy, 26 * s, 0, Math.PI * 2);
    ctx.arc(cx + 22 * s, cy - 8 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(cx - 24 * s, cy + 4 * s, 16 * s, 0, Math.PI * 2);
    ctx.arc(cx + 8 * s, cy + 8 * s, 14 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBird(x, y, flap) {
    ctx.strokeStyle = 'rgba(48, 28, 22, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 9, y + flap);
    ctx.quadraticCurveTo(x - 3, y - 5 - flap, x, y);
    ctx.quadraticCurveTo(x + 3, y - 5 - flap, x + 9, y + flap);
    ctx.stroke();
  }

  function hill(yBase, amp, freq, phase, color) {
    ctx.beginPath();
    ctx.moveTo(0, layout.groundY + 2);
    for (let x = 0; x <= W; x += 14) {
      const y = yBase
        + Math.sin(x * freq + phase) * amp
        + Math.sin(x * freq * 0.37 + phase * 2) * amp * 0.35;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, layout.groundY + 2);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function treeline(yBase, color, step) {
    ctx.fillStyle = color;
    const rng = mulberry32(5);
    for (let x = -10; x < W + 20; x += step) {
      const h = 16 + rng() * 26;
      const y = yBase + Math.sin(x * 0.01) * 5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + step * 0.28, y - h);
      ctx.lineTo(x + step * 0.56, y);
      ctx.fill();
    }
  }

  function drawGround() {
    const g = ctx.createLinearGradient(0, layout.groundY, 0, H);
    g.addColorStop(0, '#327246');
    g.addColorStop(0.12, '#245433');
    g.addColorStop(1, '#12261a');
    ctx.fillStyle = g;
    ctx.fillRect(0, layout.groundY, W, Math.max(0, H - layout.groundY));
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let x = 0; x < W; x += 34) ctx.fillRect(x, layout.groundY, 16, H - layout.groundY);

    const lean = windAccel(mode === 'menu' ? animTime : matchTime);
    const windLean = clamp(lean / Math.max(layout.unit, 0.25), -70, 70);
    const step = W < 700 ? 16 : 11;
    ctx.lineCap = 'round';
    for (let x = 4; x < W; x += step) {
      const blade = 7 + ((x * 13) % 12);
      const sway = (reduceMotion ? 0 : Math.sin(animTime * 1.5 + x * 0.07) * 2) + windLean * 0.08;
      ctx.strokeStyle = x % 3 === 0 ? '#173c28' : '#3f8d4e';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x, layout.groundY + 1);
      ctx.quadraticCurveTo(x + sway * 0.4, layout.groundY - blade * 0.55, x + sway, layout.groundY - blade);
      ctx.stroke();
    }
    for (const f of flowers) {
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWindsock() {
    const s = layout.s;
    const x = clamp(layout.gripX - 86 * s, 16, layout.gripX - 20);
    const accel = windAccel(mode === 'menu' ? animTime : matchTime);
    let lean = clamp(accel / Math.max(layout.unit, 0.25) * 0.62, -100, 100) * s;
    if (Math.abs(lean) < 18 * s) lean = 26 * s;
    const top = layout.groundY - 150 * s;
    ctx.strokeStyle = '#efe6d6';
    ctx.lineWidth = Math.max(2, 3 * s);
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(x, layout.groundY);
    ctx.lineTo(x, top);
    ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(x, top, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
    let px = x;
    let py = top + 4 * s;
    const bands = ['#e25b2a', '#f7f1e6', '#e25b2a', '#f7f1e6'];
    for (let i = 0; i < bands.length; i++) {
      const t = (i + 1) / bands.length;
      const flutter = reduceMotion ? 0 : Math.sin(animTime * 3.2 + i) * 1.6 * s;
      const nx = x + lean * t;
      const ny = top + 8 * s + i * 7 * s + flutter;
      const half = (9 - i * 1.6) * s;
      ctx.fillStyle = bands[i];
      ctx.beginPath();
      ctx.moveTo(px, py - half);
      ctx.lineTo(nx, ny - half * 0.72);
      ctx.lineTo(nx, ny + half * 0.72);
      ctx.lineTo(px, py + half);
      ctx.closePath();
      ctx.fill();
      px = nx;
      py = ny;
    }
  }

  function drawTarget() {
    const spec = targetSpec(matchTime);
    const jiggle = reduceMotion ? 0 : Math.sin(animTime * 30) * wobble * 5;
    const cx = spec.x + jiggle;
    const cy = spec.y;
    const r = spec.r;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#5c3a24';
    ctx.lineWidth = Math.max(3, r * 0.085);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.45, cy + r * 0.15);
    ctx.lineTo(cx - r * 0.95, layout.groundY);
    ctx.moveTo(cx + r * 0.45, cy + r * 0.15);
    ctx.lineTo(cx + r * 0.95, layout.groundY);
    ctx.moveTo(cx - r * 0.7, cy + r * 1.15);
    ctx.lineTo(cx + r * 0.7, cy + r * 0.95);
    ctx.stroke();

    ctx.fillStyle = '#b58945';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6a4128';
    ctx.lineWidth = Math.max(2, r * 0.035);
    ctx.stroke();

    const bands = [
      ['#f4f0e6', 1],
      ['#1a1a1a', 0.8],
      ['#2f6fe0', 0.6],
      ['#d22f2f', 0.4],
      ['#f2c14e', 0.2],
    ];
    for (const [color, frac] of bands) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, r * frac, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = Math.max(1, r * 0.012);
    for (const frac of [0.9, 0.7, 0.5, 0.3, 0.1]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * frac, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = Math.max(1.5, r * 0.045);
    ctx.beginPath();
    ctx.arc(cx - r * 0.04, cy - r * 0.06, r * 0.52, Math.PI * 1.15, Math.PI * 1.65);
    ctx.stroke();

    const len = arrowLength() * 0.72;
    for (const a of stuck) {
      if (a.ground) continue;
      drawArrow(cx + a.lx * r, cy + a.ly * r, a.angle, len);
    }
  }

  function drawGroundArrows() {
    for (const a of stuck) {
      if (!a.ground) continue;
      drawArrow(a.x, a.y, a.angle, arrowLength() * 0.85);
    }
  }

  function drawArrow(tipX, tipY, angle, len) {
    const ax = Math.cos(angle);
    const ay = Math.sin(angle);
    const tailX = tipX - ax * len;
    const tailY = tipY - ay * len;
    const px = -ay;
    const py = ax;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#e7d3a4';
    ctx.lineWidth = Math.max(1.6, layout.s * 2.1);
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tipX - ax * 8 * layout.s, tipY - ay * 8 * layout.s);
    ctx.stroke();
    ctx.strokeStyle = '#f4f0e6';
    ctx.lineWidth = Math.max(1.2, layout.s * 1.5);
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tailX + ax * 12 * layout.s + px * 5 * layout.s, tailY + ay * 12 * layout.s + py * 5 * layout.s);
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tailX + ax * 12 * layout.s - px * 5 * layout.s, tailY + ay * 12 * layout.s - py * 5 * layout.s);
    ctx.stroke();
    ctx.strokeStyle = '#d64545';
    ctx.beginPath();
    ctx.moveTo(tailX + ax * 3 * layout.s, tailY + ay * 3 * layout.s);
    ctx.lineTo(tailX + ax * 11 * layout.s, tailY + ay * 11 * layout.s);
    ctx.stroke();
    ctx.fillStyle = '#d5dbe3';
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - ax * 10 * layout.s + px * 3.2 * layout.s, tipY - ay * 10 * layout.s + py * 3.2 * layout.s);
    ctx.lineTo(tipX - ax * 10 * layout.s - px * 3.2 * layout.s, tipY - ay * 10 * layout.s - py * 3.2 * layout.s);
    ctx.closePath();
    ctx.fill();
  }

  function drawPreview() {
    if (mode !== 'draw' || invalidAim || power < 0.1) return;
    const pts = simulate(arrowTip(), aim, power, matchTime);
    const frac = currentRound().preview;
    const count = Math.max(3, Math.floor(pts.length * frac));
    for (let i = 2; i < count; i += 3) {
      const p = pts[i];
      const fade = 1 - i / count;
      ctx.globalAlpha = 0.2 + 0.7 * fade;
      ctx.fillStyle = '#f7f1e6';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const last = pts[count - 1];
    if (last && count >= pts.length - 1 && last.y >= layout.groundY - 6) {
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath();
      ctx.moveTo(last.x, layout.groundY);
      ctx.lineTo(last.x - 6, layout.groundY + 9);
      ctx.lineTo(last.x + 6, layout.groundY + 9);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawFlight() {
    if (!arrow) return;
    const height = Math.max(0, layout.groundY - arrow.y);
    const scale = 1 / (1 + height / 220);
    ctx.fillStyle = `rgba(0,0,0,${0.22 * scale})`;
    ctx.beginPath();
    ctx.ellipse(arrow.x, layout.groundY + 2, 14 * scale + 4, 4.5 * scale + 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < trail.length; i++) {
      ctx.globalAlpha = (i / trail.length) * 0.35;
      ctx.fillStyle = '#f7f1e6';
      ctx.beginPath();
      ctx.arc(trail[i].x, trail[i].y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawArrow(arrow.x, arrow.y, Math.atan2(arrow.vy, arrow.vx), arrowLength());
  }

  function drawArcher() {
    const s = layout.s;
    const bow = bowGeometry();
    const grip = bow.grip;
    const breath = reduceMotion ? 0 : Math.sin(animTime * 1.7) * 1.3;
    const shoulder = { x: grip.x - 50 * s, y: grip.y + breath };
    const hip = { x: shoulder.x - 4 * s, y: shoulder.y + 62 * s };
    const head = { x: shoulder.x + 7 * s, y: shoulder.y - 22 * s };
    const ground = layout.groundY;

    const limb = (a, b, width, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    };

    limb(hip, { x: hip.x - 14 * s, y: hip.y + 26 * s }, 7 * s, '#2c3338');
    limb({ x: hip.x - 14 * s, y: hip.y + 26 * s }, { x: hip.x - 18 * s, y: ground }, 6.5 * s, '#2c3338');
    limb(hip, { x: hip.x + 16 * s, y: hip.y + 24 * s }, 7 * s, '#343b40');
    limb({ x: hip.x + 16 * s, y: hip.y + 24 * s }, { x: hip.x + 24 * s, y: ground }, 6.5 * s, '#343b40');
    limb({ x: hip.x - 24 * s, y: ground }, { x: hip.x - 8 * s, y: ground }, 4 * s, '#1a120e');
    limb({ x: hip.x + 16 * s, y: ground }, { x: hip.x + 32 * s, y: ground }, 4 * s, '#1a120e');

    limb(hip, shoulder, 16 * s, '#9c2f2f');
    limb(
      { x: hip.x - 8 * s, y: hip.y - 2 * s },
      { x: hip.x + 10 * s, y: hip.y - 2 * s },
      3 * s,
      '#6e1e1e'
    );

    const n = quiverCount();
    ctx.fillStyle = '#4a2c1a';
    roundRect(shoulder.x - 14 * s, shoulder.y + 4 * s, 11 * s, 30 * s, 3 * s);
    ctx.fill();
    for (let i = 0; i < n; i++) {
      ctx.strokeStyle = i % 2 ? '#d64545' : '#f4f0e6';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const fx = shoulder.x - 11 * s + i * 3.3 * s;
      ctx.moveTo(fx, shoulder.y + 4 * s);
      ctx.lineTo(fx - 1 * s, shoulder.y - 8 * s);
      ctx.stroke();
    }

    const elbow = {
      x: (shoulder.x + bow.nock.x) / 2 - Math.cos(aim) * 6 * s,
      y: (shoulder.y + bow.nock.y) / 2 + 12 * s,
    };
    limb(shoulder, elbow, 6 * s, '#f0c3a0');
    limb(elbow, bow.nock, 5.5 * s, '#f0c3a0');

    const frontElbow = {
      x: (shoulder.x + grip.x) / 2,
      y: (shoulder.y + grip.y) / 2 - 4 * s,
    };
    limb(shoulder, frontElbow, 6 * s, '#f0c3a0');
    limb(frontElbow, grip, 5.5 * s, '#f0c3a0');

    ctx.fillStyle = '#f0c3a0';
    ctx.beginPath();
    ctx.arc(head.x, head.y, 12.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1c14';
    ctx.beginPath();
    ctx.arc(head.x - 1 * s, head.y - 2 * s, 12.5 * s, Math.PI * 1.02, Math.PI * 1.92);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(head.x + 5.5 * s, head.y - 1 * s, Math.max(1, 1.25 * s), 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#7a4b24';
    ctx.lineWidth = Math.max(3, 6.5 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bow.up.x, bow.up.y);
    ctx.quadraticCurveTo(grip.x + Math.cos(aim) * 26 * s, grip.y - 24 * s, grip.x, grip.y);
    ctx.quadraticCurveTo(grip.x + Math.cos(aim) * 22 * s, grip.y + 20 * s, bow.lo.x, bow.lo.y);
    ctx.stroke();
    ctx.strokeStyle = '#c49255';
    ctx.lineWidth = Math.max(1.2, 2 * s);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(247, 241, 230, 0.92)';
    ctx.lineWidth = Math.max(1, 1.4 * s);
    ctx.beginPath();
    ctx.moveTo(bow.up.x, bow.up.y);
    ctx.lineTo(bow.nock.x, bow.nock.y);
    ctx.lineTo(bow.lo.x, bow.lo.y);
    ctx.stroke();

    ctx.fillStyle = '#e0b08a';
    ctx.beginPath();
    ctx.arc(grip.x, grip.y, 4.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bow.nock.x, bow.nock.y, 4.2 * s, 0, Math.PI * 2);
    ctx.fill();

    if (mode !== 'fly' && mode !== 'settle') {
      const len = arrowLength();
      drawArrow(
        bow.nock.x + Math.cos(aim) * len,
        bow.nock.y + Math.sin(aim) * len,
        aim,
        len
      );
    }
  }

  function quiverCount() {
    const onString = mode !== 'fly' && mode !== 'settle' ? 1 : 0;
    return Math.max(0, arrowsLeft - onString);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawDragMarker() {
    if (mode !== 'draw' || !drag) return;
    ctx.lineCap = 'round';
    ctx.strokeStyle = invalidAim ? 'rgba(226, 100, 80, 0.85)' : 'rgba(247, 241, 230, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(drag.originX, drag.originY, 11, 0, Math.PI * 2);
    ctx.moveTo(drag.originX, drag.originY);
    ctx.lineTo(drag.x, drag.y);
    ctx.stroke();
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(drag.originX, drag.originY, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * power);
    ctx.stroke();
  }

  function drawFx() {
    for (const p of particles) {
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of popups) {
      ctx.globalAlpha = 1 - Math.pow(p.age / p.life, 1.4);
      ctx.fillStyle = p.color;
      ctx.font = `600 ${p.size}px Georgia, Palatino, serif`;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    if (!layout) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const sx = reduceMotion ? 0 : Math.sin(animTime * 47) * shake;
    const sy = reduceMotion ? 0 : Math.cos(animTime * 39) * shake;
    ctx.save();
    if (shake > 0.15) ctx.translate(sx, sy);
    drawSky();
    drawGround();
    drawGroundArrows();
    drawWindsock();
    drawTarget();
    drawPreview();
    drawFlight();
    drawArcher();
    drawDragMarker();
    drawFx();
    ctx.restore();
  }

  function pointerPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    audio.unlock();
    if (mode === 'intro' || mode === 'endcard') {
      timer = 0;
      advance();
      return;
    }
    if (mode !== 'ready') return;
    e.preventDefault();
    const p = pointerPoint(e);
    drag = { originX: p.x, originY: p.y, x: p.x, y: p.y, id: e.pointerId };
    mode = 'draw';
    applyDrag();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }

  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const p = pointerPoint(e);
    drag.x = p.x;
    drag.y = p.y;
    applyDrag();
  }

  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const p = pointerPoint(e);
    drag.x = p.x;
    drag.y = p.y;
    applyDrag();
    drag = null;
    if (mode === 'draw') loose();
  }

  canvas.addEventListener('pointerdown', onDown, { passive: false });
  canvas.addEventListener('pointermove', onMove, { passive: false });
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  playBtn.addEventListener('click', () => {
    audio.unlock();
    audio.ui();
    startMatch();
  });
  againBtn.addEventListener('click', () => {
    audio.unlock();
    audio.ui();
    startMatch();
  });
  restartBtn.addEventListener('click', () => {
    audio.ui();
    startMatch();
  });
  muteBtn.addEventListener('click', () => {
    muted = !muted;
    save('fletch.muted', muted ? '1' : '0');
    paintMute();
    if (!muted) audio.ui();
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === 'm' || e.key === 'M') {
      muted = !muted;
      save('fletch.muted', muted ? '1' : '0');
      paintMute();
      if (!muted) audio.ui();
    } else if ((e.key === 'r' || e.key === 'R') && mode !== 'menu') {
      startMatch();
    } else if (e.key === 'Enter' && mode === 'menu') {
      audio.unlock();
      startMatch();
    } else if (e.key === ' ' && (mode === 'intro' || mode === 'endcard')) {
      e.preventDefault();
      timer = 0;
      advance();
    }
  });

  window.addEventListener('resize', resize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    acc += dt;
    const step = 1 / 120;
    let guard = 0;
    while (acc >= step && guard < 8) {
      update(step);
      acc -= step;
      guard += 1;
    }
    if (guard === 8) acc = 0;
    draw();
    requestAnimationFrame(frame);
  }

  paintMute();
  syncScore();
  resize();
  syncChrome();
  requestAnimationFrame(frame);
})();

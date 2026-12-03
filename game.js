/* ============================================================
   Me, Again — a 2D cooperation puzzle where the second player
   is your own echo. Canvas 2D, hand-rolled, zero dependencies.
   ============================================================ */
'use strict';

/* ---------------- audio (WebAudio synth, no files) ---------------- */
const AudioSys = {
  ctx: null, muted: false,
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    } catch (e) { this.ctx = null; }
  },
  tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + (delay || 0);
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t0); o.stop(t0 + dur + 0.05);
    } catch (e) { /* audio is decoration only */ }
  },
  step()  { this.tone(190 + Math.random() * 60, 0.07, 'triangle', 0.05); },
  bump()  { this.tone(90, 0.08, 'square', 0.05); },
  push()  { this.tone(120, 0.12, 'sawtooth', 0.06, 70); },
  plate() { this.tone(660, 0.09, 'square', 0.07); this.tone(990, 0.12, 'square', 0.05, null, 0.05); },
  door()  { this.tone(220, 0.28, 'sawtooth', 0.05, 440); },
  loop()  { this.tone(520, 0.35, 'sine', 0.10, 130); this.tone(260, 0.35, 'triangle', 0.06, 65, 0.05); },
  die()   { this.tone(320, 0.4, 'sawtooth', 0.09, 40); },
  absorb(){ this.tone(740, 0.18, 'sine', 0.08, 1180); },
  clear() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.10, null, i * 0.09)); },
  win()   { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.10, null, i * 0.11)); }
};

/* ---------------- level data ----------------
   Legend: # wall   . floor   S start   E exit   T clock tile
           X crate  ^ spikes  % ember (off while plate c is held)
           a/b/c pressure plates   A/B/C doors (open when every
           plate of their channel is held down)                */
const LEVELS = [
{ name: 'First Steps', par: 1, maxEchoes: 0,
  hint: 'Walk to the glowing exit ring. That is all. For now.',
  map: [
    '##########',
    '#........#',
    '#.S....E.#',
    '#........#',
    '#........#',
    '##########' ] },
{ name: 'Hold the Door', par: 2, maxEchoes: 1,
  hint: 'Stand on the plate, wait a few beats (Space), then walk to the lower exit. Next loop, your echo holds the door while you slip through.',
  map: [
    '#############',
    '#.....#.....#',
    '#.S...A..E..#',
    '#.....#.....#',
    '#.a...#.....#',
    '#.....#.....#',
    '#....E#.....#',
    '#############' ] },
{ name: 'The Clock', par: 2, maxEchoes: 1,
  hint: 'The golden clock tile ends your loop the moment you step on it. An echo that finishes its recording standing on the clock returns home safely.',
  map: [
    '#############',
    '#.....#.....#',
    '#.S...A..E..#',
    '#.....#.....#',
    '#.a...#.....#',
    '#.....#.....#',
    '#....T#.....#',
    '#############' ] },
{ name: 'Crate Expectations', par: 1, maxEchoes: 0,
  hint: 'Push the crate onto the plate. A crate holds a plate down forever, no echo required.',
  map: [
    '############',
    '#..........#',
    '#.S..X.....#',
    '#..........#',
    '#..a.......#',
    '#######A####',
    '#....E.....#',
    '############' ] },
{ name: 'Two Hands', par: 2, maxEchoes: 1,
  hint: 'Your echo can push crates too. Record the push, then give your echo time to work before you head for the door.',
  map: [
    '##############',
    '#......#.....#',
    '#.S.X..A..E..#',
    '#......#.....#',
    '#..a...#.....#',
    '#......#.....#',
    '#....E.#.....#',
    '##############' ] },
{ name: 'Spike Strip', par: 2, maxEchoes: 1,
  hint: 'Spikes end your loop attempt, so walk around them. Your echoes are ghosts and drift straight over, but you still have to record their path on foot.',
  map: [
    '#############',
    '#.....#.....#',
    '#.S...A..E..#',
    '#.....#.....#',
    '#.a...#.....#',
    '#.....#.....#',
    '#.^^^.......#',
    '#....E......#',
    '#############' ] },
{ name: 'Double Shift', par: 3, maxEchoes: 2,
  hint: 'Two doors, two plates, two echoes. Each loop, send one more of you deeper in.',
  map: [
    '################',
    '#......#....#..#',
    '#.S....A....B.E#',
    '#......#....#..#',
    '#.a....#..b.#..#',
    '#......#....#..#',
    '#..E...#....#..#',
    '#......#..T.#..#',
    '################' ] },
{ name: 'Both Buttons', par: 3, maxEchoes: 2,
  hint: 'This door only opens while BOTH of its plates are held at the same time. Timing is everything.',
  map: [
    '##############',
    '#......#.....#',
    '#.S....#.....#',
    '#......A..E..#',
    '#.a....#.....#',
    '#......#.....#',
    '#..a...#.....#',
    '#....ET#.....#',
    '##############' ] },
{ name: 'The Long Way', par: 2, maxEchoes: 1,
  hint: 'The plate is far from the door. Your echo holds it, but only for as long as you recorded. Count your steps.',
  map: [
    '##############',
    '#......#.....#',
    '#.S....A..E..#',
    '#......#.....#',
    '#......#.....#',
    '#......#.....#',
    '#.a....#.....#',
    '#....E.#.....#',
    '##############' ] },
{ name: 'Crate and Echo', par: 3, maxEchoes: 2,
  hint: 'One echo works the crate. The other works the plate. You take the doors in order.',
  map: [
    '################',
    '#......#....#..#',
    '#.S.X..A....B.E#',
    '#......#....#..#',
    '#..a...#..b.#..#',
    '#......#....#..#',
    '#....E.#....#..#',
    '#......#..T.#..#',
    '################' ] },
{ name: 'Ember Gate', par: 2, maxEchoes: 1,
  hint: 'Ember tiles burn while their plate is free. A crate on the plate keeps them cold. Follow your echo through the gate it opens.',
  map: [
    '##############',
    '#......#.....#',
    '#.S.X..%..E..#',
    '#......#.....#',
    '#..c...#.....#',
    '#......#.....#',
    '#......#.....#',
    '##############' ] },
{ name: 'Crossfire', par: 3, maxEchoes: 2,
  hint: 'Cross, hold, cross again. Your first echo keeps the far plate warm while your second one slips through behind it.',
  map: [
    '################',
    '#......#....#..#',
    '#.S.X..A....B.E#',
    '#......#....#..#',
    '#..a...#..b.#..#',
    '#......#....#..#',
    '#......#..T.#..#',
    '#......#....#..#',
    '################' ] },
{ name: 'Patience', par: 2, maxEchoes: 1,
  hint: 'Sometimes the only tool you have is waiting. Hold the plate. Count the steps. All of them.',
  map: [
    '###############',
    '#......#......#',
    '#.S....#......#',
    '#......#......#',
    '#.a....A...E..#',
    '#......#......#',
    '#......#......#',
    '#......#......#',
    '#..E...#......#',
    '###############' ] },
{ name: 'Assembly Line', par: 3, maxEchoes: 2,
  hint: 'Two crates, two plates, two doors. Put every version of you on the line.',
  map: [
    '#################',
    '#......#.....#..#',
    '#.S.X..A..X..B.E#',
    '#......#.....#..#',
    '#..a...#..b..#..#',
    '#......#.....#..#',
    '#....E.#....T#..#',
    '#......#.....#..#',
    '#################' ] },
{ name: 'Triple Time', par: 4, maxEchoes: 3,
  hint: 'Three doors in a row. It takes four of you to open a corridor: one per plate, and one to walk it.',
  map: [
    '###################',
    '#.....#.....#...#.#',
    '#.S...A.....B...CE#',
    '#.....#.....#...#.#',
    '#.a...#..b..#.c.#.#',
    '#.....#.....#...#.#',
    '#.E...#..T..#.T.#.#',
    '#.....#.....#...#.#',
    '###################' ] },
{ name: 'Switchback', par: 2, maxEchoes: 1,
  hint: 'The plate is at the bottom. The door is at the top. The window between them is short, so make the recording count.',
  map: [
    '###############',
    '#......#......#',
    '#.S....#......#',
    '#......#......#',
    '#......A...E..#',
    '#......#......#',
    '#......#......#',
    '#.a....#......#',
    '#..^^^^#......#',
    '#..E...#......#',
    '###############' ] },
{ name: 'Relay', par: 4, maxEchoes: 3,
  hint: 'Each floor opens the next. Hand the run down to yourself, three times.',
  map: [
    '#############',
    '#...........#',
    '#.S...a...E.#',
    '#...........#',
    '#####A#######',
    '#...........#',
    '#..E..b.....#',
    '#...........#',
    '######B######',
    '#...........#',
    '#....c....E.#',
    '#...........#',
    '#####C#######',
    '#....E......#',
    '#############' ] },
{ name: 'Me, Again', par: 4, maxEchoes: 3,
  hint: 'Everything you know, all at once: a crate, three plates, three doors, and every you there is.',
  map: [
    '###################',
    '#.....#.....#...#.#',
    '#.SX..A.....B...CE#',
    '#.....#.....#...#.#',
    '#.a...#..b..#.c.#.#',
    '#.....#.....#...#.#',
    '#.E...#..T..#.T.#.#',
    '#.....#.....#...#.#',
    '###################' ] }
];

/* ---------------- persistent progress ---------------- */
const SAVE_KEY = 'meAgain.progress.v1';
let progress = { unlocked: 1, stars: {}, muted: false };
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) { const p = JSON.parse(raw); if (p && p.unlocked) progress = p; }
} catch (e) { /* storage unavailable: play on in-memory */ }
function saveProgress() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch (e) {} }
AudioSys.muted = !!progress.muted;

/* ---------------- game state ---------------- */
const STEP_MS = 150;
const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
const ECHO_COLORS = ['#57e6ff', '#ff7ad9', '#b6ff5e'];

const S = {
  screen: 'title',          // title | howto | select | play | pause | clear | complete
  levelIndex: 0,
  W: 0, H: 0, grid: [],     // grid[y][x] = char
  start: { x: 1, y: 1 },
  plates: {},               // channel -> [{x,y}]
  doors: [],                // [{x,y,channel}]
  initialBoxes: [],
  boxes: [],                // [{x,y,px,py}]
  recordings: [],           // completed loop recordings
  currentRec: [],
  player: null,
  echoes: [],
  stepIndex: 0,
  cleared: false,
  autofinish: false,
  loopsUsedAtClear: 0,
  doorAnim: {},             // channel -> 0..1 open fraction (visual)
  lastStepTime: 0,
  queue: []
};

function tileAt(x, y) {
  if (x < 0 || y < 0 || x >= S.W || y >= S.H) return '#';
  return S.grid[y][x];
}
function boxAt(x, y) { return S.boxes.find(b => b.x === x && b.y === y) || null; }
function channelPressed(ch) {
  const ps = S.plates[ch];
  if (!ps || ps.length === 0) return false;
  return ps.every(p =>
    (S.player && !S.player.absorbed && S.player.x === p.x && S.player.y === p.y) ||
    S.echoes.some(e => !e.absorbed && e.x === p.x && e.y === p.y) ||
    !!boxAt(p.x, p.y));
}
function doorOpen(ch) { return channelPressed(ch); }
function emberActive() { return !channelPressed('c'); }

function loadLevel(idx) {
  const L = LEVELS[idx];
  S.levelIndex = idx;
  S.W = L.map[0].length; S.H = L.map.length;
  S.grid = []; S.plates = {}; S.doors = []; S.initialBoxes = [];
  for (let y = 0; y < S.H; y++) {
    const row = [];
    for (let x = 0; x < S.W; x++) {
      let c = L.map[y][x];
      if (c === 'S') { S.start = { x, y }; c = '.'; }
      else if (c === 'X') { S.initialBoxes.push({ x, y }); c = '.'; }
      else if (c >= 'a' && c <= 'c') { (S.plates[c] = S.plates[c] || []).push({ x, y }); }
      else if (c >= 'A' && c <= 'C') { S.doors.push({ x, y, channel: c.toLowerCase() }); }
      row.push(c);
    }
    S.grid.push(row);
  }
  S.doorAnim = {};
  S.recordings = []; S.currentRec = [];
  S.cleared = false; S.autofinish = false;
  resetWorld();
  updateHUD();
}

function resetWorld() {
  S.boxes = S.initialBoxes.map(b => ({ x: b.x, y: b.y, px: b.x, py: b.y }));
  S.player = { kind: 'player', x: S.start.x, y: S.start.y, px: S.start.x, py: S.start.y, absorbed: false };
  S.echoes = S.recordings.map((rec, i) => ({
    kind: 'echo', idx: i, x: S.start.x, y: S.start.y, px: S.start.x, py: S.start.y, absorbed: false
  }));
  S.stepIndex = 0; S.autofinish = false; S.queue.length = 0;
}

function allEchoesAbsorbed() { return S.echoes.every(e => e.absorbed); }

/* Can a body enter tile (x,y)? doorState is the start-of-step snapshot. */
function bodyCanEnter(x, y, doorState) {
  const t = tileAt(x, y);
  if (t === '#') return false;
  if (t >= 'A' && t <= 'C') return !!doorState[t.toLowerCase()];
  return true;
}
function boxCanEnter(x, y, doorState) {
  const t = tileAt(x, y);
  if (t === '#') return false;
  if (t >= 'A' && t <= 'C') return !!doorState[t.toLowerCase()];
  if (boxAt(x, y)) return false;
  return true;
}
function snapshotDoors() {
  const d = {};
  for (const ch of ['a', 'b', 'c']) d[ch] = doorOpen(ch);
  return d;
}

/* Move one body by dir. Returns 'moved' | 'blocked' | 'absorbed'. */
function moveBody(body, dir, doorState, isPlayer) {
  const [dx, dy] = DIRS[dir];
  const nx = body.x + dx, ny = body.y + dy;
  const bx = boxAt(nx, ny);
  if (bx) {
    const fx = nx + dx, fy = ny + dy;
    if (!boxCanEnter(fx, fy, doorState)) return 'blocked';
    bx.px = bx.x; bx.py = bx.y; bx.x = fx; bx.y = fy;
    const dest = tileAt(fx, fy);
    if (dest === '^' || (dest === '%' && emberActive())) {
      S.boxes.splice(S.boxes.indexOf(bx), 1); // crate lost to the hazard
    }
    if (isPlayer) AudioSys.push();
  } else if (!bodyCanEnter(nx, ny, doorState)) {
    return 'blocked';
  }
  body.px = body.x; body.py = body.y;
  body.x = nx; body.y = ny;
  if (tileAt(nx, ny) === 'E') { body.absorbed = true; spawnBurst(nx, ny, isPlayer ? '#ffb347' : ECHO_COLORS[body.idx % 3], 14); AudioSys.absorb(); return 'absorbed'; }
  return 'moved';
}

function endLoop() {
  S.recordings.push(S.currentRec.slice());
  S.currentRec = [];
  resetWorld();
  AudioSys.loop();
  showBanner('Loop ' + (S.recordings.length + 1) + ' — your echo replays');
  updateHUD();
}
function restartLoopAttempt(msg) {
  S.currentRec = [];
  resetWorld();
  if (msg) showBanner(msg);
  updateHUD();
}
function clearLevel() {
  S.cleared = true;
  S.loopsUsedAtClear = S.recordings.length + 1;
  const par = LEVELS[S.levelIndex].par;
  const stars = S.loopsUsedAtClear <= par ? 3 : (S.loopsUsedAtClear === par + 1 ? 2 : 1);
  const prev = progress.stars[S.levelIndex] || 0;
  if (stars > prev) progress.stars[S.levelIndex] = stars;
  if (S.levelIndex + 2 > progress.unlocked) progress.unlocked = Math.min(LEVELS.length, S.levelIndex + 2);
  saveProgress();
  AudioSys.clear();
  spawnBurst(S.player.x, S.player.y, '#ffd9a0', 40);
  setTimeout(() => { if (S.cleared) showClearScreen(); }, 650);
}

/* After all bodies moved this step: hazards, clock, win/lose logic. */
function resolveStep() {
  const p = S.player;
  // hazards bite only the live player
  if (!p.absorbed) {
    const t = tileAt(p.x, p.y);
    if (t === '^' || (t === '%' && emberActive())) {
      AudioSys.die();
      spawnBurst(p.x, p.y, '#ff5a47', 22);
      restartLoopAttempt('The loop resets. Mind the spikes.');
      return 'died';
    }
  }
  // echoes that finished their recording on the clock tile return home
  for (const e of S.echoes) {
    if (!e.absorbed && S.stepIndex >= S.recordings[e.idx].length && tileAt(e.x, e.y) === 'T') {
      e.absorbed = true; spawnBurst(e.x, e.y, ECHO_COLORS[e.idx % 3], 14); AudioSys.absorb();
    }
  }
  if (p.absorbed) {
    const maxE = LEVELS[S.levelIndex].maxEchoes;
    // A room only clears in a loop where the full cast exists: reaching an
    // exit early just banks the recording and starts the next loop.
    if (allEchoesAbsorbed() && S.recordings.length >= maxE) { clearLevel(); return 'cleared'; }
    if (S.recordings.length < maxE) { endLoop(); return 'looped'; }
    S.autofinish = true; // echoes finish their routes on their own
    return 'autofinish';
  }
  if (tileAt(p.x, p.y) === 'T' && S.recordings.length < LEVELS[S.levelIndex].maxEchoes) {
    endLoop(); return 'looped';
  }
  return 'ok';
}

function channelStates() {
  const o = {};
  for (const ch of ['a', 'b', 'c']) o[ch] = channelPressed(ch);
  return o;
}
function stepSideEffects(before) {
  const after = channelStates();
  for (const ch of ['a', 'b', 'c']) {
    if (after[ch] && !before[ch]) {
      AudioSys.plate();
      for (const d of S.doors) if (d.channel === ch) { spawnBurst(d.x, d.y, '#ffd9a0', 8); AudioSys.door(); }
    }
  }
}

/* One full step: player action drives every echo one recorded action. */
function doStep(action) {
  if (S.screen !== 'play' || S.cleared || S.autofinish) return false;
  if (!S.player || S.player.absorbed) return false;
  if (action === '*') {
    if (S.currentRec.length > 0 && S.recordings.length < LEVELS[S.levelIndex].maxEchoes) { endLoop(); return true; }
    showBanner(S.recordings.length >= LEVELS[S.levelIndex].maxEchoes ? 'No loops left — press R to restart the room' : 'Make a move first, then end the loop');
    return false;
  }
  if (action !== 'W' && !DIRS[action]) return false;
  const doorState = snapshotDoors();
  const before = channelStates();
  let result = 'moved';
  if (action === 'W') {
    S.player.px = S.player.x; S.player.py = S.player.y;
  } else {
    result = moveBody(S.player, action, doorState, true);
    if (result === 'blocked') { AudioSys.bump(); return false; }
  }
  S.currentRec.push(action);
  S.stepIndex++;
  S.lastStepTime = performance.now();
  AudioSys.step();
  for (const e of S.echoes) {
    if (e.absorbed) continue;
    const a = S.recordings[e.idx][S.stepIndex - 1];
    if (!a || a === 'W' || a === '*') { e.px = e.x; e.py = e.y; continue; }
    moveBody(e, a, doorState, false);
  }
  stepSideEffects(before);
  resolveStep();
  updateHUD();
  return true;
}

/* Echo-only step, used while the player is already home safe. */
function doEchoStep() {
  if (!S.autofinish || S.cleared) return;
  const doorState = snapshotDoors();
  const before = channelStates();
  S.stepIndex++;
  S.lastStepTime = performance.now();
  let anyLeft = false;
  for (const e of S.echoes) {
    if (e.absorbed) continue;
    const a = S.recordings[e.idx][S.stepIndex - 1];
    if (a && a !== 'W' && a !== '*') moveBody(e, a, doorState, false);
    else { e.px = e.x; e.py = e.y; }
    if (!e.absorbed && S.stepIndex < S.recordings[e.idx].length) anyLeft = true;
  }
  stepSideEffects(before);
  // clock-tile homecoming for echoes whose recording just ended
  for (const e of S.echoes) {
    if (!e.absorbed && S.stepIndex >= S.recordings[e.idx].length && tileAt(e.x, e.y) === 'T') {
      e.absorbed = true; spawnBurst(e.x, e.y, ECHO_COLORS[e.idx % 3], 14); AudioSys.absorb();
    }
  }
  if (allEchoesAbsorbed()) { S.autofinish = false; clearLevel(); return; }
  const anyRunning = S.echoes.some(e => !e.absorbed && S.stepIndex < S.recordings[e.idx].length);
  if (!anyRunning && !anyLeft) {
    S.autofinish = false;
    restartLoopAttempt('So close — an echo did not make it home. The loop resets.');
  }
}

/* ---------------- particles ---------------- */
const particles = [];
function spawnBurst(tx, ty, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.4;
    particles.push({ x: tx + 0.5, y: ty + 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6,
      life: 1, decay: 0.02 + Math.random() * 0.03, color, size: 0.05 + Math.random() * 0.09 });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt * 8; p.y += p.vy * dt * 8; p.vy += dt * 3.2; p.life -= p.decay * dt * 8;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

/* ---------------- rendering ---------------- */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let TILE = 48, OX = 0, OY = 0;
function computeView() {
  TILE = Math.min(48, Math.floor(720 / Math.max(1, S.W)), Math.floor(528 / Math.max(1, S.H)));
  OX = Math.floor((720 - TILE * S.W) / 2);
  OY = Math.floor((528 - TILE * S.H) / 2);
}
function lerpPos(b, now) {
  const t = Math.min(1, (now - S.lastStepTime) / STEP_MS);
  const e = 1 - Math.pow(1 - t, 2);
  return [b.px + (b.x - b.px) * e, b.py + (b.y - b.py) * e];
}
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function draw(now) {
  ctx.clearRect(0, 0, 720, 528);
  ctx.fillStyle = '#10121c'; ctx.fillRect(0, 0, 720, 528);
  if (!S.grid.length) return;
  computeView();
  const pulse = 0.5 + 0.5 * Math.sin(now / 420);
  // floor + tiles
  for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) {
    const t = S.grid[y][x], px = OX + x * TILE, py = OY + y * TILE;
    if (t === '#') {
      ctx.fillStyle = '#2c3152'; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = '#3a4066'; ctx.fillRect(px, py, TILE, Math.max(3, TILE * 0.16));
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(px, py + TILE - 3, TILE, 3);
      continue;
    }
    ctx.fillStyle = ((x + y) % 2 === 0) ? '#1d2136' : '#20243c';
    ctx.fillRect(px, py, TILE, TILE);
    if (t === 'E') {
      ctx.strokeStyle = '#2ee6a8'; ctx.lineWidth = 3;
      ctx.globalAlpha = 0.55 + 0.45 * pulse;
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.30, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.25;
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.19, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (t === 'T') {
      ctx.fillStyle = '#8a6a1f';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.27, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5c430a'; ctx.lineWidth = 2.5;
      const cx = px + TILE / 2, cy = py + TILE / 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - TILE * 0.18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + TILE * 0.13, cy + TILE * 0.06); ctx.stroke();
    } else if (t === '^') {
      ctx.fillStyle = '#ff5a47';
      for (let i = 0; i < 3; i++) {
        const bx = px + TILE * (0.14 + i * 0.26);
        ctx.beginPath();
        ctx.moveTo(bx, py + TILE * 0.82); ctx.lineTo(bx + TILE * 0.11, py + TILE * 0.22); ctx.lineTo(bx + TILE * 0.22, py + TILE * 0.82);
        ctx.closePath(); ctx.fill();
      }
    } else if (t === '%') {
      const off = !emberActive();
      ctx.fillStyle = off ? '#3d3a35' : (pulse > 0.5 ? '#ff7a2f' : '#e85f1d');
      for (let i = 0; i < 3; i++) {
        const bx = px + TILE * (0.14 + i * 0.26);
        ctx.beginPath();
        ctx.moveTo(bx, py + TILE * 0.84); ctx.lineTo(bx + TILE * 0.11, py + TILE * 0.2); ctx.lineTo(bx + TILE * 0.22, py + TILE * 0.84);
        ctx.closePath(); ctx.fill();
      }
      if (off) { ctx.fillStyle = 'rgba(120,220,255,.85)'; ctx.font = `bold ${Math.round(TILE * 0.3)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('z', px + TILE / 2, py + TILE * 0.42); }
    } else if (t >= 'a' && t <= 'c') {
      const pressed = channelPressed(t);
      ctx.strokeStyle = { a: '#ffb347', b: '#57e6ff', c: '#ff7ad9' }[t];
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.32, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = { a: '#ffb347', b: '#57e6ff', c: '#ff7ad9' }[t];
      ctx.globalAlpha = pressed ? 0.95 : 0.3;
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, TILE * (pressed ? 0.17 : 0.22), 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  // doors (animated)
  for (const d of S.doors) {
    const target = doorOpen(d.channel) ? 1 : 0;
    S.doorAnim[d.channel] = (S.doorAnim[d.channel] || 0) + (target - (S.doorAnim[d.channel] || 0)) * 0.18;
    const open = S.doorAnim[d.channel] || 0;
    const px = OX + d.x * TILE, py = OY + d.y * TILE;
    ctx.fillStyle = '#12141f'; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = { a: '#ffb347', b: '#57e6ff', c: '#ff7ad9' }[d.channel];
    const h = TILE * (1 - open * 0.88);
    for (let i = 0; i < 3; i++) {
      const bx = px + TILE * (0.16 + i * 0.26);
      ctx.fillRect(bx, py + TILE - h, TILE * 0.13, h);
    }
    ctx.fillRect(px, py + TILE - h, TILE, Math.max(2, TILE * 0.07));
  }
  // crates
  for (const b of S.boxes) {
    const [rx, ry] = lerpPos(b, now);
    const px = OX + rx * TILE, py = OY + ry * TILE;
    ctx.fillStyle = '#b07a45'; rr(px + 3, py + 3, TILE - 6, TILE - 6, 5); ctx.fill();
    ctx.strokeStyle = '#6e4520'; ctx.lineWidth = 3; rr(px + 3, py + 3, TILE - 6, TILE - 6, 5); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px + 5, py + 5); ctx.lineTo(px + TILE - 5, py + TILE - 5);
    ctx.moveTo(px + TILE - 5, py + 5); ctx.lineTo(px + 5, py + TILE - 5);
    ctx.stroke();
  }
  // bodies: echoes first, then the player
  for (const e of S.echoes) if (!e.absorbed) drawBody(e, now, ECHO_COLORS[e.idx % 3], true);
  if (S.player && !S.player.absorbed) drawBody(S.player, now, '#ffb347', false);
  // particles
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(OX + p.x * TILE - p.size * TILE / 2, OY + p.y * TILE - p.size * TILE / 2, p.size * TILE, p.size * TILE);
  }
  ctx.globalAlpha = 1;
}
function drawBody(b, now, color, ghost) {
  const [rx, ry] = lerpPos(b, now);
  const px = OX + rx * TILE, py = OY + ry * TILE;
  const bob = Math.sin(now / 260 + (b.idx || 0) * 2) * TILE * 0.02;
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.55;
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(px + TILE / 2, py + TILE * 0.86, TILE * 0.26, TILE * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color;
  rr(px + TILE * 0.24, py + TILE * 0.20 + bob, TILE * 0.52, TILE * 0.60, TILE * 0.16); ctx.fill();
  ctx.fillStyle = ghost ? 'rgba(255,255,255,.85)' : '#221806';
  ctx.beginPath(); ctx.arc(px + TILE * 0.41, py + TILE * 0.44 + bob, TILE * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(px + TILE * 0.59, py + TILE * 0.44 + bob, TILE * 0.045, 0, Math.PI * 2); ctx.fill();
  if (ghost) {
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.font = `bold ${Math.round(TILE * 0.30)}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(String(b.idx + 1), px + TILE / 2, py + TILE * 0.16 + bob);
  }
  ctx.restore();
}

/* ---------------- UI ---------------- */
const $ = id => document.getElementById(id);
const screens = ['title', 'howto', 'select', 'pause', 'clear', 'complete'];
function showScreen(name) {
  S.screen = name;
  for (const n of screens) $('screen-' + n).classList.toggle('hidden', n !== name);
  $('hud').classList.toggle('hidden', !(name === 'play' || name === 'pause'));
  if (name === 'select') buildLevelGrid();
}
let bannerTimer = null;
function showBanner(text, ms) {
  const b = $('banner');
  b.textContent = text; b.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.add('hidden'), ms || 2400);
}
function updateHUD() {
  const L = LEVELS[S.levelIndex];
  $('hud-level').textContent = 'Room ' + (S.levelIndex + 1) + ': ' + L.name;
  $('hud-loops').textContent = 'Loop ' + (S.recordings.length + 1) + ' of ' + (L.maxEchoes + 1);
  $('btn-mute').innerHTML = AudioSys.muted ? '&#128263;' : '&#128266;';
}
function buildLevelGrid() {
  const g = $('level-grid'); g.innerHTML = '';
  LEVELS.forEach((L, i) => {
    const btn = document.createElement('button');
    btn.className = 'lvl-btn';
    const st = progress.stars[i] || 0;
    btn.innerHTML = (i + 1) + '<small>' + (st ? '★'.repeat(st) + '☆'.repeat(3 - st) : (i < progress.unlocked ? '—' : '&#128274;')) + '</small>';
    btn.disabled = i >= progress.unlocked;
    btn.title = L.name;
    btn.onclick = () => { AudioSys.ensure(); startLevel(i); };
    g.appendChild(btn);
  });
}
function startLevel(i) {
  loadLevel(i);
  showScreen('play');
  showBanner('Room ' + (i + 1) + ': ' + LEVELS[i].name, 1800);
}
function showClearScreen() {
  const L = LEVELS[S.levelIndex];
  const stars = S.loopsUsedAtClear <= L.par ? 3 : (S.loopsUsedAtClear === L.par + 1 ? 2 : 1);
  $('clear-title').textContent = 'Room cleared: ' + L.name;
  $('clear-stars').innerHTML = '★'.repeat(stars) + '<span class="dim">' + '★'.repeat(3 - stars) + '</span>';
  $('clear-stats').textContent = 'You used ' + S.loopsUsedAtClear + (S.loopsUsedAtClear === 1 ? ' loop' : ' loops') +
    ' (par ' + L.par + ').' + (S.levelIndex + 1 < LEVELS.length ? '' : '');
  if (S.levelIndex + 1 >= LEVELS.length) {
    const total = Object.values(progress.stars).reduce((a, b) => a + b, 0);
    $('complete-stats').textContent = 'All ' + LEVELS.length + ' rooms cleared, with ' + total + ' of ' + (LEVELS.length * 3) + ' stars.';
    AudioSys.win();
    showScreen('complete');
  } else {
    showScreen('clear');
  }
}

/* ---------------- input ---------------- */
const KEYMAP = {
  ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R',
  KeyW: 'U', KeyS: 'D', KeyA: 'L', KeyD: 'R', Space: 'W'
};
document.addEventListener('keydown', e => {
  AudioSys.ensure();
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (S.screen === 'play') {
    if (e.code === 'Escape' || e.code === 'KeyP') { showScreen('pause'); e.preventDefault(); return; }
    if (e.code === 'KeyR') { S.recordings = []; S.currentRec = []; resetWorld(); showBanner('Room restarted'); updateHUD(); return; }
    if (e.code === 'KeyL' || e.code === 'Enter') { doStep('*'); e.preventDefault(); return; }
    const a = KEYMAP[e.code];
    if (a) { if (S.queue.length < 4) S.queue.push(a); e.preventDefault(); }
  } else if (S.screen === 'pause') {
    if (e.code === 'Escape' || e.code === 'KeyP') showScreen('play');
  } else if (e.code === 'Enter') {
    if (S.screen === 'title') startLevel(Math.min(progress.unlocked, LEVELS.length) - 1);
    else if (S.screen === 'clear') $('btn-next').click();
  }
});
function toggleMute() {
  AudioSys.muted = !AudioSys.muted;
  progress.muted = AudioSys.muted; saveProgress(); updateHUD();
}
$('btn-play').onclick = () => { AudioSys.ensure(); startLevel(Math.min(progress.unlocked, LEVELS.length) - 1); };
$('btn-howto').onclick = () => showScreen('howto');
$('btn-howto-back').onclick = () => showScreen('title');
$('btn-levels').onclick = () => showScreen('select');
$('btn-select-back').onclick = () => showScreen('title');
$('btn-pause').onclick = () => { if (S.screen === 'play') showScreen('pause'); };
$('btn-resume').onclick = () => showScreen('play');
$('btn-restart').onclick = () => { S.recordings = []; S.currentRec = []; resetWorld(); showScreen('play'); updateHUD(); };
$('btn-quit').onclick = () => showScreen('select');
$('btn-mute').onclick = () => toggleMute();
$('btn-hint').onclick = () => {
  const h = $('hud-hint');
  h.textContent = LEVELS[S.levelIndex].hint;
  h.classList.toggle('hidden');
};
$('btn-next').onclick = () => startLevel(Math.min(S.levelIndex + 1, LEVELS.length - 1));
$('btn-replay').onclick = () => startLevel(S.levelIndex);
$('btn-clear-select').onclick = () => showScreen('select');
$('btn-complete-select').onclick = () => showScreen('select');
$('btn-complete-title').onclick = () => showScreen('title');

/* ---------------- main loop ---------------- */
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (S.screen === 'play' && !S.cleared) {
    if (S.autofinish) {
      if (now - S.lastStepTime >= STEP_MS) doEchoStep();
    } else if (S.queue.length && now - S.lastStepTime >= STEP_MS) {
      doStep(S.queue.shift());
    }
  }
  updateParticles(dt);
  draw(now);
  requestAnimationFrame(frame);
}
loadLevel(0);
showScreen('title');
requestAnimationFrame(frame);

/* Test/debug surface (used by the automated verification run). */
window.MA = {
  state: S, levels: LEVELS,
  load: i => { loadLevel(i); S.screen = 'play'; },
  step: a => doStep(a),
  echoStep: () => doEchoStep(),
  resetLevel: () => { S.recordings = []; S.currentRec = []; resetWorld(); }
};

/* ---------------- touch controls ----------------
   On-screen pad for touch devices. Every button dispatches exactly
   the same keydown event (same `code`) the keyboard handler above
   consumes, so the step engine, recordings and level solutions are
   completely untouched. Display is CSS-gated to coarse pointers /
   narrow screens; the .tc-on class below only mirrors play state. */
(function initTouchControls() {
  const wrap = document.getElementById('touch-controls');
  if (!wrap) return;
  function sendKey(code) {
    document.dispatchEvent(new KeyboardEvent('keydown', { code: code, bubbles: true, cancelable: true }));
  }
  wrap.addEventListener('contextmenu', e => e.preventDefault());
  wrap.querySelectorAll('[data-key]').forEach(btn => {
    const code = btn.getAttribute('data-key');
    const repeat = btn.hasAttribute('data-repeat');
    let timer = null;
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
      sendKey(code);
      if (repeat) { stop(); timer = setInterval(() => sendKey(code), 190); }
    });
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointercancel', stop);
    btn.addEventListener('lostpointercapture', stop);
  });
  // Show the pad only while a room is being played (or paused).
  setInterval(() => {
    const s = (window.MA && MA.state) ? MA.state.screen : 'title';
    wrap.classList.toggle('tc-on', s === 'play' || s === 'pause');
  }, 200);
})();


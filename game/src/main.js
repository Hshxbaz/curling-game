// CALL IT COLD — game state machine and input.
// Call your shot (draw / takeout / guard), aim with the mouse, hold to set the weight,
// release to throw, then sweep in rhythm (A D A D) to straighten and stretch the stone.
// Making called shots earns Nerve; at 3+ your broom runs hot. Maren the Metronome
// simulates her options and plays the best one. Hammer, free guards and blank ends
// follow real curling rules.
import { VIEW, SHEET, CENTRE_Y, HOUSE, HACK_X, HOG_FAR_X, TEAMS, CALLS, DIFFICULTIES, STONES_PER_END, clamp, iceForEnd } from './config.js';
import { makeStone, launchStone, stepStones, anyMoving, previewPath } from './physics.js';
import { scoreEnd, throwOrder, nextHammer, callSucceeded, inFreeGuardZone, describeResult } from './rules.js';
import { chooseAiShot } from './ai.js';
import * as audio from './audio.js';
import {
  drawBackground, drawSheet, drawBrushTrails, drawStone, drawBroom, drawAimPreview,
  drawTopBar, drawBottomPanel, drawCountingGlow, drawOverlay, drawScorecard, roundRect,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

let rngState = 987654321;
function rng() { rngState = (rngState * 1103515245 + 12345) % 2147483648; return rngState / 2147483648; }

const state = {
  phase: 'menu', // menu | aim | charging | sliding | aiAim | endOver | matchOver
  paused: false,
  mode: 'ai', // ai | two
  difficultyKey: 'pro',
  totalEnds: 8,
  end: 1,
  hammer: 1,
  score: [0, 0],
  endScores: [],
  stones: [],
  order: [],
  throwIndex: 0,
  current: null,
  active: null,
  aimY: CENTRE_Y - 40,
  power: 0.38,
  spin: 1,
  call: 'draw',
  nerve: 0,
  sweepPower: 0,
  sweepPhase: 0,
  lastSweepKey: '',
  banner: '',
  ice: iceForEnd(1),
  aiTimer: 0,
  aiShot: null,
  snapshot: null,
  removedByThrow: 0,
  hitSomething: false,
  frozen: false,
  messageTimer: 0,
};

function currentTeam() { return state.order[state.throwIndex] ?? 0; }
function isHumanTurn() { return state.mode === 'two' || currentTeam() === 0; }

function startMatch() {
  state.score = [0, 0];
  state.endScores = [];
  state.end = 1;
  state.hammer = 1; // Maren starts with hammer; you throw first and must steal or blank.
  state.nerve = 0;
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.ice = iceForEnd(state.end);
  state.order = throwOrder(state.hammer, STONES_PER_END);
  state.throwIndex = 0;
  state.active = null;
  beginTurn();
  state.banner = `END ${state.end} · ${state.ice.name} — ${TEAMS[currentTeam()].name} to throw${state.hammer === currentTeam() ? ' (hammer)' : ''}`;
}

function beginTurn() {
  const team = currentTeam();
  state.current = makeStone(team, HACK_X, CENTRE_Y);
  state.power = 0.38;
  state.sweepPower = 0;
  state.lastSweepKey = '';
  if (isHumanTurn()) {
    state.phase = 'aim';
    state.banner = `${TEAMS[team].name}: call it (1/2/3), aim, hold to set weight`;
  } else {
    state.phase = 'aiAim';
    state.aiTimer = 1.05;
    state.aiShot = chooseAiShot(state.stones, team, state.ice, DIFFICULTIES[state.difficultyKey], STONES_PER_END - Math.floor(state.throwIndex / 2), rng);
    state.call = state.aiShot.call;
    state.aimY = state.aiShot.aimY;
    state.spin = state.aiShot.spin;
    state.power = state.aiShot.power;
    state.banner = `MAREN calls ${state.aiShot.call.toUpperCase()}…`;
  }
}

function throwCurrent(power) {
  const stone = state.current;
  state.snapshot = state.stones.map((s) => ({ id: s.id, x: s.x, y: s.y, removed: s.removed }));
  state.removedByThrow = 0;
  state.hitSomething = false;
  stone.counted = true;
  state.stones.push(stone);
  state.active = stone;
  state.current = null;
  launchStone(stone, state.aimY, power, state.spin);
  state.phase = 'sliding';
  state.banner = isHumanTurn() || state.mode === 'two'
    ? `${TEAMS[stone.team].name} called ${state.call.toUpperCase()} — sweep with A D A D!`
    : `MAREN's ${state.call} is away…`;
  audio.startSlide();
}

function finishThrow() {
  audio.stopSlide();
  const stone = state.active;
  // Hog-line rule: a stone that never reaches the far hog and touches nothing is removed.
  if (stone && !stone.removed && stone.x < HOG_FAR_X && !state.hitSomething) {
    stone.removed = true;
    state.banner = 'Hogged! The stone never crossed the hog line.';
  }
  // Free guard zone: among the first four stones, an opponent guard cannot be removed.
  let guardViolation = false;
  if (state.throwIndex < 4 && state.snapshot) {
    for (const snap of state.snapshot) {
      const before = state.stones.find((s) => s.id === snap.id);
      if (before && before.team !== stone.team && !snap.removed && before.removed) {
        const ghost = { ...before, x: snap.x, y: snap.y, removed: false };
        if (inFreeGuardZone(ghost)) guardViolation = true;
      }
    }
  }
  if (guardViolation) {
    for (const snap of state.snapshot) {
      const s = state.stones.find((x) => x.id === snap.id);
      if (s) { s.x = snap.x; s.y = snap.y; s.removed = snap.removed; s.vx = 0; s.vy = 0; s.moving = false; }
    }
    stone.removed = true;
    state.banner = 'Free guard zone! Guard restored, thrown stone removed.';
  }
  // Called-shot verdict and Nerve.
  if (!guardViolation && stone.team === 0 && state.mode === 'ai') {
    if (callSucceeded(state.call, stone, state.stones, state.removedByThrow)) {
      state.nerve = Math.min(5, state.nerve + 1);
      state.banner = `Called it! ${state.call.toUpperCase()} made ★ Nerve ${state.nerve}/5`;
      audio.cheer(state.nerve >= 3);
    } else if (!state.banner.startsWith('Hogged')) {
      state.banner = `The ${state.call} didn't come off. Next stone.`;
    }
  }
  state.active = null;
  state.throwIndex++;
  if (state.throwIndex >= state.order.length) {
    finishEnd();
  } else {
    const keep = state.banner;
    beginTurn();
    if (keep && (keep.startsWith('Called') || keep.startsWith('Free') || keep.startsWith('Hogged'))) {
      state.banner = keep;
      state.messageTimer = 1.6;
    }
  }
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  if (result.team !== -1) state.score[result.team] += result.points;
  state.endScores[state.end - 1] = [
    result.team === 0 ? result.points : 0,
    result.team === 1 ? result.points : 0,
  ];
  const oldHammer = state.hammer;
  state.hammer = nextHammer(state.hammer, result);
  if (result.points >= 2) audio.cheer(true);
  if (state.end >= state.totalEnds && state.score[0] !== state.score[1]) {
    state.phase = 'matchOver';
    const winner = state.score[0] > state.score[1] ? 0 : 1;
    state.banner = `${TEAMS[winner].name} WIN ${state.score[winner]}–${state.score[1 - winner]}!`;
  } else {
    if (state.end >= state.totalEnds) {
      state.totalEnds++;
      state.banner = 'Tied! Extra end — hammer decides it.';
    } else {
      state.banner = `END ${state.end}: ${describeResult(result, TEAMS)} Hammer ${oldHammer === state.hammer ? 'stays with' : 'passes to'} ${TEAMS[state.hammer].name}.`;
    }
    state.phase = 'endOver';
  }
}

function nextEnd() {
  state.end++;
  startEnd();
}

// ---- update ----
let lastTime = performance.now();
function update(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!state.paused && !state.frozen) {
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.phase === 'charging') {
      state.power = clamp(state.power + dt / 1.5, 0, 1);
    } else if (state.phase === 'aiAim') {
      state.aiTimer -= dt;
      if (state.aiTimer <= 0) throwCurrent(state.aiShot.power);
    } else if (state.phase === 'sliding') {
      const aiSweeping = state.mode === 'ai' && state.active && state.active.team === 1;
      if (aiSweeping) {
        state.sweepPower = 0.55 + 0.4 * Math.sin(now / 160);
        state.sweepPhase += dt * 14;
        state.lastSweepKey = Math.sin(now / 160) > 0 ? 'a' : 'd';
      } else {
        state.sweepPower = Math.max(0, state.sweepPower - dt * 0.55);
        state.sweepPhase += dt * (4 + state.sweepPower * 16);
      }
      const hotBroom = state.nerve >= 3 && state.active && state.active.team === 0 ? 1.25 : 1;
      const beforeRemoved = new Set(state.stones.filter((s) => s.removed).map((s) => s.id));
      const events = stepStones(state.stones, dt, state.ice, clamp(state.sweepPower * hotBroom, 0, 1), state.active ? state.active.id : -1);
      for (const ev of events) {
        audio.clack(ev.impact);
        if (state.active && (ev.a.id === state.active.id || ev.b.id === state.active.id)) state.hitSomething = true;
      }
      for (const s of state.stones) {
        if (s.removed && !beforeRemoved.has(s.id) && state.active && s.team !== state.active.team) state.removedByThrow++;
      }
      if (state.active) {
        audio.setSlide(Math.hypot(state.active.vx, state.active.vy), state.sweepPower > 0.3);
      }
      if (!anyMoving(state.stones)) finishThrow();
    }
  }
  render();
  requestAnimationFrame(update);
}

// ---- render ----
const menuButtons = [];
function drawButton(x, y, w, label, active, action) {
  ctx.fillStyle = active ? '#ffd65a' : 'rgba(40,80,115,0.95)';
  roundRect(ctx, x, y, w, 44, 11); ctx.fill();
  ctx.fillStyle = active ? '#17324a' : '#ffffff';
  ctx.font = '800 17px "Avenir Next","Segoe UI",system-ui,sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + 22);
  menuButtons.push({ x, y, w, h: 44, action });
}

function render() {
  menuButtons.length = 0;
  drawBackground(ctx);
  drawSheet(ctx);
  drawBrushTrails(ctx, state.stones);
  if ((state.phase === 'aim' || state.phase === 'charging' || state.phase === 'aiAim') && state.current) {
    const call = CALLS.find((c) => c.id === state.call);
    const previewPower = state.phase === 'aim' ? (call.sweet[0] + call.sweet[1]) / 2 : state.power;
    drawAimPreview(ctx, previewPath(state.aimY, previewPower, state.spin, state.ice), currentTeam());
    drawStone(ctx, state.current, false);
    // Broom target marker where the skip holds the broom.
    ctx.strokeStyle = TEAMS[currentTeam()].colour;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(HOUSE.x - 14, state.aimY); ctx.lineTo(HOUSE.x + 14, state.aimY);
    ctx.moveTo(HOUSE.x, state.aimY - 14); ctx.lineTo(HOUSE.x, state.aimY + 14);
    ctx.stroke();
  }
  drawCountingGlow(ctx, state.stones);
  if (state.phase === 'sliding' || state.frozen) {
    drawBroom(ctx, state.active, state.sweepPhase, state.sweepPower);
  }
  drawTopBar(ctx, state);
  drawBottomPanel(ctx, state);
  if (state.phase === 'endOver' || state.phase === 'matchOver') drawScorecard(ctx, state);
  if (state.phase === 'menu') {
    drawOverlay(ctx, 'CALL IT COLD', [
      'Curling where you call the shot out loud — then have to make it.',
      '1/2/3 call DRAW, TAKEOUT or GUARD · mouse aims · Q/E sets the turn',
      'Hold mouse or SPACE to set weight, release to throw',
      'Sweep in rhythm: tap A D A D to straighten and stretch the stone',
      'Made calls earn ★ Nerve — at 3 your broom runs hot',
      'Real rules: hammer, free guard zone, blank ends, extra end if tied',
    ], '');
    drawButton(420, 496, 200, state.mode === 'ai' ? '▶ VS MAREN (AI)' : 'VS MAREN (AI)', state.mode === 'ai', () => { state.mode = 'ai'; });
    drawButton(640, 496, 200, state.mode === 'two' ? '▶ 2 PLAYERS' : '2 PLAYERS', state.mode === 'two', () => { state.mode = 'two'; });
    drawButton(420, 552, 200, `MAREN: ${DIFFICULTIES[state.difficultyKey].label}`, false, () => {
      const keys = Object.keys(DIFFICULTIES);
      state.difficultyKey = keys[(keys.indexOf(state.difficultyKey) + 1) % keys.length];
    });
    drawButton(640, 552, 200, state.totalEnds === 8 ? '8 ENDS (FULL)' : '4 ENDS (QUICK)', false, () => {
      state.totalEnds = state.totalEnds === 8 ? 4 : 8;
    });
    drawButton(520, 608, 240, '▶  START MATCH', true, startMatch);
  } else if (state.phase === 'endOver') {
    drawButton(520, 548, 240, `▶  END ${state.end + 1}`, true, nextEnd);
  } else if (state.phase === 'matchOver') {
    drawOverlay(ctx, state.banner, [
      `Final score — YOU ${state.score[0]} · MAREN ${state.score[1]}`,
      state.score[0] > state.score[1] ? 'You called it cold and made it stick.' : 'Maren the Metronome keeps the sheet. Run it back?',
    ], '');
    drawScorecard(ctx, state);
    drawButton(520, 560, 240, '▶  REMATCH', true, startMatch);
  }
  if (state.paused) {
    drawOverlay(ctx, 'PAUSED', ['P to resume · R to restart match · M for sound'], '');
  }
}

// ---- input ----
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.w / rect.width,
    y: (event.clientY - rect.top) * VIEW.h / rect.height,
  };
}

let lastMouseX = null;
let lastWiggleDir = 0;
canvas.addEventListener('mousemove', (event) => {
  const pos = canvasPos(event);
  if (state.phase === 'aim' || state.phase === 'charging') {
    state.aimY = clamp(pos.y, SHEET.y + 30, SHEET.y + SHEET.h - 30);
  }
  if (state.phase === 'sliding' && lastMouseX !== null) {
    const dx = pos.x - lastMouseX;
    if (Math.abs(dx) > 14) {
      const dir = Math.sign(dx);
      if (lastWiggleDir && dir !== lastWiggleDir) sweepTap(dir < 0 ? 'a' : 'd');
      lastWiggleDir = dir;
    }
  }
  lastMouseX = pos.x;
});

canvas.addEventListener('mousedown', (event) => {
  const pos = canvasPos(event);
  for (const b of menuButtons) {
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) { b.action(); return; }
  }
  // Call buttons in the bottom panel.
  if (state.phase === 'aim' && pos.y > 644 && pos.y < 702) {
    CALLS.forEach((call, i) => {
      const x = 64 + i * 212;
      if (pos.x >= x && pos.x <= x + 196) state.call = call.id;
    });
    return;
  }
  if (state.phase === 'aim' && isHumanTurn()) {
    state.phase = 'charging';
    state.power = 0;
  } else if (state.phase === 'sliding') {
    sweepTap(state.lastSweepKey === 'a' ? 'd' : 'a');
  }
});

window.addEventListener('mouseup', () => {
  if (state.phase === 'charging') {
    if (state.power < 0.05) { state.phase = 'aim'; state.power = 0.38; }
    else throwCurrent(state.power);
  }
});

function sweepTap(key) {
  if (state.phase !== 'sliding') return;
  if (state.mode === 'ai' && state.active && state.active.team === 1) return;
  if (key !== state.lastSweepKey) {
    state.sweepPower = clamp(state.sweepPower + 0.36, 0, 1);
    state.lastSweepKey = key;
    audio.swish();
  } else {
    state.sweepPower = clamp(state.sweepPower + 0.08, 0, 1);
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { audio.toggleMute(); return; }
  if (key === 'p') { state.paused = !state.paused; return; }
  if (key === 'r' && state.phase !== 'menu') { startMatch(); return; }
  if (state.phase === 'menu' && (key === 'enter' || key === ' ')) { startMatch(); return; }
  if (state.phase === 'endOver' && (key === 'enter' || key === ' ')) { nextEnd(); return; }
  if (state.phase === 'matchOver' && key === 'enter') { startMatch(); return; }
  if (state.phase === 'aim' && isHumanTurn()) {
    if (key === '1') state.call = 'draw';
    if (key === '2') state.call = 'takeout';
    if (key === '3') state.call = 'guard';
    if (key === 'q') state.spin = -1;
    if (key === 'e') state.spin = 1;
    if (key === 'arrowup') state.aimY = clamp(state.aimY - 8, SHEET.y + 30, SHEET.y + SHEET.h - 30);
    if (key === 'arrowdown') state.aimY = clamp(state.aimY + 8, SHEET.y + 30, SHEET.y + SHEET.h - 30);
    if (key === ' ' && !event.repeat) { state.phase = 'charging'; state.power = 0; event.preventDefault(); }
  }
  if (state.phase === 'sliding') {
    if (key === 'a' || key === 'arrowleft') sweepTap('a');
    if (key === 'd' || key === 'arrowright') sweepTap('d');
  }
});

window.addEventListener('keyup', (event) => {
  if (event.key === ' ' && state.phase === 'charging') {
    if (state.power < 0.05) { state.phase = 'aim'; state.power = 0.38; }
    else throwCurrent(state.power);
  }
});

// ---- staged screenshots (?shot=cover|aim|sweep|score): real game state, frozen ----
function stagedStone(team, x, y, sweptTrail) {
  const st = makeStone(team, x, y);
  st.counted = true;
  st.angle = x * 0.01 + y * 0.02;
  st.trail = [];
  for (let i = 0; i <= 96; i++) {
    const t = i / 96;
    st.trail.push({
      x: HACK_X + (x - HACK_X) * t,
      y: CENTRE_Y + (y - CENTRE_Y) * t + Math.sin(t * Math.PI) * (y > CENTRE_Y ? 13 : -13),
      swept: sweptTrail && t > 0.45 ? 0.85 : 0,
    });
  }
  return st;
}

function stageShot(name) {
  state.frozen = true;
  state.mode = 'ai';
  state.totalEnds = 8;
  if (name === 'aim') {
    state.end = 2; state.score = [2, 0]; state.hammer = 1; state.ice = iceForEnd(2);
    state.endScores = [[2, 0]];
    state.call = 'draw'; state.nerve = 2; state.power = 0.38; state.spin = 1;
    state.aimY = CENTRE_Y - 58;
    state.stones = [
      stagedStone(0, 918, CENTRE_Y - 46, true),
      stagedStone(1, 1006, CENTRE_Y + 34, false),
      stagedStone(0, 1058, CENTRE_Y - 52, true),
      stagedStone(1, 1096, CENTRE_Y + 62, false),
    ];
    state.order = throwOrder(1, STONES_PER_END); state.throwIndex = 4;
    state.current = makeStone(0, HACK_X, CENTRE_Y);
    state.phase = 'aim';
    state.banner = 'YOU: call it (1/2/3), aim, hold to set weight';
    return;
  }
  if (name === 'score') {
    state.end = 4; state.score = [7, 4]; state.hammer = 1; state.ice = iceForEnd(4);
    state.endScores = [[3, 0], [0, 2], [2, 2], [2, 0]];
    state.call = 'draw'; state.nerve = 4;
    state.stones = [
      stagedStone(0, 1024, CENTRE_Y - 18, true),
      stagedStone(0, 1062, CENTRE_Y + 30, false),
      stagedStone(1, 1098, CENTRE_Y - 58, false),
      stagedStone(1, 918, CENTRE_Y + 52, false),
      stagedStone(0, 958, CENTRE_Y - 84, false),
      stagedStone(1, 990, CENTRE_Y + 88, false),
    ];
    state.order = throwOrder(0, STONES_PER_END); state.throwIndex = 16;
    state.phase = 'endOver';
    state.banner = 'END 4: YOU count 2. Hammer passes to MAREN.';
    return;
  }
  // cover + sweep: mid-slide, brooms working, takeout called.
  const sweepShot = name === 'sweep';
  state.end = 4; state.score = [5, 4]; state.hammer = 0; state.ice = iceForEnd(2);
  state.endScores = [[3, 0], [0, 2], [2, 2]];
  state.call = 'takeout'; state.nerve = 4; state.power = 0.74; state.spin = -1;
  state.stones = [
    stagedStone(1, 918, CENTRE_Y - 40, false),
    stagedStone(0, 966, CENTRE_Y + 58, false),
    stagedStone(1, 1028, CENTRE_Y - 8, false),
    stagedStone(0, 1074, CENTRE_Y + 44, true),
    stagedStone(1, 1104, CENTRE_Y - 66, false),
    stagedStone(0, 1002, CENTRE_Y - 88, false),
  ];
  const active = stagedStone(0, sweepShot ? 806 : 688, CENTRE_Y + 26, true);
  active.moving = true;
  active.vx = 380; active.vy = -26;
  state.stones.push(active);
  state.active = active;
  state.sweepPower = 0.92;
  state.sweepPhase = 2.2;
  state.lastSweepKey = 'd';
  state.order = throwOrder(0, STONES_PER_END); state.throwIndex = 11;
  state.phase = 'sliding';
  state.banner = sweepShot
    ? 'SWEEP! A D A D — straighten it onto her stone!'
    : 'YOU CALLED TAKEOUT — now sweep it home!';
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(update);

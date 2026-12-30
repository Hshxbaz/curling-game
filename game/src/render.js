// All drawing: the sheet from above, house rings, granite stones with team handles,
// polished brush trails, the broom, aim preview, scoreboard and call-the-shot panel.
import { VIEW, SHEET, CENTRE_Y, HOUSE, HACK_X, HOG_NEAR_X, HOG_FAR_X, BACK_X, STONE_R, TEAMS, CALLS, clamp } from './config.js';
import { scoreEnd, inHouse } from './rules.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// Deterministic pebble speckle so the ice looks pebbled, identical every frame.
const PEBBLES = [];
{
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 900; i++) {
    PEBBLES.push({ x: SHEET.x + rnd() * SHEET.w, y: SHEET.y + rnd() * SHEET.h, r: 0.8 + rnd() * 1.7, a: 0.05 + rnd() * 0.13 });
  }
}

export function drawBackground(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#0b1e33');
  g.addColorStop(0.55, '#0e2a44');
  g.addColorStop(1, '#081728');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Arena boards glow behind the sheet.
  ctx.save();
  ctx.shadowColor = 'rgba(80,200,255,0.55)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#dfeef7';
  roundRect(ctx, SHEET.x - 6, SHEET.y - 6, SHEET.w + 12, SHEET.h + 12, 22);
  ctx.fill();
  ctx.restore();
}

export function drawSheet(ctx) {
  const g = ctx.createLinearGradient(SHEET.x, SHEET.y, SHEET.x, SHEET.y + SHEET.h);
  g.addColorStop(0, '#f4fafd');
  g.addColorStop(0.5, '#e7f2f9');
  g.addColorStop(1, '#dcebf5');
  ctx.fillStyle = g;
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18);
  ctx.fill();
  ctx.save();
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18);
  ctx.clip();
  // Long scrape lines down the sheet.
  ctx.strokeStyle = 'rgba(140,180,210,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const y = SHEET.y + 22 + i * 32;
    ctx.beginPath(); ctx.moveTo(SHEET.x, y); ctx.lineTo(SHEET.x + SHEET.w, y + (i % 3 - 1) * 5); ctx.stroke();
  }
  for (const p of PEBBLES) {
    ctx.fillStyle = `rgba(120,165,200,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  drawHouse(ctx);
  // Lines: centre, tee, hog lines, back line.
  ctx.strokeStyle = 'rgba(30,90,140,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.x + 14, CENTRE_Y); ctx.lineTo(SHEET.x + SHEET.w - 14, CENTRE_Y); ctx.stroke();
  ctx.strokeStyle = 'rgba(220,60,50,0.75)';
  ctx.lineWidth = 7;
  for (const x of [HOG_NEAR_X, HOG_FAR_X]) {
    ctx.beginPath(); ctx.moveTo(x, SHEET.y + 8); ctx.lineTo(x, SHEET.y + SHEET.h - 8); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(30,90,140,0.65)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(BACK_X, SHEET.y + 8); ctx.lineTo(BACK_X, SHEET.y + SHEET.h - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(HOUSE.x, SHEET.y + 8); ctx.lineTo(HOUSE.x, SHEET.y + SHEET.h - 8); ctx.stroke();
  // Hack: two footholds.
  ctx.fillStyle = '#23405c';
  roundRect(ctx, HACK_X - 26, CENTRE_Y - 30, 34, 13, 5); ctx.fill();
  roundRect(ctx, HACK_X - 26, CENTRE_Y + 17, 34, 13, 5); ctx.fill();
  text(ctx, 'HACK', HACK_X - 9, CENTRE_Y - 52, 13, 'rgba(35,64,92,0.75)', 'center', 800);
  text(ctx, 'HOG LINE', HOG_FAR_X, SHEET.y + 24, 13, 'rgba(180,40,32,0.8)', 'center', 800);
  text(ctx, 'FREE GUARD ZONE', (HOG_FAR_X + HOUSE.x - HOUSE.rings[0]) / 2, SHEET.y + SHEET.h - 22, 13, 'rgba(35,64,92,0.6)', 'center', 800);
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,60,95,0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18);
  ctx.stroke();
}

function drawHouse(ctx) {
  const ringColours = ['#2b6cb0', '#f7fbfe', '#d63a2f', '#f7fbfe'];
  HOUSE.rings.forEach((r, i) => {
    ctx.fillStyle = ringColours[i];
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.25)';
    ctx.lineWidth = 2; ctx.stroke();
  });
  ctx.fillStyle = '#d63a2f';
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 5, 0, Math.PI * 2); ctx.fill();
}

// Polished lane left by sweeping: bright where the brooms worked, faint elsewhere.
export function drawBrushTrails(ctx, stones) {
  for (const st of stones) {
    if (!st.trail || st.trail.length < 2) continue;
    for (let i = 1; i < st.trail.length; i++) {
      const a = st.trail[i - 1], b = st.trail[i];
      const swept = Math.max(a.swept || 0, b.swept || 0);
      ctx.strokeStyle = swept > 0.25
        ? `rgba(255,196,64,${0.12 + swept * 0.26})`
        : 'rgba(110,160,200,0.28)';
      ctx.lineWidth = swept > 0.25 ? 9 + swept * 8 : 5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
}

export function drawStone(ctx, st, counting) {
  const team = TEAMS[st.team];
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.fillStyle = 'rgba(20,50,80,0.28)';
  ctx.beginPath(); ctx.ellipse(3, 6, STONE_R, STONE_R * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_R + 2);
  g.addColorStop(0, '#fdfefe');
  g.addColorStop(0.55, '#c9d6df');
  g.addColorStop(1, '#7e97a8');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, STONE_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(40,70,95,0.55)';
  ctx.lineWidth = 2; ctx.stroke();
  // Granite speckle.
  ctx.fillStyle = 'rgba(70,95,115,0.5)';
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + st.id * 9;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 10, Math.sin(a) * 10, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  // Team handle, rotated by the stone's spin.
  ctx.rotate(st.angle || 0);
  ctx.fillStyle = team.colour;
  roundRect(ctx, -11, -5, 22, 10, 5); ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (counting) {
    ctx.strokeStyle = 'rgba(255,190,40,0.95)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(st.x, st.y, STONE_R + 6, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// The broom working in front of the sliding stone, swinging with the sweep rhythm.
export function drawBroom(ctx, stone, sweepPhase, sweepPower) {
  if (!stone || !stone.moving) return;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const fx = stone.vx / speed, fy = stone.vy / speed;
  const swing = Math.sin(sweepPhase) * (16 + sweepPower * 22);
  const bx = stone.x + fx * 44 - fy * swing;
  const by = stone.y + fy * 44 + fx * swing;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.atan2(fy, fx) + Math.PI / 2 + Math.sin(sweepPhase) * 0.35);
  // Handle up-screen.
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(20, -52); ctx.stroke();
  // Brush head with bristles.
  ctx.fillStyle = sweepPower > 0.35 ? '#ffd65a' : '#2b6cb0';
  roundRect(ctx, -26, -8, 52, 13, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(240,220,160,0.9)';
  ctx.lineWidth = 2.4;
  for (let i = -26; i <= 26; i += 6) {
    ctx.beginPath(); ctx.moveTo(i, 6); ctx.lineTo(i + Math.sin(sweepPhase) * 4, 17); ctx.stroke();
  }
  ctx.restore();
  if (sweepPower > 0.2) {
    ctx.save();
    ctx.shadowColor = 'rgba(10,40,70,0.85)'; ctx.shadowBlur = 6;
    text(ctx, 'SWEEP!', bx, by - 78, 27, '#ffcf3f', 'center', 900);
    ctx.restore();
  }
}

export function drawAimPreview(ctx, pts, team) {
  ctx.fillStyle = TEAMS[team].colour;
  pts.forEach((p, i) => {
    if (i % 2) return;
    ctx.globalAlpha = 0.85 - i / pts.length * 0.55;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;
  const end = pts[pts.length - 1];
  if (end) {
    ctx.strokeStyle = TEAMS[team].colour;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(end.x, end.y, STONE_R, 0, Math.PI * 2); ctx.stroke();
  }
}

// Top scoreboard: title, end/hammer/ice, running score and stones left.
export function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(8,24,40,0.92)';
  roundRect(ctx, 36, 18, 1208, 74, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,240,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'CALL IT COLD', 58, 46, 30, '#ffffff', 'left', 900);
  text(ctx, 'call the shot · then make it', 58, 74, 14, '#9fd8ef', 'left', 600);
  const mid = `END ${state.end} OF ${state.totalEnds}`;
  text(ctx, mid, 470, 42, 24, '#ffffff', 'center', 900);
  const hammerName = TEAMS[state.hammer].name;
  text(ctx, `🔨 HAMMER: ${hammerName}`, 470, 72, 16, '#ffd65a', 'center', 800);
  text(ctx, state.ice.name, 700, 42, 19, '#9fd8ef', 'center', 900);
  text(ctx, state.ice.note, 700, 70, 13, 'rgba(200,230,245,0.85)', 'center', 600);
  // Score boxes.
  TEAMS.forEach((team, i) => {
    const x = 900 + i * 168;
    ctx.fillStyle = team.dark;
    roundRect(ctx, x, 28, 152, 54, 12); ctx.fill();
    ctx.strokeStyle = team.colour; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, team.name, x + 16, 55, 17, '#ffffff', 'left', 900);
    text(ctx, String(state.score[i]), x + 136, 55, 34, '#ffffff', 'right', 900);
    if (state.hammer === i) text(ctx, '🔨', x + 16, 34, 13, '#ffd65a', 'left', 800);
  });
  // Stones remaining as mini handles under the sheet's top edge.
  const thrown = [0, 0];
  state.stones.forEach((s) => { if (s.counted) thrown[s.team]++; });
  TEAMS.forEach((team, i) => {
    for (let k = 0; k < 8; k++) {
      const x = 58 + k * 26, y = i === 0 ? SHEET.y + 24 : SHEET.y + SHEET.h - 24;
      ctx.globalAlpha = k < 8 - thrown[i] ? 1 : 0.18;
      ctx.fillStyle = '#e8f2f8';
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(40,70,95,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = team.colour;
      roundRect(ctx, x - 7, y - 3, 14, 6, 3); ctx.fill();
      ctx.globalAlpha = 1;
    }
    text(ctx, team.short, 58 + 8 * 26 + 8, i === 0 ? SHEET.y + 24 : SHEET.y + SHEET.h - 24, 13, 'rgba(35,64,92,0.85)', 'left', 900);
  });
}

// Bottom panel: called shot, weight meter with its sweet zone, turn banner, controls.
export function drawBottomPanel(ctx, state) {
  const y = 588;
  ctx.fillStyle = 'rgba(8,24,40,0.92)';
  roundRect(ctx, 36, y, 1208, 194, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,240,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, state.banner, 640, y + 30, 25, '#ffffff', 'center', 900);
  // Call buttons.
  CALLS.forEach((call, i) => {
    const x = 64 + i * 212;
    const active = state.call === call.id;
    ctx.fillStyle = active ? '#ffd65a' : 'rgba(40,80,115,0.85)';
    roundRect(ctx, x, y + 56, 196, 58, 12); ctx.fill();
    if (active) { ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3; ctx.stroke(); }
    text(ctx, call.label, x + 98, y + 76, 20, active ? '#17324a' : '#ffffff', 'center', 900);
    text(ctx, call.hint, x + 98, y + 99, 13, active ? '#3d5a74' : '#b9dcee', 'center', 600);
  });
  // Nerve stars earned by making called shots.
  text(ctx, 'NERVE', 64, y + 140, 14, '#9fd8ef', 'left', 900);
  for (let i = 0; i < 5; i++) {
    text(ctx, i < state.nerve ? '★' : '☆', 140 + i * 30, y + 140, 26, i < state.nerve ? '#ffd65a' : 'rgba(160,200,225,0.5)', 'center', 900);
  }
  text(ctx, state.nerve >= 3 ? 'HOT BROOM: sweeping bites harder' : 'make called shots to heat the broom', 64, y + 168, 13, 'rgba(200,230,245,0.85)', 'left', 600);
  // Weight meter.
  const mx = 730, mw = 450;
  text(ctx, 'WEIGHT', mx, y + 66, 14, '#9fd8ef', 'left', 900);
  text(ctx, state.phase === 'charging' ? 'RELEASE TO THROW!' : 'hold mouse / SPACE, release to throw', mx + mw, y + 66, 13, 'rgba(200,230,245,0.85)', 'right', 600);
  ctx.fillStyle = 'rgba(40,80,115,0.9)';
  roundRect(ctx, mx, y + 80, mw, 30, 9); ctx.fill();
  const call = CALLS.find((c) => c.id === state.call) || CALLS[0];
  ctx.fillStyle = 'rgba(80,230,160,0.75)';
  roundRect(ctx, mx + call.sweet[0] * mw, y + 80, (call.sweet[1] - call.sweet[0]) * mw, 30, 9); ctx.fill();
  const power = clamp(state.power, 0, 1);
  const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
  grad.addColorStop(0, '#2dd4bf'); grad.addColorStop(0.6, '#ffd65a'); grad.addColorStop(1, '#ff5a4e');
  ctx.fillStyle = grad;
  if (power > 0.01) { roundRect(ctx, mx, y + 80, mw * power, 30, 9); ctx.fill(); }
  text(ctx, 'guard', mx + 60, y + 128, 12, 'rgba(200,230,245,0.7)', 'center', 700);
  text(ctx, 'draw weight', mx + 175, y + 128, 12, 'rgba(200,230,245,0.7)', 'center', 700);
  text(ctx, 'takeout weight', mx + 350, y + 128, 12, 'rgba(200,230,245,0.7)', 'center', 700);
  // Spin + sweep rhythm pads.
  text(ctx, `TURN ${state.spin > 0 ? '↻ curls down' : '↺ curls up'}  (Q/E)`, mx, y + 156, 15, '#ffffff', 'left', 800);
  const pads = [['A', state.lastSweepKey === 'a'], ['D', state.lastSweepKey === 'd']];
  pads.forEach(([label, lit], i) => {
    const x = 1050 + i * 66;
    ctx.fillStyle = lit && state.sweepPower > 0.15 ? '#ffd65a' : 'rgba(40,80,115,0.9)';
    roundRect(ctx, x, y + 138, 54, 40, 10); ctx.fill();
    text(ctx, label, x + 27, y + 158, 20, lit && state.sweepPower > 0.15 ? '#17324a' : '#ffffff', 'center', 900);
  });
  text(ctx, 'sweep A D A D', 1110, y + 186, 11, 'rgba(200,230,245,0.8)', 'center', 700);
}

export function drawCountingGlow(ctx, stones) {
  const result = scoreEnd(stones);
  const counting = new Set(result.counting);
  for (const st of stones) if (!st.removed) drawStone(ctx, st, counting.has(st));
  if (result.team !== -1 && stones.some((s) => inHouse(s))) {
    const label = `${TEAMS[result.team].name} COUNTING ${result.points}`;
    ctx.fillStyle = TEAMS[result.team].dark;
    roundRect(ctx, HOUSE.x - 118, SHEET.y + 14, 236, 36, 10); ctx.fill();
    text(ctx, label, HOUSE.x, SHEET.y + 32, 17, '#ffffff', 'center', 900);
  }
}

export function drawOverlay(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(5,16,28,0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = 'rgba(10,32,52,0.97)';
  roundRect(ctx, 290, 150, 700, 500, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,240,0.6)'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, title, 640, 212, 46, '#ffffff', 'center', 900);
  lines.forEach((line, i) => {
    text(ctx, line, 640, 272 + i * 34, 19, i === 0 ? '#ffd65a' : '#d9eef9', 'center', i === 0 ? 800 : 600);
  });
  if (footer) text(ctx, footer, 640, 612, 17, '#9fd8ef', 'center', 800);
}

// End-by-end scorecard shown between ends and at the final.
export function drawScorecard(ctx, state) {
  const x = 390, y = 470, w = 500;
  ctx.fillStyle = 'rgba(8,24,40,0.94)';
  roundRect(ctx, x, y, w, 104, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,240,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  const cols = state.totalEnds;
  const cw = (w - 110) / cols;
  for (let e = 0; e < cols; e++) {
    text(ctx, String(e + 1), x + 100 + cw * e + cw / 2, y + 22, 14, '#9fd8ef', 'center', 800);
  }
  TEAMS.forEach((team, i) => {
    text(ctx, team.short, x + 44, y + 52 + i * 32, 16, team.colour, 'center', 900);
    for (let e = 0; e < cols; e++) {
      const v = state.endScores[e] ? state.endScores[e][i] : null;
      text(ctx, v === null || v === undefined ? '·' : String(v), x + 100 + cw * e + cw / 2, y + 52 + i * 32, 18, '#ffffff', 'center', 900);
    }
  });
}

// Stone physics: friction, spin curl that bites as the stone slows, sweeping that
// straightens the line and stretches the slide, and elastic stone-on-stone collisions.
import { SHEET, STONE_R, BACK_X, clamp } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 1, angle: 0, moving: false, removed: false, trail: [], id: Math.random() };
}

export function launchStone(stone, aimY, power, spin) {
  // power 0..1 maps to 170..600 px/s; aimY is where the broom is held at the far end.
  const speed = 170 + power * 430;
  const dx = 1032 - stone.x;
  const dy = aimY - stone.y;
  const len = Math.hypot(dx, dy);
  stone.vx = (dx / len) * speed;
  stone.vy = (dy / len) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.trail = [{ x: stone.x, y: stone.y, swept: 0 }];
  return speed;
}

// Advance every stone dt seconds. sweep = 0..1 how hard the brooms are working right now.
// Returns collision events [{a,b,impact}] so the caller can play the clack.
export function stepStones(stones, dt, ice, sweep, activeId) {
  const events = [];
  const sub = 4;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const st of stones) {
      if (st.removed || !st.moving) continue;
      const speed = Math.hypot(st.vx, st.vy);
      if (speed < 4) { st.vx = 0; st.vy = 0; st.moving = false; continue; }
      const swept = st.id === activeId ? sweep : 0;
      // Sweeping melts a film: less friction, and the curl is polished away.
      const friction = ice.friction * (1 - 0.10 * swept);
      const decel = Math.min(speed, friction * h);
      st.vx -= (st.vx / speed) * decel;
      st.vy -= (st.vy / speed) * decel;
      // Curl: lateral acceleration from spin, stronger as the stone slows (real curling bite).
      const curlAccel = st.spin * ice.curl * 1900 / (speed + 90) * (1 - 0.65 * swept);
      const px = -st.vy / speed, py = st.vx / speed; // perpendicular to travel
      st.vx += px * curlAccel * h;
      st.vy += py * curlAccel * h;
      st.x += st.vx * h;
      st.y += st.vy * h;
      st.angle += st.spin * h * (0.6 + speed / 300);
      if (st.id === activeId && s === 0) {
        const last = st.trail[st.trail.length - 1];
        if (!last || Math.hypot(st.x - last.x, st.y - last.y) > 4) {
          st.trail.push({ x: st.x, y: st.y, swept });
          if (st.trail.length > 420) st.trail.shift();
        } else if (swept > last.swept) last.swept = swept;
      }
      if (st.y < SHEET.y + STONE_R * 0.4 || st.y > SHEET.y + SHEET.h - STONE_R * 0.4 || st.x > BACK_X + STONE_R) {
        st.removed = true; st.moving = false; st.vx = 0; st.vy = 0;
      }
    }
    // Collisions: equal masses, near-elastic, with a little energy loss.
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i], b = stones[j];
        if (a.removed || b.removed) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy), min = STONE_R * 2;
        if (d === 0 || d >= min) continue;
        const nx = dx / d, ny = dy / d;
        const push = (min - d) / 2;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue;
        const impulse = rel * 0.94;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.moving = Math.hypot(a.vx, a.vy) > 4;
        b.moving = Math.hypot(b.vx, b.vy) > 4;
        b.spin = a.spin * 0.4;
        events.push({ a, b, impact: rel });
      }
    }
  }
  return events;
}

export function anyMoving(stones) { return stones.some((s) => !s.removed && s.moving); }

// Simulate a throw on a cloned sheet (for the aim preview and the AI's shot search).
export function simulateThrow(stones, team, aimY, power, spin, ice) {
  const clones = stones.filter((s) => !s.removed).map((s) => ({ ...s, trail: [] }));
  const thrown = makeStone(team, 158, 339);
  clones.push(thrown);
  launchStone(thrown, aimY, power, spin);
  for (let t = 0; t < 14 && anyMoving(clones); t += 1 / 60) {
    stepStones(clones, 1 / 60, ice, 0, thrown.id);
  }
  return { clones, thrown };
}

export function previewPath(aimY, power, spin, ice) {
  const ghost = makeStone(0, 158, 339);
  launchStone(ghost, aimY, power, spin);
  const pts = [{ x: ghost.x, y: ghost.y }];
  for (let t = 0; t < 14 && ghost.moving; t += 1 / 60) {
    stepStones([ghost], 1 / 60, ice, 0, ghost.id);
    if (t % 0.12 < 1 / 60) pts.push({ x: ghost.x, y: ghost.y });
    if (ghost.x > 1180) break;
  }
  return pts;
}

export function powerForDistance(distancePx, ice) {
  const speed = Math.sqrt(2 * ice.friction * distancePx);
  return clamp((speed - 170) / 430, 0.05, 1);
}

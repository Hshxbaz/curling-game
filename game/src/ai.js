// Maren the Metronome: the AI skip. She simulates candidate shots on a cloned sheet —
// draws to the button, takeouts on your best stone, guards when she is counting —
// scores each resulting sheet, and plays the best with human-sized error.
import { HOUSE, CENTRE_Y, clamp } from './config.js';
import { simulateThrow, powerForDistance } from './physics.js';
import { scoreEnd, inHouse, distanceToButton } from './rules.js';

function evaluateSheet(clones, team) {
  const result = scoreEnd(clones);
  let value = 0;
  if (result.team === team) value += result.points * 100;
  else if (result.team !== -1) value -= result.points * 100;
  // Tie-breakers: closeness of our best, guards in front, stones alive in the house.
  const ours = clones.filter((s) => s.team === team && inHouse(s));
  const theirs = clones.filter((s) => s.team !== team && inHouse(s));
  if (ours.length) value += 30 - Math.min(...ours.map(distanceToButton)) * 0.18;
  value += ours.length * 6 - theirs.length * 5;
  value += clones.filter((s) => s.team === team && !s.removed && s.x > 850 && s.x < HOUSE.x - 90).length * 4;
  return value;
}

export function chooseAiShot(stones, team, ice, difficulty, stonesLeft, rng) {
  const candidates = [];
  const drawPower = powerForDistance(HOUSE.x - 158, ice);
  // Draws: to the button and either side of it, both turns.
  for (const offset of [-52, -26, 0, 26, 52]) {
    for (const spin of [-1, 1]) {
      candidates.push({ call: 'draw', aimY: CENTRE_Y + offset - spin * 46, power: drawPower, spin });
    }
  }
  // Takeouts on the opponent's counting stones, firm weight.
  const targets = stones.filter((s) => s.team !== team && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b)).slice(0, 3);
  for (const t of targets) {
    const aimY = t.y + (t.y > CENTRE_Y ? 6 : -6);
    candidates.push({ call: 'takeout', aimY, power: clamp(drawPower + 0.34, 0, 1), spin: t.y > CENTRE_Y ? -1 : 1 });
    candidates.push({ call: 'takeout', aimY: t.y, power: clamp(drawPower + 0.22, 0, 1), spin: 1 });
  }
  // Guards when ahead in the end or early.
  if (stonesLeft > 2) {
    for (const offset of [-34, 0, 34]) {
      candidates.push({ call: 'guard', aimY: CENTRE_Y + offset, power: powerForDistance(760, ice), spin: offset > 0 ? -1 : 1 });
    }
  }
  let best = null;
  for (const c of candidates) {
    const { clones } = simulateThrow(stones, team, c.aimY, c.power, c.spin, ice);
    const value = evaluateSheet(clones, team) + rng() * 4;
    if (!best || value > best.value) best = { ...c, value };
  }
  // Human error, scaled by difficulty: aim wander and weight wander.
  best.aimY += (rng() * 2 - 1) * difficulty.aiError;
  best.power = clamp(best.power * (1 + (rng() * 2 - 1) * difficulty.aiWeightError), 0.05, 1);
  return best;
}

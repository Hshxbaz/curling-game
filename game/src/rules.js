// Curling rules: who is counting, free-guard protection, hammer and end scoring.
import { HOUSE, HOG_FAR_X, STONE_R } from './config.js';

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function inHouse(stone) {
  return !stone.removed && distanceToButton(stone) <= HOUSE.rings[0] + STONE_R * 0.55;
}

export function inFreeGuardZone(stone) {
  return !stone.removed && stone.x > HOG_FAR_X && !inHouse(stone) && stone.x < HOUSE.x;
}

// Stones ranked closest-first; the counting team owns every stone closer than the
// opponent's best. Returns { team, points, counting:[stone...] } or a blank end.
export function scoreEnd(stones) {
  const ranked = stones.filter(inHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (!ranked.length) return { team: -1, points: 0, counting: [] };
  const team = ranked[0].team;
  const counting = [];
  for (const st of ranked) {
    if (st.team !== team) break;
    counting.push(st);
  }
  return { team, points: counting.length, counting };
}

// Shot order for an end: the team without hammer throws first, hammer throws last.
export function throwOrder(hammerTeam, stonesPerEnd) {
  const order = [];
  const first = 1 - hammerTeam;
  for (let i = 0; i < stonesPerEnd; i++) order.push(first, hammerTeam);
  return order;
}

// Next end's hammer: scoring team gives it up; a blank end keeps it where it is.
export function nextHammer(hammerTeam, result) {
  if (result.team === -1) return hammerTeam;
  return 1 - result.team;
}

// Did the called shot come off? Judged on the sheet after everything stops.
export function callSucceeded(callId, thrown, stones, removedByThrow) {
  if (!thrown || thrown.removed) return callId === 'takeout' && removedByThrow > 0;
  if (callId === 'draw') return inHouse(thrown);
  if (callId === 'guard') return inFreeGuardZone(thrown);
  if (callId === 'takeout') return removedByThrow > 0;
  return false;
}

export function describeResult(result, teams) {
  if (result.team === -1) return 'Blank end — hammer stays put.';
  return `${teams[result.team].name} count ${result.points}.`;
}

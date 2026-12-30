// Sheet geometry, teams and the ice conditions that change every end.
export const VIEW = { w: 1280, h: 800 };
export const SHEET = { x: 36, y: 108, w: 1208, h: 462 };
export const CENTRE_Y = SHEET.y + SHEET.h / 2;
export const HOUSE = { x: 1032, y: CENTRE_Y, rings: [118, 79, 41, 15] };
export const HACK_X = 158;
export const HOG_NEAR_X = 338;
export const HOG_FAR_X = 862;
export const BACK_X = 1178;
export const STONE_R = 17;
export const STONES_PER_END = 8;

export const TEAMS = [
  { id: 0, name: 'YOU', short: 'YOU', colour: '#0fb5a8', dark: '#066e66', light: '#8ff5ea' },
  { id: 1, name: 'MAREN', short: 'MAR', colour: '#ff5a4e', dark: '#a8231a', light: '#ffb3ab' },
];

// friction = deceleration px/s^2, curl = lateral bite, label shown on the scoreboard.
export const ICE_CONDITIONS = [
  { name: 'KEEN ICE', note: 'fast sheet, stones run long', friction: 46, curl: 1.0 },
  { name: 'SWINGY ICE', note: 'big curl late in the slide', friction: 55, curl: 1.45 },
  { name: 'HEAVY ICE', note: 'slow sheet, throw firm weight', friction: 68, curl: 0.8 },
  { name: 'STRAIGHT ICE', note: 'little curl, aim at the broom', friction: 52, curl: 0.55 },
];

export const CALLS = [
  { id: 'draw', label: '1 · DRAW', hint: 'rest in the house', sweet: [0.24, 0.44] },
  { id: 'takeout', label: '2 · TAKEOUT', hint: 'remove a rival stone', sweet: [0.52, 0.78] },
  { id: 'guard', label: '3 · GUARD', hint: 'stop in front of the house', sweet: [0.12, 0.28] },
];

export const DIFFICULTIES = {
  club: { label: 'CLUB', aiError: 26, aiWeightError: 0.055 },
  pro: { label: 'PRO', aiError: 14, aiWeightError: 0.03 },
  world: { label: 'WORLD', aiError: 7, aiWeightError: 0.016 },
};

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function iceForEnd(end) { return ICE_CONDITIONS[(end - 1) % ICE_CONDITIONS.length]; }

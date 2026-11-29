// Emberfall Vale: every tuning number and colour in one place. The view is a fixed
// 1280x720 window onto a larger world; the camera follows the player, so no rule
// below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2200, height: 1500 };
export const STEP = 1 / 60;

/** Seconds in one full day: 54 s of daylight, 12 s of dusk, 24 s of night, 6 s of dawn. */
export const DAY_LENGTH = 96;
/** Survive this many days and the Vale is yours. */
export const DAYS_TO_WIN = 3;

export const PLAYER = {
  radius: 16,
  speed: 235,
  rainSpeed: 205,
  swingCooldown: 0.38,
  swingRange: 96,
  swingArc: 1.15,
  hatchetDamage: 1,
};

export const NEEDS = {
  hungerDrain: 0.55,
  hungerDrainByFire: 0.3,
  starveDamage: 2.5,
  healRate: 1.4,
  healHungerAbove: 50,
  berryFood: 26,
  roastFood: 58,
};

export const NODES = {
  tree: { amount: 3, radius: 22, gives: 'wood' },
  rock: { amount: 3, radius: 20, gives: 'stone' },
  bush: { amount: 3, radius: 18, gives: 'berry' },
  flint: { amount: 2, radius: 14, gives: 'flint' },
};

export const CREATURES = {
  wolf: { hp: 3, speed: 148, damage: 16, attackRange: 44, attackCooldown: 1.1, score: 25 },
  bat: { hp: 1, speed: 195, damage: 8, attackRange: 38, attackCooldown: 0.9, score: 10 },
  deer: { hp: 2, speed: 250, damage: 0, attackRange: 0, attackCooldown: 0, score: 15 },
};

export const PALETTE = {
  backdrop: '#0d1420',
  grass: '#4a7a3d',
  grassDark: '#45743a',
  grassLight: '#4f8142',
  dirt: '#7a5c3d',
  pond: '#3d7a8c',
  pondEdge: '#6fa8b8',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2c5e2a',
  treeLeafLight: '#3f7d36',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berryBush: '#2f6b2f',
  berry: '#d94f5c',
  flint: '#b9b9c4',
  fire: '#ff9a3c',
  fireCore: '#ffd23c',
  playerCloak: '#c96a2e',
  playerHood: '#8a4a1f',
  playerSkin: '#e8b98a',
  wolf: '#7d838e',
  wolfDark: '#565b66',
  bat: '#4a3a5e',
  deer: '#b08a4f',
  deerDark: '#8a6a38',
  panel: 'rgba(16, 22, 34, 0.88)',
  panelEdge: '#d8b25c',
  text: '#f2ead8',
  muted: '#b8b09a',
  health: '#e5534b',
  hunger: '#f2a33c',
  night: 'rgba(8, 12, 34, 0.62)',
  dusk: 'rgba(40, 20, 60, 0.28)',
  dawn: 'rgba(255, 170, 90, 0.12)',
  rain: 'rgba(174, 194, 224, 0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'emberfall-vale.best-days';

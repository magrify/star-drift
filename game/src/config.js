// Star Drift tuning. The view is a fixed 1280x720 logical canvas; the world itself is far
// larger, and the camera follows the ship through it.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 4200, height: 3000 };
export const STEP = 1 / 60;

export const SHIP = {
  radius: 13,
  turnRate: 3.4,
  thrust: 260,
  maxSpeed: 340,
  damping: 0.35,
  fuelUse: 1.6,
  brakeDrag: 2.6,
};

export const PLANET_COUNT = 9;
export const SCAN_RANGE = 150;
export const SCAN_SECONDS = 2.2;
export const PICKUP_COUNT = 26;
export const ASTEROID_COUNT = 34;

export const GOAL_SCANS = 6;

export const PALETTE = {
  space: '#050914',
  nebulaA: '#16264d',
  nebulaB: '#2b174d',
  star: '#dbeafe',
  text: '#eef4ff',
  muted: '#93a5c4',
  accent: '#5eead4',
  warn: '#fbbf24',
  danger: '#f87171',
  panel: '#0d1626ee',
  fuel: '#f59e0b',
  hull: '#34d399',
  credit: '#facc15',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'star-drift.best';

export const PLANET_NAMES = [
  'Kepler Vale', 'Ostra', 'Veyra', 'Nilo Prime', 'Cinder Hollow',
  'Aurel', 'Tessaline', 'Morrow Deep', 'Ilex', 'Pale Comet',
  'Sable Reach', 'Orison', 'Vel Ankor', 'Dune Minor',
];
export const PLANET_KINDS = ['ocean', 'desert', 'jungle', 'ice', 'lava', 'crystal'];

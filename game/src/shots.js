// Deterministic screenshot scenes behind ?shot=start|play|end&seed=1. Each scene runs the
// real simulation with a simple pilot that steers toward the nearest unscanned planet
// and thrusts in bursts, so every frame is a frame a real run can produce.

import { STEP } from './config.js';
import { SCREEN_COMPLETE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const NO_INPUT = { left: false, right: false, up: false, down: false };

function pilotInput(state) {
  let target = null; let best = Infinity;
  for (const planet of state.planets) {
    if (planet.scanned) continue;
    const d = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
    if (d < best) { best = d; target = planet; }
  }
  if (!target) return NO_INPUT;
  const want = Math.atan2(target.y - state.ship.y, target.x - state.ship.x);
  let diff = want - state.ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return {
    left: diff < -0.12, right: diff > 0.12,
    up: Math.abs(diff) < 0.7 && best > target.radius + 90,
    down: Math.abs(diff) >= 0.7,
  };
}

export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < 4 / STEP; i += 1) world.step(STEP, NO_INPUT, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Fly toward the first planet, then hold nearby while the scan runs partway.
    for (let i = 0; i < 60 / STEP; i += 1) {
      world.step(STEP, pilotInput(world.state), false);
      if (world.state.scanTarget && world.state.scanProgress > 0.45) break;
      if (world.state.scanned >= 1) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.credits };
  }
  // End scene: keep flying the pilot until the expedition completes (or time runs out).
  for (let i = 0; i < 900 / STEP; i += 1) {
    const events = world.step(STEP, pilotInput(world.state), false);
    if (world.state.complete || world.state.over) break;
    void events;
  }
  return {
    screen: world.state.complete ? SCREEN_COMPLETE : SCREEN_PLAY,
    best: world.state.credits,
  };
}

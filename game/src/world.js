// Star Drift world: one procedural sector per seed. Nine planets wait to be scanned,
// drifting asteroids punish careless flying, and floating pickups keep the ship alive.
// Scan six planets to complete the expedition. Credits earned from scans and pickups
// buy automatic upgrades: a stronger engine, then a shield, then a faster scanner.

import {
  ASTEROID_COUNT, GOAL_SCANS, PICKUP_COUNT, PLANET_COUNT, PLANET_KINDS, PLANET_NAMES,
  SCAN_RANGE, SCAN_SECONDS, SHIP, WORLD,
} from './config.js';
import { pick, range } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HIT = 4;
export const EVENT_COMPLETE = 8;
export const EVENT_OVER = 16;
export const EVENT_UPGRADE = 32;

const KIND_FUEL = 'fuel';
const KIND_CRYSTAL = 'crystal';
const KIND_DATA = 'data';
export { KIND_FUEL, KIND_CRYSTAL, KIND_DATA };

const PLANET_COLORS = {
  ocean: ['#2563eb', '#38bdf8'], desert: ['#b45309', '#fbbf24'],
  jungle: ['#15803d', '#4ade80'], ice: ['#7dd3fc', '#e0f2fe'],
  lava: ['#7f1d1d', '#f97316'], crystal: ['#6d28d9', '#c4b5fd'],
};

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createWorld(random) {
  const ship = {
    x: WORLD.width / 2, y: WORLD.height / 2, vx: 0, vy: 0,
    angle: -Math.PI / 2, radius: SHIP.radius, thrusting: false, invulnerable: 0,
  };
  const state = {
    ship, planets: [], asteroids: [], pickups: [], stars: [],
    fuel: 100, hull: 100, credits: 0, scanned: 0, time: 0,
    scanTarget: null, scanProgress: 0, upgrades: [], message: '',
    messageTime: 0, complete: false, over: false, stranded: 0,
  };

  function buildGalaxy() {
    state.planets = [];
    state.asteroids = [];
    state.pickups = [];
    state.stars = [];
    const usedNames = [...PLANET_NAMES];
    for (let i = 0; i < PLANET_COUNT; i += 1) {
      let x = 0; let y = 0; let ok = false;
      for (let tries = 0; tries < 40 && !ok; tries += 1) {
        x = range(random, 260, WORLD.width - 260);
        y = range(random, 260, WORLD.height - 260);
        ok = Math.hypot(x - ship.x, y - ship.y) > 420
          && state.planets.every((p) => Math.hypot(p.x - x, p.y - y) > 560);
      }
      const nameIndex = Math.floor(random() * usedNames.length);
      const name = usedNames.splice(nameIndex, 1)[0];
      const kind = pick(random, PLANET_KINDS);
      state.planets.push({
        x, y, name, kind, radius: range(random, 34, 58),
        colors: PLANET_COLORS[kind], scanned: false,
        value: 40 + Math.floor(random() * 50),
        moons: Math.floor(random() * 3),
      });
    }
    for (let i = 0; i < ASTEROID_COUNT; i += 1) {
      state.asteroids.push({
        x: range(random, 60, WORLD.width - 60), y: range(random, 60, WORLD.height - 60),
        vx: range(random, -22, 22), vy: range(random, -22, 22),
        radius: range(random, 10, 26), spin: range(random, 0, Math.PI * 2),
      });
    }
    const kinds = [KIND_FUEL, KIND_FUEL, KIND_CRYSTAL, KIND_DATA];
    for (let i = 0; i < PICKUP_COUNT; i += 1) {
      state.pickups.push({
        x: range(random, 80, WORLD.width - 80), y: range(random, 80, WORLD.height - 80),
        kind: pick(random, kinds), active: true, bob: range(random, 0, Math.PI * 2),
      });
    }
    for (let i = 0; i < 420; i += 1) {
      state.stars.push({
        x: range(random, 0, WORLD.width), y: range(random, 0, WORLD.height),
        size: range(random, 0.6, 2.2), tw: range(random, 0, Math.PI * 2),
      });
    }
  }

  function reset() {
    ship.x = WORLD.width / 2; ship.y = WORLD.height / 2;
    ship.vx = 0; ship.vy = 0; ship.angle = -Math.PI / 2;
    ship.thrusting = false; ship.invulnerable = 0;
    state.fuel = 100; state.hull = 100; state.credits = 0; state.scanned = 0;
    state.time = 0; state.scanTarget = null; state.scanProgress = 0;
    state.upgrades = []; state.message = ''; state.messageTime = 0;
    state.complete = false; state.over = false; state.stranded = 0;
    buildGalaxy();
  }

  function say(text) {
    state.message = text;
    state.messageTime = 3.2;
  }

  function maybeUpgrade(events) {
    const owned = state.upgrades;
    if (state.credits >= 80 && !owned.includes('engine')) {
      owned.push('engine'); say('Upgrade installed: Ion Engine. Top speed up.'); return events | EVENT_UPGRADE;
    }
    if (state.credits >= 160 && !owned.includes('shield')) {
      owned.push('shield'); say('Upgrade installed: Aegis Shield. Asteroid damage halved.'); return events | EVENT_UPGRADE;
    }
    if (state.credits >= 260 && !owned.includes('scanner')) {
      owned.push('scanner'); say('Upgrade installed: Rapid Scanner. Scans twice as fast.'); return events | EVENT_UPGRADE;
    }
    return events;
  }

  // One fixed step. `input` is {left, right, up, down} booleans. With `idle` set (title
  // backdrop) the ship drifts and nothing can be scanned, collected or damaged.
  function step(dt, input, idle) {
    let events = 0;
    state.time += dt;
    if (state.messageTime > 0) state.messageTime -= dt;
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    const turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    ship.angle += turn * SHIP.turnRate * dt;
    ship.thrusting = Boolean(input.up) && state.fuel > 0 && !idle;
    if (ship.thrusting) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelUse * dt);
    }
    if (input.down) {
      ship.vx -= ship.vx * SHIP.brakeDrag * dt;
      ship.vy -= ship.vy * SHIP.brakeDrag * dt;
    }
    const drag = Math.max(0, 1 - SHIP.damping * dt);
    ship.vx *= drag; ship.vy *= drag;
    const maxSpeed = SHIP.maxSpeed * (state.upgrades.includes('engine') ? 1.35 : 1);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > maxSpeed) {
      ship.vx = (ship.vx / speed) * maxSpeed;
      ship.vy = (ship.vy / speed) * maxSpeed;
    }
    ship.x = Math.min(WORLD.width - 30, Math.max(30, ship.x + ship.vx * dt));
    ship.y = Math.min(WORLD.height - 30, Math.max(30, ship.y + ship.vy * dt));

    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt; rock.y += rock.vy * dt; rock.spin += dt * 0.4;
      if (rock.x < 20 || rock.x > WORLD.width - 20) rock.vx *= -1;
      if (rock.y < 20 || rock.y > WORLD.height - 20) rock.vy *= -1;
      if (!idle && ship.invulnerable === 0 && distance(ship, rock) < ship.radius + rock.radius - 4) {
        const damage = state.upgrades.includes('shield') ? 9 : 18;
        state.hull = Math.max(0, state.hull - damage);
        ship.invulnerable = 1.4;
        ship.vx = -ship.vx * 0.6; ship.vy = -ship.vy * 0.6;
        say(`Asteroid hit. Hull at ${Math.round(state.hull)} percent.`);
        events |= EVENT_HIT;
        if (state.hull <= 0) { state.over = true; events |= EVENT_OVER; }
      }
    }

    if (!idle) {
      for (const item of state.pickups) {
        if (!item.active) continue;
        item.bob += dt * 2;
        if (distance(ship, item) < ship.radius + 18) {
          item.active = false;
          if (item.kind === KIND_FUEL) { state.fuel = Math.min(100, state.fuel + 28); say('Fuel cell recovered. Tanks topped up.'); }
          if (item.kind === KIND_CRYSTAL) { state.credits += 25; say('Crystal cluster sold. +25 credits.'); }
          if (item.kind === KIND_DATA) { state.credits += 15; say('Data core recovered. +15 credits.'); }
          events |= EVENT_PICKUP;
          events = maybeUpgrade(events);
        }
      }

      let nearest = null;
      for (const planet of state.planets) {
        if (planet.scanned) continue;
        const d = distance(ship, planet) - planet.radius;
        if (d < SCAN_RANGE && (nearest === null || d < nearest.d)) nearest = { planet, d };
      }
      if (nearest) {
        if (state.scanTarget !== nearest.planet) { state.scanTarget = nearest.planet; state.scanProgress = 0; }
        const rate = state.upgrades.includes('scanner') ? 2 : 1;
        state.scanProgress += (dt / SCAN_SECONDS) * rate;
        if (state.scanProgress >= 1) {
          const planet = nearest.planet;
          planet.scanned = true;
          state.scanned += 1;
          state.credits += planet.value;
          state.scanTarget = null; state.scanProgress = 0;
          say(`Scanned ${planet.name}, a ${planet.kind} world. +${planet.value} credits.`);
          events |= EVENT_SCAN;
          events = maybeUpgrade(events);
          if (state.scanned >= GOAL_SCANS) { state.complete = true; events |= EVENT_COMPLETE; }
        }
      } else {
        state.scanTarget = null; state.scanProgress = 0;
      }

      if (state.fuel <= 0 && speed < 12) {
        state.stranded += dt;
        if (state.stranded > 4) { state.over = true; events |= EVENT_OVER; }
      } else state.stranded = 0;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}

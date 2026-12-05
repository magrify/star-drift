# Star Drift

A space exploration game on a canvas. Each run generates a fresh sector with nine planets, drifting asteroids, fuel cells, crystal clusters and data cores. Fly the sector, hold position near a planet to scan it, and chart six planets to complete the expedition.

Scanning and salvage pay credits. Credits install upgrades on their own as you earn: an Ion Engine for speed, an Aegis Shield that halves asteroid damage, and a Rapid Scanner that scans twice as fast. Asteroids cost hull, thrust costs fuel, and running dry with no way to reach a fuel cell ends the run.

## Quickstart

One command, Node 22 or later, no install and no build step:

```
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

Steer and thrust with the arrow keys or WASD. Down or S brakes. P pauses, R restarts a run. Stay inside a planet's scan ring until the ring fills to chart it.

## Hand-in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## Layout

- `game/index.html` - the page, a canvas and a status line.
- `game/src/config.js` - sector size, ship tuning, scan rules and colours.
- `game/src/world.js` - procedural galaxy generation, flight, scanning, pickups, asteroids and upgrades.
- `game/src/render.js` - camera, planets, ship, HUD, minimap and the title, pause, complete and lost screens.
- `game/src/input.js` - keyboard input, held keys plus one-shot actions.
- `game/src/shots.js` - the deterministic screenshot scenes behind `?shot=start|play|end&seed=1`.
- `game/src/main.js` - boot and the fixed-step game loop.
- `vendor/makefun-game.ts` - the dossier library used by the hand-in program.

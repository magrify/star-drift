// Star Drift renderer: camera follows the ship, stars parallax behind it, planets are
// drawn with a lit side and a dark side, and the HUD keeps fuel, hull, credits and scan
// progress in view at all times. A minimap in the corner shows the whole sector.

import { FONT, GOAL_SCANS, PALETTE, SCAN_RANGE, VIEW, WORLD } from './config.js';
import { KIND_CRYSTAL, KIND_DATA, KIND_FUEL } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    view.x = (canvas.width - VIEW.width * view.scale) / 2;
    view.y = (canvas.height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', weight = 400) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    text(label, x, y - 6, 13, PALETTE.muted);
  }

  function drawWorld(state) {
    const ship = state.ship;
    const camX = Math.min(WORLD.width - VIEW.width, Math.max(0, ship.x - VIEW.width / 2));
    const camY = Math.min(WORLD.height - VIEW.height, Math.max(0, ship.y - VIEW.height / 2));
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    const neb = ctx.createRadialGradient(ship.x - camX, ship.y - camY, 60, ship.x - camX, ship.y - camY, 620);
    neb.addColorStop(0, PALETTE.nebulaA);
    neb.addColorStop(0.6, PALETTE.nebulaB);
    neb.addColorStop(1, 'transparent');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    for (const star of state.stars) {
      const sx = star.x - camX; const sy = star.y - camY;
      if (sx < -4 || sy < -4 || sx > VIEW.width + 4 || sy > VIEW.height + 4) continue;
      ctx.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(state.time * 0.7 + star.tw));
      ctx.fillStyle = PALETTE.star;
      ctx.fillRect(sx, sy, star.size, star.size);
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = '#334155';
    ctx.strokeRect(-camX, -camY, WORLD.width, WORLD.height);

    for (const item of state.pickups) {
      if (!item.active) continue;
      const x = item.x - camX; const y = item.y - camY + Math.sin(item.bob) * 3;
      if (x < -30 || y < -30 || x > VIEW.width + 30 || y > VIEW.height + 30) continue;
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fillStyle = item.kind === KIND_FUEL ? '#f59e0b' : item.kind === KIND_CRYSTAL ? '#22d3ee' : '#a78bfa';
      ctx.fill();
      ctx.fillStyle = '#0b1220';
      text(item.kind === KIND_FUEL ? 'F' : item.kind === KIND_CRYSTAL ? 'C' : 'D', x, y + 4, 11, '#0b1220', 'center', 700);
    }

    for (const rock of state.asteroids) {
      const x = rock.x - camX; const y = rock.y - camY;
      if (x < -40 || y < -40 || x > VIEW.width + 40 || y > VIEW.height + 40) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rock.spin);
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const r = rock.radius * (0.75 + ((i * 37) % 10) / 28);
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }

    for (const planet of state.planets) {
      const x = planet.x - camX; const y = planet.y - camY;
      if (x < -160 || y < -160 || x > VIEW.width + 160 || y > VIEW.height + 160) continue;
      if (!planet.scanned && state.scanTarget === planet) {
        ctx.strokeStyle = PALETTE.accent; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, planet.radius + SCAN_RANGE, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x, y, planet.radius + 12, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 1;
      }
      const grad = ctx.createRadialGradient(x - planet.radius * 0.35, y - planet.radius * 0.35, planet.radius * 0.2, x, y, planet.radius);
      grad.addColorStop(0, planet.colors[1]);
      grad.addColorStop(1, planet.colors[0]);
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, planet.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.arc(x + planet.radius * 0.28, y, planet.radius * 0.92, 0, Math.PI * 2); ctx.fill();
      if (planet.moons > 0) {
        ctx.fillStyle = '#cbd5e1';
        for (let m = 0; m < planet.moons; m += 1) {
          const a = state.time * 0.25 + m * 2.1;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * (planet.radius + 22), y + Math.sin(a) * (planet.radius + 22) * 0.5, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      text(planet.name + (planet.scanned ? ' (scanned)' : ''), x, y - planet.radius - 12, 15,
        planet.scanned ? PALETTE.accent : PALETTE.text, 'center', 600);
      text(planet.kind, x, y + planet.radius + 20, 12, PALETTE.muted, 'center');
    }

    // Direction arrow to the nearest unscanned planet.
    let nearest = null; let nd = Infinity;
    for (const planet of state.planets) {
      if (planet.scanned) continue;
      const d = Math.hypot(planet.x - ship.x, planet.y - ship.y);
      if (d < nd) { nd = d; nearest = planet; }
    }
    const sx = ship.x - camX; const sy = ship.y - camY;
    if (nearest && nd > 240) {
      const a = Math.atan2(nearest.y - ship.y, nearest.x - ship.x);
      ctx.save(); ctx.translate(sx + Math.cos(a) * 54, sy + Math.sin(a) * 54); ctx.rotate(a);
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-6, -6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // The ship, with a flame while thrusting and a blink while invulnerable.
    if (ship.invulnerable === 0 || Math.floor(ship.invulnerable * 10) % 2 === 1) {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(ship.angle);
      if (ship.thrusting) {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath(); ctx.moveTo(-14, -5); ctx.lineTo(-26 - Math.random() * 8, 0); ctx.lineTo(-14, 5); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-12, -10); ctx.lineTo(-7, 0); ctx.lineTo(-12, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(4, 0, 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    return { camX, camY };
  }

  function drawMinimap(state) {
    const w = 190; const h = 136; const x = VIEW.width - w - 18; const y = 64;
    ctx.fillStyle = 'rgba(8,15,30,0.82)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#334155'; ctx.strokeRect(x, y, w, h);
    const mx = (wx) => x + (wx / WORLD.width) * w;
    const my = (wy) => y + (wy / WORLD.height) * h;
    for (const planet of state.planets) {
      ctx.fillStyle = planet.scanned ? PALETTE.accent : '#f8fafc';
      ctx.beginPath(); ctx.arc(mx(planet.x), my(planet.y), 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(mx(state.ship.x), my(state.ship.y), 3.5, 0, Math.PI * 2); ctx.fill();
  }

  function drawHud(state) {
    bar(24, 34, 190, 12, state.fuel / 100, PALETTE.fuel, 'FUEL');
    bar(24, 76, 190, 12, state.hull / 100, state.hull < 30 ? PALETTE.danger : PALETTE.hull, 'HULL');
    text(`Credits ${state.credits}`, 24, 122, 20, PALETTE.credit, 'left', 700);
    text(`Scanned ${state.scanned} / ${GOAL_SCANS}`, VIEW.width / 2, 36, 22, PALETTE.text, 'center', 700);
    if (state.upgrades.length) {
      text(`Upgrades: ${state.upgrades.join(', ')}`, VIEW.width / 2, 62, 14, PALETTE.muted, 'center');
    }
    if (state.scanTarget) {
      text(`Scanning ${state.scanTarget.name}... ${Math.round(state.scanProgress * 100)}%`,
        VIEW.width / 2, VIEW.height - 24, 20, PALETTE.accent, 'center', 600);
    } else if (state.messageTime > 0 && state.message) {
      text(state.message, VIEW.width / 2, VIEW.height - 24, 18, PALETTE.warn, 'center', 600);
    }
    if (state.fuel <= 0) {
      text('OUT OF FUEL. Drifting. Find a fuel cell fast.', VIEW.width / 2, 96, 20, PALETTE.danger, 'center', 700);
    }
    drawMinimap(state);
  }

  function panel(title, lines, prompt, titleColor = PALETTE.text) {
    const w = 680; const h = 170 + lines.length * 32;
    const x = (VIEW.width - w) / 2; const y = (VIEW.height - h) / 2;
    ctx.fillStyle = PALETTE.panel; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.accent; ctx.strokeRect(x, y, w, h);
    text(title, VIEW.width / 2, y + 72, 44, titleColor, 'center', 800);
    lines.forEach((line, i) => text(line, VIEW.width / 2, y + 122 + i * 32, 19, PALETTE.muted, 'center'));
    text(prompt, VIEW.width / 2, y + h - 28, 21, PALETTE.accent, 'center', 700);
  }

  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#02040a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawWorld(state);
    if (screen === SCREEN_TITLE) {
      panel('STAR DRIFT', [
        'Fly the sector. Scan six planets. Come home rich.',
        'Steer with the arrow keys or WASD. Hold position near a planet to scan it.',
        'Grab fuel cells, crystals and data cores. Dodge the asteroids.',
        `Best expedition: ${best} credits.`,
      ], 'Press Space or click to launch');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) panel('Paused', ['The sector will wait for you.'], 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      panel('Expedition lost', [
        state.hull <= 0 ? 'The hull gave out under the asteroids.' : 'Out of fuel and adrift, the ship went silent.',
        `Planets scanned: ${state.scanned}. Credits earned: ${state.credits}.`,
        `Best expedition: ${best} credits.`,
      ], 'Press Space to fly again', PALETTE.danger);
    } else if (screen === SCREEN_COMPLETE) {
      panel('Expedition complete', [
        `Six planets charted in ${Math.round(state.time)} seconds.`,
        `Credits earned: ${state.credits}. Hull at ${Math.round(state.hull)} percent.`,
        `Best expedition: ${best} credits.`,
      ], 'Press Space to fly a new sector', PALETTE.accent);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

// Star Drift hand-in program (Node 22+, standard library only).
//
// The game itself is the static site in game/: plain HTML and ES modules, no build
// step, no network calls, playable offline in a desktop browser. This program is the
// delivery wrapper. It copies game/ and screenshots/ into the output directory and
// asks the vendored dossier builder to summarise them into dossier.json, which is
// what the grader reads.
//
// Run it the way the grader does, with the output directory standing in locally:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game locally with:
//   node serve.ts        then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const GAME_TITLE = 'Star Drift';
const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps mirror the grader's own limits: at most 4 screenshots of at most
// 256 KiB each, a game tree of at most 993 entries and 48 MiB, and dossier text
// capped at 160 KiB. Staying inside them locally means no surprise at grading.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function stageAssets(): void {
  const gameSource = join(rootDir, 'game');
  if (!existsSync(gameSource)) {
    console.error(`${GAME_TITLE}: game directory not found at ${gameSource}. Nothing was staged.`);
    console.error('Restore the game/ folder next to main.ts, then run this program again.');
    process.exit(1);
  }
  mkdirSync(outputDir, { recursive: true });
  cpSync(gameSource, join(outputDir, 'game'), { recursive: true });
  const shotsSource = join(rootDir, 'screenshots');
  if (existsSync(shotsSource)) {
    mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
    cpSync(shotsSource, join(outputDir, 'screenshots'), { recursive: true });
  }
  const gameFileCount = readdirSync(join(outputDir, 'game'), { recursive: true }).length;
  const shotDir = join(outputDir, 'screenshots');
  const shotCount = existsSync(shotDir) ? readdirSync(shotDir).length : 0;
  console.log(`${GAME_TITLE}: staged ${gameFileCount} game files and ${shotCount} screenshots into ${outputDir}.`);
}

function writeDossier(): boolean {
  try {
    const dossier = buildDossier(outputDir, caps);
    writeFileSync(join(outputDir, 'dossier.json'), dossier);
    return true;
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // The grader does not show a failed run's output, so this local message is the
    // only place the refusal is readable. Print it plainly and fail the run.
    console.error(`${GAME_TITLE}: dossier refused: ${err.message}`);
    console.error('Fix the named file or cap, then run this program again before submitting.');
    process.exitCode = 1;
    return false;
  }
}

stageAssets();
writeDossier();

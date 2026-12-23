// Sunset Canyon Kart Grand Prix — entry hand-in (Node 22, standard library only).
//
// The game is the static site under game/ (index.html plus ES modules, no
// build step, no network): an 8-kart, 3-lap pseudo-3D race through a desert
// canyon at sunset, with a grid start, item boxes (turbo boost, bubble
// shield, homing comet), drift boosts, sun coins, boost pads, a shortcut
// shelf under a rock arch, a minimap, and a podium finish. This program
// copies game/ and screenshots/ beside it into the output directory and
// writes dossier.json there with the kit's vendored buildDossier, which is
// the summary the judge reads. It writes the same bytes on every run: no
// clock, no randomness, no environment reads beyond the output-directory
// override the kit documents for local runs.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Local play:   node serve.ts   (then open the printed address in a browser)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, as the kit states them: dossier text, screenshot count
// and size, and the game tree's entry count, byte total and path length.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written');
} catch (err) {
  // A refusal names the file and the cap it broke; surface it and fail loudly
  // so a local run catches what the grader would refuse.
  console.error(`main.ts: no dossier.json written: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}

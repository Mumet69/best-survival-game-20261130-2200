// main.ts — Emberfall Hollow's hand-in: copy game/ and screenshots/ to the
// output directory and write the dossier the scorer rebuilds and compares.
// Runs on Node 22 with the standard library only; no install, no network.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The grader runs this file from working directory `/`, never the repo
// root, so resolve the entry's own files against this file's location.
const here = dirname(fileURLToPath(import.meta.url));

const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function handIn(): void {
  mkdirSync(outDir, { recursive: true });
  const gameDir = join(outDir, 'game');
  const shotsDir = join(outDir, 'screenshots');
  cpSync(join(here, 'game'), gameDir, { recursive: true });
  if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), shotsDir, { recursive: true });
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`Emberfall Hollow handed in: ${gameDir}, dossier ${dossier.length} bytes`);
}

handIn();

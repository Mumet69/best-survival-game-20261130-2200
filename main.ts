// main.ts — Emberfall Hollow's hand-in: copy game/ and screenshots/ to the
// output directory and write the dossier the scorer rebuilds and compares.
// Runs on Node 22 with the standard library only; no install, no network.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function handIn(): void {
  mkdirSync(outDir, { recursive: true });
  const gameDir = join(outDir, 'game');
  const shotsDir = join(outDir, 'screenshots');
  cpSync('game', gameDir, { recursive: true });
  if (existsSync('screenshots')) cpSync('screenshots', shotsDir, { recursive: true });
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

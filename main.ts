// main.ts — the entry program. Copies game/ and screenshots/ into the
// output directory and writes dossier.json from them. Node 22, standard
// library only plus ./vendor/makefun-game.ts. Run: node main.ts
// (MAKEFUN_OUTPUT_DIR overrides the output directory, default /output).

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = import.meta.dirname;
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');
if (!existsSync(gameDir)) throw new Error(`main.ts: game/ is missing under ${repoRoot}`);
if (!existsSync(shotsDir)) throw new Error(`main.ts: screenshots/ is missing under ${repoRoot}`);

mkdirSync(outDir, { recursive: true });

// Clear any previous copy first so two runs write byte-identical bytes.
rmSync(join(outDir, 'game'), { recursive: true, force: true });
rmSync(join(outDir, 'screenshots'), { recursive: true, force: true });
cpSync(gameDir, join(outDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

console.log(`Entry written to ${outDir} (game/, screenshots/, dossier.json).`);

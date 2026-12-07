// Striker Sunset — make.fun entry program (Node 22, TypeScript).
//
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json via the vendor makefun-game.ts library. Two runs write
// byte-identical bytes: the copy is a plain recursive copy and the dossier
// is written from the library's deterministic build.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const root = import.meta.dirname;
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(root, 'game');
const shotsDir = join(root, 'screenshots');

if (!existsSync(gameDir)) {
  throw new Error(`Striker Sunset: game/ is missing under ${root}`);
}
if (!existsSync(shotsDir)) {
  throw new Error(`Striker Sunset: screenshots/ is missing under ${root}`);
}

mkdirSync(outDir, { recursive: true });
cpSync(gameDir, join(outDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

// buildDossier(dir, caps) reads game/ + screenshots/ from dir and returns
// the dossier bytes (a Uint8Array), which are written out verbatim.
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
if (!dossier || !(dossier instanceof Uint8Array)) {
  throw new Error('Striker Sunset: buildDossier did not return dossier bytes');
}

writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`Entry written to ${outDir}`);

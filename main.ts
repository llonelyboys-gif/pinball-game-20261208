// main.ts — Neon Harbor Pinball's hand-in program (Node 22, standard
// library only). It copies game/ and screenshots/ from this repository to
// the output directory and writes /output/dossier.json with buildDossier
// from vendor/makefun-game.ts, the kit's own library, unchanged.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The grader mounts /output as a mount point, so this program never removes
// the output directory itself: it creates it, then removes only its
// children, one by one, before writing fresh output.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// The repository root is the directory this file lives in.
const repoRoot = dirname(fileURLToPath(import.meta.url));

// The grader writes to /output; anywhere else, MAKEFUN_OUTPUT_DIR names it.
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The dossier caps this bounty gates on.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Remove the output directory's children, never the directory itself: the
// grader mounts /output, and removing a mount point fails with EBUSY.
function clearOutputChildren(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const child of readdirSync(dir)) {
    rmSync(join(dir, child), { recursive: true, force: true });
  }
}

function main(): void {
  const gameDir = join(repoRoot, 'game');
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(gameDir)) fail('game/: no such directory in the repository');
  if (!existsSync(shotsDir)) fail('screenshots/: no such directory in the repository');

  clearOutputChildren(outDir);

  // Copy the game and its screenshots into the output directory.
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

  // Build the dossier from what was copied, and refuse loudly when the
  // library refuses: every reason it gives is printed, not just the first.
  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, DOSSIER_CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      const reasons = [`dossier refused: ${err.message}`];
      if (err.limit) reasons.push(`the cap that refused: ${err.limit}`);
      for (const reason of reasons) console.error(`main.ts: ${reason}`);
      process.exit(1);
    }
    throw err;
  }

  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${outDir}/dossier.json (${dossier.length} bytes)`);
}

main();

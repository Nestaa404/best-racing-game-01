// LOCKSTEP GP hand-in program (Node 22, standard library only).
//
// The entry is the static game in game/ plus the screenshots in screenshots/.
// This program copies both into /output (or MAKEFUN_OUTPUT_DIR outside the
// grader) and writes /output/dossier.json with buildDossier from the kit's
// vendor/makefun-game.ts, under the same caps the sealed scorer uses, so a
// local run fails exactly where the gate would. Run it with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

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
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of refusalHints(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// Plain-language hints for the usual refusals, read from directory listings
// only: how many screenshots there are, how big each is, and whether the
// game tree fits the entry and byte caps.
function refusalHints(dir: string): string[] {
  const hints: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    hints.push(`screenshots/: ${shots.length} file(s) (3 to 4 allowed): ${shots.join(', ') || 'none'}`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) hints.push(`screenshots/${name}: ${bytes} bytes, over the 262144 cap`);
    }
  } else {
    hints.push('screenshots/: missing (the entry needs 3 or 4 PNG/JPEG renders)');
  }
  const gameDir = join(dir, 'game');
  if (existsSync(gameDir)) {
    let entries = 0;
    let bytes = 0;
    const stack = [gameDir];
    while (stack.length > 0) {
      const current = stack.pop()!;
      for (const entry of readdirSync(current, { withFileTypes: true })) {
        entries++;
        const path = join(current, entry.name);
        if (entry.isDirectory()) stack.push(path);
        else if (entry.isFile()) bytes += lstatSync(path).size;
        else hints.push(`game/: ${path} is not a plain file or directory`);
      }
    }
    hints.push(`game/: ${entries} entries (max 993), ${bytes} bytes (max 50331648)`);
    if (!existsSync(join(gameDir, 'index.html'))) hints.push('game/index.html: missing');
  } else {
    hints.push('game/: missing (the playable static game lives there)');
  }
  return hints;
}

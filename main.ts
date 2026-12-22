// Lantern Bay Grand Prix hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output folder
// (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes the
// dossier the judge reads, using the kit's vendored buildDossier unchanged.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// The gate refuses a dossier over 1.5 MiB even though the library allows 4.
const GATE_DOSSIER_MAX_BYTES = 1572864;

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Caps mirror the gate: 4 screenshots of at most 256 KiB, game/ within
// 993 entries and 48 MiB, paths within 1000 bytes, dossier text 160 KiB.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  if (Buffer.byteLength(dossier) > GATE_DOSSIER_MAX_BYTES) {
    console.error(`dossier is ${Buffer.byteLength(dossier)} bytes, over the ${GATE_DOSSIER_MAX_BYTES} gate cap`);
    process.exitCode = 1;
  } else {
    writeFileSync(join(out, 'dossier.json'), dossier);
    console.log(`handed in Lantern Bay Grand Prix: game/, screenshots/, dossier.json (${Buffer.byteLength(dossier)} bytes)`);
  }
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message}`);
  process.exitCode = 1;
}

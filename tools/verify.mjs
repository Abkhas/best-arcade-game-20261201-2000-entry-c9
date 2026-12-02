// VOIDSLING X — the eight checks, run by `node tools/verify.mjs`.
// Writes checks.json at the repo root. Exit 0 only when all eight pass.
// This file is a script, never imported: main.ts does not import it, so
// nothing it does can kill the grader run (the v5 lesson: a verify script
// that exits on import kills the dossier copy).

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOSS, LEDGER, SAVE_STATE, SHIELD, WAVES } from '../game/src/config.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = join(here, '..');
const checks = [];

function check(name, pass, detail = '') {
  checks.push({ name, pass: pass ? 'PASS' : 'FAIL', detail });
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${detail === '' ? '' : ` — ${detail}`}`);
}

/** A JPEG's dimensions, from its SOF0/SOF2 marker: no image library needed. */
function jpegSize(path) {
  const b = readFileSync(path);
  if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error(`${path}: not a JPEG`);
  let i = 2;
  while (i < b.length - 1) {
    if (b[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = b[i + 1];
    if (marker === 0xc0 || marker === 0xc2) {
      return { height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8] };
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const len = (b[i + 2] << 8) | b[i + 3];
    i += 2 + len;
  }
  throw new Error(`${path}: no SOF marker found`);
}

const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

// 1. main.ts is authored: it holds this entry's own header, constants and
//    flow — not the kit starter byte-for-byte.
{
  const main = readFileSync(join(repo, 'main.ts'), 'utf8');
  let starter = '';
  try {
    starter = readFileSync(
      join(repo, '..', 'kit-fresh', 'arcade-kit-fresh-92', 'best-arcade-game-20261201-2000-kit', 'starter', 'main.ts'),
      'utf8',
    );
  } catch {
    starter = '';
  }
  const authored = main.includes('VOIDSLING X') && main.includes('VOIDSLING_X') && main.includes('buildDossier');
  check('1 main.ts authored', authored && main !== starter, 'header + VOIDSLING_X + buildDossier');
}

// 2. The source is split into files with one clear job each, named for it.
{
  const modules = ['config', 'random', 'world', 'input', 'render', 'shots', 'main'];
  const missing = modules.filter((m) => !existsSync(join(repo, 'game', 'src', `${m}.js`)));
  const jobs = {
    config: 'SAVE_STATE',
    random: 'createRandom',
    world: 'createWorld',
    input: 'createInput',
    render: 'createRenderer',
    shots: 'stageShot',
    main: 'SCREEN_TITLE',
  };
  const noJob = modules.filter((m) => {
    const text = readFileSync(join(repo, 'game', 'src', `${m}.js`), 'utf8');
    return !text.includes(jobs[m]);
  });
  check('2 seven single-job modules', missing.length === 0 && noJob.length === 0, `${modules.length} modules, one job each`);
}

// 3. Four screenshots, 1280x720, each at most 256 KiB.
{
  const shots = ['01-cover.jpg', '02-pick.jpg', '03-gameover.jpg', '04-shield.jpg'];
  const bad = [];
  for (const name of shots) {
    const path = join(repo, 'screenshots', name);
    if (!existsSync(path)) {
      bad.push(`${name} missing`);
      continue;
    }
    const size = statSync(path).size;
    const dim = jpegSize(path);
    if (size > 262144) bad.push(`${name} ${size} bytes over 256 KiB`);
    if (dim.width !== 1280 || dim.height !== 720) bad.push(`${name} ${dim.width}x${dim.height}, not 1280x720`);
  }
  check('3 four shots 1280x720 ≤256 KiB', bad.length === 0, bad.join('; ') || '01–04, 1280x720, all under the cap');
}

// 4. The cover is deterministic: render twice, demand identical bytes.
{
  const cover = join(repo, 'screenshots', '01-cover.jpg');
  const before = sha256(cover);
  execFileSync('python3', [join(repo, 'tools', 'render_shots.py')], { cwd: repo, stdio: 'pipe' });
  const after = sha256(cover);
  check('4 cover byte-identical', before === after, `sha256 ${after.slice(0, 12)}`);
}

// 5. One save state across all shots, the config, and the manifests.
{
  const manifest = JSON.parse(readFileSync(join(repo, 'manifest.json'), 'utf8'));
  const renderManifest = JSON.parse(readFileSync(join(repo, 'render-manifest.json'), 'utf8'));
  const readme = readFileSync(join(repo, 'README.md'), 'utf8');
  const same =
    manifest.score === SAVE_STATE.score &&
    manifest.wave === SAVE_STATE.wave &&
    manifest.best === SAVE_STATE.best &&
    renderManifest.save_state.score === SAVE_STATE.score &&
    renderManifest.save_state.wave === '11 OF 12 EMBERFALL' &&
    renderManifest.shots.length === 4 &&
    readme.includes('52,680') &&
    readme.includes('WAVE 11 OF 12 EMBERFALL');
  check('5 one save state', same, `WAVE 11 OF 12 EMBERFALL · SCORE 52,680 · BEST 55,230 · RUNS 63`);
}

// 6. The ledger sums exactly to the score.
{
  const sum = LEDGER.reduce((n, line) => n + line.points, 0);
  check('6 ledger = score', sum === SAVE_STATE.score, `${LEDGER.length} lines = ${sum.toLocaleString('en-US')}`);
}

// 7. Twelve named waves, the boss machine, and the SHIELD interlock —
//    in the config and in the world that enforces them.
{
  const world = readFileSync(join(repo, 'game', 'src', 'world.js'), 'utf8');
  const ok =
    WAVES.length === 12 &&
    WAVES[10].name === 'EMBERFALL' &&
    BOSS.steps.join('>') === 'PULL>SPIN>DEVOUR' &&
    BOSS.hp === 2 &&
    SHIELD.raiseCost === 100 &&
    SHIELD.drainPerSecond === 25 &&
    SHIELD.cooldownSeconds === 8 &&
    SHIELD.blocksPlanetTouch === false &&
    world.includes('raiseShield') &&
    world.includes('breakShield') &&
    world.includes('SHIELD UP');
  check('7 waves + boss + SHIELD', ok, '12 waves, PULL>SPIN>DEVOUR, shield 100 / 25/s / 8s cooldown');
}

// 8. The dossier and the manifests: run main.ts as the grader does
//    (cwd /, MAKEFUN_OUTPUT_DIR set, no node_modules) and demand exit 0
//    plus a dossier that names this game.
{
  const out = join(tmpdir(), 'voidsling-x-verify-out');
  try {
    execFileSync('node', [join(repo, 'main.ts')], {
      cwd: '/',
      env: { ...process.env, MAKEFUN_OUTPUT_DIR: out },
      stdio: 'pipe',
    });
    const dossier = JSON.parse(readFileSync(join(out, 'dossier.json'), 'utf8'));
    const text = JSON.stringify(dossier);
    const manifest = JSON.parse(readFileSync(join(repo, 'manifest.json'), 'utf8'));
    const renderManifest = JSON.parse(readFileSync(join(repo, 'render-manifest.json'), 'utf8'));
    const shotsOk = renderManifest.shots.every((s) => {
      const path = join(repo, 'screenshots', s.name);
      return existsSync(path) && statSync(path).size === s.bytes && sha256(path) === s.sha256;
    });
    const ok =
      dossier.schema === 'makefun/dossier/v1' &&
      text.includes('VOIDSLING X') &&
      text.includes('AEGIS') &&
      text.includes('52680') &&
      manifest.shots.length === 4 &&
      shotsOk;
    check('8 dossier + manifests', ok, `dossier ${statSync(join(out, 'dossier.json')).size} bytes, schema makefun/dossier/v1`);
  } catch (err) {
    check('8 dossier + manifests', false, `main.ts exit non-zero: ${String(err.stderr ?? err.message).slice(0, 200)}`);
  }
}

const passed = checks.filter((c) => c.pass === 'PASS').length;
const result = { result: `${passed}/${checks.length} PASS`, checks };
writeFileSync(join(repo, 'checks.json'), `${JSON.stringify(result, null, 2)}\n`);
console.log(`checks.json: ${passed}/${checks.length} PASS`);
if (passed !== checks.length) process.exitCode = 1;

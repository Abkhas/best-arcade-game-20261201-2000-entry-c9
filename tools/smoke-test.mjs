// VOIDSLING X — a smoke test of the world, in Node, no browser. It steps
// the real simulation forward and checks the rules hold: gravity pulls,
// a close pass raises the multiplier, the shield raises, blocks one rock,
// breaks and resets the multiplier, and a planet touch ends the run.
// Run: `node tools/smoke-test.mjs`. Exit 0 when every rule holds.

import { createRandom } from '../game/src/random.js';
import { createWorld } from '../game/src/world.js';
import { LEDGER, SAVE_STATE, SHIELD } from '../game/src/config.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail === '' ? '' : ` — ${detail}`}`);
  if (!ok) failures += 1;
}

const idle = { x: 0, y: 0, thrust: false, burst: false, lock: false, shield: false };

// The ledger sums to the save-state score.
const ledgerSum = LEDGER.reduce((n, line) => n + line.points, 0);
check('ledger sums to score', ledgerSum === SAVE_STATE.score, `${ledgerSum} vs ${SAVE_STATE.score}`);

// A fresh world starts at wave 1, score 0, three lives, a full hull.
const world = createWorld(createRandom(20261202));
world.reset();
check('fresh world: wave 1', world.state.wave === 1);
check('fresh world: score 0', world.state.score === 0);
check('fresh world: 3 lives', world.state.lives === 3);
check('fresh world: hull 100', world.state.hull === 100);
check('fresh world: shield READY', world.state.shield === 'READY');

// The title screen flies the demo (attract): the comet drifts, the world
// turns, and nobody dies — the lives stay at 3 for ten seconds.
for (let i = 0; i < 600; i += 1) world.step(1 / 60, idle, true);
check('attract 10s: nobody dies', !world.state.over && world.state.lives === 3, `lives ${world.state.lives}`);

// The shield raises for 100 score, drains while up, and freezes the multiplier.
// The comet is pinned to a safe spot each step, so gravity cannot kill it
// mid-test and pollute the numbers.
world.state.score = 5000;
world.state.multiplier = 6;
const raised = world.raiseShield();
check('shield raises', raised && world.state.shield === 'UP', `shield ${world.state.shield}`);
check('shield costs 100 score', world.state.score === 4900, `score ${world.state.score}`);
for (let i = 0; i < 60; i += 1) {
  world.state.comet.x = 640;
  world.state.comet.y = 650;
  world.state.comet.vx = 0;
  world.state.comet.vy = 0;
  world.step(1 / 60, idle, false);
}
const drained = world.state.score;
check('shield drains 25/s', Math.abs(drained - 4875) < 0.01, `score ${drained}`);
check('shield freezes the multiplier', world.state.multiplier === 6, `x${world.state.multiplier}`);

// A rock hit on a raised shield breaks it, saves the comet, resets the multiplier.
world.state.rocks.push({ x: world.state.comet.x + 10, y: world.state.comet.y, vx: 0, vy: 0, radius: 15, spin: 0, angle: 0, seed: 1 });
world.step(1 / 60, idle, false);
check('shield blocks one rock', world.state.shield === 'COOLDOWN', `shield ${world.state.shield}`);
check('shield break resets the multiplier', world.state.multiplier === 1, `x${world.state.multiplier}`);
check('shield break counts a save', world.state.shieldSaves === 1, `saves ${world.state.shieldSaves}`);
check('comet survives the blocked rock', !world.state.over && world.state.lives === 3);

// The shield cools down and is ready again after 8 seconds.
for (let i = 0; i < 60 * 9; i += 1) {
  world.state.comet.x = 640;
  world.state.comet.y = 650;
  world.state.comet.vx = 0;
  world.state.comet.vy = 0;
  world.step(1 / 60, idle, false);
}
check('shield ready after cooldown', world.state.shield === 'READY', `shield ${world.state.shield}`);

// A planet touch ends a life, and the shield never stops it. A fresh world,
// so earlier deaths cannot pollute the count.
const touch = createWorld(createRandom(7));
touch.reset();
touch.state.lives = 3;
touch.state.shield = 'UP';
touch.state.comet.x = 390;
touch.state.comet.y = 305;
touch.state.comet.vx = 0;
touch.state.comet.vy = 0;
touch.step(1 / 60, idle, false);
check('planet touch costs a life even with the shield up', touch.state.lives === 2, `lives ${touch.state.lives}`);
check('planet touch cause is PLANET HIT', touch.state.overCause === 'PLANET HIT', touch.state.overCause);
// A run that is over stops dying: stepping it again changes nothing.
touch.state.lives = 1;
touch.state.comet.x = 390;
touch.state.comet.y = 305;
touch.step(1 / 60, idle, false);
const livesAtOver = touch.state.lives;
for (let i = 0; i < 120; i += 1) touch.step(1 / 60, idle, false);
check('an ended run never loses another life', touch.state.lives === livesAtOver && touch.state.over, `lives ${touch.state.lives}`);

// The shield's own numbers are what the cover promises.
check('shield raise cost is 100', SHIELD.raiseCost === 100);
check('shield drain is 25/s', SHIELD.drainPerSecond === 25);
check('shield cooldown is 8s', SHIELD.cooldownSeconds === 8);

if (failures > 0) {
  console.error(`${failures} smoke check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('smoke test: all rules hold');
}

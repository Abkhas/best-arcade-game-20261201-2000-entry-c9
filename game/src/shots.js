// The screenshot scenes behind ?shot=cover|pick|gameover|shield. Each one
// stages the same save state — wave 11 of 12, EMBERFALL, score 52,680 —
// from a fixed seed, so the frame is what a real run looks like and the
// same seed always gives the same frame. The cover is painted twice and
// sets window.__shotReady, so a screenshot run is deterministic.

import { LEDGER, PICKS, SAVE_STATE } from './config.js';
import { createRandom } from './random.js';
import { saveState } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

/** Shard positions for the cover: a loose trail round VESPER's ring. */
function placeCoverShards(random, state) {
  const spots = [
    [300, 210], [350, 180], [430, 190], [480, 240], [520, 300], [560, 360],
    [300, 420], [250, 330], [620, 180], [700, 260], [760, 340], [830, 300],
    [950, 420], [1010, 460], [1080, 380], [180, 520], [260, 580], [640, 480],
  ];
  for (const [x, y] of spots) {
    state.shardList.push({ x: x + random.range(-8, 8), y: y + random.range(-8, 8), taken: false, spin: random.range(0, Math.PI * 2) });
  }
}

/** Rocks for the cover: a few dark shapes in the open field, none on the comet. */
function placeCoverRocks(random, state) {
  const spots = [
    [180, 180, 16], [700, 420, 20], [860, 480, 14], [1120, 240, 18], [240, 640, 15], [980, 620, 19],
  ];
  for (const [x, y, radius] of spots) {
    state.rocks.push({ x, y, vx: random.range(-40, 40), vy: random.range(20, 60), radius, spin: random.range(-0.5, 0.5), angle: random.range(0, Math.PI * 2), seed: random.int(0, 1000000) });
  }
}

/** Two flare tongues sweeping in from the top, as the warning promises. */
function placeFlares(state) {
  state.flares.push({ x: 240, y: 60, vy: 380, length: 130, age: 0 });
  state.flares.push({ x: 1050, y: 20, vy: 420, length: 110, age: 0 });
}

/** The shared staging: the save state, shards, rocks, flares, a live comet. */
function stageLive(random, world) {
  const state = saveState();
  for (const key of Object.keys(state)) world.state[key] = state[key];
  placeCoverShards(random, world.state);
  placeCoverRocks(random, world.state);
  placeFlares(world.state);
  return world.state;
}

/**
 * Set `world` to the named scene (cover, pick, gameover or shield; any other
 * name is cover) and return the screen to draw over it and the best score.
 */
export function stageShot(name, world) {
  const random = createRandom(20261202);
  if (name === 'gameover') {
    const state = stageLive(random, world);
    state.over = true;
    state.overCause = 'PLANET HIT';
    state.overScore = SAVE_STATE.score;
    state.message = '';
    state.messageTimer = 0;
    return { screen: SCREEN_OVER, best: SAVE_STATE.best, ledger: LEDGER };
  }
  if (name === 'pick') {
    const state = stageLive(random, world);
    state.pick = true;
    state.picks = PICKS;
    state.message = 'WAVE 11 CLEARED — PICK 1 OF 3';
    state.messageTimer = 99;
    return { screen: SCREEN_PLAY, best: SAVE_STATE.best, picks: PICKS };
  }
  if (name === 'shield') {
    const state = stageLive(random, world);
    state.shield = 'UP';
    state.shieldTimer = 2;
    // A rock shattering on the bubble: the burst ring sits on its edge.
    state.bursts.push({ x: state.comet.x + 32, y: state.comet.y - 6, age: 0.2 });
    state.rocks.push({ x: state.comet.x + 60, y: state.comet.y - 40, vx: -60, vy: 30, radius: 15, spin: 0.4, angle: 0.7, seed: 42 });
    state.message = 'AEGIS!';
    state.messageTimer = 99;
    return { screen: SCREEN_PLAY, best: SAVE_STATE.best };
  }
  // Cover: live play, the shield bubble up, the headline firing.
  const state = stageLive(random, world);
  state.shield = 'UP';
  state.shieldTimer = 2;
  state.message = 'SLINGSHOT! x18';
  state.messageTimer = 99;
  return { screen: SCREEN_PLAY, best: SAVE_STATE.best };
}

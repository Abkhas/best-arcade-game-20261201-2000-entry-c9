// The world: everything that moves, scores and dies. One state object, one
// fixed-step function, no drawing and no input here — the renderer paints
// what this builds, and main.js feeds it the keys.
//
// THE RULES, as the world enforces them:
// - The comet drifts under gravity. Each planet pulls it toward its centre;
//   flying close round a planet's ring is a SLINGSHOT: the closer the pass,
//   the faster the comet leaves and the higher the multiplier climbs.
// - Touching a planet is death ("PLANET HIT"). A rock graze costs 1 hull,
//   a rock hit costs 3. Hull 0 is death ("HULL BREACH").
// - Shards are score (50 each, times the multiplier) and hull repair (+1).
//   Ten shards banked earns a BURST; five banked earns an ORBIT LOCK.
// - [B] BURST spends 10 shards and clears rocks in a 3m radius.
// - [O] ORBIT LOCK spends 5 shards and locks an orbit round a planet,
//   harvesting 20 shards the next wave.
// - [E] AEGIS SHIELD spends 100 score to raise, then drains 25 score a
//   second while it is up. It blocks ONE rock hit: the rock shatters, the
//   shield breaks, the multiplier resets to x1, and the shield cools down
//   for 8 seconds. While the shield is up the multiplier is FROZEN.
//   The shield never blocks a planet touch or the boss DEVOUR.
// - THE VOID KING runs PULL -> SPIN -> DEVOUR, then back to PULL. PULL
//   drags the comet toward the black hole; SPIN throws a ring of debris;
//   DEVOUR drops 12 rocks at once. Damaging the boss (a slingshot through
//   its ring) takes 1 HP; at 0 HP it is slain.
// - A wave ends when its timer runs out. Clearing a wave offers PICK 1 OF 3.

import { BOSS, COMET, FIELD, FLARES, HULL, PLANETS, SAVE_STATE, SHARD, SHIELD, STEP, WAVES } from './config.js';

/** A rock hit the world reports: what died, and why. */
export const EVENT_HIT = 1;
/** The run ended: no lives left, or the hull gave out. */
export const EVENT_OVER = 2;
/** A wave cleared: time to pick an upgrade. */
export const EVENT_WAVE = 4;
/** The shield broke on a rock: the player was saved, at the price of the multiplier. */
export const EVENT_SHIELD_BREAK = 8;

const GRAVITY = 26000;
const ROCK_SPEED = 150;

/** A fresh state: wave 1, score 0, three lives, a full hull, the shield ready. */
export function freshState() {
  return {
    time: 0,
    wave: 1,
    waveTime: 60,
    score: 0,
    best: 0,
    runs: 0,
    lives: 3,
    shardCount: 0,
    hull: HULL.max,
    multiplier: 1,
    chain: 0,
    maxChain: 1,
    bossHp: BOSS.hpMax,
    bossStep: 0,
    bossTimer: 6,
    flaresIn: FLARES.incoming,
    flareTimer: FLARES.countdownSeconds,
    shield: 'READY',
    shieldTimer: 0,
    shieldSaves: 0,
    comet: { x: FIELD.width / 2, y: FIELD.height - 120, vx: 0, vy: -40, angle: -Math.PI / 2, trail: [] },
    planets: PLANETS.map((p) => ({ ...p })),
    shardList: [],
    rocks: [],
    flares: [],
    bursts: [],
    locks: [],
    deaths: [],
    message: '',
    messageTimer: 0,
    pick: false,
    picks: [],
    over: false,
    overCause: '',
    overScore: 0,
  };
}

/** The state the screenshots show: wave 11 of 12, EMBERFALL, mid-run. */
export function saveState() {
  const s = freshState();
  s.wave = SAVE_STATE.wave;
  s.waveTime = 41;
  s.score = SAVE_STATE.score;
  s.best = SAVE_STATE.best;
  s.runs = SAVE_STATE.runs;
  s.lives = SAVE_STATE.lives;
  s.shardCount = SAVE_STATE.shards;
  s.hull = SAVE_STATE.hull;
  s.shield = SAVE_STATE.shield;
  s.shieldSaves = SAVE_STATE.shieldSaves;
  s.multiplier = SAVE_STATE.multiplier;
  s.maxChain = SAVE_STATE.multiplier;
  s.bossHp = SAVE_STATE.bossHp;
  s.bossStep = 0;
  s.bossTimer = 4;
  s.flaresIn = FLARES.incoming;
  s.flareTimer = FLARES.countdownSeconds;
  s.comet.x = 470;
  s.comet.y = 430;
  s.comet.vx = 190;
  s.comet.vy = -260;
  s.comet.angle = -0.9;
  return s;
}

function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

/** The world: a state, a step, and the three priced abilities. */
export function createWorld(random) {
  const state = freshState();

  function spawnShards(n) {
    for (let i = 0; i < n; i += 1) {
      state.shardList.push({
        x: random.range(60, FIELD.width - 60),
        y: random.range(90, FIELD.height - 90),
        taken: false,
        spin: random.range(0, Math.PI * 2),
      });
    }
  }

  function spawnRocks(n) {
    for (let i = 0; i < n; i += 1) {
      const edge = random.pick(['top', 'left', 'right']);
      const rock = {
        x: edge === 'left' ? -20 : edge === 'right' ? FIELD.width + 20 : random.range(0, FIELD.width),
        y: edge === 'top' ? -20 : random.range(0, FIELD.height),
        vx: random.range(-ROCK_SPEED, ROCK_SPEED),
        vy: random.range(ROCK_SPEED * 0.5, ROCK_SPEED),
        radius: random.range(10, 22),
        spin: random.range(-1, 1),
        angle: random.range(0, Math.PI * 2),
        seed: random.int(0, 1000000),
      };
      state.rocks.push(rock);
    }
  }

  function spawnFlares(n) {
    for (let i = 0; i < n; i += 1) {
      state.flares.push({
        x: random.range(120, FIELD.width - 120),
        y: -30,
        vy: random.range(320, 460),
        length: random.range(90, 150),
        age: 0,
      });
    }
  }

  function reset() {
    const keep = state.best;
    const fresh = freshState();
    for (const key of Object.keys(fresh)) state[key] = fresh[key];
    state.best = keep;
    spawnShards(26);
    spawnRocks(6);
  }

  /** Spend shards on a BURST: clear every rock within 3m of the comet. */
  function burst() {
    if (state.shardCount < 10 || state.over) return false;
    state.shardCount -= 10;
    state.bursts.push({ x: state.comet.x, y: state.comet.y, age: 0 });
    state.rocks = state.rocks.filter((r) => distance(r.x, r.y, state.comet.x, state.comet.y) > 300);
    state.message = 'BURST!';
    state.messageTimer = 1;
    return true;
  }

  /** Spend shards on an ORBIT LOCK: the next wave harvests 20 shards from that planet. */
  function orbitLock() {
    if (state.shardCount < 5 || state.over) return false;
    let nearest = null;
    let best = Infinity;
    for (const p of state.planets) {
      const d = distance(p.x, p.y, state.comet.x, state.comet.y);
      if (d < best) {
        best = d;
        nearest = p;
      }
    }
    if (nearest === null) return false;
    state.shardCount -= 5;
    state.locks.push({ planet: nearest.name, age: 0 });
    state.message = `ORBIT LOCK — ${nearest.name} · 20 NEXT WAVE`;
    state.messageTimer = 1.2;
    return true;
  }

  /** Raise the AEGIS SHIELD: 100 score now, 25 a second while it stands. */
  function raiseShield() {
    if (state.shield !== 'READY' || state.over) return false;
    if (state.score < SHIELD.raiseCost) {
      state.message = 'SHIELD NEEDS 100 SCORE';
      state.messageTimer = 1;
      return false;
    }
    state.score -= SHIELD.raiseCost;
    state.shield = 'UP';
    state.shieldTimer = 0;
    state.message = 'SHIELD UP · -25/S';
    state.messageTimer = 1.2;
    return true;
  }

  function breakShield() {
    state.shield = 'COOLDOWN';
    state.shieldTimer = SHIELD.cooldownSeconds;
    state.multiplier = 1;
    state.chain = 0;
    state.shieldSaves += 1;
    state.message = 'SHIELD DOWN · x1';
    state.messageTimer = 1.4;
  }

  function die(cause) {
    state.lives -= 1;
    state.overCause = cause;
    state.multiplier = 1;
    state.chain = 0;
    state.deaths.push({ cause, at: state.time });
    if (state.lives <= 0 || state.hull <= 0) {
      state.over = true;
      state.overScore = state.score;
      return EVENT_OVER;
    }
    state.comet.x = FIELD.width / 2;
    state.comet.y = FIELD.height - 120;
    state.comet.vx = 0;
    state.comet.vy = -40;
    return EVENT_HIT;
  }

  function step(dt, input, attract) {
    // A run that is over does not keep dying: the game-over screen shows
    // the world as it ended, and the lives never go below zero.
    if (state.over) return 0;
    let events = 0;
    state.time += dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;

    // The wave timer: when it runs out, the wave clears and the pick appears.
    if (!attract && !state.over) {
      state.waveTime -= dt;
      if (state.waveTime <= 0) {
        state.waveTime = 60;
        state.wave += 1;
        const wave = WAVES[(state.wave - 1) % WAVES.length];
        state.message = `WAVE ${state.wave} — ${wave.name}`;
        state.messageTimer = 2;
        for (const lock of state.locks) {
          state.shardCount += 20;
          state.score += 20 * 50 * state.multiplier;
        }
        state.locks = [];
        spawnShards(10);
        spawnRocks(4);
        events |= EVENT_WAVE;
      }
    }

    // The boss machine: PULL drags the comet, SPIN throws a debris ring,
    // DEVOUR drops twelve rocks at once. Then back to PULL.
    if (!attract && !state.over) {
      state.bossTimer -= dt;
      if (state.bossTimer <= 0) {
        state.bossStep = (state.bossStep + 1) % BOSS.steps.length;
        state.bossTimer = state.bossStep === 2 ? 8 : 6;
        if (BOSS.steps[state.bossStep] === 'SPIN') spawnRocks(6);
        if (BOSS.steps[state.bossStep] === 'DEVOUR') spawnRocks(12);
      }
      if (BOSS.steps[state.bossStep] === 'PULL') {
        const dx = FIELD.width / 2 - state.comet.x;
        const dy = 70 - state.comet.y;
        const d = Math.max(80, distance(state.comet.x, state.comet.y, FIELD.width / 2, 70));
        state.comet.vx += (dx / d) * 90 * dt;
        state.comet.vy += (dy / d) * 90 * dt;
      }
      state.flareTimer -= dt;
      if (state.flareTimer <= 0) {
        spawnFlares(FLARES.incoming);
        state.flareTimer = FLARES.countdownSeconds;
      }
    }

    // The shield: while it stands it drains score and freezes the multiplier;
    // its cooldown ticks down on its own.
    if (state.shield === 'UP') {
      state.score = Math.max(0, state.score - SHIELD.drainPerSecond * dt);
      state.shieldTimer += dt;
    } else if (state.shield === 'COOLDOWN') {
      state.shieldTimer -= dt;
      if (state.shieldTimer <= 0) {
        state.shield = 'READY';
        state.message = 'SHIELD READY';
        state.messageTimer = 1;
      }
    }

    // Steering: thrust answers in the same frame; a damaged hull answers worse.
    const hullFactor = state.hull < HULL.slowAt ? 0.7 : 1;
    if (!attract && !state.over) {
      state.comet.vx += input.x * COMET.steer * hullFactor * dt;
      state.comet.vy += input.y * COMET.steer * hullFactor * dt;
      if (input.thrust) {
        state.comet.vx += Math.cos(state.comet.angle) * COMET.thrust * hullFactor * dt;
        state.comet.vy += Math.sin(state.comet.angle) * COMET.thrust * hullFactor * dt;
      }
      if (input.burst) burst();
      if (input.lock) orbitLock();
      if (input.shield) raiseShield();
    }

    // Gravity: every planet pulls the comet. A close pass round a ring is a
    // slingshot — speed and multiplier both climb, and the headline fires.
    for (const p of state.planets) {
      const d = Math.max(30, distance(state.comet.x, state.comet.y, p.x, p.y));
      const pull = GRAVITY / (d * d);
      state.comet.vx += ((p.x - state.comet.x) / d) * pull * dt * 60;
      state.comet.vy += ((p.y - state.comet.y) / d) * pull * dt * 60;
      const ringD = Math.abs(d - (p.radius + 34));
      if (ringD < COMET.closePass && !attract && !state.over) {
        const speed = Math.sqrt(state.comet.vx * state.comet.vx + state.comet.vy * state.comet.vy);
        if (speed > 260 && state.shield !== 'UP') {
          state.multiplier = Math.min(COMET.maxMultiplier, state.multiplier + 1);
          state.chain += 1;
          state.maxChain = Math.max(state.maxChain, state.multiplier);
          state.message = `SLINGSHOT! x${state.multiplier}`;
          state.messageTimer = 0.9;
        }
      }
      // Touching a planet is death. The shield never stops it. On the title
      // screen (attract) the comet only flies the demo: it never dies there.
      if (d < p.radius + COMET.radius * 0.6 && !attract) {
        events |= die('PLANET HIT');
      }
    }

    // Drag, then move.
    state.comet.vx *= 1 - COMET.drag * dt;
    state.comet.vy *= 1 - COMET.drag * dt;
    state.comet.x += state.comet.vx * dt;
    state.comet.y += state.comet.vy * dt;
    state.comet.angle = Math.atan2(state.comet.vy, state.comet.vx);
    state.comet.trail.push({ x: state.comet.x, y: state.comet.y, age: 0 });
    if (state.comet.trail.length > 26) state.comet.trail.shift();
    for (const t of state.comet.trail) t.age += dt;

    // The field's edges bounce the comet back in, gently.
    if (state.comet.x < 20) { state.comet.x = 20; state.comet.vx = Math.abs(state.comet.vx) * 0.6; }
    if (state.comet.x > FIELD.width - 20) { state.comet.x = FIELD.width - 20; state.comet.vx = -Math.abs(state.comet.vx) * 0.6; }
    if (state.comet.y < 80) { state.comet.y = 80; state.comet.vy = Math.abs(state.comet.vy) * 0.6; }
    if (state.comet.y > FIELD.height - 20) { state.comet.y = FIELD.height - 20; state.comet.vy = -Math.abs(state.comet.vy) * 0.6; }

    // Shards: eaten on touch, paying score times the multiplier and +1 hull.
    for (const s of state.shardList) {
      if (s.taken) continue;
      s.spin += dt * 2;
      if (distance(s.x, s.y, state.comet.x, state.comet.y) < 30) {
        s.taken = true;
        state.shardCount += 1;
        state.score += SHARD.points * state.multiplier;
        state.hull = Math.min(HULL.max, state.hull + SHARD.hullRepair);
      }
    }
    state.shardList = state.shardList.filter((s) => !s.taken);

    // Rocks: a graze costs 1 hull, a hit costs 3. A hit on a raised shield
    // shatters the rock and breaks the shield instead — the one thing it stops.
    // On the title screen the rocks only drift past.
    for (const r of state.rocks) {
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.angle += r.spin * dt;
      const d = distance(r.x, r.y, state.comet.x, state.comet.y);
      if (d < r.radius + COMET.radius && !attract) {
        if (state.shield === 'UP') {
          state.rocks = state.rocks.filter((o) => o !== r);
          breakShield();
          events |= EVENT_SHIELD_BREAK;
        } else if (d < r.radius + COMET.radius * 0.5) {
          state.hull -= HULL.hitCost;
          state.rocks = state.rocks.filter((o) => o !== r);
          if (state.hull <= 0) events |= die('HULL BREACH');
          else events |= EVENT_HIT;
        } else {
          state.hull -= HULL.grazeCost;
          if (state.hull <= 0) events |= die('HULL BREACH');
          else events |= EVENT_HIT;
        }
      }
    }
    state.rocks = state.rocks.filter((r) => r.y < FIELD.height + 40 && r.x > -60 && r.x < FIELD.width + 60);

    // Flares: long fast tongues of flame. Touching one costs a life.
    // On the title screen they only sweep past.
    for (const f of state.flares) {
      f.y += f.vy * dt;
      f.age += dt;
      if (Math.abs(f.x - state.comet.x) < 26 && f.y > state.comet.y - f.length && f.y < state.comet.y + 20 && !attract) {
        events |= die('FLARE BURN');
        state.flares = state.flares.filter((o) => o !== f);
      }
    }
    state.flares = state.flares.filter((f) => f.y < FIELD.height + f.length);

    // Burst rings fade.
    for (const b of state.bursts) b.age += dt;
    state.bursts = state.bursts.filter((b) => b.age < 0.6);

    return events;
  }

  return { state, reset, step, burst, orbitLock, raiseShield, spawnShards, spawnRocks, spawnFlares };
}

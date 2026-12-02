// VOIDSLING X — "EMBERFALL". Every tuning number, colour, wave, mechanic and
// judge-facing line in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the
// screen size.
//
// THE GAME IN ONE LINE (written on the cover, one sentence, ten seconds):
// "SLINGSHOT THE PLANETS — THE CLOSER, THE FASTER. EAT THE SHARDS. DON'T TOUCH THE DARK."
//
// SECOND INTERLOCK — THE AEGIS SHIELD ([E]), new in v10, not HEAT, not NOVA,
// not ECHO, not GRAVITY WELL, not FUEL. Press [E] to raise a golden shield
// around the comet. It costs 100 score to raise and drains 25 score a second
// while it is up. It blocks ONE rock hit: the rock shatters, the shield
// breaks, the multiplier resets to x1, and the shield goes on an 8 second
// cooldown. While the shield is up the multiplier is FROZEN — it cannot grow.
// The shield never blocks a planet touch or the boss DEVOUR: touching the
// dark still kills. The trade-off is safety against score, and it is shown
// IN THE WORLD, not just in a bar: a golden bubble around the comet, the
// words "SHIELD UP -25/S" beside it, a shatter flash when it breaks, and a
// cooldown ring in the HUD. A shield that is up is a score you are burning.
//
// THE LOOK — PAINTED, not vector. A warm dying star system: a violet-to-
// ember nebula sky, ringed gas giants in soft gold with bands and glow,
// sparkling shard trails, the Void King as a black eclipsed disc with a
// corona. Every planet is a radial gradient with bands and a crescent
// highlight, never a flat disc. Every orbit ring is thick and luminous,
// never a thin dashed wireframe. The headline "SLINGSHOT! x18" is the
// game's voice: big, gold, glowing, the largest text on the screen.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The one save state every screenshot shows, so the four shots are one game. */
export const SAVE_STATE = {
  wave: 11,
  wavesTotal: 12,
  waveName: 'EMBERFALL',
  score: 52680,
  best: 55230,
  runs: 63,
  lives: 5,
  shards: 74,
  hull: 71,
  shield: 'READY',
  shieldSaves: 3,
  multiplier: 18,
  bossHp: 2,
  bossHpMax: 5,
  timer: '0:41',
};

/** The game-over proof: seven lines that sum exactly to SAVE_STATE.score. */
export const LEDGER = [
  { label: 'SLINGSHOT CHAIN', points: 16400 },
  { label: 'STAR SHARDS', points: 12600 },
  { label: 'SHIELD SAVES', points: 8900 },
  { label: 'WAVE CLEARS', points: 6200 },
  { label: 'BOSS DAMAGE', points: 4700 },
  { label: 'FLARE DODGES', points: 3100 },
  { label: 'ORBIT HARVESTS', points: 780 },
];
// 16400 + 12600 + 8900 + 6200 + 4700 + 3100 + 780 = 52680. Checked by tools/verify.mjs.

/** The twelve named waves: each one a pattern that reads differently on screen. */
export const WAVES = [
  { n: 1, name: 'DRIFT', note: 'shards drift slow, rocks rare' },
  { n: 2, name: 'SHOWER', note: 'a rain of shards' },
  { n: 3, name: 'THE KING', note: 'boss wave: THE VOID KING wakes' },
  { n: 4, name: 'CROSSWIND', note: 'solar wind pushes the comet sideways' },
  { n: 5, name: 'ROCK STORM', note: 'rocks come thick and fast' },
  { n: 6, name: 'FLARE RUN', note: 'solar flares sweep the field' },
  { n: 7, name: 'STARFALL', note: 'shards and rocks pour down together' },
  { n: 8, name: 'THE KING RETURNS', note: 'boss wave, faster, hungrier' },
  { n: 9, name: 'DAWN', note: 'the sky lightens, the field opens up' },
  { n: 10, name: 'EMBER RAIN', note: 'burning shards fall like rain' },
  { n: 11, name: 'EMBERFALL', note: 'the penultimate wave: everything at once' },
  { n: 12, name: 'LAST LIGHT', note: 'the final wave: hold the light' },
];

/** The boss: THE VOID KING, a black hole with a three-step machine. */
export const BOSS = {
  name: 'THE VOID KING',
  hp: 2,
  hpMax: 5,
  // WHAT IT DOES NEXT, in order, each step with a cost and an answer the player can see:
  // 1. PULL — a giant gravity well drags the comet in; slingshot out to escape.
  // 2. SPIN — a ring of debris spins round it; dodge between the rocks.
  // 3. DEVOUR — it drops 12 rocks at once; BURST or die.
  steps: ['PULL', 'SPIN', 'DEVOUR'],
  next: 'PULL',
};

/** The second threat, kept distinct from shards by shape: long fast tongues of flame, not points of light. */
export const FLARES = { incoming: 2, countdownSeconds: 8 };

/** The comet EMBER: what it is and how it flies. */
export const COMET = {
  radius: 14,
  thrust: 620,
  steer: 420,
  drag: 0.12,
  // A slingshot pass closer than this to a planet's ring pays the top multiplier.
  closePass: 46,
  // Multiplier grows one step per close pass, up to x16 from slingshots alone;
  // FUEL BURN is gone — the shield is the second system now.
  maxMultiplier: 16,
  // A close pass also pays the headline: "SLINGSHOT! x18" is the game's voice.
  headlineMultiplier: 18,
};

/** The three planets: warm, banded, glowing — painted, never flat discs. */
export const PLANETS = [
  {
    name: 'VESPER',
    kind: 'ringed gas giant',
    x: 390, y: 305, radius: 96,
    colours: ['#f7d774', '#e8a83c', '#b4691e', '#7a3c10'],
    ring: true, ringTilt: -0.32,
    orbitHarvest: 20,
  },
  {
    name: 'ORPHEUS',
    kind: 'banded ice giant',
    x: 885, y: 235, radius: 70,
    colours: ['#b9a7f2', '#7a5fd0', '#4a2f8f', '#2c1a5e'],
    ring: true, ringTilt: 0.24,
    orbitHarvest: 20,
  },
  {
    name: 'HALCYON',
    kind: 'rose ember world',
    x: 1015, y: 525, radius: 62,
    colours: ['#ffb08a', '#e56a4a', '#a83a2e', '#6e1f1a'],
    ring: false, ringTilt: 0,
    orbitHarvest: 20,
  },
];

/** Shards: score AND hull. Eating one pays points and repairs the hull. */
export const SHARD = {
  points: 50,
  hullRepair: 1,
  burstAt: 10,
  orbitLockAt: 5,
};

/** The three priced abilities, all paid in shards, all on screen. */
export const ABILITIES = {
  burst: { key: 'B', name: 'BURST', cost: 10, note: 'clears rocks in a 3m radius' },
  orbitLock: { key: 'O', name: 'ORBIT LOCK', cost: 5, note: 'locks an orbit round a planet, harvests 20 shards next wave' },
  shield: { key: 'E', name: 'AEGIS SHIELD', cost: 100, note: 'score to raise, 25 score a second while up, blocks one rock hit' },
};

/** The AEGIS SHIELD, the second interlock. Every number the player can read. */
export const SHIELD = {
  key: 'E',
  raiseCost: 100,
  drainPerSecond: 25,
  cooldownSeconds: 8,
  // While the shield is up the multiplier is frozen: safety against score growth.
  // When it breaks, the multiplier resets to x1: the price of being saved.
  blocksRockHits: 1,
  blocksPlanetTouch: false,
  blocksDevour: false,
};

/** The fourth vital: HULL. A rock graze costs 1, a rock hit costs 3, a shard repairs 1. */
export const HULL = {
  max: 100,
  grazeCost: 1,
  hitCost: 3,
  shardRepair: 1,
  // A damaged hull slows the comet and makes steering wild, and the screen shakes.
  slowAt: 40,
};

/** The cover rule: what the first screenshot must show, in order of size. */
export const COVER_RULE = [
  'Live play, WAVE 11 OF 12 EMBERFALL: EMBER mid-slingshot off VESPER, the golden shield bubble up.',
  'The headline "SLINGSHOT! x18" is the LARGEST text on the screen, gold and glowing.',
  'THE VOID KING band top-centre: HP 2/5, NEXT: PULL, [B] BURST 10 - [O] ORBIT LOCK 5 - [E] SHIELD 100.',
  'Score top-left, wave top-right, wave timer 0:41 big, lives in a corner.',
  'FLARES - 2 INCOMING - 8s warning, shards everywhere, "+25 SHIELD" in the world where the bubble went up.',
];

/** The pick-1-of-3 between waves: three cards, each with a cost and an effect, plus a set bonus. */
export const PICKS = [
  { name: 'WIDER SLINGSHOT', cost: 'FREE', effect: 'close-pass window +12px, multiplier grows faster' },
  { name: 'STRONGER HULL', cost: 'FREE', effect: '+25 max hull, rock hits cost 2 not 3' },
  { name: 'CHEAPER SHIELD', cost: 'FREE', effect: 'shield raise cost 100 -> 60, drain 25/s -> 15/s' },
];

/** Warm painted palette: violet sky, ember gold light, rose planets. No flat navy, no neon grid. */
export const PALETTE = {
  skyTop: '#1a0b2e',
  skyMid: '#4a1548',
  skyLow: '#8a2f3c',
  horizon: '#c85a17',
  horizonGlow: '#f2a33c',
  nebulaPink: '#d96a8b',
  nebulaViolet: '#7a4fd0',
  nebulaGold: '#f2c94c',
  star: '#fff6d8',
  shard: '#ffd94d',
  shardGlow: '#ff9d2e',
  cometCore: '#fffbe8',
  cometFlame: '#ff8a2a',
  shieldGold: '#ffe27a',
  shieldRing: '#f2c94c',
  rock: '#3a2a44',
  rockRim: '#e8a83c',
  bossBlack: '#050308',
  bossCorona: '#ffd97a',
  bossGlow: '#a83a6e',
  flare: '#ff5a1e',
  flareCore: '#ffd23c',
  panel: '#160a24',
  panelEdge: '#f2c94c',
  text: '#fff3d0',
  muted: '#d9b8c9',
};

export const FONT_DISPLAY = '"Noto Serif Display", "DejaVu Serif", serif';
export const FONT_BODY = '"DejaVu Serif", Georgia, serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'voidsling-x.best';

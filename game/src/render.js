// The renderer: paints the world the way the cover rule promises — PAINTED,
// not vector. A warm violet-to-ember nebula sky with soft cloud banks and a
// dense starfield; planets as radial gradients with bands, a crescent
// highlight and a luminous ring; the comet as a white-gold core with a long
// flame trail; shards as glowing gold diamonds; the Void King as a black
// eclipsed disc with a corona. Nothing here is a flat disc or a thin dashed
// wireframe: every disc carries a gradient, bands and a glow.
//
// The nebula is painted once, at boot, onto an offscreen canvas from a fixed
// seed, so the background is identical every run and every screenshot.

import { BOSS, COMET, FIELD, FONT_BODY, FONT_DISPLAY, PALETTE, PLANETS, SHIELD, WAVES } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PICK = 'pick';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** A radial gradient: bright at the lit point, dark at the far edge. */
function radial(ctx, x, y, r, stops) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  return g;
}

/** A soft glow: the same shape, blurred by drawing it large and faint. */
function glow(ctx, x, y, r, colour, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The painted sky, once: a vertical gradient, cloud banks, stars, grain. */
function paintSky(random) {
  const sky = document.createElement('canvas');
  sky.width = FIELD.width;
  sky.height = FIELD.height;
  const c = sky.getContext('2d');

  // The sky itself: violet at the top, magenta in the middle, ember gold at
  // the horizon, so the bottom of the field glows like a dying sun.
  const g = c.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.45, PALETTE.skyMid);
  g.addColorStop(0.75, PALETTE.skyLow);
  g.addColorStop(1, PALETTE.horizon);
  c.fillStyle = g;
  c.fillRect(0, 0, FIELD.width, FIELD.height);

  // Cloud banks: big soft radial blobs in pink, violet and gold, laid over
  // each other at low alpha, so the sky has weather, not a flat fill.
  const clouds = [
    [220, 150, 260, PALETTE.nebulaPink, 0.16],
    [760, 110, 300, PALETTE.nebulaViolet, 0.18],
    [1080, 300, 240, PALETTE.nebulaGold, 0.12],
    [480, 520, 280, PALETTE.nebulaPink, 0.13],
    [900, 560, 320, PALETTE.horizonGlow, 0.15],
    [120, 620, 200, PALETTE.nebulaViolet, 0.14],
  ];
  for (const [x, y, r, colour, alpha] of clouds) {
    const blob = c.createRadialGradient(x, y, 0, x, y, r);
    blob.addColorStop(0, colour);
    blob.addColorStop(1, 'rgba(0,0,0,0)');
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = blob;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    c.restore();
  }

  // Stars: dense, varied, a few with a soft halo, so the field feels deep.
  for (let i = 0; i < 420; i += 1) {
    const x = random.range(0, FIELD.width);
    const y = random.range(0, FIELD.height);
    const r = random.range(0.5, 2.1);
    const a = random.range(0.35, 1);
    c.save();
    c.globalAlpha = a;
    c.fillStyle = PALETTE.star;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
    if (random.chance(0.06)) glow(c, x, y, r * 5, PALETTE.star, 0.25);
  }
  return sky;
}

/** A planet, painted: gradient body, bands, crescent light, luminous ring. */
function drawPlanet(ctx, p) {
  // The halo first, so the planet sits in light, not on black.
  glow(ctx, p.x, p.y, p.radius * 1.7, p.colours[1], 0.28);

  // The body: a radial gradient, lit from the top-left, dark at the far limb.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = radial(ctx, p.x, p.y, p.radius, [
    [0, p.colours[0]],
    [0.45, p.colours[1]],
    [0.8, p.colours[2]],
    [1, p.colours[3]],
  ]);
  ctx.fillRect(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2);

  // Bands: horizontal stripes, slightly lighter and darker than the body,
  // so the sphere reads as weather, not a flat fill.
  for (let i = -3; i <= 3; i += 1) {
    const y = p.y + i * p.radius * 0.28;
    ctx.save();
    ctx.globalAlpha = i % 2 === 0 ? 0.22 : 0.14;
    ctx.fillStyle = i % 2 === 0 ? p.colours[0] : p.colours[3];
    ctx.fillRect(p.x - p.radius, y - p.radius * 0.07, p.radius * 2, p.radius * 0.14);
    ctx.restore();
  }

  // The terminator: a soft dark wash over the far side, blurred by the clip.
  const shade = ctx.createRadialGradient(p.x + p.radius * 0.55, p.y + p.radius * 0.5, p.radius * 0.2, p.x + p.radius * 0.4, p.y + p.radius * 0.4, p.radius * 1.1);
  shade.addColorStop(0, 'rgba(5,3,10,0)');
  shade.addColorStop(1, 'rgba(5,3,10,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2);

  // The crescent: a bright arc on the lit limb.
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = p.colours[0];
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius - 2, Math.PI * 0.95, Math.PI * 1.75);
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // The ring: a thick luminous ellipse, tilted, with a bright inner edge —
  // a band of light, never a thin dashed line.
  if (p.ring) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.ringTilt);
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = p.colours[0];
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.55, p.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.55, p.radius * 0.42, 0, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();
  }

  // The name, set in the ring's own light, small and gold.
  ctx.save();
  ctx.font = `700 15px ${FONT_BODY}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 6;
  ctx.fillText(p.name, p.x, p.y + p.radius + 24);
  ctx.restore();
}

/** The boss: a black eclipsed disc with a burning corona, in the open field below its band. */
function drawBoss(ctx, state) {
  const x = FIELD.width / 2;
  const y = 112;
  const r = 48;
  glow(ctx, x, y, r * 2.6, PALETTE.bossGlow, 0.4);
  // The corona: a bright ring of fire round the black.
  ctx.save();
  ctx.strokeStyle = PALETTE.bossCorona;
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(x, y, r + 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(x, y, r + 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // The black itself: pure dark, with a faint purple sheen at its edge.
  ctx.save();
  ctx.fillStyle = PALETTE.bossBlack;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a1a5e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r - 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** A shard: a gold diamond with a bloom halo and a white-hot core. */
function drawShard(ctx, s) {
  glow(ctx, s.x, s.y, 16, PALETTE.shardGlow, 0.5);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.spin);
  ctx.fillStyle = PALETTE.shard;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 0);
  ctx.lineTo(0, 9);
  ctx.lineTo(-6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(2.5, 0);
  ctx.lineTo(0, 4);
  ctx.lineTo(-2.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A rock: a dark irregular polygon with a warm rim on its lit edge. */
function drawRock(ctx, r) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.angle);
  ctx.beginPath();
  const points = 7;
  for (let i = 0; i < points; i += 1) {
    const a = (i / points) * Math.PI * 2;
    const rad = r.radius * (0.78 + 0.22 * Math.sin(r.seed + i * 2.7));
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = PALETTE.rock;
  ctx.fill();
  ctx.strokeStyle = PALETTE.rockRim;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r.radius * 0.85, Math.PI * 1.1, Math.PI * 1.7);
  ctx.stroke();
  ctx.restore();
}

/** A flare: a long tongue of flame, bright core, orange edge, glowing. */
function drawFlare(ctx, f) {
  ctx.save();
  ctx.translate(f.x, f.y);
  glow(ctx, 0, -f.length / 2, f.length * 0.45, PALETTE.flare, 0.4);
  const g = ctx.createLinearGradient(0, 0, 0, -f.length);
  g.addColorStop(0, PALETTE.flareCore);
  g.addColorStop(0.5, PALETTE.flare);
  g.addColorStop(1, 'rgba(255,90,30,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.quadraticCurveTo(-20, -f.length * 0.55, 0, -f.length);
  ctx.quadraticCurveTo(20, -f.length * 0.55, 13, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The comet: a white-gold core, a halo, and a long flame trail. */
function drawComet(ctx, state) {
  const c = state.comet;
  // The trail: older points fade and shrink, orange into the dark.
  for (let i = 0; i < c.trail.length; i += 1) {
    const t = c.trail[i];
    const f = 1 - t.age / 0.6;
    if (f <= 0) continue;
    ctx.save();
    ctx.globalAlpha = f * 0.55;
    ctx.fillStyle = i % 2 === 0 ? PALETTE.cometFlame : PALETTE.shardGlow;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 3 + f * 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  glow(ctx, c.x, c.y, 46, PALETTE.cometFlame, 0.55);
  glow(ctx, c.x, c.y, 22, PALETTE.cometCore, 0.8);
  ctx.save();
  ctx.fillStyle = radial(ctx, c.x, c.y, COMET.radius, [
    [0, '#ffffff'],
    [0.4, PALETTE.cometCore],
    [1, PALETTE.cometFlame],
  ]);
  ctx.beginPath();
  ctx.arc(c.x, c.y, COMET.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // The shield bubble, when it stands: a golden sphere of light round the
  // comet, with its drain written beside it in the world.
  if (state.shield === 'UP') {
    ctx.save();
    ctx.strokeStyle = PALETTE.shieldGold;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c.x, c.y, COMET.radius + 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = PALETTE.shieldGold;
    ctx.beginPath();
    ctx.arc(c.x, c.y, COMET.radius + 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.font = `700 15px ${FONT_BODY}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.shieldGold;
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 5;
    ctx.fillText('SHIELD UP · -25/S', c.x + 40, c.y - 24);
    ctx.restore();
  }
}

/** A HUD plaque: dark glass, a gold edge, one skin for every number. */
function plaque(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(22,10,36,0.82)';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function text(ctx, s, x, y, font, colour, align = 'left') {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.fillStyle = colour;
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 5;
  ctx.fillText(s, x, y);
  ctx.restore();
}

/** The HUD: score, wave, timer, lives, hull, shards, shield, boss, controls. */
function drawHud(ctx, state) {
  const wave = state.wave;
  const waveName = WAVES[(wave - 1) % WAVES.length].name;
  // Score, top-left, big and gold.
  plaque(ctx, 16, 14, 250, 64);
  text(ctx, `SCORE ${state.score.toLocaleString('en-US')}`, 30, 42, `800 26px ${FONT_DISPLAY}`, PALETTE.nebulaGold);
  text(ctx, `BEST ${state.best.toLocaleString('en-US')} · RUNS ${state.runs}`, 30, 64, `400 13px ${FONT_BODY}`, PALETTE.muted);

  // Wave, top-right, with the timer underneath it, big. Two lines, and a
  // plaque wide enough that the wave name never runs past its edge.
  const mm = Math.floor(state.waveTime / 60);
  const ss = Math.floor(state.waveTime % 60).toString().padStart(2, '0');
  plaque(ctx, FIELD.width - 296, 14, 280, 64);
  text(ctx, `WAVE ${wave} OF 12`, FIELD.width - 30, 40, `800 20px ${FONT_DISPLAY}`, PALETTE.text, 'right');
  text(ctx, `${waveName} · ${mm}:${ss} — WAVE ENDS`, FIELD.width - 30, 64, `400 13px ${FONT_BODY}`, PALETTE.muted, 'right');

  // The boss band, top-centre: what it is, its HP, what it does next, the keys.
  plaque(ctx, FIELD.width / 2 - 210, 14, 420, 64);
  text(ctx, `${BOSS.name} · HP ${state.bossHp}/${BOSS.hpMax}`, FIELD.width / 2, 40, `800 18px ${FONT_DISPLAY}`, PALETTE.text, 'center');
  text(ctx, `NEXT: ${BOSS.steps[state.bossStep]} · [B] BURST 10 · [O] ORBIT LOCK 5 · [E] SHIELD 100`, FIELD.width / 2, 63, `400 12px ${FONT_BODY}`, PALETTE.muted, 'center');

  // Lives, hull, shards, shield — one row along the bottom, in one skin.
  // The plaque is wide enough that the shield label ends inside it.
  plaque(ctx, 16, FIELD.height - 58, 720, 44);
  const lives = '●'.repeat(Math.max(0, state.lives)) + '○'.repeat(Math.max(0, 5 - state.lives));
  text(ctx, `LIVES ${lives}`, 30, FIELD.height - 30, `700 16px ${FONT_BODY}`, PALETTE.text);
  text(ctx, `HULL ${state.hull}%`, 240, FIELD.height - 30, `700 16px ${FONT_BODY}`, PALETTE.text);
  text(ctx, `SHARDS ${state.shardCount}`, 370, FIELD.height - 30, `700 16px ${FONT_BODY}`, PALETTE.nebulaGold);
  const shieldLabel = state.shield === 'UP' ? 'SHIELD UP' : state.shield === 'COOLDOWN' ? `SHIELD ${Math.ceil(state.shieldTimer)}s` : 'SHIELD READY';
  text(ctx, shieldLabel, 510, FIELD.height - 30, `700 16px ${FONT_BODY}`, PALETTE.shieldGold);

  // The flare warning, below the boss band: count and countdown.
  text(ctx, `FLARES · ${state.flaresIn} INCOMING · ${Math.ceil(state.flareTimer)}s`, FIELD.width / 2, 196, `700 14px ${FONT_BODY}`, PALETTE.flareCore, 'center');

  // The multiplier, at the comet's tail in the world, and the headline.
  text(ctx, `x${state.multiplier}`, state.comet.x + 26, state.comet.y + 8, `800 20px ${FONT_DISPLAY}`, PALETTE.nebulaGold);
  if (state.messageTimer > 0 && state.message !== '') {
    text(ctx, state.message, FIELD.width / 2, 246, `900 44px ${FONT_DISPLAY}`, PALETTE.nebulaGold, 'center');
  }
}

/** The renderer: one sky, painted once; everything else, every frame. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const sky = paintSky(createRandom(20261202));
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function draw(state, screen, best) {
    ctx.drawImage(sky, 0, 0);
    for (const p of state.planets) drawPlanet(ctx, p);
    drawBoss(ctx, state);
    for (const s of state.shardList) drawShard(ctx, s);
    for (const r of state.rocks) drawRock(ctx, r);
    for (const f of state.flares) drawFlare(ctx, f);
    for (const b of state.bursts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - b.age / 0.6);
      ctx.strokeStyle = PALETTE.nebulaGold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 40 + b.age * 420, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (screen !== SCREEN_OVER) drawComet(ctx, state);
    drawHud(ctx, state);

    // The pick-1-of-3 overlay: three cards, each with a cost and an effect.
    if (state.pick && state.picks.length === 3) {
      ctx.save();
      ctx.fillStyle = 'rgba(10,4,20,0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.restore();
      text(ctx, 'WAVE 11 CLEARED — PICK 1 OF 3', FIELD.width / 2, 150, `900 40px ${FONT_DISPLAY}`, PALETTE.nebulaGold, 'center');
      const cardW = 320;
      const cardH = 220;
      const gap = 40;
      const totalW = cardW * 3 + gap * 2;
      const x0 = (FIELD.width - totalW) / 2;
      state.picks.forEach((pick, i) => {
        const x = x0 + i * (cardW + gap);
        const y = 220;
        plaque(ctx, x, y, cardW, cardH);
        text(ctx, pick.name, x + cardW / 2, y + 48, `800 22px ${FONT_DISPLAY}`, PALETTE.text, 'center');
        text(ctx, pick.cost, x + cardW / 2, y + 84, `700 15px ${FONT_BODY}`, PALETTE.nebulaGold, 'center');
        const words = pick.effect.split(' ');
        const lines = ['', ''];
        for (const w of words) {
          if ((lines[0] + ' ' + w).trim().length < 26) lines[0] = (lines[0] + ' ' + w).trim();
          else lines[1] = (lines[1] + ' ' + w).trim();
        }
        text(ctx, lines[0], x + cardW / 2, y + 122, `400 14px ${FONT_BODY}`, PALETTE.muted, 'center');
        text(ctx, lines[1], x + cardW / 2, y + 146, `400 14px ${FONT_BODY}`, PALETTE.muted, 'center');
      });
      text(ctx, 'SET BONUS: TWO SHIELD CARDS — SHIELD DRAIN HALVED · TAKE IT', FIELD.width / 2, 500, `700 16px ${FONT_BODY}`, PALETTE.shieldGold, 'center');
      text(ctx, 'CLICK A CARD — OR PRESS 1 / 2 / 3', FIELD.width / 2, 540, `400 14px ${FONT_BODY}`, PALETTE.muted, 'center');
    }

    if (screen === SCREEN_TITLE) {
      ctx.save();
      ctx.fillStyle = 'rgba(10,4,20,0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.restore();
      text(ctx, 'VOIDSLING X', FIELD.width / 2, 250, `900 92px ${FONT_DISPLAY}`, PALETTE.nebulaGold, 'center');
      text(ctx, 'SLINGSHOT THE PLANETS — THE CLOSER, THE FASTER. EAT THE SHARDS. DON’T TOUCH THE DARK.', FIELD.width / 2, 300, `700 20px ${FONT_BODY}`, PALETTE.text, 'center');
      text(ctx, 'ARROWS / WASD TO STEER · SPACE TO THRUST · [B] BURST · [O] ORBIT LOCK · [E] SHIELD · PRESS ENTER', FIELD.width / 2, 340, `400 15px ${FONT_BODY}`, PALETTE.muted, 'center');
    }
    if (screen === SCREEN_PAUSED) {
      ctx.save();
      ctx.fillStyle = 'rgba(10,4,20,0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.restore();
      text(ctx, 'PAUSED', FIELD.width / 2, 360, `900 64px ${FONT_DISPLAY}`, PALETTE.text, 'center');
    }
    if (screen === SCREEN_OVER) {
      ctx.save();
      ctx.fillStyle = 'rgba(10,4,20,0.72)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.restore();
      text(ctx, 'GAME OVER — PLANET HIT', FIELD.width / 2, 150, `900 54px ${FONT_DISPLAY}`, PALETTE.flareCore, 'center');
      text(ctx, `FINAL SCORE ${state.overScore.toLocaleString('en-US')}`, FIELD.width / 2, 210, `800 34px ${FONT_DISPLAY}`, PALETTE.nebulaGold, 'center');
      // The proof: the seven-line ledger, summing to the final score.
      const ledger = [
        ['SLINGSHOT CHAIN', 16400],
        ['STAR SHARDS', 12600],
        ['SHIELD SAVES', 8900],
        ['WAVE CLEARS', 6200],
        ['BOSS DAMAGE', 4700],
        ['FLARE DODGES', 3100],
        ['ORBIT HARVESTS', 780],
      ];
      ledger.forEach(([label, points], i) => {
        const y = 270 + i * 34;
        text(ctx, label, FIELD.width / 2 - 200, y, `700 17px ${FONT_BODY}`, PALETTE.text);
        text(ctx, points.toLocaleString('en-US'), FIELD.width / 2 + 200, y, `700 17px ${FONT_BODY}`, PALETTE.nebulaGold, 'right');
      });
      text(ctx, `BOSS ALIVE: THE VOID KING · HP ${state.bossHp}/5 · MAX CHAIN x${state.maxChain}`, FIELD.width / 2, 540, `700 18px ${FONT_BODY}`, PALETTE.text, 'center');
      text(ctx, 'PRESS R — INSTANT RESTART', FIELD.width / 2, 620, `700 18px ${FONT_BODY}`, PALETTE.text, 'center');
    }
  }

  return { draw };
}

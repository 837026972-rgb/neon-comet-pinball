// The game itself: screens, balls, scoring, the rules that make shots worth
// aiming for, and the one physics step that ties every part together.
// Screens: title -> play -> (bonus tally between balls) -> over. Pause freezes
// play. Tilt freezes the flippers and the scoring for a few seconds.

import {
  ANTI_STUCK, BALL, BALLS_PER_GAME, JACKPOT_POINTS, NUDGE, PALETTE, PLUNGER, RAMP_POINTS,
  SKILL_SHOT_POINTS, SLING_KICK, SLING_POINTS, STEP, SUBSTEPS, TABLE,
} from './config.js';
import { clampSpeed, collideCircleSegment, resolveCircleCircle, resolveCircleSegment } from './physics.js';
import { DIVIDER_CAP, buildWalls } from './table.js';
import { collideBallFlipper, createFlippers, setFlipperPressed, stepFlipper } from './flippers.js';
import { createBumpers, resetBumpersForBall, stepBumpers } from './bumpers.js';
import { createTargets, resetTargetsForBall, stepTargets } from './targets.js';
import { createRollovers, resetRollovers, stepRollovers } from './rollovers.js';
import { createRamp, rampCatchable, resetRampForBall, scoreRampRide, startRampRide, stepRampRide } from './ramp.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_NUDGE, ACTION_PAUSE } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_BONUS = 'bonus';
export const SCREEN_OVER = 'over';

function makeBall(x, y) {
  return {
    x, y, vx: 0, vy: 0, r: BALL.radius,
    inLane: true, launched: false, riding: null,
    slowTime: 0, trail: [],
  };
}

/** A ball resting on the plunger platform: centre one radius above it. */
function laneBall() {
  return makeBall(660, TABLE.plungerRestY - BALL.radius);
}

export function createGame(random, audio) {
  const game = {
    random,
    audio,
    screen: SCREEN_TITLE,
    now: 0,
    score: 0,
    best: 0,
    multiplier: 1,
    ballsLeft: BALLS_PER_GAME - 1,
    balls: [],
    flippers: createFlippers(),
    bumpers: createBumpers(),
    targets: createTargets(),
    rollovers: createRollovers(),
    ramp: createRamp(),
    walls: buildWalls(),
    plunger: { power: 0, charging: false },
    skillArmed: false,
    skillTimer: 0,
    messages: [],
    slingFlashL: 0,
    slingFlashR: 0,
    tiltUntil: 0,
    tiltAt: 0,
    nudges: [],
    nudgeDir: 1,
    nudgeCooldownUntil: 0,
    bonusTimer: 0,
    bonusLines: [],
    bonusTotal: 0,
    stats: { bumperHits: 0, rampRides: 0, targetsHit: 0, jackpots: 0, skillShots: 0 },
  };
  game.balls.push(laneBall());
  return game;
}

export function showMessage(game, text, color = PALETTE.text, ttl = 1.6) {
  game.messages.push({ text, color, ttl, age: 0 });
  if (game.messages.length > 4) game.messages.shift();
}

export function addScore(game, points, multiply) {
  const scored = multiply ? points * game.multiplier : points;
  game.score += scored;
  return scored;
}

export function startGame(game) {
  game.score = 0;
  game.multiplier = 1;
  game.ballsLeft = BALLS_PER_GAME - 1;
  game.balls = [laneBall()];
  game.messages = [];
  game.tiltUntil = 0;
  game.nudges = [];
  game.plunger.power = 0;
  game.plunger.charging = false;
  game.skillArmed = false;
  resetBumpersForBall(game.bumpers);
  resetTargetsForBall(game.targets);
  resetRollovers(game.rollovers);
  resetRampForBall(game.ramp);
  game.screen = SCREEN_PLAY;
  game.audio.sfx.start();
  game.audio.startMusic();
  showMessage(game, 'BALL 1 — GOOD LUCK', PALETTE.neonCyan, 1.4);
}

function spawnBallInLane(game) {
  game.balls.push(laneBall());
}

function spawnMultiball(game) {
  // Drop the second ball above the bumpers with a sideways drift, so it
  // lands in the bumpers instead of falling straight down the middle gap.
  const ball = makeBall(320, 260);
  ball.inLane = false;
  ball.launched = true;
  ball.vx = -280 - game.random() * 120;
  ball.vy = 60;
  game.balls.push(ball);
  showMessage(game, 'MULTIBALL!', PALETTE.neonPink, 1.8);
  game.audio.sfx.multiball();
}

/**
 * Pay the jackpot and open multiball. This is the one function a completed
 * target bank calls — and the one the multiball screenshot stages through.
 */
export function fireJackpot(game) {
  game.stats.jackpots += 1;
  addScore(game, JACKPOT_POINTS, false);
  showMessage(game, `JACKPOT +${JACKPOT_POINTS}`, PALETTE.neonGold, 2);
  game.audio.sfx.jackpot();
  spawnMultiball(game);
}

function launchBall(game, power) {
  const ball = game.balls.find((b) => b.inLane && !b.launched);
  if (!ball) return;
  ball.vy = -(PLUNGER.minSpeed + power * (PLUNGER.maxSpeed - PLUNGER.minSpeed));
  ball.vx = 0;
  ball.launched = true;
  game.skillArmed = power >= PLUNGER.skillLow && power <= PLUNGER.skillHigh;
  game.skillTimer = 5;
  if (game.skillArmed) showMessage(game, 'SKILL SHOT ARMED', PALETTE.neonGold, 1.2);
  game.audio.sfx.launch();
}

function disarmSkill(game) {
  game.skillArmed = false;
  game.skillTimer = 0;
}

/** The end-of-ball tally: rollovers, targets and ramp rides pay a bonus. */
function startBonusTally(game) {
  const lines = [];
  const rolloverBonus = game.rollovers.litCount * 250;
  const targetBonus = game.targets.hitsThisBall * 250;
  const rampBonus = game.ramp.ridesThisBall * 500;
  if (rolloverBonus) lines.push(`ROLLOVERS  ${rolloverBonus}`);
  if (targetBonus) lines.push(`TARGETS  ${targetBonus}`);
  if (rampBonus) lines.push(`RAMP RIDES  ${rampBonus}`);
  const total = rolloverBonus + targetBonus + rampBonus;
  game.bonusLines = lines;
  game.bonusTotal = total;
  game.score += total;
  game.bonusTimer = 1.8;
  game.screen = SCREEN_BONUS;
}

function drainBall(game, ball) {
  game.balls.splice(game.balls.indexOf(ball), 1);
  disarmSkill(game);
  game.audio.sfx.drain();
  if (game.balls.length > 0) return; // multiball: the other ball is still live
  if (game.ballsLeft > 0) {
    game.ballsLeft -= 1;
    startBonusTally(game);
  } else {
    game.screen = SCREEN_OVER;
    game.audio.sfx.gameOver();
    game.audio.stopMusic();
    if (game.score > game.best) game.best = game.score;
  }
}

function nudge(game) {
  const now = game.now;
  if (now < game.tiltUntil || now < game.nudgeCooldownUntil) return;
  game.nudgeCooldownUntil = now + NUDGE.cooldown;
  game.nudgeDir *= -1;
  for (const ball of game.balls) {
    if (ball.riding) continue;
    ball.vx += game.nudgeDir * NUDGE.impulseX;
    ball.vy += NUDGE.impulseY;
  }
  game.nudges.push(now);
  game.nudges = game.nudges.filter((t) => now - t < NUDGE.tiltWindow);
  if (game.nudges.length >= NUDGE.tiltCount) {
    game.tiltUntil = now + NUDGE.tiltSeconds;
    game.nudges = [];
    showMessage(game, 'TILT!', PALETTE.danger, 1.8);
    game.audio.sfx.tilt();
  }
}

/** One physics substep for one ball. */
function stepBall(game, ball, dt) {
  if (ball.riding) {
    const finished = stepRampRide(game.ramp, ball, dt);
    if (finished) {
      const combo = scoreRampRide(game.ramp);
      game.stats.rampRides += 1;
      const scored = addScore(game, RAMP_POINTS * combo, true);
      showMessage(game, `RAMP x${combo}  +${scored}`, PALETTE.neonViolet, 1.2);
      game.audio.sfx.ramp();
      disarmSkill(game);
    }
    return;
  }

  ball.vy += BALL.gravity * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  clampSpeed(ball, BALL.maxSpeed);

  // The ball is in the lane while it is right of the divider and above the
  // plunger; a launched ball that has curved into the arch has left it.
  ball.inLane = ball.x > TABLE.laneLeft && ball.y > 320;

  // Walls (the plunger platform only holds a ball that is in the lane).
  for (const wall of game.walls) {
    if (wall.kind === 'laneFloor' && ball.x <= TABLE.laneLeft - 2) continue;
    if (wall.kind === 'slingL' || wall.kind === 'slingR') {
      // Kick only when the ball is actually moving into the face; a ball
      // resting against it must not be kicked again every substep.
      const hit = collideCircleSegment(ball, wall);
      if (hit && ball.vx * hit.nx + ball.vy * hit.ny < -20) {
        resolveCircleSegment(ball, wall, wall.rest);
        const isLeft = wall.kind === 'slingL';
        const nx = isLeft ? 0.57 : -0.57;
        const ny = -0.82;
        ball.vx += nx * SLING_KICK;
        ball.vy += ny * SLING_KICK;
        if (isLeft) game.slingFlashL = 0.15;
        else game.slingFlashR = 0.15;
        addScore(game, SLING_POINTS, true);
        game.audio.sfx.sling();
        disarmSkill(game);
      } else {
        resolveCircleSegment(ball, wall, wall.rest);
      }
      continue;
    }
    resolveCircleSegment(ball, wall, wall.rest);
  }
  resolveCircleCircle(ball, DIVIDER_CAP, 0.45);

  // Flippers.
  collideBallFlipper(ball, game.flippers.left);
  collideBallFlipper(ball, game.flippers.right);

  // Bumpers.
  stepBumpers(game.bumpers, ball, game.now, dt, (bumper, points, frenzy) => {
    game.stats.bumperHits += 1;
    const scored = addScore(game, points, true);
    if (frenzy) {
      showMessage(game, 'BUMPER FRENZY!', PALETTE.neonGold, 1.6);
      game.audio.sfx.jackpot();
    } else {
      game.audio.sfx.bumper();
    }
    void scored;
    void bumper;
    disarmSkill(game);
  });

  // Standup targets.
  stepTargets(game.targets, ball, dt,
    (target, points) => {
      game.stats.targetsHit += 1;
      addScore(game, points, true);
      game.audio.sfx.target();
      disarmSkill(game);
    },
    (jackpot) => {
      fireJackpot(game);
    });

  // Rollover lanes.
  stepRollovers(game.rollovers, ball, dt, {
    onLight: (rollover, points) => {
      addScore(game, points, true);
      game.audio.sfx.rollover();
    },
    onComplete: (next) => {
      game.multiplier = next;
      showMessage(game, `MULTIPLIER x${next}`, PALETTE.neonCyan, 1.6);
      game.audio.sfx.skill();
    },
    multiplier: () => game.multiplier,
  });

  // Skill shot: a launch in the plunger's sweet zone that reaches the top
  // of the table pays out the moment it gets there.
  if (game.skillArmed && ball.y < 300) {
    game.stats.skillShots += 1;
    addScore(game, SKILL_SHOT_POINTS, false);
    showMessage(game, `SKILL SHOT +${SKILL_SHOT_POINTS}`, PALETTE.neonGold, 2);
    game.audio.sfx.skill();
    disarmSkill(game);
  }

  // The ramp mouth catches a fast ball.
  if (!ball.inLane && rampCatchable(ball)) {
    startRampRide(ball);
    return;
  }

  // A ball too slow for too long gets a rescue shove — no stuck balls, ever.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < ANTI_STUCK.speed && !ball.inLane) {
    ball.slowTime += dt;
    if (ball.slowTime > ANTI_STUCK.seconds) {
      ball.slowTime = 0;
      ball.vx += (game.random() - 0.5) * 400;
      ball.vy -= 260;
    }
  } else {
    ball.slowTime = 0;
  }

  // A ball that somehow left the table comes back to the plunger.
  if (ball.x < -60 || ball.x > 780 || ball.y > 1420) {
    ball.x = 660;
    ball.y = TABLE.plungerRestY - BALL.radius;
    ball.vx = 0;
    ball.vy = 0;
    ball.inLane = true;
    ball.launched = false;
  }
}

/** One fixed step of the whole game. `input` is the input object. */
export function stepGame(game, input, dt) {
  game.now += dt;
  for (const m of game.messages) m.age += dt;
  game.messages = game.messages.filter((m) => m.age < m.ttl);
  game.slingFlashL = Math.max(0, game.slingFlashL - dt);
  game.slingFlashR = Math.max(0, game.slingFlashR - dt);
  if (game.skillTimer > 0) {
    game.skillTimer -= dt;
    if (game.skillTimer <= 0) disarmSkill(game);
  }

  if (game.screen === SCREEN_BONUS) {
    game.bonusTimer -= dt;
    if (game.bonusTimer <= 0) {
      spawnBallInLane(game);
      resetBumpersForBall(game.bumpers);
      resetTargetsForBall(game.targets);
      resetRollovers(game.rollovers);
      resetRampForBall(game.ramp);
      game.multiplier = 1;
      game.screen = SCREEN_PLAY;
      showMessage(game, `BALL ${BALLS_PER_GAME - game.ballsLeft}`, PALETTE.neonCyan, 1.4);
    }
    return;
  }

  if (game.screen !== SCREEN_PLAY) return;

  const tilted = game.now < game.tiltUntil;
  const leftHeld = !tilted && input.leftHeld();
  const rightHeld = !tilted && input.rightHeld();
  if (leftHeld && !game.flippers.left.pressed) game.audio.sfx.flipper();
  if (rightHeld && !game.flippers.right.pressed) game.audio.sfx.flipper();
  setFlipperPressed(game.flippers, 'left', leftHeld);
  setFlipperPressed(game.flippers, 'right', rightHeld);
  stepFlipper(game.flippers.left, dt);
  stepFlipper(game.flippers.right, dt);

  // Plunger: hold to charge, release to launch.
  const laneBall = game.balls.find((b) => b.inLane && !b.launched);
  if (laneBall) {
    if (input.plungerHeld()) {
      game.plunger.charging = true;
      game.plunger.power = Math.min(1, game.plunger.power + dt / 0.9);
    } else if (game.plunger.charging) {
      const power = game.plunger.power;
      game.plunger.charging = false;
      game.plunger.power = 0;
      if (power > 0.05) launchBall(game, power);
    }
  } else {
    game.plunger.charging = false;
    game.plunger.power = 0;
  }

  const sub = dt / SUBSTEPS;
  for (let s = 0; s < SUBSTEPS; s++) {
    for (const ball of [...game.balls]) stepBall(game, ball, sub);
  }

  // Ball trail for the renderer's motion streak.
  for (const ball of game.balls) {
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 7) ball.trail.shift();
  }

  // Drain: a ball below the drain line is gone.
  for (const ball of [...game.balls]) {
    if (!ball.inLane && ball.y > TABLE.drainY) drainBall(game, ball);
  }
}

/** One-shot actions from the input queue (start, pause, mute, nudge). */
export function handleActions(game, actions) {
  if (actions & ACTION_CONFIRM) {
    // Confirm: start from the title or game-over screen.
    if (game.screen === SCREEN_TITLE || game.screen === SCREEN_OVER) startGame(game);
  }
  if (actions & ACTION_PAUSE) {
    // Pause.
    if (game.screen === SCREEN_PLAY) {
      game.screen = SCREEN_PAUSED;
      game.audio.stopMusic();
    } else if (game.screen === SCREEN_PAUSED) {
      game.screen = SCREEN_PLAY;
      game.audio.startMusic();
    }
  }
  if (actions & ACTION_MUTE) {
    game.audio.toggleMute();
  }
  if (actions & ACTION_NUDGE) {
    if (game.screen === SCREEN_PLAY) nudge(game);
  }
}

// Standup targets: a bank of three on the right wall. Each hit lights one and
// scores; lighting all three pays the jackpot, opens multiball (a second ball
// drops in from the top), and resets the bank for another run at it.

import { TARGETS, TARGET_POINTS, JACKPOT_POINTS } from './config.js';
import { collideCircleRect } from './physics.js';

export function createTargets() {
  return {
    list: TARGETS.map((t) => ({ ...t, lit: false, flash: 0, cooldown: 0 })),
    hitsThisBall: 0,
  };
}

export function resetTargetsForBall(targets) {
  targets.hitsThisBall = 0;
  for (const t of targets.list) {
    t.lit = false;
    t.flash = 0;
    t.cooldown = 0;
  }
}

/**
 * Collide a ball with the target bank. On a fresh hit the target lights and
 * scores; when the last unlit target lights, the jackpot fires.
 * `onHit(target, points)` scores a single target; `onJackpot()` pays the
 * jackpot and starts multiball. Returns true when a target was hit.
 */
export function stepTargets(targets, ball, dt, onHit, onJackpot) {
  let hitAny = false;
  for (const t of targets.list) {
    t.flash = Math.max(0, t.flash - dt);
    t.cooldown = Math.max(0, t.cooldown - dt);
    if (t.cooldown > 0) continue;
    const hit = collideCircleRect(ball, t);
    if (!hit) continue;
    // Push the ball out and bounce it off the target face.
    ball.x += hit.nx * hit.depth;
    ball.y += hit.ny * hit.depth;
    const vn = ball.vx * hit.nx + ball.vy * hit.ny;
    if (vn < 0) {
      ball.vx -= 1.4 * vn * hit.nx;
      ball.vy -= 1.4 * vn * hit.ny;
    }
    t.cooldown = 0.15;
    t.flash = 0.25;
    hitAny = true;
    if (!t.lit) {
      t.lit = true;
      targets.hitsThisBall += 1;
      if (onHit) onHit(t, TARGET_POINTS);
      if (targets.list.every((u) => u.lit)) {
        for (const u of targets.list) u.lit = false;
        if (onJackpot) onJackpot(JACKPOT_POINTS);
      }
    } else if (onHit) {
      onHit(t, 50);
    }
  }
  return hitAny;
}

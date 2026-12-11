// Pop bumpers: three glowing rings that kick the ball away, flash, and score.
// Ten bumper hits in one ball light Bumper Frenzy — ten seconds of bumpers
// worth five times as much, with the table pulsing while it lasts.

import { BUMPERS, BUMPER_FRENZY_HITS, BUMPER_FRENZY_POINTS, BUMPER_FRENZY_SECONDS, BUMPER_KICK } from './config.js';
import { resolveCircleCircle } from './physics.js';

export function createBumpers() {
  return {
    list: BUMPERS.map((b) => ({ ...b, flash: 0, hitsThisBall: 0 })),
    hitsThisBall: 0,
    frenzyUntil: 0,
  };
}

export function resetBumpersForBall(bumpers) {
  bumpers.hitsThisBall = 0;
}

/** True while the frenzy window is open (time is the game's clock, seconds). */
export function frenzyActive(bumpers, now) {
  return now < bumpers.frenzyUntil;
}

export function bumperPoints(bumpers, now) {
  return frenzyActive(bumpers, now) ? BUMPER_FRENZY_POINTS : 100;
}

/**
 * Collide a ball with every bumper. On a hit the ball is kicked away from the
 * bumper's centre, the bumper flashes, and the hit is counted. Returns the
 * number of bumper hits this step (0 or 1 — a ball cannot hit two at once).
 * `onHit` is called with (bumper, points) so the game can score and sound it.
 */
export function stepBumpers(bumpers, ball, now, dt, onHit) {
  let hits = 0;
  for (const b of bumpers.list) {
    b.flash = Math.max(0, b.flash - dt);
    if (resolveCircleCircle(ball, b, 1.0, BUMPER_KICK)) {
      b.flash = 0.18;
      bumpers.hitsThisBall += 1;
      hits += 1;
      if (bumpers.hitsThisBall >= BUMPER_FRENZY_HITS && !frenzyActive(bumpers, now)) {
        bumpers.frenzyUntil = now + BUMPER_FRENZY_SECONDS;
        if (onHit) onHit(b, bumperPoints(bumpers, now), true);
      } else if (onHit) {
        onHit(b, bumperPoints(bumpers, now), false);
      }
    }
  }
  return hits;
}

// The comet ramp: a neon tube looping over the top of the table. A ball fast
// enough through the ramp mouth is caught and ridden along the tube, then
// released toward the left flipper. Riding the ramp twice in a row without
// draining builds a combo, so the ramp is worth aiming for again and again.

import { RAMP_EXIT_VELOCITY, RAMP_MOUTH, RAMP_PATH, RAMP_RIDE_SECONDS, pathLength, pointAlongPath } from './table.js';

export function createRamp() {
  return {
    length: pathLength(RAMP_PATH),
    combo: 0,
    ridesThisBall: 0,
  };
}

export function resetRampForBall(ramp) {
  ramp.combo = 0;
  ramp.ridesThisBall = 0;
}

/** True when the ball is fast enough through the mouth to catch the ramp. */
export function rampCatchable(ball) {
  const dx = ball.x - RAMP_MOUTH.x;
  const dy = ball.y - RAMP_MOUTH.y;
  const reach = RAMP_MOUTH.r + ball.r;
  if (dx * dx + dy * dy > reach * reach) return false;
  const speed = Math.hypot(ball.vx, ball.vy);
  return speed >= 480;
}

/** Start a ride: the ball becomes kinematic and follows the tube. */
export function startRampRide(ball) {
  ball.riding = { t: 0, duration: RAMP_RIDE_SECONDS };
  ball.vx = 0;
  ball.vy = 0;
}

/**
 * Advance a riding ball along the tube. Returns true when the ride ends and
 * the ball is released with the exit velocity.
 */
export function stepRampRide(ramp, ball, dt) {
  if (!ball.riding) return false;
  ball.riding.t += dt;
  const frac = Math.min(1, ball.riding.t / ball.riding.duration);
  // Ease in and out so the ride accelerates into the tube and slows at the exit.
  const eased = frac * frac * (3 - 2 * frac);
  const p = pointAlongPath(RAMP_PATH, eased * ramp.length);
  ball.x = p.x;
  ball.y = p.y;
  if (frac >= 1) {
    ball.riding = null;
    ball.vx = RAMP_EXIT_VELOCITY.x;
    ball.vy = RAMP_EXIT_VELOCITY.y;
    return true;
  }
  return false;
}

/** Score a completed ride: the combo grows with each ride before a drain. */
export function scoreRampRide(ramp) {
  ramp.combo += 1;
  ramp.ridesThisBall += 1;
  return ramp.combo;
}

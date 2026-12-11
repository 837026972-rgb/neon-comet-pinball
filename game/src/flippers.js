// Flippers: two capsules that snap up when held and fall back when released.
// A flipper is a segment from its pivot to its tip; the ball collides with the
// segment as a capsule, and the flipper's own angular velocity is added to the
// ball at the contact point — that is what makes a flip feel snappy instead of
// just bouncing the ball.

import { FLIPPER } from './config.js';
import { collideCircleSegment } from './physics.js';

export function createFlippers() {
  return {
    left: {
      pivot: { ...FLIPPER.leftPivot },
      angle: FLIPPER.leftRest,
      restAngle: FLIPPER.leftRest,
      upAngle: FLIPPER.leftUp,
      omega: 0,
      pressed: false,
    },
    right: {
      pivot: { ...FLIPPER.rightPivot },
      angle: FLIPPER.rightRest,
      restAngle: FLIPPER.rightRest,
      upAngle: FLIPPER.rightUp,
      omega: 0,
      pressed: false,
    },
  };
}

/** Tip position of a flipper at its current angle. */
export function flipperTip(f) {
  return {
    x: f.pivot.x + Math.cos(f.angle) * FLIPPER.length,
    y: f.pivot.y + Math.sin(f.angle) * FLIPPER.length,
  };
}

export function setFlipperPressed(flippers, side, pressed) {
  flippers[side].pressed = pressed;
}

/** Advance one flipper toward its target angle; omega is its angular velocity. */
export function stepFlipper(f, dt) {
  const target = f.pressed ? f.upAngle : f.restAngle;
  const speed = f.pressed ? FLIPPER.upSpeed : FLIPPER.downSpeed;
  const before = f.angle;
  if (f.angle < target) f.angle = Math.min(target, f.angle + speed * dt);
  else if (f.angle > target) f.angle = Math.max(target, f.angle - speed * dt);
  f.omega = (f.angle - before) / dt;
}

/**
 * Collide a ball with a flipper capsule. The flipper's surface velocity at the
 * contact point is added to the ball, so a rising flipper throws the ball.
 * Returns true on contact.
 */
export function collideBallFlipper(ball, f) {
  const tip = flipperTip(f);
  const seg = { x1: f.pivot.x, y1: f.pivot.y, x2: tip.x, y2: tip.y };
  // Widen the segment by the flipper radius: collide against ball.r + radius.
  const fat = { ...ball, r: ball.r + FLIPPER.radius };
  const hit = collideCircleSegment(fat, seg);
  if (!hit) return false;
  ball.x += hit.nx * hit.depth;
  ball.y += hit.ny * hit.depth;
  // Distance from the pivot to the contact point, along the flipper.
  const d = Math.max(0, Math.min(FLIPPER.length, hit.t * FLIPPER.length));
  // Surface velocity at the contact point: omega x radius, y-down convention.
  const svx = -Math.sin(f.angle) * f.omega * d;
  const svy = Math.cos(f.angle) * f.omega * d;
  const rvx = ball.vx - svx;
  const rvy = ball.vy - svy;
  const vn = rvx * hit.nx + rvy * hit.ny;
  if (vn < 0) {
    const e = FLIPPER.rest;
    ball.vx = svx + rvx - (1 + e) * vn * hit.nx;
    ball.vy = svy + rvy - (1 + e) * vn * hit.ny;
  }
  return true;
}

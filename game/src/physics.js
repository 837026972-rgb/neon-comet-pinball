// Circle physics for a pinball table: a ball is a circle, every wall is a line
// segment, bumpers are circles, flippers are capsules that rotate. All collision
// is resolved by pushing the ball out along the contact normal and reflecting
// the velocity component that points into the surface, so the ball can never
// tunnel through a wall it touches and never gains energy from a plain wall.

/**
 * Closest point on segment (x1,y1)-(x2,y2) to the ball, and the penetration.
 * Returns null when the ball does not touch the segment.
 */
export function collideCircleSegment(ball, seg) {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((ball.x - seg.x1) * dx + (ball.y - seg.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = seg.x1 + dx * t;
  const cy = seg.y1 + dy * t;
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  const d2 = nx * nx + ny * ny;
  const r = ball.r;
  if (d2 >= r * r) return null;
  let d = Math.sqrt(d2);
  if (d < 1e-6) {
    // The ball's centre sits exactly on the segment: use the segment normal,
    // pointing against the ball's motion so the push-out never fires the
    // wrong way (a launched ball must go up, a falling one must stay up).
    nx = -dy;
    ny = dx;
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    if (ball.vx * nx + ball.vy * ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    d = 0;
  } else {
    nx /= d;
    ny /= d;
  }
  return { nx, ny, depth: r - d, cx, cy, t };
}

/**
 * Push the ball out of a segment and bounce it. Returns true on contact.
 * `extra` is an extra outward speed added along the normal (a kicker face).
 */
export function resolveCircleSegment(ball, seg, rest, extra = 0) {
  const hit = collideCircleSegment(ball, seg);
  if (!hit) return false;
  ball.x += hit.nx * hit.depth;
  ball.y += hit.ny * hit.depth;
  const vn = ball.vx * hit.nx + ball.vy * hit.ny;
  if (vn < 0) {
    ball.vx -= (1 + rest) * vn * hit.nx;
    ball.vy -= (1 + rest) * vn * hit.ny;
  }
  if (extra !== 0) {
    ball.vx += hit.nx * extra;
    ball.vy += hit.ny * extra;
  }
  return true;
}

/** Circle-vs-circle contact (ball against a bumper or a wall cap). */
export function collideCircleCircle(ball, circle) {
  const dx = ball.x - circle.x;
  const dy = ball.y - circle.y;
  const r = ball.r + circle.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r || d2 === 0) return null;
  const d = Math.sqrt(d2);
  return { nx: dx / d, ny: dy / d, depth: r - d };
}

/** Push the ball out of a circle and bounce it off. Returns true on contact. */
export function resolveCircleCircle(ball, circle, rest, extra = 0) {
  const hit = collideCircleCircle(ball, circle);
  if (!hit) return false;
  ball.x += hit.nx * hit.depth;
  ball.y += hit.ny * hit.depth;
  const vn = ball.vx * hit.nx + ball.vy * hit.ny;
  if (vn < 0) {
    ball.vx -= (1 + rest) * vn * hit.nx;
    ball.vy -= (1 + rest) * vn * hit.ny;
  }
  if (extra !== 0) {
    ball.vx += hit.nx * extra;
    ball.vy += hit.ny * extra;
  }
  return true;
}

/** Circle-vs-axis-aligned-rectangle contact (standup targets). */
export function collideCircleRect(ball, rect) {
  const cx = Math.max(rect.x - rect.w / 2, Math.min(ball.x, rect.x + rect.w / 2));
  const cy = Math.max(rect.y - rect.h / 2, Math.min(ball.y, rect.y + rect.h / 2));
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= ball.r * ball.r) return null;
  const d = Math.sqrt(d2);
  if (d < 1e-6) return { nx: -1, ny: 0, depth: ball.r };
  return { nx: dx / d, ny: dy / d, depth: ball.r - d };
}

/** Clamp a ball's speed so a fast ball can never jump a wall in one substep. */
export function clampSpeed(ball, max) {
  const s2 = ball.vx * ball.vx + ball.vy * ball.vy;
  if (s2 > max * max) {
    const s = Math.sqrt(s2);
    ball.vx = (ball.vx / s) * max;
    ball.vy = (ball.vy / s) * max;
  }
}

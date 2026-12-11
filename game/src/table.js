// The table itself: every fixed wall, cap and sensor zone, built once from the
// measurements in config.js. Walls are plain segments the physics resolves; the
// ramp is a glowing tube the ball rides along a fixed path; sensors are circles
// the ball passes through (rollovers, ramp mouth, skill-shot lane).

import { ARCH, TABLE } from './config.js';

/** Points along the top arch ellipse, left end to right end. */
export function archPoints() {
  const pts = [];
  for (let deg = 180; deg >= 0; deg -= 10) {
    const a = (deg * Math.PI) / 180;
    pts.push({ x: ARCH.cx + ARCH.rx * Math.cos(a), y: ARCH.cy - ARCH.ry * Math.sin(a) });
  }
  return pts;
}

/**
 * Build the static walls. A wall is {x1,y1,x2,y2, rest, kind}:
 *   kind 'wall'    a plain table wall
 *   kind 'laneFloor' the plunger platform — only solid while the ball is in the lane
 *   kind 'slingL' / 'slingR' a slingshot's kick face (its normal points into play)
 */
export function buildWalls() {
  const walls = [];
  const arch = archPoints();
  for (let i = 0; i < arch.length - 1; i++) {
    walls.push({ x1: arch[i].x, y1: arch[i].y, x2: arch[i + 1].x, y2: arch[i + 1].y, rest: 0.45, kind: 'wall' });
  }
  // Left wall, then the left return guide sloping toward the left flipper.
  // The wall runs all the way to the drain line so a fast ball can never
  // leave the table out the left side below the guide.
  walls.push({ x1: TABLE.left, y1: 450, x2: TABLE.left, y2: 1250, rest: 0.45, kind: 'wall' });
  walls.push({ x1: TABLE.left, y1: 1020, x2: 170, y2: 1120, rest: 0.45, kind: 'wall' });
  // Shooter-lane divider: from y=430 down to the right return guide. Its top
  // stops short of the arch on purpose — the gap between the divider top and
  // the arch is the mouth the launched ball crosses into the playfield.
  walls.push({ x1: TABLE.laneLeft, y1: 430, x2: TABLE.laneLeft, y2: 1020, rest: 0.45, kind: 'wall' });
  // Right return guide sloping toward the right flipper.
  walls.push({ x1: TABLE.laneLeft, y1: 1020, x2: 520, y2: 1120, rest: 0.45, kind: 'wall' });
  // The lane's outer wall, arch down to the plunger platform.
  walls.push({ x1: TABLE.laneRight, y1: 450, x2: TABLE.laneRight, y2: 1250, rest: 0.45, kind: 'wall' });
  // Plunger platform: the ball rests here until it is launched.
  walls.push({ x1: TABLE.laneLeft, y1: TABLE.plungerRestY, x2: TABLE.laneRight, y2: TABLE.plungerRestY, rest: 0.2, kind: 'laneFloor' });
  // Slingshot kick faces (the long edge of each triangle, facing the playfield).
  walls.push({ x1: 175, y1: 1050, x2: 255, y2: 1105, rest: 0.3, kind: 'slingL' });
  walls.push({ x1: 545, y1: 1050, x2: 465, y2: 1105, rest: 0.3, kind: 'slingR' });
  // Slingshot backs, so a ball can never slip inside a sling triangle.
  walls.push({ x1: 255, y1: 1105, x2: 175, y2: 1125, rest: 0.3, kind: 'wall' });
  walls.push({ x1: 175, y1: 1125, x2: 175, y2: 1050, rest: 0.3, kind: 'wall' });
  walls.push({ x1: 465, y1: 1105, x2: 545, y2: 1125, rest: 0.3, kind: 'wall' });
  walls.push({ x1: 545, y1: 1125, x2: 545, y2: 1050, rest: 0.3, kind: 'wall' });
  return walls;
}

/** The divider's rounded cap, so a ball cannot catch on its top corner. */
export const DIVIDER_CAP = { x: TABLE.laneLeft, y: 430, r: 10 };

/** The neon ramp: a tube the ball rides from its mouth to its exit. */
export const RAMP_PATH = [
  { x: 150, y: 500 },
  { x: 108, y: 360 },
  { x: 200, y: 250 },
  { x: 400, y: 220 },
  { x: 560, y: 280 },
  { x: 600, y: 400 },
  { x: 560, y: 520 },
];
export const RAMP_MOUTH = { x: 150, y: 500, r: 30 };
export const RAMP_EXIT_VELOCITY = { x: -380, y: 120 };
export const RAMP_RIDE_SECONDS = 0.85;

/** Point along a polyline path at distance d (used to place the riding ball). */
export function pointAlongPath(path, d) {
  let remaining = d;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (remaining <= seg) {
      const t = seg === 0 ? 0 : remaining / seg;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    remaining -= seg;
  }
  const last = path[path.length - 1];
  return { x: last.x, y: last.y };
}

export function pathLength(path) {
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    total += Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y);
  }
  return total;
}

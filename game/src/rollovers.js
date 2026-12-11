// Rollover lanes: three stars under the arch spelling C-O-M. Rolling through
// one lights it; lighting all three raises the score multiplier (up to x5)
// and relights the lanes. The centre lane is also the skill-shot lane: a
// launch in the plunger sweet zone that reaches it pays the skill shot.

import { ROLLOVERS, ROLLOVER_POINTS, MAX_MULTIPLIER } from './config.js';

export function createRollovers() {
  return {
    list: ROLLOVERS.map((r) => ({ ...r, lit: false, flash: 0 })),
    litCount: 0,
  };
}

export function resetRollovers(rollovers) {
  rollovers.litCount = 0;
  for (const r of rollovers.list) {
    r.lit = false;
    r.flash = 0;
  }
}

/**
 * Check the ball against every rollover sensor. `onLight(rollover, points)`
 * scores a newly lit lane; `onComplete(multiplier)` fires when all three
 * light at once. Returns true when a lane was lit.
 */
export function stepRollovers(rollovers, ball, dt, callbacks) {
  let litAny = false;
  for (const r of rollovers.list) {
    r.flash = Math.max(0, r.flash - dt);
    const dx = ball.x - r.x;
    const dy = ball.y - r.y;
    const reach = r.r + ball.r;
    if (dx * dx + dy * dy > reach * reach) continue;
    if (r.lit) continue;
    r.lit = true;
    r.flash = 0.3;
    rollovers.litCount += 1;
    litAny = true;
    if (callbacks.onLight) callbacks.onLight(r, ROLLOVER_POINTS);
    if (rollovers.litCount >= rollovers.list.length) {
      const next = Math.min(MAX_MULTIPLIER, (callbacks.multiplier() || 1) + 1);
      resetRollovers(rollovers);
      if (callbacks.onComplete) callbacks.onComplete(next);
    }
  }
  return litAny;
}

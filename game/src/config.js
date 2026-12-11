// Neon Comet Pinball — every tuning number, colour and table measurement in one
// place. The table is a fixed 720 x 1280 logical portrait playfield; the renderer
// scales it to the window, so no rule below depends on the screen size.
//
// Layout (y grows downward, origin top-left):
//   backglass strip    y 0..120   (title, score, balls, multiplier)
//   top arch           y ~200..450 (elliptical orbit wall)
//   bumpers / ramp     y ~440..520
//   targets (right)    y 640..760
//   slingshots         y ~1050..1125
//   flippers           pivots y 1150, drain line y 1250

export const VIEW = { width: 720, height: 1280 };

/** The simulation's fixed step, in seconds; physics runs 4 substeps per step. */
export const STEP = 1 / 60;
export const SUBSTEPS = 4;

export const BALL = {
  radius: 11,
  gravity: 1500,
  maxSpeed: 2100,
  restWall: 0.45,
  restFloor: 0.2,
};

export const TABLE = {
  left: 40,
  right: 640,
  laneLeft: 640,
  laneRight: 680,
  drainY: 1250,
  plungerRestY: 1210,
};

/** The top arch is an ellipse; its points become the wall segments. */
export const ARCH = { cx: 360, cy: 450, rx: 320, ry: 250 };

export const FLIPPER = {
  length: 85,
  radius: 12,
  leftPivot: { x: 270, y: 1150 },
  rightPivot: { x: 450, y: 1150 },
  /** Rest angle (tip down) and raised angle, radians, y-down convention.
   *  Screen y grows downward, so a raised tip has a NEGATIVE sine component:
   *  the left flipper swings from pi-0.55 up to pi+1.15, the right from 0.55
   *  up to -1.15. */
  leftRest: Math.PI - 0.55,
  leftUp: Math.PI + 1.15,
  rightRest: 0.55,
  rightUp: -1.15,
  upSpeed: 28, // rad/s snapping up — a real flipper rises in ~50 ms
  downSpeed: 7, // rad/s falling back
  rest: 0.25,
};

export const PLUNGER = {
  /** Launch speed at power 0 and at power 1 (upwards, so negative vy).
   *  Power 0.6 clears the arch (needs ~1625 px/s against this gravity). */
  minSpeed: 750,
  maxSpeed: 2250,
  /** The sweet zone of the power meter that arms the skill shot. */
  skillLow: 0.6,
  skillHigh: 0.8,
};

export const BUMPERS = [
  { x: 230, y: 490, r: 34, color: '#22d3ee', points: 100 },
  { x: 310, y: 445, r: 34, color: '#f472b6', points: 100 },
  { x: 500, y: 470, r: 34, color: '#facc15', points: 100 },
];
export const BUMPER_KICK = 380;
export const BUMPER_FRENZY_HITS = 10; // bumper hits in one ball light the frenzy
export const BUMPER_FRENZY_POINTS = 500;
export const BUMPER_FRENZY_SECONDS = 10;

export const SLING_POINTS = 50;
export const SLING_KICK = 330;

export const ROLLOVERS = [
  { x: 200, y: 300, r: 20, letter: 'C' },
  { x: 340, y: 270, r: 20, letter: 'O' },
  { x: 480, y: 300, r: 20, letter: 'M' },
];
export const ROLLOVER_POINTS = 150;
export const MAX_MULTIPLIER = 5;

export const TARGETS = [
  { x: 600, y: 640, w: 26, h: 15 },
  { x: 600, y: 700, w: 26, h: 15 },
  { x: 600, y: 760, w: 26, h: 15 },
];
export const TARGET_POINTS = 250;
export const JACKPOT_POINTS = 10000;
export const SKILL_SHOT_POINTS = 5000;
export const RAMP_POINTS = 500;

export const BALLS_PER_GAME = 3;

/** A nudge is a sideways shove; too many too fast tilts the table. */
export const NUDGE = { impulseX: 170, impulseY: -90, cooldown: 0.25, tiltCount: 3, tiltWindow: 2.5, tiltSeconds: 3 };

/** A ball slower than this for this long gets a rescue shove, never a stuck ball. */
export const ANTI_STUCK = { speed: 25, seconds: 2.5 };

export const PALETTE = {
  space: '#070512',
  spaceEdge: '#0d0a24',
  table: '#14102e',
  tableEdge: '#2b2160',
  neonCyan: '#22d3ee',
  neonPink: '#f472b6',
  neonGold: '#facc15',
  neonViolet: '#a78bfa',
  neonGreen: '#4ade80',
  text: '#f4f1ff',
  muted: '#9b93c9',
  ball: '#fff7ed',
  ballCore: '#fdba74',
  danger: '#fb7185',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-comet-pinball.best';

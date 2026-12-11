// Boot and the one loop: input is read every frame, the game advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// play, paused, bonus tally and game over.
//
// ?seed=N fixes the random stream. ?shot=start|play|launch|ramp|multiball
// (with &seed=N) stages that scene with the game's own code — the auto-player
// below plays real balls, and the ramp and multiball scenes use the same
// functions a player's shot would call — paints it and sets
// window.__shotReady for a screenshot. window.__pinball exposes the live
// state for play-testing from the console.

import { BEST_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE } from './input.js';
import { createGame, fireJackpot, handleActions, startGame, stepGame, SCREEN_PLAY } from './game.js';
import { createRenderer } from './render.js';
import { createRandom } from './random.js';
import { startRampRide } from './ramp.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const game = createGame(createRandom(seed), audio);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit.
  }
}

game.best = readBest();

/** A fake input the auto-player drives while a screenshot scene is staged. */
function autoInput() {
  let left = false;
  let right = false;
  let plunger = false;
  let charge = 0;
  return {
    leftHeld: () => left,
    rightHeld: () => right,
    plungerHeld: () => plunger,
    takeActions: () => 0,
    /** Look at the balls and decide what a player would do this step. */
    drive() {
      left = false;
      right = false;
      const laneBall = game.balls.find((b) => b.inLane && !b.launched);
      if (laneBall) {
        // Charge the plunger into the skill-shot zone, then let go.
        charge += STEP / 0.9;
        plunger = true;
        if (charge >= 0.7) {
          plunger = false;
          charge = 0;
        }
        return;
      }
      plunger = false;
      charge = 0;
      // Flip when a descending ball is over a flipper and close to it.
      for (const ball of game.balls) {
        if (ball.riding || ball.vy < 80) continue;
        if (ball.y > 1020 && ball.y < 1160) {
          if (ball.x > 150 && ball.x < 330) left = true;
          if (ball.x > 390 && ball.x < 570) right = true;
        }
      }
    },
  };
}

/** Run the game forward with the auto-player for `seconds` of play. */
function simulate(seconds, input = autoInput()) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    input.drive();
    stepGame(game, input, STEP);
    if (game.screen === 'over') break;
  }
  return input;
}

function runShot(name) {
  if (name === 'play') {
    startGame(game);
    // Play forward in small chunks and stop at the first good mid-play
    // moment: a score on the board and a live ball in the playfield. One
    // auto-player drives the whole run, so the plunger charge carries over.
    const input = autoInput();
    for (let i = 0; i < 48; i++) {
      simulate(0.25, input);
      const ball = game.balls[0];
      if (
        game.screen === 'play' &&
        game.score >= 400 &&
        ball && !ball.inLane && !ball.riding &&
        ball.x < 640 && ball.y > 300 && ball.y < 1100
      ) break;
    }
  } else if (name === 'launch') {
    startGame(game);
    // Hold the plunger in the skill-shot zone for the picture.
    game.plunger.charging = true;
    game.plunger.power = 0.7;
  } else if (name === 'ramp') {
    startGame(game);
    simulate(2);
    // Put the live ball on the ramp through the game's own ride entry, then
    // run the ride forward so the shot catches it mid-tube.
    const ball = game.balls[0];
    if (ball) {
      ball.x = 150;
      ball.y = 500;
      ball.vx = -500;
      ball.vy = -300;
      startRampRide(ball);
    }
    simulate(0.45);
  } else if (name === 'multiball') {
    startGame(game);
    simulate(2);
    // Fire the jackpot through the same function a completed target bank
    // calls, so the shot shows a real multiball state, then play on just
    // long enough for both balls to be visible mid-table.
    fireJackpot(game);
    simulate(0.6);
  }
  renderer.draw(game);
  renderer.draw(game);
  window.__shotReady = true;
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();
  let lastScreen = game.screen;

  function announce(message) {
    status.textContent = message;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions) {
      audio.sfx.unlock();
      handleActions(game, actions);
      if (game.screen === SCREEN_PLAY && actions & ACTION_CONFIRM) announce('Playing.');
    }
    if (game.screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        stepGame(game, input, STEP);
        accumulator -= STEP;
        if (game.screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    // Save the best score once, the moment the game ends.
    if (game.screen === 'over' && lastScreen !== 'over' && game.score > 0) {
      saveBest(game.score);
    }
    lastScreen = game.screen;
    renderer.draw(game);
  }

  // Leaving the tab pauses a running game rather than letting balls drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.screen === SCREEN_PLAY) handleActions(game, ACTION_PAUSE);
  });

  announce('Neon Comet Pinball. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

window.__pinball = {
  game,
  state() {
    return {
      screen: game.screen,
      score: game.score,
      best: game.best,
      multiplier: game.multiplier,
      ballsLeft: game.ballsLeft,
      ballsInPlay: game.balls.length,
      balls: game.balls.map((b) => ({ x: Math.round(b.x), y: Math.round(b.y), vx: Math.round(b.vx), vy: Math.round(b.vy), inLane: b.inLane, riding: !!b.riding })),
      stats: { ...game.stats },
    };
  },
};

if (shot) runShot(shot);
else runGame();

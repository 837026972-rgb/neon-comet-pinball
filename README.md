# Neon Comet Pinball

[![make.fun](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/837026972-rgb/neon-comet-pinball/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/837026972-rgb/neon-comet-pinball/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)

An original 2D canvas pinball game, built for the
[make.fun "Make the best pinball game" bounty](https://make.fun/bounty/best-pinball-game-20261208-1600).
No libraries, no build step, no network requests: open `game/index.html` from
any static server (or run `node serve.ts` and open http://localhost:8080) and
play in desktop Chrome.

## The table

A neon comet streaks across a starfield. Two snappy flippers, a ball with real
weight (gravity, bounce, spin off the flippers), a plunger lane, a drain, and:

- **3 pop bumpers** that kick, flash and score — 10 hits in one ball lights
  **Bumper Frenzy** (10 seconds of 500-point bumpers)
- **2 slingshots** above the flippers that fire the ball back into play
- **The Comet Ramp** — a glowing tube looping over the top of the table; ride
  it twice in a row without draining to build a ramp combo
- **C-O-M rollover lanes** under the arch — light all three to raise the
  score multiplier, up to x5
- **3 standup targets** on the right wall — clear the bank for a **10,000
  jackpot** and **multiball**
- **Skill shot** — launch with the plunger meter in the gold zone and reach
  the top of the table for +5,000
- **3 balls per game**, an end-of-ball bonus tally, a saved high score, and a
  **nudge** (N) with a tilt penalty if you shove too hard; a stuck ball is
  always rescued, never lost

## Controls

| Key / pointer | Action |
| --- | --- |
| Z or Left arrow / `/` or Right arrow | Left / right flipper |
| Hold Space or Down, release | Charge and fire the plunger |
| N (or Shift) | Nudge the table (3 quick nudges tilt it) |
| P | Pause |
| M | Mute |
| Click left / right half of the table | Flip; hold the lane to charge the plunger |

## How it is built

Plain ES modules under `game/src/`, one file per job:

- `config.js` — every tuning number, colour and table measurement
- `physics.js` — circle-vs-segment, circle-vs-circle and circle-vs-rect
  collision with restitution
- `table.js` — the fixed walls, the arch, the divider and the ramp path
- `flippers.js` — flipper angles, snap, and ball contact with surface velocity
- `bumpers.js` — pop bumpers and the frenzy window
- `targets.js` — the standup bank, the jackpot and multiball
- `rollovers.js` — the C-O-M lanes and the multiplier
- `ramp.js` — catching and riding the comet ramp, combos
- `audio.js` — every sound synthesized with WebAudio, plus a bass pulse
- `input.js` — keyboard and pointer input
- `render.js` — all canvas drawing: neon tubes, lit features, the ball trail
- `game.js` — screens, balls, scoring, bonus, tilt and anti-stuck
- `main.js` — boot, the fixed-step loop, and `?shot=` staging for screenshots

## License

MIT — see [LICENSE](LICENSE).

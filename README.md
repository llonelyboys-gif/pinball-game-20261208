# Neon Harbor Pinball

[![Make.fun Bounty](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![Leaderboard](https://make.fun/badge/best-pinball-game-20261208-1600/llonelyboys-gif/pinball-game-20261208/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![Reward](https://make.fun/badge/best-pinball-game-20261208-1600/llonelyboys-gif/pinball-game-20261208/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)

An original pinball game that runs offline in a desktop browser from static
files — no build step, no network requests. Keep the ball alive on a night
harbor table: bounce the buoy bumpers, ride the Beacon Ramp, light **BAY**,
sink **DOCK**, and chase the multiball.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). The game starts on the title screen — press **Enter** or
click to play.

| Control | Action |
|---|---|
| `Z` / `←` | Left flipper |
| `X` / `→` or `/` | Right flipper |
| `Space` (hold + release) | Charge and launch the plunger |
| Mouse click, left / right half | Fire that flipper |
| Mouse drag on the plunger handle | Pull the spring and launch |
| `P` | Pause / resume |
| `R` | Restart |
| `M` | Mute / unmute |

You have **3 balls**. A ball that slips between the flippers is drained.

## Scoring

- **Buoy bumpers** — 100 points each (channel buoys 50)
- **Tide Spinner** — 25 per spin
- **Dock targets** — 250 each
- **BAY rollovers** — 500 each; lighting all three raises the multiplier
- **Beacon Ramp** — 1000, plus a 250 exit bonus
- **Skill shot** — 2000 for a full-power launch that reaches a rollover
- **Combos** — every 8 hits without a pause raises the multiplier (up to x5)

**Multiball:** complete the BAY row, then sink all four DOCK targets — two
extra balls join the table. Every ball that drains during multiball ends
it, and the game continues with the balls you have left.

The side panel shows your score, high score (kept in localStorage),
multiplier, balls left, mission lights, and a live log of table events.

## Sound

All sound is synthesized live with the Web Audio API — flipper snaps,
bumper boings, target pings, a launch whoosh and a quiet bass pulse under
play. No audio files ship with the game.

## Structure

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the kit's
  `buildDossier`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `game/index.html` — the page; `game/style.css` — page chrome
- `game/src/main.js` — game loop, state machine, collisions, demo staging
- `game/src/physics.js` — ball, flipper and collision math (fixed 240 Hz)
- `game/src/table.js` — the table: walls, bumpers, targets, ramp, spinner
- `game/src/rules.js` — scoring, multiplier, missions, multiball
- `game/src/render.js` — all canvas drawing: table, panel, overlays
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/input.js` — keyboard and mouse
- `game/src/log.js` — the table's event log
- `game/src/rng.js` — the seeded RNG (the game is deterministic)

## Verifying locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/dossier.json`, `out/game/` and `out/screenshots/`.
To play-test, serve `game/` (for example `python3 -m http.server` inside
it) and open it in a desktop browser.

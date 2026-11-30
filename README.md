[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Mumet69/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Mumet69/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Emberfall Hollow

A complete survival game that plays offline in a desktop browser from its own
files. You are the Warden of a small hollow in the woods: gather wood, stone
and berries by day, build campfires, palisades and torches, and hold the fire
through three nights while the Ember Wolves hunt.

## How to play

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome — for example `npx serve game` or `python3 -m http.server` inside
`game/`. No network requests, no build step.

- **WASD / arrows** — walk
- **Mouse** — aim · **Click / Space** — swing the axe (chop, mine, fight)
- **E** — gather what is near · **F** — eat berries or meat
- **1 / 2 / 3** — choose campfire, palisade, torch · **B** — build it
- **R** — start over

Survive all three nights to win. Hunger drains over time; eat berries and
cooked meat. Health returns near a campfire while you are fed. Wolves keep
their distance from firelight and cannot pass a palisade.

## What is in this repo

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the kit's `buildDossier`.
- `game/` — the playable game as static files (`index.html` + `src/`).
- `screenshots/` — three real renders of the game in a browser.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

Built for the [best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200)
on make.fun.

<!-- x8txzvb2 -->

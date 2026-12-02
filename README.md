# Sprout Hollow — A Garden of Seasons

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/XauWinner/sprout-hollow/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/XauWinner/sprout-hollow/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A complete, original 2D gardening game for the make.fun bounty
**“Make the best gardening game”** ($100). Twelve beds, five crops, four seasons,
one watering can — plant, water, weed and harvest your way to 300 coins before
Winter ends. Static files only: serve `game/` and open `game/index.html` in desktop
Chrome. No network requests, no build step.

## How it plays

- **Plant** — pick a seed (keys `1`–`5` or click a seed card), click an empty bed.
- **Water** — take the can (`W`), click a bed. The can holds 90 water, 30 per
  watering; click the well to refill, free.
- **Harvest** — click a crop marked READY. Ripe crops sell at once; in-season
  crops pay +50%.
- **Weeds** — pull them by clicking, or they choke the bed's growth.
- **End the day** — `Enter` or the End Day button. Watered crops grow overnight,
  dry soil wilts them, moisture evaporates, weeds sprout. A night report tells
  you what grew, wilted and earned.
- **Seasons** — 28 days, 7 per season. Every crop has its season: Pip Pea grows
  anywhere, Sunberry and Moonmelon love Summer, Golden Root loves Autumn, Ember
  Squash loves Winter. Out of season a crop grows at half speed; in season it
  grows full speed and sells for +50%. The choice that matters: plant the quick
  pea now, or hold the bed for the season's prize?
- `P` pauses, `M` mutes the WebAudio music and effects, `H` shows help.

## The crops

| Crop | Days | Seed | Sells | Season |
| --- | --- | --- | --- | --- |
| Pip Pea | 2 | 4c | 9c | any |
| Sunberry | 3 | 8c | 20c | Summer |
| Golden Root | 4 | 12c | 30c | Autumn |
| Moonmelon | 5 | 18c | 48c | Summer |
| Ember Squash | 6 | 25c | 70c | Winter |

Finish the year graded: 300+ coins **Verdant Legend**, 200+ Master Gardener,
100+ Green Thumb, else Sprout. Your best year is kept in the browser.

## What is in the screenshots

1. **1-play.jpg (cover)** — a Summer noon: beds at every growth stage, a READY
   bed, the watering can pouring in hand, the seed and harvest inventories, and
   the season's calendar.
2. **2-harvest.jpg** — an Autumn morning heavy with ripe crops and a full basket.
3. **3-start.jpg** — the title over a Spring garden.
4. **4-end.jpg** — the year-end tally: 312 coins, Verdant Legend.

## Files

- `game/index.html` — the page; `game/src/` — one clear job per file:
  `config.js` (tuning, crops, seasons), `world.js` (rules), `render.js`
  (all canvas drawing), `input.js` (keyboard + mouse), `geometry.js` (layout),
  `audio.js` (synthesised WebAudio sounds and melody), `random.js` (seeded RNG),
  `shots.js` (screenshot scenes), `main.js` (boot and loop).
- `main.ts` — hands the game in: copies `game/` and `screenshots/`, writes
  `dossier.json` with the kit's `vendor/makefun-game.ts` (unchanged).
- `serve.ts` — `node serve.ts` serves `game/` on http://localhost:8080.
- `shots.json` — the four screenshot scenes (`?shot=play|harvest|start|end`).

## Verification (this build)

- Interactive QA in headless Chrome (CDP, real clicks and keys): **27/27 checks
  passed** — planting, watering, well refill, overnight growth, maturity after 2
  watered mornings, harvest payout, seed purchase, pause/resume, 0 console
  errors, 0 exceptions, 0 failed requests.
- `main.ts` run twice with different `MAKEFUN_OUTPUT_DIR`: **byte-identical**
  output (`diff -r` clean), both runs exit 0.
- `dossier.json`: cover `1-play.jpg`, 4 images, 10 source files (74,248 B),
  text 74,969 B (cap 160 KiB), all sources included whole.
- `makefun check --worktree`: 4 passed (competition open, snapshot within caps,
  MIT license, Node 22 entrypoint); the only fail is `transcripts_present`,
  which the submit stage bundles. (Snapshot was 20 files / 670,698 B before
  this README was added.)
- Screenshots: 4 JPEGs, 1280×720, 127,715 / 134,213 / 131,764 / 132,838 bytes
  (cap 256 KiB each).
- Repo total: 675,330 bytes (21 files).

# ASHEN TIDE — Chart the Drowned Belt

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/tukiyatlampu/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/tukiyatlampu/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**7 sectors · 12 anomalies · 5 survey mechanics · a tide every 45s · 5 priced parts · itemised ledger**

A survey skiff charts the Drowned Belt, a drowned star system of seven named sectors. Every 45 seconds a gravitational tide sweeps the belt: it drags the ship and exposes hidden anomalies. Discoveries chain — each anomaly's clue is a deduction (a bearing, a reflection, a tide phase) pointing at the next one.

## How to play

Serve `game/` with any static server and open `game/index.html` in desktop Chrome. No network, no build step.

- **WASD / arrows** — thrust (drift is real; exhaust shows it)
- **Click** — set autopilot to a point (or a sector, on the chart)
- **SPACE** — scan pulse; reveals anomalies in range and draws a LOCK bearing line to the nearest contact
- **E** — survey a revealed anomaly / dock at a station
- **F** — belt chart (all 7 sectors, routes, progress)
- **B** — station shop (5 priced parts) · **R** — refuel / restart · **M** — mute

## The five ways to survey

| Find | How it pays |
|---|---|
| 6 plain anomalies | Scan to reveal, fly close, press E |
| TIDE VAULT (950 cr) | Hold steady under 40 m/s inside it for 3.0 s, mid-surge — tide-locked |
| DROWNED CROWN (1,200 cr) | Crack the Vault first, triangulate it with 2 scans 60° apart, take it mid-surge |
| ECHO BUOY · FIRST SEED | Fly the 3 numbered trail markers in order |
| SPORE MOTHER · IRON GARDEN | Sampling sweep: 5.0 s inside the cloud above 35 m/s |

## The economy

Credits, fuel at 8 cr/unit, a live **RTB ~N FUEL** return estimate in the telemetry bar, a rescue tow that costs 250 cr **and** jettisons 10% of gross salvage, and a **4,000 cr catalogue bonus** at 12/12 — a complete survey banks 10,000+ cr and clears all 5 objectives. Every run ends in a debrief: rank stamp, stars, and an itemised ledger (gross − fuel − parts − rescue fees = net payout).

## Structure

- `game/src/config.js` — sectors, anomalies, parts, economy, objectives
- `game/src/random.js` — seeded RNG (deterministic world + screenshots)
- `game/src/world.js` — map, tide, vault hold, crown triangulation, trail + sweep surveys
- `game/src/ship.js` — thrust, drift, fuel, scan, hull
- `game/src/log.js` — discovery log, ledger, objectives, catalogue bonus
- `game/src/render.js` — all drawing: space, ship, HUD, chart, shop, debrief
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — generated WebAudio bleeps, no files
- `game/src/shots.js` — deterministic demo states for the screenshots
- `game/src/main.js` — loop, rules, states

`main.ts` (Node 22, stdlib only) copies `game/` + `screenshots/` to `/output` and writes `dossier.json` with the vendored `vendor/makefun-game.ts`. Run it: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`. Two runs write byte-identical output.

## Test

See `TEST_RESULTS.md`. Headless bot plays the whole game (thrust + scan + survey, all five mechanics): 12/12 anomalies, 7/7 sectors, 3 tides, 5/5 objectives, net 10,920 cr in 137 sim-seconds. Zero console errors in a live browser run.

License: MIT.

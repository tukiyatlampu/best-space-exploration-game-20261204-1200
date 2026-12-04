# TEST_RESULTS — ASHEN TIDE

Run: 2026-12-05 ~08:00 WIB, after the final code state (5 survey mechanics + 4,000 cr catalogue bonus).

## 1. Syntax — all modules parse

`node --check` on every file under `game/src/` plus `main.ts`: **10/10 pass, 0 errors.**

## 2. Sandbox-sim — headless bot plays the whole game

A bot driving the real modules (`world.js` + `ship.js` + `log.js`: steer, scan, survey, all five mechanics, fuel refuel at stations) over up to 30 sim-minutes:

```json
{
  "elapsed_s": 137, "sol": 3, "surveys": 12, "scans": 17, "tides": 3,
  "found": 12, "gross": 11880, "net": 10920,
  "sectors_visited": 7,
  "vault_solved": true, "crown_triang": 2,
  "by_survey": { "plain": 6, "hold": 1, "triangulate": 1, "trail": 2, "sweep": 2 },
  "objectives": "chart:7/7✓ find:12/12✓ bank:10920/10000✓ tide:3/3✓ crown:1/1✓",
  "ship": { "fuel": 77, "hull": 3, "dist_km": "16.8" },
  "all_anomalies_found": true
}
```

Result: **12/12 anomalies, 7/7 sectors, 3/3 tides, 5/5 objectives, net 10,920 cr.** All five survey mechanics proven in one run.

Bugs the sim caught and fixed during the build:
- Sweep first shipped at >60 m/s — the ship's drag made progress decay faster than it accrued; retuned to >35 m/s, radius 130, decay 1x.
- A trail marker generated at y=-11, outside the world (ship clamps at y=40) — unreachable forever; markers now clamped inside world bounds.

## 3. Live browser run — zero console errors

Headless Chromium (Playwright shell), 1280x720, 6 s virtual time on the default load (no `?shot`): **no uncaught errors, no failed loads.** Screenshot renders the dense mid-survey state (verified visually).

## 4. Screenshots — 4 JPEGs, 1280x720, each < 256 KiB

| File | Bytes | Shows |
|---|---|---|
| `1-cover.jpg` | 96,505 | Dense gameplay: scan pulse, TIDE VAULT tide-locked, HUD, log, minimap |
| `2-tide-surge.jpg` | 92,509 | Tide surge in GLASS NEBULA, MIRROR WRECK exposed |
| `3-debrief.jpg` | 59,703 | Debrief: MASTER OF THE TIDE, 5/5, itemised ledger, net 13,958 cr |
| `4-belt-chart.jpg` | 53,004 | Belt chart: all 7 sectors, routes, progress |

All are real renders of the game's own code (`?shot=1..4` frozen deterministic states), never edited.

## 5. Entrypoint — deterministic dossier

`MAKEFUN_OUTPUT_DIR=out node main.ts` run twice: **byte-identical output** (`diff -r` clean). `dossier.json` 475,107 bytes; 11 source files, 69,754 bytes; game/ 69,754 bytes total; screenshots/ 301,721 bytes. All inside the gate caps (game ≤ 48 MiB / 993 files, index.html ≤ 1 MiB, each screenshot ≤ 256 KiB, dossier ≤ 1.5 MiB, text ≤ 160 KiB).

## 6. Zero-fail QA (clean copy)

Package layout matches the kit exactly: `main.ts` + `vendor/makefun-game.ts` (kit copy, unchanged) + `game/` + `screenshots/` + `README.md` + `LICENSE` (MIT) + `.makefun/owner.json` (58 bytes, wallet `G9dDsodYieJBpsE5wBZS2drwBBRrRCF6ait6z7fhdod`). No network references in `game/` (all scripts local, no external URLs). No secrets in the repo.

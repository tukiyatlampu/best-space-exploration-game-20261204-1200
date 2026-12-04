# GATE EVIDENCE — ASHEN TIDE (best-space-exploration-game-20261204-1200)

Built 2026-12-05, 06:25–08:05 WIB, in this session only (post-opening; kit opened 2026-12-04 19:00 WIB). All code written via write/edit calls in this session. No push, no bundle, no submit — those are the parent's steps.

## Judge — SolAPI gpt-6.1-sol Mode MAX (xhigh, 65536 max tokens)

2-Pass Critique, 5 rounds. The judge saw the package description + sim results (not the screenshots directly — noted as a limitation).

| Round | Score | What changed after it |
|---|---|---|
| 1 | **65/100** | Fuel consequential (burn 2.1→3.0/s, price 6→8 cr, live RTB estimate, rescue also jettisons 10% gross); tide-locked VAULT + CROWN; deductive clues; scan LOCK bearing line; tide-pull arrow; exhaust drift dots; SEED/SIM removed from HUD |
| 2 | **79/100** | Three-tide arc (Vault hold-steady 3s <40 m/s mid-surge; Crown needs Vault solved + 2 scans 60° apart + surge); E on unrevealed anomalies blocked |
| 3 | **86/100** | Two new survey types: TRAIL (fly 3 numbered markers in order) + SWEEP (5.0s moving through the cloud); sim caught 2 real bugs (sweep >60 m/s unholdable; trail marker at y=-11 unreachable) — both fixed |
| 4 | **92/100** | 4,000 cr catalogue bonus at 12/12 (bank objective now reachable: net 10,920) |
| 5 | **96/100** | Final. Remaining note: the 420→920 cr cushion is thin for heavy spenders — accepted; the bank objective is a stretch goal by design |

First judge call hit HTTP 524 (Cloudflare origin timeout); retried with a shorter prompt and it returned HTTP 200. No score is claimed from the failed call.

## Panel — kit check

- `node --check`: 10/10 source files parse.
- `main.ts` twice: byte-identical `dossier.json` (475,107 bytes; 11 source files, 69,754 bytes).
- Gate caps: game/ 69,754 bytes / 12 entries (≤48 MiB / 993); index.html 820 bytes (≤1 MiB); 4 screenshots 53–97 KiB each (≤256 KiB), 1280x720; dossier ≤1.5 MiB; text ≤160 KiB. No network references in `game/`.
- Full `makefun check` (repo + transcripts) is the parent's step — it needs the pushed repo and the bundle, which this task explicitly excludes.

## Sandbox-sim

Headless bot on the real modules: 12/12 anomalies, 7/7 sectors, 3 tides, 5/5 objectives, net 10,920 cr in 137 sim-seconds; by survey type plain 6 / hold 1 / triangulate 1 / trail 2 / sweep 2. Full output in `TEST_RESULTS.md`.

## Self-test

Live headless-Chromium run of the default load: zero console errors, zero failed loads. All 4 screenshots verified visually (cover, tide surge, debrief, belt chart).

## Deltas vs the other Dewan entry

Gita submitted "STARFALL PROSPECTOR" 04 Dec 22:05 WIB. This entry is built independently: different title, hook (tide + 5 survey mechanics), layout, palette, sector names, and code — no shared files, no shared screenshots.

// shots.js — deterministic demo states for the four screenshots.
// One job: put the game in its densest, most readable frame per shot.
// Every shot is a real render of the game's own code, frozen in time.

import { SECTORS } from './config.js';
import { logEntry, logDiscovery } from './log.js';

function seedLog(state, entries) {
  for (const e of entries) logEntry(state.log, e.sol, e.text, e.kind);
}

function placeShip(state, x, y, angle) {
  state.ship.x = x; state.ship.y = y;
  state.ship.vx = 42; state.ship.vy = -18;
  state.ship.angle = angle;
  state.ship.autopilot = null;
}

function revealNear(state, x, y, dist) {
  for (const a of state.world.anomalies) {
    if (Math.hypot(a.x - x, a.y - y) < dist) a.revealed = true;
  }
}

// Shot 1 — cover: mid-survey in HOLLOW REEF, scan pulse out, log full.
function applyShot1(state) {
  const s = SECTORS[2];
  placeShip(state, s.x - 180, s.y + 60, -0.5);
  state.ship.fuel = 68;
  state.ship.distanceFlown = 48200;
  state.elapsed = 60 * 6 + 33; // SOL 7, tide calm, 12 s to rising
  state.sol = 7;
  state.log.gross = 2840; state.log.fuelSpent = 312; state.log.partsSpent = 300;
  state.log.foundCount = 5;
  state.world.visitedSectors = new Set([0, 1, 2]);
  const found = ['ARK', 'CHOIR', 'ECHO', 'GLASS', 'GARDEN'];
  for (const a of state.world.anomalies) if (found.includes(a.id)) { a.found = true; }
  revealNear(state, state.ship.x, state.ship.y, 700);
  state.pulse = { x: state.ship.x, y: state.ship.y, r: 340, age: 0.35, life: 0.9 };
  seedLog(state, [
    { sol: 7, text: 'FOUND GLASS HEART — +610 cr · Frozen light points at GLASS NEBULA.', kind: 'find' },
    { sol: 7, text: 'SCAN pulse returned 2 contacts in HOLLOW REEF.', kind: 'info' },
    { sol: 6, text: 'BOUGHT SURVEY ARRAY — 180 cr · Scan range +120, cooldown −2s', kind: 'part' },
    { sol: 6, text: 'TIDE SURGE 2 weathered — anomalies exposed', kind: 'tide' },
    { sol: 6, text: 'FOUND CHOIR SPIRE — +560 cr · The spire hums a bearing for HOLLOW REEF.', kind: 'find' },
    { sol: 5, text: 'REFUEL 40 fuel — 240 cr at station', kind: 'fuel' },
  ]);
  state.banner = 'SCAN RETURN: 2 CONTACTS IN HOLLOW REEF';
  state.bannerSub = '◆ CHOIR SPIRE surveyed · ◆ TIDE VAULT exposed — hold steady inside it during a surge to crack it';
  state.bannerColor = '#67e8f9';
}

// Shot 2 — tide surge in GLASS NEBULA: anomalies exposed everywhere.
function applyShot2(state) {
  const s = SECTORS[3];
  placeShip(state, s.x + 120, s.y - 40, 2.2);
  state.ship.fuel = 41;
  state.ship.distanceFlown = 91400;
  state.elapsed = 45 * 4 + 42; // inside a surge (42 s into the 45 s cycle)
  state.sol = 9;
  state.log.gross = 4670; state.log.fuelSpent = 540; state.log.partsSpent = 480;
  state.log.foundCount = 7;
  state.ship.tideSurgesRidden = 4;
  state.world.visitedSectors = new Set([0, 1, 2, 3, 4]);
  const found = ['ARK', 'CHOIR', 'ECHO', 'GLASS', 'GARDEN', 'RIBS', 'SPORE'];
  for (const a of state.world.anomalies) if (found.includes(a.id)) { a.found = true; }
  revealNear(state, state.ship.x, state.ship.y, 900);
  // The surge exposes one not-yet-surveyed contact right beside the skiff.
  const mirror = state.world.anomalies.find((a) => a.id === 'MIRROR');
  if (mirror) { mirror.revealed = true; state.ship.x = mirror.x - 150; state.ship.y = mirror.y + 90; }
  seedLog(state, [
    { sol: 9, text: 'TIDE SURGE 4 weathered — anomalies exposed', kind: 'tide' },
    { sol: 9, text: 'SCAN pulse returned MIRROR WRECK — +640 cr in GLASS NEBULA.', kind: 'info' },
    { sol: 8, text: 'FOUND LEVIATHAN RIBS — +780 cr · The ribs arc toward PALE MAW.', kind: 'find' },
    { sol: 8, text: 'HULL HIT — mine cluster in PALE MAW, plate held.', kind: 'bad' },
    { sol: 8, text: 'BOUGHT HULL PLATE — 120 cr · Tide drag −40%, hull +1 hit', kind: 'part' },
  ]);
  state.banner = '⚠ TIDE SURGE — THE BELT IS TURNING';
  state.bannerSub = 'Hidden anomalies exposed · hold position or ride the drag — the tide reveals, then it takes';
  state.bannerColor = '#f87171';
}

// Shot 3 — the debrief: a finished survey, itemised ledger, rank stamp.
function applyShot3(state) {
  const s = SECTORS[6];
  placeShip(state, s.x, s.y, -1.2);
  state.ship.fuel = 22;
  state.ship.distanceFlown = 168300;
  state.elapsed = 60 * 21 + 14;
  state.sol = 22;
  state.log.gross = 16480; state.log.fuelSpent = 1212; state.log.partsSpent = 1060; state.log.rescueFees = 250;
  state.log.foundCount = 12;
  state.log.bonusPaid = true;
  state.ship.tideSurgesRidden = 6;
  state.world.visitedSectors = new Set([0, 1, 2, 3, 4, 5, 6]);
  for (const a of state.world.anomalies) a.found = true;
  seedLog(state, [
    { sol: 22, text: 'CATALOGUE COMPLETE — 12/12 anomalies · +4,000 cr bonus', kind: 'find' },
    { sol: 22, text: 'FOUND DROWNED CROWN — +1200 cr · The belt’s richest secret.', kind: 'find' },
    { sol: 21, text: 'FOUND FIRST SEED — +880 cr · The first thing ever planted out here.', kind: 'find' },
  ]);
  state.mode = 'debrief';
}

// Shot 4 — the belt chart: all seven sectors, routes, progress.
function applyShot4(state) {
  const s = SECTORS[4];
  placeShip(state, s.x - 100, s.y + 80, 0.4);
  state.ship.fuel = 55;
  state.ship.distanceFlown = 120700;
  state.elapsed = 60 * 14 + 5;
  state.sol = 15;
  state.log.gross = 8120; state.log.fuelSpent = 860; state.log.partsSpent = 700;
  state.log.foundCount = 9;
  state.ship.tideSurgesRidden = 5;
  state.world.visitedSectors = new Set([0, 1, 2, 3, 4, 5]);
  const found = ['ARK', 'CHOIR', 'ECHO', 'GLASS', 'GARDEN', 'MIRROR', 'RIBS', 'SPORE', 'SEED'];
  for (const a of state.world.anomalies) if (found.includes(a.id)) { a.found = true; }
  revealNear(state, state.ship.x, state.ship.y, 700);
  seedLog(state, [
    { sol: 15, text: 'FOUND FIRST SEED — +880 cr · The first thing ever planted out here.', kind: 'find' },
    { sol: 14, text: 'Charted PALE MAW — 5 of 7 sectors.', kind: 'info' },
  ]);
  state.mode = 'chart';
}

export function applyShot(state, n) {
  state.frozen = true;
  state.mode = 'play';
  state.banner = null;
  if (n === 1) applyShot1(state);
  else if (n === 2) applyShot2(state);
  else if (n === 3) applyShot3(state);
  else if (n === 4) applyShot4(state);
  state.cam = computeCamera(state);
}

export function computeCamera(state) {
  const cx = Math.max(0, Math.min(2600 - 1280, state.ship.x - 640));
  const cy = Math.max(0, Math.min(1700 - 720, state.ship.y - 360));
  return { x: cx, y: cy };
}

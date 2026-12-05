// world.js — the Drowned Belt itself: sectors, planets, sites, anomalies, tide.
// One job: build a fixed, seeded map the ship explores and the chart records.

import { SECTORS, ANOMALIES, WORLD_W, WORLD_H, TIDE_PERIOD_S } from './config.js';
import { mulberry32, rangeRandom, intRandom } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({ x: rng() * WORLD_W, y: rng() * WORLD_H, r: rangeRandom(rng, 0.6, 2.1), tw: rangeRandom(rng, 0, 6.28), warm: rng() < 0.22 });
  }
  // One planet per sector, drawn as a place with a ring, bands or moons.
  const planets = SECTORS.map((s, i) => {
    const pr = mulberry32(seed + 101 + i);
    return {
      sector: s.id, name: s.name, x: s.x + rangeRandom(pr, -60, 60), y: s.y + rangeRandom(pr, -40, 40),
      r: rangeRandom(pr, 46, 84), ring: pr() < 0.6, moons: intRandom(pr, 0, 2),
      bands: [pr(), pr(), pr()],
    };
  });
  // Docking stations (fuel + shop) sit in VIREO and PALE MAW.
  const stations = [
    { name: 'VIREO PORT', sector: 0, x: SECTORS[0].x + 150, y: SECTORS[0].y + 110 },
    { name: 'MAW DEPOT', sector: 4, x: SECTORS[4].x - 170, y: SECTORS[4].y + 90 },
  ];
  // Anomalies are placed in their home sector, hidden until scanned.
  const anomalies = ANOMALIES.map((a, i) => {
    const s = SECTORS[a.sector];
    const ar = mulberry32(seed + 500 + i);
    const ax = s.x + rangeRandom(ar, -260, 260);
    const ay = s.y + rangeRandom(ar, -200, 200);
    return {
      ...a, x: ax, y: ay,
      found: false, revealed: false, pulse: rangeRandom(ar, 0, 6.28),
      hold: 0, triang: [], sweep: 0, // VAULT hold / CROWN bearings / sweep progress
      // Trail surveys: three numbered markers near the anomaly, flown in order.
      // Clamped inside the world so every marker is reachable.
      trail: a.survey === 'trail' ? [0, 1, 2].map((k) => {
        const ang = (k / 3) * Math.PI * 2 + ar() * 0.9;
        const r = 130 + ar() * 90;
        const mx = Math.max(70, Math.min(2530, ax + Math.cos(ang) * r));
        const my = Math.max(70, Math.min(1630, ay + Math.sin(ang) * r));
        return { x: mx, y: my, hit: false };
      }) : [],
    };
  });
  // Hazards: asteroid fields and mine clusters per sector.
  const hazards = [];
  SECTORS.forEach((s, i) => {
    const hr = mulberry32(seed + 900 + i);
    const n = 5 + i;
    for (let k = 0; k < n; k++) {
      hazards.push({ x: s.x + rangeRandom(hr, -320, 320), y: s.y + rangeRandom(hr, -260, 260), r: rangeRandom(hr, 9, 22), kind: hr() < 0.5 ? 'rock' : 'mine' });
    }
  });
  return { seed, stars, planets, stations, anomalies, hazards, visitedSectors: new Set([0]) };
}

export function sectorAt(world, x, y) {
  let best = null; let bestD = Infinity;
  for (const s of SECTORS) {
    const d = Math.hypot(x - s.x, y - s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return bestD < 430 ? best : null;
}

export function markSectorVisited(world, sector) {
  if (sector) world.visitedSectors.add(sector.id);
}

// Tide phase: 0..1 across the period; surge occupies the last 6 seconds.
export function tidePhase(elapsedS) {
  return (elapsedS % TIDE_PERIOD_S) / TIDE_PERIOD_S;
}

export function tideState(elapsedS) {
  const t = elapsedS % TIDE_PERIOD_S;
  const toSurge = TIDE_PERIOD_S - t;
  if (toSurge <= 6) return { phase: 'SURGE', inSeconds: 0, surge: true, warn: false };
  if (toSurge <= 6 + 8) return { phase: 'RISING', inSeconds: toSurge - 6, surge: false, warn: true };
  return { phase: 'CALM', inSeconds: toSurge - 6, surge: false, warn: false };
}

// During a surge the tide pushes the ship toward the belt's centre and
// reveals every anomaly within 700 px of the ship for a few seconds.
export function tidePush(elapsedS, shipX, shipY) {
  const st = tideState(elapsedS);
  if (!st.surge) return { x: 0, y: 0 };
  const cx = WORLD_W / 2, cy = WORLD_H / 2;
  const dx = cx - shipX, dy = cy - shipY;
  const d = Math.hypot(dx, dy) || 1;
  return { x: (dx / d) * 46, y: (dy / d) * 46 };
}

export function nearestAnomaly(world, x, y, maxDist) {
  let best = null; let bestD = Infinity;
  for (const a of world.anomalies) {
    if (a.found || !a.revealed) continue; // only what a scan (or a surge) exposed
    const d = Math.hypot(a.x - x, a.y - y);
    if (d < bestD && d <= maxDist) { bestD = d; best = a; }
  }
  return best ? { anomaly: best, dist: bestD } : null;
}

export function nearestStation(world, x, y, maxDist) {
  let best = null; let bestD = Infinity;
  for (const s of world.stations) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD && d <= maxDist) { bestD = d; best = s; }
  }
  return best ? { station: best, dist: bestD } : null;
}

// The VAULT cracks only when the skiff holds nearly still inside it mid-surge:
// 3 seconds under 40 m/s. Returns the vault when it cracks this tick.
export function updateVaultHold(world, ship, elapsedS, dt) {
  const v = world.anomalies.find((a) => a.id === 'VAULT');
  if (!v || v.found || !v.revealed) return null;
  const surge = tideState(elapsedS).surge;
  const d = Math.hypot(v.x - ship.x, v.y - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (surge && d < 90 && speed < 40) {
    v.hold += dt;
    if (v.hold >= 3) return v;
  } else {
    v.hold = Math.max(0, v.hold - dt * 2);
  }
  return null;
}

// The CROWN is triangulated: two scans from bearings at least 60 degrees apart.
// A scan only counts when the crown is in range and already revealed.
// Returns the number of distinct bearings recorded so far.
export function recordCrownScan(world, ship, range) {
  const c = world.anomalies.find((a) => a.id === 'CROWN');
  if (!c || c.found || !c.revealed) return 0;
  const d = Math.hypot(c.x - ship.x, c.y - ship.y);
  if (d > range) return c.triang.length;
  const bearing = ((Math.atan2(c.y - ship.y, c.x - ship.x) * 180) / Math.PI + 360) % 360;
  const distinct = c.triang.every((b) => {
    const diff = Math.abs(((bearing - b + 540) % 360) - 180);
    return diff >= 60;
  });
  if (distinct && c.triang.length < 2) c.triang.push(bearing);
  return c.triang.length;
}

export function vaultSolved(world) {
  const v = world.anomalies.find((a) => a.id === 'VAULT');
  return !!v && v.found;
}

export function crownTriangulated(world) {
  const c = world.anomalies.find((a) => a.id === 'CROWN');
  return !!c && c.triang.length >= 2;
}

// Trail surveys: fly through the three numbered markers in order.
// Returns the anomaly when the last marker is hit this tick.
export function updateTrail(world, ship) {
  for (const a of world.anomalies) {
    if (a.survey !== 'trail' || a.found || !a.revealed) continue;
    const next = a.trail.find((m) => !m.hit);
    if (!next) continue;
    if (Math.hypot(next.x - ship.x, next.y - ship.y) < 42) {
      next.hit = true;
      if (a.trail.every((m) => m.hit)) return a;
    }
  }
  return null;
}

// Sweep surveys: keep moving through the cloud — 5 seconds inside 130 px
// above 35 m/s. Returns the anomaly when the sweep completes this tick.
export function updateSweep(world, ship, dt) {
  for (const a of world.anomalies) {
    if (a.survey !== 'sweep' || a.found || !a.revealed) continue;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (d < 130 && speed > 35) {
      a.sweep += dt;
      if (a.sweep >= 5) return a;
    } else {
      a.sweep = Math.max(0, a.sweep - dt);
    }
  }
  return null;
}

// ship.js — the survey skiff: thrust, drift, fuel, scan and docking.
// One job: how the ship moves and what it costs to move.

import { THRUST, MAX_SPEED, FUEL_BURN_PER_S, FUEL_IDLE_PER_S, SCAN_COOLDOWN_S, TIDE_DRAG } from './config.js';
import { tidePush, tideState } from './world.js';

export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: 68, hull: 3,
    scanCooldown: 0, autopilot: null, thrusting: false, docked: false,
    parts: [], tideSurgesRidden: 0, distanceFlown: 0,
  };
}

export function shipHasPart(ship, partId) {
  return ship.parts.includes(partId);
}

export function shipMaxFuel(ship) {
  return shipHasPart(ship, 'TANK') ? 140 : 100;
}

export function shipScanRange(ship) {
  return shipHasPart(ship, 'ARRAY') ? 460 : 340;
}

export function shipScanCooldown(ship) {
  return shipHasPart(ship, 'ARRAY') ? 4 : SCAN_COOLDOWN_S;
}

export function applyThrust(ship, ax, ay, dt) {
  if (ship.fuel <= 0) return;
  ship.vx += ax * THRUST * dt;
  ship.vy += ay * THRUST * dt;
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > MAX_SPEED) { ship.vx = (ship.vx / sp) * MAX_SPEED; ship.vy = (ship.vy / sp) * MAX_SPEED; }
  if (ax !== 0 || ay !== 0) ship.angle = Math.atan2(ay, ax);
  ship.thrusting = ax !== 0 || ay !== 0;
}

export function updateShip(ship, world, elapsedS, dt, input) {
  // Keyboard thrust.
  let ax = 0, ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  // Autopilot: click a point, the skiff steers there itself.
  if (ship.autopilot && !input.left && !input.right && !input.up && !input.down) {
    const dx = ship.autopilot.x - ship.x, dy = ship.autopilot.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 24) ship.autopilot = null;
    else { ax = dx / d; ay = dy / d; }
  }
  const len = Math.hypot(ax, ay) || 1;
  applyThrust(ship, ax / len, ay / len, dt);
  // Drag: space is thin, drift is real.
  ship.vx *= Math.pow(0.4, dt);
  ship.vy *= Math.pow(0.4, dt);
  // The tide: a surge drags the ship unless the anchor holds it.
  const st = tideState(elapsedS);
  if (st.surge && !shipHasPart(ship, 'ANCHOR')) {
    const push = tidePush(elapsedS, ship.x, ship.y);
    ship.vx += push.x * TIDE_DRAG * dt / 46;
    ship.vy += push.y * TIDE_DRAG * dt / 46;
  }
  if (st.surge && ship.tideSurgesRidden < 99) ship._inSurge = true;
  if (!st.surge && ship._inSurge) { ship.tideSurgesRidden += 1; ship._inSurge = false; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(40, Math.min(2560, ship.x));
  ship.y = Math.max(40, Math.min(1660, ship.y));
  ship.distanceFlown += Math.hypot(ship.vx, ship.vy) * dt;
  // Fuel: thrust burns, drifting sips, the scoop sips less.
  const burn = ship.thrusting ? FUEL_BURN_PER_S : FUEL_IDLE_PER_S;
  const scoop = shipHasPart(ship, 'SCOOP') && !ship.thrusting ? 0.7 : 1;
  ship.fuel = Math.max(0, ship.fuel - burn * scoop * dt);
  if (ship.scanCooldown > 0) ship.scanCooldown -= dt;
}

export function fireScan(ship) {
  if (ship.scanCooldown > 0) return false;
  ship.scanCooldown = shipScanCooldown(ship);
  return true;
}

// Hull damage from a hazard hit; the plate absorbs one extra hit.
export function hitHazard(ship) {
  const plated = shipHasPart(ship, 'PLATE') && !ship._plateUsed;
  if (plated) { ship._plateUsed = true; return 'PLATE ABSORBED IT'; }
  ship.hull -= 1;
  ship.vx *= -0.4; ship.vy *= -0.4;
  return ship.hull <= 0 ? 'HULL BREACH' : 'HULL HIT';
}

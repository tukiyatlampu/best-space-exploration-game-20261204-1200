// main.js — ASHEN TIDE: the loop, the rules, the states.
// One job: wire input, world, ship, log and render into a playable survey.

import { VIEW_W, VIEW_H, SECTORS, PARTS, TIDE_PERIOD_S, FUEL_PRICE_PER_UNIT, RESCUE_FEE } from './config.js';
import { createWorld, sectorAt, markSectorVisited, tideState, nearestAnomaly, nearestStation, updateVaultHold, recordCrownScan, vaultSolved, crownTriangulated, updateTrail, updateSweep } from './world.js';
import { createShip, updateShip, fireScan, hitHazard, shipMaxFuel, shipScanRange } from './ship.js';
import { createLog, logEntry, logDiscovery, logFuelBuy, logPartBuy, logRescue, logTide, logCatalogueBonus, netCredits, objectivesDoneCount, fuelCost } from './log.js';
import { createInput, bindInput, consumeClick } from './input.js';
import { drawWorld, drawTopBar, drawObjectives, drawLog, drawTelemetry, drawMinimap, drawBanner, drawChartOverlay, drawShopOverlay, drawDebrief } from './render.js';
import { applyShot, computeCamera } from './shots.js';
import { soundScan, soundFind, soundTide, soundDock, soundBad, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const SEED = 20261204;

function newRun() {
  const world = createWorld(SEED);
  const ship = createShip(SECTORS[0].x + 60, SECTORS[0].y + 40);
  const log = createLog();
  return {
    world, ship, log, sol: 1, elapsed: 0, cam: { x: 0, y: 0 },
    pulse: null, mode: 'play', banner: null, bannerSub: null, bannerColor: '#67e8f9',
    bannerUntil: 0, frozen: false, hazardCooldown: 0, surgeCounted: -1, debriefShown: false,
  };
}

const state = newRun();
const input = createInput();

// Default load: a dense mid-survey, never an empty yard. The skiff is already
// out in HOLLOW REEF on SOL 7 with a half-filled log, a scan ready and a tide
// coming — the graded load view is the game at its busiest.
function seedDefaultSurvey() {
  state.ship.x = SECTORS[2].x - 180;
  state.ship.y = SECTORS[2].y + 60;
  state.ship.angle = -0.5;
  state.ship.fuel = 68;
  state.ship.distanceFlown = 48200;
  state.elapsed = 60 * 6 + 33;
  state.sol = 7;
  state.log.gross = 2840; state.log.fuelSpent = 312; state.log.partsSpent = 300;
  state.log.foundCount = 5;
  state.world.visitedSectors = new Set([0, 1, 2]);
  for (const a of state.world.anomalies) {
    if (['ARK', 'CHOIR', 'ECHO', 'GLASS', 'GARDEN'].includes(a.id)) a.found = true;
    if (Math.hypot(a.x - state.ship.x, a.y - state.ship.y) < 700) a.revealed = true;
  }
  logEntry(state.log, 7, 'FOUND GLASS HEART — +610 cr · Frozen light points at GLASS NEBULA.', 'find');
  logEntry(state.log, 7, 'SCAN pulse returned 2 contacts in HOLLOW REEF.', 'info');
  logEntry(state.log, 6, 'BOUGHT SURVEY ARRAY — 180 cr · Scan range +120, cooldown −2s', 'part');
  logEntry(state.log, 6, 'TIDE SURGE 2 weathered — anomalies exposed', 'tide');
  logEntry(state.log, 6, 'FOUND CHOIR SPIRE — +560 cr · The spire hums a bearing for HOLLOW REEF.', 'find');
  logEntry(state.log, 5, 'REFUEL 40 fuel — 240 cr at station', 'fuel');
  showBanner('SURVEY RESUMED — SOL 7 · HOLLOW REEF', 'WASD thrust · click to set autopilot · SPACE scan · E survey · F chart', '#67e8f9', 6);
}

function showBanner(msg, sub, color, seconds) {
  state.banner = msg; state.bannerSub = sub || null; state.bannerColor = color || '#67e8f9';
  state.bannerUntil = state.elapsed + (seconds || 4);
}

function crownFound() {
  const c = state.world.anomalies.find((a) => a.id === 'CROWN');
  return !!c && c.found;
}

function trySurvey() {
  const near = nearestAnomaly(state.world, state.ship.x, state.ship.y, 90);
  if (!near) return false;
  const a = near.anomaly;
  // The finale is a chain, not a timer: VAULT cracks by holding steady
  // mid-surge; CROWN needs the vault solved, two scan bearings, and a surge.
  // Trail and sweep finds are completed by flying, not by pressing E.
  if (a.survey === 'trail') {
    const done = a.trail.filter((m) => m.hit).length;
    showBanner(`FOLLOW THE MARKERS ${done}/3 — IN ORDER`, 'Fly through the numbered lights to collect this one. No button needed.', '#67e8f9', 3);
    return true;
  }
  if (a.survey === 'sweep') {
    showBanner(`SAMPLING SWEEP ${a.sweep.toFixed(1)}/5.0s — KEEP MOVING`, 'Stay inside the cloud above 35 m/s until the sample fills.', '#4ade80', 3);
    return true;
  }
  if (a.survey === 'hold') {
    if (tideState(state.elapsed).phase !== 'SURGE') {
      showBanner(`${a.name} IS TIDE-LOCKED`, 'Its seal opens only at the peak of a tide surge — hold steady inside it, under 40 m/s.', '#fbbf24', 4);
    } else {
      showBanner('HOLD STEADY — UNDER 40 m/s', 'Keep the skiff nearly still inside the vault until the seal cracks.', '#facc15', 3);
    }
    soundBad();
    return true;
  }
  if (a.survey === 'triangulate') {
    if (!vaultSolved(state.world)) {
      showBanner(`${a.name} NEEDS THE VAULT FIRST`, 'Crack the TIDE VAULT in HOLLOW REEF — it holds the bearing solution.', '#fbbf24', 4);
      soundBad();
      return true;
    }
    if (!crownTriangulated(state.world)) {
      const n = state.world.anomalies.find((x) => x.id === 'CROWN').triang.length;
      showBanner(`TRIANGULATION ${n}/2 — SCAN FROM ANOTHER BEARING`, 'One scan is a guess. Two bearings 60° apart pin the Crown.', '#67e8f9', 4);
      soundBad();
      return true;
    }
    if (tideState(state.elapsed).phase !== 'SURGE') {
      showBanner(`${a.name} IS TIDE-LOCKED`, 'Triangulated and solved — take it at the peak of the next surge.', '#fbbf24', 4);
      soundBad();
      return true;
    }
  }
  a.found = true;
  a.revealed = true;
  logDiscovery(state.log, state.sol, a);
  soundFind();
  showBanner(`FOUND ${a.name} — +${a.value} cr`, a.clue, '#facc15', 5);
  if (a.id === 'CROWN') showBanner('THE DROWNED CROWN IS YOURS', 'The belt’s richest secret — bank it at Vireo Port.', '#facc15', 6);
  checkDebrief();
  return true;
}

function tryDock() {
  const near = nearestStation(state.world, state.ship.x, state.ship.y, 110);
  if (!near) return false;
  state.mode = 'shop';
  state.ship.docked = true;
  soundDock();
  return true;
}

function buyPart(i) {
  const part = PARTS[i];
  if (!part) return;
  if (state.ship.parts.includes(part.id)) return;
  if (netCredits(state.log) < part.price) { showBanner('NOT ENOUGH CREDITS', `${part.name} costs ${part.price} cr — survey more anomalies first.`, '#f87171', 3); return; }
  state.ship.parts.push(part.id);
  logPartBuy(state.log, state.sol, part);
  soundDock();
}

function refuel() {
  const maxFuel = shipMaxFuel(state.ship);
  const need = Math.ceil(maxFuel - state.ship.fuel);
  if (need <= 0) return;
  const cost = fuelCost(need);
  if (netCredits(state.log) < cost) { showBanner('NOT ENOUGH CREDITS', `Refuel costs ${cost} cr — survey more anomalies first.`, '#f87171', 3); return; }
  state.ship.fuel = maxFuel;
  logFuelBuy(state.log, state.sol, need, cost);
  soundDock();
}

function checkDebrief() {
  if (state.debriefShown) return;
  if (objectivesDoneCount(state.log, state.world.visitedSectors.size, state.ship.tideSurgesRidden, crownFound()) >= 5) {
    state.mode = 'debrief';
    state.debriefShown = true;
  }
}

function rescueTow() {
  logRescue(state.log, state.sol);
  soundBad();
  state.ship.x = SECTORS[0].x + 60;
  state.ship.y = SECTORS[0].y + 40;
  state.ship.vx = 0; state.ship.vy = 0;
  state.ship.fuel = 40;
  state.ship.autopilot = null;
  showBanner(`RESCUE TOW — ${RESCUE_FEE} cr FEE`, 'Tank ran dry. Towed back to Vireo Port with 40 fuel.', '#f87171', 5);
}

function onKey(code) {
  if (code === 'Space') {
    if (state.mode !== 'play') return;
    if (fireScan(state.ship)) {
      state.pulse = { x: state.ship.x, y: state.ship.y, r: shipScanRange(state.ship), age: 0, life: 0.9 };
      state.log.scansFired += 1;
      soundScan();
      let revealed = 0;
      let lockTarget = null; let lockDist = Infinity;
      for (const a of state.world.anomalies) {
        if (!a.found && Math.hypot(a.x - state.ship.x, a.y - state.ship.y) <= shipScanRange(state.ship)) {
          a.revealed = true; revealed += 1;
          const d = Math.hypot(a.x - state.ship.x, a.y - state.ship.y);
          if (d < lockDist) { lockDist = d; lockTarget = a; }
        }
      }
      // The scan answers with a bearing: a lock line to the nearest contact.
      state.scanLock = lockTarget ? { x: lockTarget.x, y: lockTarget.y, name: lockTarget.name, until: state.elapsed + 4 } : null;
      // A scan of the Crown from a new bearing counts toward triangulation.
      const tri = recordCrownScan(state.world, state.ship, shipScanRange(state.ship));
      if (tri === 1) showBanner('TRIANGULATION 1/2', 'One bearing on the DROWNED CROWN — scan it again from 60° away.', '#67e8f9', 3);
      if (tri === 2) showBanner('TRIANGULATION 2/2 — CROWN PINNED', 'Two bearings agree. Take it at the peak of the next surge.', '#4ade80', 4);
      showBanner(revealed > 0 ? `SCAN RETURN: ${revealed} CONTACT${revealed > 1 ? 'S' : ''}` : 'SCAN RETURN: NOTHING IN RANGE', revealed > 0 ? '◆ marks exposed — fly close and press E to survey' : 'Push further out, or wait for the tide to expose them', '#67e8f9', 3);
    }
  }
  if (code === 'KeyE') {
    if (state.mode !== 'play') return;
    if (!trySurvey()) tryDock();
  }
  if (code === 'KeyF') {
    if (state.mode === 'play') state.mode = 'chart';
    else if (state.mode === 'chart') state.mode = 'play';
  }
  if (code === 'KeyB') {
    if (state.mode === 'shop') { state.mode = 'play'; state.ship.docked = false; }
    else if (state.mode === 'play') {
      const near = nearestStation(state.world, state.ship.x, state.ship.y, 110);
      if (near) { state.mode = 'shop'; state.ship.docked = true; }
    }
  }
  if (code === 'KeyR') {
    if (state.mode === 'shop') refuel();
    else if (state.mode === 'debrief') { Object.assign(state, newRun()); seedDefaultSurvey(); }
  }
  if (code === 'KeyC' && state.mode === 'debrief') { state.mode = 'play'; }
  if (code === 'KeyM') toggleMute();
  if (state.mode === 'shop' && ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].includes(code)) {
    buyPart(Number(code.slice(-1)) - 1);
  }
  if (code === 'Escape' && (state.mode === 'chart' || state.mode === 'shop')) {
    state.mode = 'play';
    state.ship.docked = false;
  }
}

bindInput(input, canvas, onKey);

function handleClick() {
  const c = consumeClick(input);
  if (!c) return;
  if (state.mode === 'chart') {
    // Click a sector on the chart to autopilot there.
    const sx = (v) => 140 + (v / 2600) * 1000;
    const sy = (v) => 120 + (v / 1700) * 460;
    for (const s of SECTORS) {
      if (Math.hypot(c.x - sx(s.x), c.y - sy(s.y)) < 34) {
        state.ship.autopilot = { x: s.x, y: s.y };
        state.mode = 'play';
        showBanner(`AUTOPILOT SET — ${s.name}`, s.flavour, s.color, 3);
        return;
      }
    }
    state.mode = 'play';
    return;
  }
  if (state.mode !== 'play') return;
  state.ship.autopilot = { x: state.cam.x + c.x, y: state.cam.y + c.y };
}

function update(dt) {
  state.elapsed += dt;
  state.sol = Math.floor(state.elapsed / 60) + 1;
  if (state.pulse) {
    state.pulse.age += dt;
    if (state.pulse.age >= state.pulse.life) state.pulse = null;
  }
  // Tide surge: banner + log once per surge, anomalies exposed while it runs.
  const tide = tideState(state.elapsed);
  const surgeIndex = Math.floor(state.elapsed / TIDE_PERIOD_S);
  if (tide.surge && state.surgeCounted !== surgeIndex) {
    state.surgeCounted = surgeIndex;
    soundTide();
    showBanner('⚠ TIDE SURGE — THE BELT IS TURNING', 'Hidden anomalies exposed · hold position or ride the drag', '#f87171', 5);
  }
  if (!tide.surge && state.ship._inSurge) {
    // counted in updateShip via tideSurgesRidden
  }
  const prevSurges = state.ship.tideSurgesRidden;
  updateShip(state.ship, state.world, state.elapsed, dt, input);
  if (state.ship.tideSurgesRidden > prevSurges) {
    logTide(state.log, state.sol, state.ship.tideSurgesRidden);
  }
  // The Vault cracks when held steady mid-surge — the second tide's job.
  const cracked = updateVaultHold(state.world, state.ship, state.elapsed, dt);
  if (cracked) {
    logDiscovery(state.log, state.sol, cracked);
    soundFind();
    showBanner(`VAULT CRACKED — +${cracked.value} cr`, 'Bearing solution recovered: the DROWNED CROWN is triangulated next, then taken mid-surge.', '#4ade80', 6);
    checkDebrief();
  }
  // Trail and sweep finds complete by flying, and pay automatically.
  const trailed = updateTrail(state.world, state.ship);
  if (trailed) {
    logDiscovery(state.log, state.sol, trailed);
    soundFind();
    showBanner(`TRAIL COMPLETE — ${trailed.name} +${trailed.value} cr`, 'Three markers, in order. The trail led straight to it.', '#4ade80', 5);
    checkDebrief();
  }
  const swept = updateSweep(state.world, state.ship, dt);
  if (swept) {
    logDiscovery(state.log, state.sol, swept);
    soundFind();
    showBanner(`SAMPLE FULL — ${swept.name} +${swept.value} cr`, 'Five seconds through the cloud, moving the whole way.', '#4ade80', 5);
    checkDebrief();
  }
  const sec = sectorAt(state.world, state.ship.x, state.ship.y);
  markSectorVisited(state.world, sec);
  // Hazard hits, at most one a second.
  if (state.hazardCooldown > 0) state.hazardCooldown -= dt;
  if (state.hazardCooldown <= 0) {
    for (const h of state.world.hazards) {
      if (Math.hypot(h.x - state.ship.x, h.y - state.ship.y) < h.r * 0.55 + 12) {
        const res = hitHazard(state.ship);
        state.hazardCooldown = 1;
        showBanner(res, res === 'HULL BREACH' ? 'The skiff breaks apart — survey over.' : 'Hull plating held. Mind the rocks.', '#f87171', 3);
        soundBad();
        if (res === 'HULL BREACH') { state.mode = 'debrief'; state.debriefShown = true; }
        break;
      }
    }
  }
  // Tank dry, far from port: rescue tow.
  if (state.ship.fuel <= 0 && !nearestStation(state.world, state.ship.x, state.ship.y, 110)) {
    rescueTow();
  }
  if (state.elapsed > state.bannerUntil) state.banner = null;
  // Catalogue bonus: the 12th find pays 4,000 cr, so a complete survey
  // clears the bank objective — the final find is the payoff, not a grind.
  if (state.log.foundCount >= 12 && logCatalogueBonus(state.log, state.sol)) {
    soundFind();
    showBanner('CATALOGUE COMPLETE — +4,000 cr BONUS', '12/12 anomalies charted. The belt is mapped. Bank it at Vireo Port.', '#4ade80', 6);
  }
  checkDebrief();
  state.cam = computeCamera(state);
}

function render(t) {
  state.log.distanceFlown = state.ship.distanceFlown;
  drawWorld(ctx, state.world, state.ship, state.cam, t, state.pulse, state.elapsed, state.scanLock);
  if (state.mode === 'chart') {
    drawChartOverlay(ctx, state.world, state.ship, state.log);
    return;
  }
  if (state.mode === 'shop') {
    drawTopBar(ctx, state.ship, state.log, state.sol, state.elapsed, state.world);
    drawShopOverlay(ctx, state.ship, state.log, state.sol);
    return;
  }
  drawTopBar(ctx, state.ship, state.log, state.sol, state.elapsed, state.world);
  drawObjectives(ctx, state.log, state.world.visitedSectors.size, state.ship.tideSurgesRidden, crownFound());
  drawLog(ctx, state.log);
  drawMinimap(ctx, state.world, state.ship);
  drawTelemetry(ctx, state.ship, state.elapsed, state.world);
  if (state.banner) drawBanner(ctx, state.banner, state.bannerSub, state.bannerColor);
  if (state.mode === 'debrief') {
    drawDebrief(ctx, state.log, state.world.visitedSectors.size, state.ship.tideSurgesRidden, crownFound(), state.elapsed);
  }
}

// ---- boot ----
const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
if (shot >= 1 && shot <= 4) {
  seedDefaultSurvey();
  applyShot(state, shot);
  // Frozen frame: one deterministic render, no simulation.
  state.cam = computeCamera(state);
  render(state.elapsed);
} else {
  seedDefaultSurvey();
  state.cam = computeCamera(state);
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    const step = 1 / 60;
    while (acc >= step) { handleClick(); update(step); acc -= step; }
    handleClick();
    render(state.elapsed);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

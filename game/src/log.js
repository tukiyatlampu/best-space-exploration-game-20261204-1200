// log.js — the survey record: discovery log, ledger, objectives, debrief.
// One job: remember what was found and what it was worth.

import { OBJECTIVES, RANKS, FUEL_PRICE_PER_UNIT, RESCUE_FEE } from './config.js';

export function createLog() {
  return {
    entries: [], // {sol, time, text, kind}
    gross: 0, fuelSpent: 0, partsSpent: 0, rescueFees: 0,
    foundCount: 0, scansFired: 0, docks: 0, bonusPaid: false,
  };
}

export function logEntry(log, sol, text, kind) {
  log.entries.unshift({ sol, text, kind: kind || 'info' });
  if (log.entries.length > 9) log.entries.length = 9;
}

export function logDiscovery(log, sol, anomaly) {
  log.gross += anomaly.value;
  log.foundCount += 1;
  logEntry(log, sol, `FOUND ${anomaly.name} — +${anomaly.value} cr · ${anomaly.clue}`, 'find');
}

// The catalogue bonus: finishing all 12 pays 4,000 cr, so a complete survey
// clears the 10,000 cr bank objective instead of grinding after discovery.
export function logCatalogueBonus(log, sol) {
  if (log.bonusPaid) return false;
  log.bonusPaid = true;
  log.gross += 4000;
  logEntry(log, sol, 'CATALOGUE COMPLETE — 12/12 anomalies · +4,000 cr bonus', 'find');
  return true;
}

export function logFuelBuy(log, sol, units, cost) {
  log.fuelSpent += cost;
  logEntry(log, sol, `REFUEL ${units} fuel — ${cost} cr at station`, 'fuel');
}

export function logPartBuy(log, sol, part) {
  log.partsSpent += part.price;
  logEntry(log, sol, `BOUGHT ${part.name} — ${part.price} cr · ${part.effect}`, 'part');
}

export function logRescue(log, sol) {
  log.rescueFees += RESCUE_FEE;
  const lost = Math.round(log.gross * 0.1);
  log.gross -= lost;
  logEntry(log, sol, `RESCUE TOW — tank dry, ${RESCUE_FEE} cr fee + ${lost} cr cargo jettisoned`, 'bad');
}

export function logTide(log, sol, surges) {
  logEntry(log, sol, `TIDE SURGE ${surges} weathered — anomalies exposed`, 'tide');
}

export function netCredits(log) {
  return log.gross - log.fuelSpent - log.partsSpent - log.rescueFees;
}

export function objectiveProgress(log, visitedCount, surges, crownFound) {
  return OBJECTIVES.map((o) => {
    let have = 0;
    if (o.id === 'chart') have = visitedCount;
    if (o.id === 'find') have = log.foundCount;
    if (o.id === 'bank') have = Math.max(0, netCredits(log));
    if (o.id === 'tide') have = surges;
    if (o.id === 'crown') have = crownFound ? 1 : 0;
    return { ...o, have, done: have >= o.target };
  });
}

export function objectivesDoneCount(log, visitedCount, surges, crownFound) {
  return objectiveProgress(log, visitedCount, surges, crownFound).filter((o) => o.done).length;
}

export function rankFor(net) {
  let rank = RANKS[0];
  for (const r of RANKS) if (net >= r.min) rank = r;
  return rank;
}

export function fuelCost(units) {
  return Math.round(units * FUEL_PRICE_PER_UNIT);
}

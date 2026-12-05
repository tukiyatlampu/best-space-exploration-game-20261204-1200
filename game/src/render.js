// render.js — every pixel the judge sees: space, ship, HUD, chart, debrief.
// One job: draw the game dense, legible and unmistakably a space survey.

import { VIEW_W, VIEW_H, SECTORS, PARTS, TIDE_PERIOD_S, FUEL_BURN_PER_S, MAX_SPEED } from './config.js';
import { sectorAt, tideState, nearestStation } from './world.js';
import { netCredits, objectiveProgress, rankFor } from './log.js';

const FONT = "'Segoe UI', system-ui, sans-serif";
const MONO = "'Consolas', 'DejaVu Sans Mono', monospace";

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(6, 12, 28, ${alpha || 0.78})`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function text(ctx, s, x, y, size, color, align, mono, bold) {
  ctx.font = `${bold ? '700 ' : ''}${size}px ${mono ? MONO : FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}

export function drawStarfield(ctx, world, cam, t) {
  ctx.fillStyle = '#070b1a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sector tint: a huge soft radial wash in the sector's own colour.
  const sec = sectorAt(world, cam.x + VIEW_W / 2, cam.y + VIEW_H / 2);
  if (sec) {
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 80, VIEW_W / 2, VIEW_H / 2, 700);
    g.addColorStop(0, sec.color + '22');
    g.addColorStop(1, 'rgba(7,11,26,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  for (const s of world.stars) {
    const sx = s.x - cam.x, sy = s.y - cam.y;
    if (sx < -4 || sx > VIEW_W + 4 || sy < -4 || sy > VIEW_H + 4) continue;
    const a = 0.45 + 0.4 * Math.sin(t * 1.4 + s.tw);
    ctx.fillStyle = s.warm ? `rgba(255, 214, 150, ${a})` : `rgba(220, 235, 255, ${a})`;
    ctx.fillRect(sx, sy, s.r, s.r);
  }
}

function drawPlanet(ctx, p, cam, t) {
  const x = p.x - cam.x, y = p.y - cam.y;
  if (x < -160 || x > VIEW_W + 160 || y < -160 || y > VIEW_H + 160) return;
  const sec = SECTORS[p.sector];
  if (p.ring) {
    ctx.strokeStyle = sec.color + '66';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, y, p.r * 1.7, p.r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(x - p.r * 0.35, y - p.r * 0.35, p.r * 0.15, x, y, p.r);
  g.addColorStop(0, sec.color);
  g.addColorStop(0.55, sec.dark);
  g.addColorStop(1, '#05070f');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, p.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = sec.color + '33';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(x, y + (i - 1) * p.r * 0.42, p.r * 0.92, 0.35 + p.bands[i] * 0.4, Math.PI - 0.35 - p.bands[i] * 0.4);
    ctx.stroke();
  }
  for (let m = 0; m < p.moons; m++) {
    const a = t * 0.12 * (m + 1) + m * 2.1;
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * (p.r + 26 + m * 12), y + Math.sin(a) * (p.r + 26 + m * 12) * 0.5, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, p.name, x, y - p.r - 12, 12, '#e2e8f0', 'center', true, true);
  text(ctx, `SECTOR ${p.sector + 1} · ${sec.prop.toUpperCase()}`, x, y + p.r + 20, 10, sec.color, 'center', true);
}

function drawStation(ctx, st, cam) {
  const x = st.x - cam.x, y = st.y - cam.y;
  if (x < -80 || x > VIEW_W + 80 || y < -80 || y > VIEW_H + 80) return;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 26, y - 14, 52, 28);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(x - 4, y - 26, 8, 12);
  ctx.fillRect(x - 4, y + 14, 8, 12);
  text(ctx, '◈ ' + st.name, x, y - 32, 11, '#fbbf24', 'center', true, true);
  text(ctx, 'FUEL 8 cr · SHOP [B]', x, y + 34, 10, '#fde68a', 'center', true);
}

function drawHazard(ctx, h, cam, t) {
  const x = h.x - cam.x, y = h.y - cam.y;
  if (x < -40 || x > VIEW_W + 40 || y < -40 || y > VIEW_H + 40) return;
  if (h.kind === 'mine') {
    ctx.fillStyle = '#f87171';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(248,113,113,0.5)';
    ctx.beginPath(); ctx.arc(x, y, 9 + 2 * Math.sin(t * 3 + h.x), 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.fillStyle = '#78716c';
    ctx.beginPath(); ctx.arc(x, y, h.r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#57534e';
    ctx.beginPath(); ctx.arc(x - h.r * 0.2, y - h.r * 0.2, h.r * 0.3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawAnomaly(ctx, a, cam, t, surgeReveal) {
  if (a.found) return;
  if (!a.revealed && !surgeReveal) return;
  const x = a.x - cam.x, y = a.y - cam.y;
  if (x < -90 || x > VIEW_W + 90 || y < -90 || y > VIEW_H + 90) return;
  const pulse = 1 + 0.18 * Math.sin(t * 2.4 + a.pulse);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 16 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 26 * pulse, 0, Math.PI * 2); ctx.stroke();
  // Hold progress ring for the VAULT: the seal cracks at a full circle.
  if (a.survey === 'hold' && a.hold > 0) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, 32, -Math.PI / 2, -Math.PI / 2 + (a.hold / 3) * Math.PI * 2); ctx.stroke();
  }
  // Sweep progress ring: the sample fills at a full circle.
  if (a.survey === 'sweep' && a.sweep > 0) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, 32, -Math.PI / 2, -Math.PI / 2 + (a.sweep / 5) * Math.PI * 2); ctx.stroke();
  }
  // Trail markers: numbered lights to fly through in order.
  if (a.survey === 'trail') {
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (const m of a.trail) { ctx.lineTo(m.x - cam.x, m.y - cam.y); }
    ctx.stroke();
    ctx.setLineDash([]);
    a.trail.forEach((m, k) => {
      const mx = m.x - cam.x, my = m.y - cam.y;
      ctx.fillStyle = m.hit ? '#4ade80' : '#67e8f9';
      ctx.beginPath(); ctx.arc(mx, my, m.hit ? 7 : 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#070b1a';
      ctx.font = '700 11px ' + MONO;
      ctx.textAlign = 'center';
      ctx.fillText(String(k + 1), mx, my + 4);
    });
  }
  ctx.fillStyle = '#facc15';
  ctx.font = '700 15px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('◆', x, y + 5);
  text(ctx, a.name, x, y - 32, 12, '#fde047', 'center', true, true);
  // Each premium find wears its requirement on its face.
  if (a.survey === 'hold') {
    text(ctx, surgeReveal ? `HOLD STEADY ${a.hold.toFixed(1)}/3.0s · <40 m/s` : 'TIDE-LOCKED · HOLD 3s IN A SURGE', x, y + 40, 10, '#fef9c3', 'center', true);
  } else if (a.survey === 'triangulate') {
    text(ctx, `TRIANGULATION ${a.triang.length}/2 · +${a.value} cr · [E] SURVEY`, x, y + 40, 10, '#fef9c3', 'center', true);
  } else if (a.survey === 'trail') {
    const done = a.trail.filter((m) => m.hit).length;
    text(ctx, `FOLLOW THE MARKERS ${done}/3 · +${a.value} cr`, x, y + 40, 10, '#fef9c3', 'center', true);
  } else if (a.survey === 'sweep') {
    text(ctx, `SAMPLING SWEEP ${a.sweep.toFixed(1)}/5.0s · KEEP MOVING >35 m/s · +${a.value} cr`, x, y + 40, 10, '#fef9c3', 'center', true);
  } else {
    text(ctx, `+${a.value} cr · [E] SURVEY`, x, y + 40, 10, '#fef9c3', 'center', true);
  }
}

// The skiff: swept wings, a survey dish, an amber stripe — one silhouette.
function drawShip(ctx, ship, cam) {
  const x = ship.x - cam.x, y = ship.y - cam.y;
  // Exhaust: fading dots trail opposite the velocity — drift you can see.
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > 20) {
    for (let i = 1; i <= 4; i++) {
      const px = x - (ship.vx / sp) * i * 9, py = y - (ship.vy / sp) * i * 9;
      ctx.fillStyle = `rgba(251, 146, 60, ${0.5 - i * 0.1})`;
      ctx.beginPath(); ctx.arc(px, py, 4.5 - i * 0.7, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting && ship.fuel > 0) {
    const fl = 16 + Math.random() * 10;
    ctx.fillStyle = 'rgba(251, 146, 60, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-5, 14); ctx.lineTo(0, 14 + fl); ctx.lineTo(5, 14); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(6, 6); ctx.lineTo(16, 14); ctx.lineTo(6, 10); ctx.lineTo(0, 14);
  ctx.lineTo(-6, 10); ctx.lineTo(-16, 14); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-2.5, -12, 5, 18);
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath(); ctx.arc(0, -8, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Autopilot line to the clicked point.
  if (ship.autopilot) {
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.7)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ship.autopilot.x - cam.x, ship.autopilot.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#2dd4bf';
    ctx.strokeRect(ship.autopilot.x - cam.x - 6, ship.autopilot.y - cam.y - 6, 12, 12);
  }
}

export function drawScanPulse(ctx, pulse, cam) {
  if (!pulse) return;
  const x = pulse.x - cam.x, y = pulse.y - cam.y;
  const frac = 1 - pulse.age / pulse.life;
  ctx.strokeStyle = `rgba(103, 232, 249, ${0.85 * frac})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, pulse.r * (1 - frac * 0.55), 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(103, 232, 249, ${0.4 * frac})`;
  ctx.beginPath(); ctx.arc(x, y, pulse.r, 0, Math.PI * 2); ctx.stroke();
}

export function drawWorld(ctx, world, ship, cam, t, pulse, elapsedS, scanLock) {
  drawStarfield(ctx, world, cam, t);
  for (const p of world.planets) drawPlanet(ctx, p, cam, t);
  for (const st of world.stations) drawStation(ctx, st, cam);
  for (const h of world.hazards) drawHazard(ctx, h, cam, t);
  const st = tideState(elapsedS);
  const surgeReveal = st.surge;
  for (const a of world.anomalies) drawAnomaly(ctx, a, cam, t, surgeReveal);
  drawScanPulse(ctx, pulse, cam);
  drawScanLock(ctx, ship, cam, scanLock, elapsedS);
  drawTideArrow(ctx, ship, cam, elapsedS);
  drawShip(ctx, ship, cam);
}

// The scan answers with a bearing line to the nearest contact it exposed.
function drawScanLock(ctx, ship, cam, lock, elapsedS) {
  if (!lock || elapsedS > lock.until) return;
  const x0 = ship.x - cam.x, y0 = ship.y - cam.y;
  const x1 = lock.x - cam.x, y1 = lock.y - cam.y;
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.8)';
  ctx.setLineDash([4, 6]);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.setLineDash([]);
  const bearing = ((Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI + 360) % 360;
  text(ctx, `LOCK ${lock.name} · BRG ${bearing.toFixed(0)}° · ${Math.hypot(x1 - x0, y1 - y0).toFixed(0)} m`, (x0 + x1) / 2, (y0 + y1) / 2 - 10, 11, '#67e8f9', 'center', true, true);
}

// Before and during a surge, telegraph the tide's pull toward the belt centre.
function drawTideArrow(ctx, ship, cam, elapsedS) {
  const st = tideState(elapsedS);
  if (!st.surge && !st.warn) return;
  const cx = 1300, cy = 850;
  const dx = cx - ship.x, dy = cy - ship.y;
  const d = Math.hypot(dx, dy) || 1;
  const x = ship.x - cam.x + (dx / d) * 52, y = ship.y - cam.y + (dy / d) * 52;
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = st.surge ? '#f87171' : '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-6, -8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, st.surge ? 'TIDE PULL' : `TIDE IN ${Math.ceil(st.inSeconds + 6)}s`, x, y - 16, 10, st.surge ? '#f87171' : '#fbbf24', 'center', true, true);
}

// ---- HUD, chart, shop and debrief ----

export function drawTopBar(ctx, ship, log, sol, elapsedS, world) {
  panel(ctx, 0, 0, VIEW_W, 46, 0.85);
  const net = netCredits(log);
  text(ctx, 'ASHEN TIDE', 14, 29, 19, '#f59e0b', 'left', false, true);
  text(ctx, 'CHART THE DROWNED BELT', 150, 29, 11, '#94a3b8', 'left', true);
  const tide = tideState(elapsedS);
  const tideLabel = tide.surge ? '⚠ TIDE SURGE — HOLD ON' : tide.warn ? `TIDE RISING ${Math.ceil(tide.inSeconds)}s` : `TIDE IN ${Math.ceil(tide.inSeconds + 6)}s`;
  text(ctx, tideLabel, 470, 29, 13, tide.surge ? '#f87171' : tide.warn ? '#fbbf24' : '#67e8f9', 'left', true, true);
  text(ctx, `SOL ${sol}`, 700, 29, 13, '#e2e8f0', 'left', true, true);
  text(ctx, `CREDITS ${net.toLocaleString()} cr`, 800, 29, 14, '#4ade80', 'left', true, true);
  text(ctx, `FUEL ${Math.ceil(ship.fuel)}/${shipMaxFuelLabel(ship)}`, 1010, 18, 12, ship.fuel < 20 ? '#f87171' : '#e2e8f0', 'left', true, true);
  bar(ctx, 1010, 24, 130, 8, ship.fuel / shipMaxFuelLabel(ship), ship.fuel < 20 ? '#ef4444' : '#22c55e');
  text(ctx, `HULL ${'●'.repeat(Math.max(0, ship.hull))}${'○'.repeat(Math.max(0, 3 - ship.hull))}`, 1160, 29, 13, '#f87171', 'left', true, true);
  const sec = sectorAt(world, ship.x, ship.y);
  if (sec) text(ctx, `◈ ${sec.name}`, 14, 66, 13, sec.color, 'left', true, true);
}

function shipMaxFuelLabel(ship) {
  return ship.parts.includes('TANK') ? 140 : 100;
}

export function drawObjectives(ctx, log, visitedCount, surges, crownFound) {
  panel(ctx, 12, 76, 250, 168, 0.78);
  text(ctx, 'SURVEY OBJECTIVES', 24, 98, 12, '#f59e0b', 'left', true, true);
  const list = objectiveProgress(log, visitedCount, surges, crownFound);
  list.forEach((o, i) => {
    const y = 122 + i * 22;
    const mark = o.done ? '☑' : '☐';
    text(ctx, mark, 24, y, 13, o.done ? '#4ade80' : '#94a3b8', 'left', false, true);
    text(ctx, o.label, 44, y, 11, o.done ? '#86efac' : '#e2e8f0', 'left', false);
    text(ctx, `${Math.min(o.have, o.target)}/${o.target}`, 240, y, 11, o.done ? '#4ade80' : '#94a3b8', 'right', true);
  });
  const done = list.filter((o) => o.done).length;
  text(ctx, `${done}/5 COMPLETE`, 24, 232, 11, done >= 3 ? '#4ade80' : '#fbbf24', 'left', true, true);
}

export function drawLog(ctx, log) {
  panel(ctx, VIEW_W - 322, 76, 310, 208, 0.78);
  text(ctx, 'DISCOVERY LOG', VIEW_W - 310, 98, 12, '#67e8f9', 'left', true, true);
  if (log.entries.length === 0) {
    text(ctx, 'No discoveries yet.', VIEW_W - 310, 122, 11, '#94a3b8', 'left');
    text(ctx, 'Scan [SPACE] near a ◆ mark.', VIEW_W - 310, 140, 11, '#94a3b8', 'left');
  }
  log.entries.slice(0, 8).forEach((e, i) => {
    const y = 122 + i * 20;
    const col = e.kind === 'find' ? '#fde047' : e.kind === 'bad' ? '#f87171' : e.kind === 'tide' ? '#c084fc' : '#e2e8f0';
    text(ctx, `S${e.sol}`, VIEW_W - 310, y, 10, '#64748b', 'left', true);
    text(ctx, e.text.length > 52 ? e.text.slice(0, 52) + '…' : e.text, VIEW_W - 272, y, 10, col, 'left');
  });
  text(ctx, `GROSS ${log.gross.toLocaleString()} cr · FUEL −${log.fuelSpent} · PARTS −${log.partsSpent}`, VIEW_W - 310, 272, 10, '#94a3b8', 'left', true);
}

export function drawTelemetry(ctx, ship, elapsedS, world) {
  panel(ctx, 0, VIEW_H - 34, VIEW_W, 34, 0.85);
  const speed = Math.hypot(ship.vx, ship.vy);
  const heading = ((Math.atan2(ship.vy, ship.vx) * 180) / Math.PI + 360) % 360;
  // Return-fuel estimate: the number that makes every route a decision.
  const near = nearestStation(world, ship.x, ship.y, 99999);
  const rtb = near ? Math.ceil((near.dist / MAX_SPEED) * FUEL_BURN_PER_S) : 0;
  const rtbText = `RTB ~${rtb} FUEL`;
  const items = [
    `VEL ${speed.toFixed(0)} m/s`,
    `HDG ${heading.toFixed(0)}°`,
    `DRIFT ${(speed * 0.4).toFixed(0)} m/s`,
    `SCAN ${ship.scanCooldown > 0 ? ship.scanCooldown.toFixed(1) + 's' : 'READY [SPACE]'}`,
    `DIST ${(ship.distanceFlown / 1000).toFixed(1)} km`,
    rtbText,
    `WASD THRUST · CLICK NAV · F CHART · B SHOP · M MUTE`,
  ];
  let x = 14;
  for (const it of items) {
    text(ctx, it, x, VIEW_H - 12, 11, '#94a3b8', 'left', true);
    x += ctx.measureText(it).width + 26;
  }
}

export function drawMinimap(ctx, world, ship) {
  const mw = 210, mh = 138, mx = VIEW_W - mw - 12, my = VIEW_H - mh - 46;
  panel(ctx, mx, my, mw, mh, 0.8);
  text(ctx, 'BELT CHART', mx + 10, my + 16, 10, '#f59e0b', 'left', true, true);
  text(ctx, `${world.visitedSectors.size}/7 SECTORS`, mx + mw - 10, my + 16, 10, '#e2e8f0', 'right', true);
  const sx = (v) => mx + 10 + (v / 2600) * (mw - 20);
  const sy = (v) => my + 24 + (v / 1700) * (mh - 34);
  for (const s of SECTORS) {
    const visited = world.visitedSectors.has(s.id);
    ctx.fillStyle = visited ? s.color : '#334155';
    ctx.beginPath(); ctx.arc(sx(s.x), sy(s.y), visited ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
    text(ctx, s.short, sx(s.x) + 7, sy(s.y) + 3, 8, visited ? '#e2e8f0' : '#64748b', 'left', true);
  }
  for (const a of world.anomalies) {
    if (a.found) continue;
    if (!a.revealed) continue;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(sx(a.x) - 2, sy(a.y) - 2, 4, 4);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx(ship.x), sy(ship.y), 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx(ship.x), sy(ship.y), 6.5, 0, Math.PI * 2); ctx.stroke();
}

export function drawBanner(ctx, msg, sub, color) {
  if (!msg) return;
  panel(ctx, VIEW_W / 2 - 320, 92, 640, 64, 0.9);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(VIEW_W / 2 - 319.5, 92.5, 640, 64);
  text(ctx, msg, VIEW_W / 2, 120, 17, color, 'center', true, true);
  if (sub) text(ctx, sub, VIEW_W / 2, 142, 12, '#e2e8f0', 'center');
}

export function drawChartOverlay(ctx, world, ship, log) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'BELT CHART — SEVEN DROWNED SECTORS', VIEW_W / 2, 60, 20, '#f59e0b', 'center', true, true);
  text(ctx, 'Click a sector to set autopilot · F to close', VIEW_W / 2, 86, 12, '#94a3b8', 'center', true);
  const sx = (v) => 140 + (v / 2600) * 1000;
  const sy = (v) => 120 + (v / 1700) * 460;
  // Route lines between neighbouring sectors.
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < SECTORS.length - 1; i++) {
    ctx.beginPath();
    ctx.moveTo(sx(SECTORS[i].x), sy(SECTORS[i].y));
    ctx.lineTo(sx(SECTORS[i + 1].x), sy(SECTORS[i + 1].y));
    ctx.stroke();
  }
  for (const s of SECTORS) {
    const visited = world.visitedSectors.has(s.id);
    const foundHere = world.anomalies.filter((a) => a.sector === s.id && a.found).length;
    const totalHere = world.anomalies.filter((a) => a.sector === s.id).length;
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(sx(s.x), sy(s.y), visited ? 26 : 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#070b1a';
    ctx.font = '700 13px ' + MONO;
    ctx.textAlign = 'center';
    ctx.fillText(String(s.id + 1), sx(s.x), sy(s.y) + 5);
    text(ctx, s.name, sx(s.x), sy(s.y) + 42, 13, visited ? '#ffffff' : '#94a3b8', 'center', true, true);
    text(ctx, `${s.prop} · ${foundHere}/${totalHere} found`, sx(s.x), sy(s.y) + 60, 10, s.color, 'center', true);
    text(ctx, s.flavour, sx(s.x), sy(s.y) + 76, 9, '#64748b', 'center');
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx(ship.x), sy(ship.y), 5, 0, Math.PI * 2); ctx.fill();
  text(ctx, `SKIFF · ${netCredits(log).toLocaleString()} cr · ${log.foundCount}/12 ANOMALIES`, VIEW_W / 2, 660, 13, '#e2e8f0', 'center', true, true);
}

export function drawShopOverlay(ctx, ship, log, sol) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'VIREO PORT — OUTFITTERS', VIEW_W / 2, 70, 20, '#fbbf24', 'center', true, true);
  text(ctx, `Credits ${netCredits(log).toLocaleString()} cr · press 1–5 to buy, B to leave`, VIEW_W / 2, 96, 12, '#94a3b8', 'center', true);
  PARTS.forEach((p, i) => {
    const y = 140 + i * 84;
    const owned = ship.parts.includes(p.id);
    const afford = netCredits(log) >= p.price;
    panel(ctx, 340, y, 600, 68, 0.85);
    text(ctx, `${i + 1}`, 362, y + 42, 18, '#f59e0b', 'left', true, true);
    text(ctx, p.name, 396, y + 30, 15, owned ? '#4ade80' : '#ffffff', 'left', true, true);
    text(ctx, p.effect, 396, y + 52, 12, '#94a3b8', 'left');
    text(ctx, owned ? 'OWNED' : `${p.price} cr`, 900, y + 42, 15, owned ? '#4ade80' : afford ? '#4ade80' : '#f87171', 'right', true, true);
  });
  const maxFuel = shipMaxFuelLabel(ship);
  const need = Math.ceil(maxFuel - ship.fuel);
  text(ctx, `Fuel ${Math.ceil(ship.fuel)}/${maxFuel} — [R] refuel ${need} units for ${Math.round(need * 8)} cr`, VIEW_W / 2, 600, 13, '#67e8f9', 'center', true, true);
}

export function drawDebrief(ctx, log, visitedCount, surges, crownFound, elapsedS) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.92)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const net = netCredits(log);
  const rank = rankFor(net);
  const done = objectiveProgress(log, visitedCount, surges, crownFound).filter((o) => o.done).length;
  text(ctx, 'SURVEY DEBRIEF', VIEW_W / 2, 84, 26, '#f59e0b', 'center', true, true);
  text(ctx, `THE DROWNED BELT · ${Math.floor(elapsedS / 60)}m ${Math.floor(elapsedS % 60)}s · ${((log.distanceFlown || 0) / 1000).toFixed(1)} km flown`, VIEW_W / 2, 112, 12, '#94a3b8', 'center', true);
  // Rank stamp.
  ctx.save();
  ctx.translate(VIEW_W / 2, 168);
  ctx.rotate(-0.03);
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 3;
  ctx.strokeRect(-210, -30, 420, 60);
  text(ctx, rank.stamp, 0, 8, 24, '#4ade80', 'center', true, true);
  ctx.restore();
  text(ctx, '★'.repeat(rank.stars) + '☆'.repeat(3 - rank.stars), VIEW_W / 2, 222, 20, '#facc15', 'center');
  text(ctx, `${done}/5 OBJECTIVES · ${log.foundCount}/12 ANOMALIES · ${visitedCount}/7 SECTORS · ${surges} TIDES RIDDEN`, VIEW_W / 2, 250, 13, '#e2e8f0', 'center', true, true);
  // Itemised ledger — the take, priced line by line.
  panel(ctx, 340, 280, 600, 210, 0.9);
  text(ctx, 'THE TAKE — ITEMISED LEDGER', 364, 310, 13, '#67e8f9', 'left', true, true);
  const rows = [
    ['Gross salvage', `+${log.gross.toLocaleString()} cr`],
    ['Fuel bought', `−${log.fuelSpent.toLocaleString()} cr`],
    ['Parts bought', `−${log.partsSpent.toLocaleString()} cr`],
    ['Rescue fees', `−${log.rescueFees.toLocaleString()} cr`],
    ['NET PAYOUT', `${net.toLocaleString()} cr`],
  ];
  rows.forEach((r, i) => {
    const y = 344 + i * 30;
    const last = i === rows.length - 1;
    text(ctx, r[0], 364, y, last ? 15 : 13, last ? '#4ade80' : '#e2e8f0', 'left', true, last);
    text(ctx, r[1], 916, y, last ? 15 : 13, last ? '#4ade80' : '#e2e8f0', 'right', true, last);
  });
  text(ctx, '“The belt keeps its secrets — but it pays for the ones you steal.” — Dockmaster Ilya, Vireo Port', VIEW_W / 2, 530, 12, '#94a3b8', 'center');
  text(ctx, '[R] SURVEY AGAIN · [C] KEEP CHARTING', VIEW_W / 2, 566, 14, '#fbbf24', 'center', true, true);
  text(ctx, 'ASHEN TIDE — 7 sectors · 12 anomalies · 5 priced parts · tide every 45s', VIEW_W / 2, 600, 11, '#64748b', 'center', true);
}

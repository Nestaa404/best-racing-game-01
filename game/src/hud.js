// Screens and instruments: the title menu (modes, six circuits, six cars, ten
// paints, hero car, contracts, 12-driver championship table, 16 medals), the
// race HUD (position, sector splits, drift chain meter, damage/tyre bars,
// ghost delta, slipstream, 12-car standings, minimap, telemetry panel with
// gear, RPM, throttle/brake, lateral G, tyre temperature), countdown lights,
// banners, the debrief with telemetry strip, and the 18-upgrade garage.
import { CARS, MEDALS, MODES, PAINTS, POINTS, RACE_LAPS, UPGRADES, formatDelta, formatGap, formatTime, speedKmh } from './config.js';
import { drawCarHero, drawCarRear, drawTrackShape } from './render.js';
import { gateStateAt } from './tracks.js';
import { seasonStandings } from './race.js';

const INK = '#eef6fb', DIM = 'rgba(220,236,246,0.72)', GOLD = '#ffd94d', GREEN = '#3dff8a', RED = '#ff4d4d', CYAN = '#40e0ff', ORANGE = '#ffb03a';

function panel(ctx, x, y, w, h, fill = 'rgba(10,18,28,0.8)') {
  ctx.save(); ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore();
}
function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 800) {
  ctx.save(); ctx.font = `${weight} ${size}px system-ui, sans-serif`; ctx.textAlign = align;
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText(str, x + 1.5, y + 1.5);
  ctx.fillStyle = color; ctx.fillText(str, x, y); ctx.restore();
}
function chip(ctx, str, x, y) {
  ctx.save(); ctx.font = '800 11.5px system-ui, sans-serif';
  const w = ctx.measureText(str).width + 18;
  ctx.fillStyle = 'rgba(10,18,28,0.85)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 23, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(127,212,255,0.7)'; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(str, x + w / 2, y + 16); ctx.restore();
  return w;
}
function bar(ctx, x, y, w, h, frac, color) {
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, Math.min(1, frac)) * w, h, h / 2); ctx.fill(); ctx.restore();
}
function selStroke(ctx, x, y, w, h) {
  ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke(); ctx.restore();
}
function statPips(ctx, x, y, label, v) {
  text(ctx, label, x, y + 3, 9, DIM, 'left', 700);
  for (let i = 0; i < 5; i++) { ctx.fillStyle = i < v ? GOLD : 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 30 + i * 12, y - 4, 9, 5.5); }
}
function paintSwatches(ctx, x0, y, current) {
  PAINTS.forEach((p, i) => {
    const x = x0 + i * 40, selected = i === current;
    ctx.save(); ctx.fillStyle = p.body;
    ctx.beginPath(); ctx.roundRect(x, y, 34, 30, 7); ctx.fill();
    ctx.fillStyle = p.trim; ctx.fillRect(x + 4, y + 19, 26, 4);
    ctx.strokeStyle = selected ? GOLD : 'rgba(255,255,255,0.25)'; ctx.lineWidth = selected ? 3 : 1.2;
    ctx.beginPath(); ctx.roundRect(x, y, 34, 30, 7); ctx.stroke(); ctx.restore();
  });
}
function rowHi(ctx, x, y, w) {
  ctx.save(); ctx.fillStyle = 'rgba(255,217,77,0.15)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 20, 7); ctx.fill(); ctx.restore();
}

// ---- Menu -------------------------------------------------------------------
const TRACK_X = 44, CARD_W = 246, MODE_Y = 192, TRACK_Y = 268, TRACK_H = 80, CAR_Y = 456, CAR_H = 62, PAINT_Y = 596, RIGHT_X = 828, RIGHT_W = 408;

export function menuRegions(view) {
  const regions = [];
  for (let i = 0; i < 6; i++) {
    regions.push({ id: `track${i}`, x: TRACK_X + (i % 3) * (CARD_W + 8), y: TRACK_Y + Math.floor(i / 3) * (TRACK_H + 8), w: CARD_W, h: TRACK_H });
    regions.push({ id: `car${i}`, x: TRACK_X + (i % 3) * (CARD_W + 8), y: CAR_Y + Math.floor(i / 3) * (CAR_H + 8), w: CARD_W, h: CAR_H });
  }
  for (let i = 0; i < 3; i++) regions.push({ id: `mode${i}`, x: TRACK_X + i * (CARD_W + 8), y: MODE_Y, w: CARD_W, h: 52 });
  for (let i = 0; i < 10; i++) regions.push({ id: `paint${i}`, x: 150 + i * 40, y: PAINT_Y, w: 34, h: 30 });
  regions.push({ id: 'start', x: TRACK_X, y: 640, w: 300, h: 48 }, { id: 'garage', x: 356, y: 640, w: 170, h: 48 }, { id: 'help', x: 536, y: 640, w: 150, h: 48 });
  void view;
  return regions;
}

export function drawMenu(ctx, race, view, ui) {
  const grad = ctx.createLinearGradient(0, 0, view.width, 0);
  grad.addColorStop(0, 'rgba(7,14,22,0.94)'); grad.addColorStop(0.62, 'rgba(7,14,22,0.86)');
  grad.addColorStop(0.8, 'rgba(7,14,22,0.32)'); grad.addColorStop(1, 'rgba(7,14,22,0.06)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, view.width, view.height);
  text(ctx, 'LOCKSTEP GP', 44, 66, 54, INK, 'left', 900);
  text(ctx, 'CANAL-LOCK CHAMPIONSHIP RACING · CHASE CAM', 46, 92, 16, GOLD, 'left', 800);
  let cx = 44, cy = 98;
  ctx.font = '800 11.5px system-ui, sans-serif';
  for (const c of ['12-CAR FIELD', '6 CIRCUITS', '36 NAMED CORNERS', '6 CARS', '10 PAINTS', '18 UPGRADES', 'DRIFT CHAIN x8', 'DAMAGE + REPAIR', 'TELEMETRY', '16 MEDALS', '6 CONTRACTS', 'GHOST REPLAY', 'SECTOR SPLITS', 'TYRE WEAR + PIT STOPS', 'OVERBOOST', 'LOCK-GATE SHORTCUT', '6 WEATHERS']) {
    const w = ctx.measureText(c).width + 18;
    if (cx + w > 800) { cx = 44; cy += 25; }
    cx += chip(ctx, c, cx, cy) + 7;
  }
  text(ctx, 'GAME MODE', 44, MODE_Y - 8, 13, GOLD); text(ctx, 'C TO CYCLE', 798, MODE_Y - 8, 10.5, DIM, 'right', 700);
  MODES.forEach((mode, i) => {
    const x = TRACK_X + i * (CARD_W + 8), selected = i === ui.modeIndex;
    panel(ctx, x, MODE_Y, CARD_W, 52, selected ? 'rgba(20,44,64,0.95)' : 'rgba(10,18,28,0.8)');
    if (selected) selStroke(ctx, x, MODE_Y, CARD_W, 52);
    text(ctx, mode.name, x + 14, MODE_Y + 23, 15, selected ? GOLD : INK, 'left', 900);
    text(ctx, mode.blurb, x + 14, MODE_Y + 41, 10.5, DIM, 'left', 600);
  });
  text(ctx, 'CHOOSE YOUR CIRCUIT', 44, TRACK_Y - 8, 13, GOLD);
  text(ctx, ui.modeIndex === 1 ? 'CHAMPIONSHIP RUNS ALL 6 IN ORDER' : '6 NAMED CORNERS EACH', 798, TRACK_Y - 8, 10.5, DIM, 'right', 700);
  ui.previewTracks.forEach((track, i) => {
    const x = TRACK_X + (i % 3) * (CARD_W + 8), y = TRACK_Y + Math.floor(i / 3) * (TRACK_H + 8), selected = i === ui.trackIndex;
    panel(ctx, x, y, CARD_W, TRACK_H, selected ? 'rgba(20,44,64,0.95)' : 'rgba(10,18,28,0.8)');
    if (selected) selStroke(ctx, x, y, CARD_W, TRACK_H);
    drawTrackShape(ctx, track, x + 8, y + 6, 112, 54, null);
    text(ctx, track.def.name, x + 128, y + 22, 11.5, INK, 'left', 900);
    text(ctx, track.def.weather.toUpperCase(), x + 128, y + 38, 10.5, CYAN, 'left', 800);
    text(ctx, `PAR ${track.def.parLap}s`, x + 128, y + 53, 10.5, GOLD, 'left', 800);
    text(ctx, track.def.corners[0], x + 12, y + 72, 9.5, DIM, 'left', 600);
    text(ctx, '+5 corners', x + CARD_W - 12, y + 72, 9.5, DIM, 'right', 600);
  });
  text(ctx, 'CHOOSE YOUR CAR', 44, CAR_Y - 8, 13, GOLD); text(ctx, '6 CARS · ↑↓ SELECT', 798, CAR_Y - 8, 10.5, DIM, 'right', 700);
  const paint = PAINTS[ui.season.paint || 0];
  CARS.forEach((car, i) => {
    const x = TRACK_X + (i % 3) * (CARD_W + 8), y = CAR_Y + Math.floor(i / 3) * (CAR_H + 8), selected = i === ui.carIndex;
    panel(ctx, x, y, CARD_W, CAR_H, selected ? 'rgba(20,44,64,0.95)' : 'rgba(10,18,28,0.8)');
    if (selected) selStroke(ctx, x, y, CARD_W, CAR_H);
    drawCarRear(ctx, { spec: car, paint: selected ? paint : { body: car.body, trim: car.trim, accent: car.accent }, number: i + 1, damage: 0 }, x + 42, y + 52, 62, {});
    text(ctx, car.name, x + 82, y + 20, 14, INK, 'left', 900);
    text(ctx, car.blurb, x + 82, y + 34, 9.5, DIM, 'left', 600);
    statPips(ctx, x + 82, y + 46, 'SPD', car.stats.speed); statPips(ctx, x + 170, y + 46, 'GRP', car.stats.grip);
  });
  text(ctx, 'PAINT', 44, PAINT_Y + 21, 13, GOLD);
  paintSwatches(ctx, 150, PAINT_Y, ui.season.paint || 0);
  text(ctx, `${paint.name} · P`, 798, PAINT_Y + 21, 12, INK, 'right', 800);
  ctx.save(); ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.roundRect(TRACK_X, 640, 300, 48, 12); ctx.fill(); ctx.restore();
  text(ctx, ui.modeIndex === 1 ? '▶  START CHAMPIONSHIP' : ui.modeIndex === 2 ? '▶  START TIME TRIAL' : '▶  START RACE', TRACK_X + 150, 671, 18, '#14181f', 'center', 900);
  panel(ctx, 356, 640, 170, 48);
  text(ctx, 'GARAGE', 441, 663, 14, INK, 'center', 900);
  text(ctx, `${ui.season.credits} CR · 18 UPGRADES`, 441, 679, 10.5, GOLD, 'center', 800);
  panel(ctx, 536, 640, 150, 48);
  text(ctx, 'HOW TO PLAY', 611, 670, 13, INK, 'center');
  text(ctx, 'WASD drive · SPACE drift · SHIFT boost · P paint · C mode · G garage · ENTER start · M mute', 44, 706, 11.5, DIM, 'left', 600);
  panel(ctx, RIGHT_X, 24, RIGHT_W, 196);
  text(ctx, 'YOUR CAR', RIGHT_X + 18, 48, 12.5, GOLD); text(ctx, '12-CAR FIELD', RIGHT_X + RIGHT_W - 18, 48, 11, GREEN, 'right', 800);
  drawCarHero(ctx, { spec: CARS[ui.carIndex], paint, number: 12, damage: 0 }, RIGHT_X + RIGHT_W / 2, 172, 252);
  text(ctx, `${CARS[ui.carIndex].name} · ${paint.name}`, RIGHT_X + RIGHT_W / 2, 202, 15, INK, 'center', 900);
  statPips(ctx, RIGHT_X + 30, 214, 'SPD', CARS[ui.carIndex].stats.speed);
  statPips(ctx, RIGHT_X + 150, 214, 'ACC', CARS[ui.carIndex].stats.accel);
  statPips(ctx, RIGHT_X + 270, 214, 'GRP', CARS[ui.carIndex].stats.grip);
  panel(ctx, RIGHT_X, 230, RIGHT_W, 108);
  text(ctx, 'ACTIVE CONTRACTS', RIGHT_X + 18, 254, 13, GOLD); text(ctx, '3 OF 6 · PAY CREDITS', RIGHT_X + RIGHT_W - 18, 254, 10.5, DIM, 'right', 700);
  race.contracts.forEach((c, i) => {
    const y = 274 + i * 24;
    text(ctx, c.name, RIGHT_X + 18, y, 12, INK, 'left', 800);
    text(ctx, c.desc, RIGHT_X + 18, y + 13, 10, DIM, 'left', 600);
    text(ctx, `+${c.reward} CR`, RIGHT_X + RIGHT_W - 18, y, 12, GREEN, 'right', 800);
  });
  panel(ctx, RIGHT_X, 346, RIGHT_W, 222);
  text(ctx, 'CHAMPIONSHIP', RIGHT_X + 18, 370, 13, GOLD);
  text(ctx, ui.season.round > 0 ? `ROUND ${Math.min(6, ui.season.round + 1)} OF 6 NEXT` : '6 ROUNDS · 30 PTS TO WIN', RIGHT_X + RIGHT_W - 18, 370, 10.5, DIM, 'right', 700);
  const table = seasonStandings(ui.season);
  if (table.length && ui.season.round > 0) {
    table.slice(0, 12).forEach((row, i) => {
      const y = 390 + i * 15.5;
      text(ctx, `${i + 1}`, RIGHT_X + 18, y, 11, row.isPlayer ? GOLD : DIM, 'left', 900);
      text(ctx, row.name, RIGHT_X + 44, y, 11, row.isPlayer ? GOLD : INK, 'left', 700);
      text(ctx, `${row.points} PTS`, RIGHT_X + RIGHT_W - 70, y, 10.5, DIM, 'right', 700);
      text(ctx, `${row.wins}W`, RIGHT_X + RIGHT_W - 18, y, 10.5, DIM, 'right', 700);
    });
  } else {
    ['KESTREL CUT · CLEAR', 'HERON SLUICE · RAIN', 'OCHRE BASIN · DUST', 'CINDER LOCK · NIGHT', 'MISTRAL FOG · FOG', 'TEMPEST REACH · STORM'].forEach((r, i) => {
      const y = 392 + i * 21;
      text(ctx, `R${i + 1}`, RIGHT_X + 18, y, 11.5, CYAN, 'left', 900);
      text(ctx, r, RIGHT_X + 52, y, 11.5, INK, 'left', 700);
      text(ctx, '30 PTS', RIGHT_X + RIGHT_W - 18, y, 10.5, DIM, 'right', 700);
    });
    text(ctx, `Points ${POINTS.join('-')} · upgrades between rounds`, RIGHT_X + 18, 526, 10, DIM, 'left', 600);
    text(ctx, '12 drivers score every round', RIGHT_X + 18, 542, 10, DIM, 'left', 600);
  }
  panel(ctx, RIGHT_X, 576, RIGHT_W, 120);
  text(ctx, 'MEDALS & GARAGE', RIGHT_X + 18, 600, 13, GOLD);
  text(ctx, `${Object.keys(ui.season.medals).length}/16 MEDALS`, RIGHT_X + RIGHT_W - 18, 600, 11.5, GOLD, 'right', 800);
  MEDALS.slice(0, 8).forEach((m, i) => {
    const x = RIGHT_X + 18 + (i % 2) * 196, y = 618 + Math.floor(i / 2) * 13.5, done = ui.season.medals[m.id];
    text(ctx, done ? '★' : '☆', x, y, 11, done ? GOLD : DIM, 'left', 900);
    text(ctx, m.name, x + 15, y, 9.5, done ? INK : DIM, 'left', 700);
  });
  text(ctx, UPGRADES.map((u) => `${u.icon} T${ui.season.upgrades[u.id] || 0}`).join(' · '), RIGHT_X + 18, 684, 11, CYAN, 'left', 800);
  text(ctx, `${ui.season.credits} CR`, RIGHT_X + RIGHT_W - 18, 684, 11, GOLD, 'right', 800);
  if (ui.help) drawHelp(ctx, view);
}

function drawHelp(ctx, view) {
  panel(ctx, view.width / 2 - 340, 92, 680, 536, 'rgba(7,14,22,0.97)');
  text(ctx, 'HOW TO PLAY', view.width / 2, 138, 26, GOLD, 'center', 900);
  [['W / ↑', 'Accelerate'], ['S / ↓', 'Brake · reverse'], ['A D / ← →', 'Steer'], ['SPACE', 'Handbrake — slide the rear, build the chain'], ['SHIFT', 'Spend boost (chain, pads, surge gates refill it)'], ['MOUSE hold', 'Steer toward the pointer'], ['C / G / P', 'Mode · garage · paint (menu)'], ['P / ESC', 'Pause'], ['R', 'Restart race']].forEach(([k, v], i) => {
    text(ctx, k, view.width / 2 - 310, 176 + i * 27, 14.5, GOLD, 'left', 800);
    text(ctx, v, view.width / 2 - 150, 176 + i * 27, 14.5, INK, 'left', 600);
  });
  text(ctx, 'WINNING THE LOCK', view.width / 2, 448, 17, GOLD, 'center');
  ['Clean drifts, apex kisses and slipstreams build the chain to x8 — crashes reset it.', 'Ride a slipstream for 2.2s and overboost fires you past.', 'Damage bleeds speed and grip — pit to repair it with fresh tyres.', 'The lock gate cycles green → amber → red. Green opens the shortcut.', `Championship points: ${POINTS.join('-')} across 12 drivers.`].forEach((t, i) => text(ctx, t, view.width / 2, 476 + i * 24, 13.5, INK, 'center', 600));
  text(ctx, 'Press H or click HOW TO PLAY to close', view.width / 2, 612, 13, DIM, 'center', 600);
}

function drawCountdown(ctx, race, view) {
  const stage = race.countdownStage, cx = view.width / 2, cy = 150;
  panel(ctx, cx - 150, cy - 52, 300, 104);
  for (let i = 0; i < 3; i++) {
    ctx.save(); ctx.fillStyle = stage === -1 ? GREEN : stage >= 0 && i < 3 - Math.max(0, stage) ? RED : 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(cx - 56 + i * 56, cy - 12, 19, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  text(ctx, stage > 0 ? String(stage) : stage === 0 ? 'READY…' : 'GO!', cx, cy + 38, 26, stage === -1 ? GREEN : INK, 'center', 900);
}

function drawTelemetry(ctx, race, view) {
  const car = race.player, x = view.width - 268, y = view.height - 212;
  panel(ctx, x, y, 244, 188);
  text(ctx, 'TELEMETRY', x + 14, y + 22, 11, GOLD, 'left', 900);
  text(ctx, car.overboostT > 0 ? 'OVERBOOST' : car.boosting ? 'BOOST' : '', x + 230, y + 22, 11, CYAN, 'right', 900);
  text(ctx, car.gear === 0 ? 'R' : String(car.gear), x + 26, y + 76, 52, INK, 'center', 900);
  text(ctx, 'GEAR', x + 26, y + 94, 10, DIM, 'center', 800);
  text(ctx, String(speedKmh(car.speed)), x + 140, y + 70, 44, INK, 'center', 900);
  text(ctx, 'km/h', x + 140, y + 90, 12, DIM, 'center', 700);
  text(ctx, `${Math.round(car.topSpeedSeen * 0.56)}`, x + 226, y + 62, 17, GOLD, 'right', 900);
  text(ctx, 'TOP', x + 226, y + 78, 9.5, DIM, 'right', 800);
  text(ctx, 'RPM', x + 14, y + 112, 10, DIM, 'left', 800); bar(ctx, x + 52, y + 103, 178, 10, car.rpm, car.rpm > 0.88 ? RED : ORANGE);
  text(ctx, 'THR', x + 14, y + 130, 10, DIM, 'left', 800); bar(ctx, x + 52, y + 121, 80, 9, car.throttleVis, GREEN);
  text(ctx, 'BRK', x + 140, y + 130, 10, DIM, 'left', 800); bar(ctx, x + 172, y + 121, 58, 9, car.brakeVis, RED);
  text(ctx, 'G', x + 14, y + 148, 10, DIM, 'left', 800); bar(ctx, x + 52, y + 139, 80, 9, Math.min(1, car.gLat / 2), CYAN);
  text(ctx, `${car.gLat.toFixed(1)}g`, x + 140, y + 148, 10.5, INK, 'left', 800);
  text(ctx, `${Math.round(car.tyreTemp)}°C`, x + 230, y + 148, 10.5, car.tyreTemp > 110 ? RED : INK, 'right', 800);
  text(ctx, 'BST', x + 14, y + 166, 10, DIM, 'left', 800); bar(ctx, x + 52, y + 157, 178, 9, car.boostCharge / 100, car.boosting ? CYAN : GREEN);
  text(ctx, 'TYR', x + 14, y + 182, 10, DIM, 'left', 800); bar(ctx, x + 52, y + 173, 82, 9, 1 - car.tyreWear / 100, car.tyreWear > 64 ? RED : car.tyreWear > 40 ? ORANGE : GREEN);
  text(ctx, 'DMG', x + 142, y + 182, 10, DIM, 'left', 800); bar(ctx, x + 174, y + 173, 56, 9, car.damage / 100, car.damage > 55 ? RED : car.damage > 30 ? ORANGE : GREEN);
}

function drawStandings(ctx, race, view) {
  const x = view.width - 268, y = 24;
  panel(ctx, x, y, 244, 42 + race.standings.length * 20 + 8);
  text(ctx, race.mode === 'championship' ? `ROUND ${race.round + 1}/6` : race.mode === 'timetrial' ? 'TIME TRIAL' : 'STANDINGS', x + 14, y + 25, 12.5, GOLD);
  text(ctx, race.trackDef.name, x + 230, y + 25, 10, DIM, 'right', 700);
  race.standings.forEach((s, i) => {
    const ry = y + 36 + i * 20, c = s.car;
    if (c.isPlayer) rowHi(ctx, x + 7, ry - 3, 230);
    text(ctx, `P${s.position}`, x + 14, ry + 11, 11.5, c.isPlayer ? GOLD : INK, 'left', 900);
    ctx.save(); ctx.fillStyle = c.paint.body;
    ctx.beginPath(); ctx.roundRect(x + 44, ry + 2, 15, 9, 3); ctx.fill(); ctx.restore();
    text(ctx, c.name, x + 64, ry + 11, 10.5, INK, 'left', 700);
    text(ctx, c.finished ? formatTime(c.finishTime) : i === 0 ? 'LEADER' : formatGap(s.gap), x + 230, ry + 11, 10, DIM, 'right', 700);
    if (c.inPit) text(ctx, 'PIT', x + 196, ry + 11, 9, GOLD, 'right', 900);
    else if (c.damage > 55) text(ctx, 'DMG', x + 168, ry + 11, 9, RED, 'right', 900);
  });
}

function drawMinimap(ctx, race, view) {
  const x = 24, y = view.height - 208;
  panel(ctx, x, y, 238, 184);
  text(ctx, 'CIRCUIT', x + 16, y + 24, 12, GOLD);
  const gate = gateStateAt(race.track, race.time);
  text(ctx, `${gate.state === 'open' ? 'LOCK OPEN' : gate.state === 'closing' ? 'LOCK CLOSING' : 'LOCK SHUT'} ${Math.ceil(gate.left)}s`, x + 222, y + 24, 11, gate.state === 'open' ? GREEN : gate.state === 'closing' ? ORANGE : RED, 'right', 800);
  drawTrackShape(ctx, race.track, x + 10, y + 30, 218, 124, race.cars);
  text(ctx, '— shortcut · PIT', x + 16, y + 174, 10.5, CYAN, 'left', 600);
  const corner = race.track.corners.reduce((best, c) => {
    const d = Math.abs(c.frac - ((race.player.progress / race.track.count) % 1));
    return !best || d < best.d ? { c, d } : best;
  }, null);
  if (corner) text(ctx, corner.c.name.toUpperCase(), x + 222, y + 174, 9.5, DIM, 'right', 700);
}

export function drawHud(ctx, race, view, ui) {
  const car = race.player;
  panel(ctx, 24, 24, 280, 196);
  text(ctx, `P${race.playerPosition}`, 40, 72, 44, GOLD, 'left', 900);
  text(ctx, `/ ${race.cars.length}`, 122, 72, 19, DIM, 'left', 800);
  text(ctx, race.mode === 'championship' ? `CHAMP R${race.round + 1}` : race.mode === 'timetrial' ? 'TIME TRIAL' : 'SPRINT', 288, 48, 11, CYAN, 'right', 800);
  text(ctx, `LAP ${Math.min(RACE_LAPS, Math.max(1, car.lap))}/${RACE_LAPS}`, 40, 100, 19, INK, 'left', 900);
  text(ctx, `TIME ${formatTime(race.time)}`, 40, 124, 12.5, DIM, 'left', 700);
  text(ctx, `LAP ${formatTime(race.state === 'countdown' ? 0 : race.time - car.lapStart)}`, 166, 100, 12.5, DIM, 'left', 700);
  text(ctx, `BEST ${car.bestLap ? formatTime(car.bestLap) : '--:--.---'}`, 166, 124, 12.5, DIM, 'left', 700);
  for (let i = 0; i < 3; i++) {
    const sx = 40 + i * 84, active = car.sectorIdx === i && race.state === 'racing';
    ctx.save(); ctx.fillStyle = active ? 'rgba(255,217,77,0.18)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.roundRect(sx, 134, 78, 36, 7); ctx.fill(); ctx.restore();
    text(ctx, `S${i + 1}`, sx + 8, 149, 11, [GOLD, CYAN, '#ff7ab0'][i], 'left', 900);
    text(ctx, car.sectors[i] ? car.sectors[i].toFixed(2) : active ? (race.time - car.sectorStart).toFixed(1) : '--.--', sx + 70, 149, 11.5, INK, 'right', 800);
    text(ctx, car.bestSectors[i] ? `B ${car.bestSectors[i].toFixed(2)}` : 'B --.--', sx + 70, 163, 9.5, DIM, 'right', 600);
  }
  text(ctx, 'DRIFT CHAIN', 40, 192, 12, car.chain > 1 ? GOLD : DIM, 'left', 900);
  text(ctx, `x${car.chain}`, 150, 194, 20, car.chain > 1 ? GOLD : DIM, 'left', 900);
  bar(ctx, 186, 182, 58, 10, car.chain > 1 ? car.chainTimer / 3.4 : 0, GOLD);
  text(ctx, `${Math.floor(car.driftScore)} PTS`, 300, 192, 11, DIM, 'right', 800);
  let infoY = 230;
  if (race.ghost) {
    panel(ctx, 24, infoY, 280, 34);
    text(ctx, 'GHOST', 40, infoY + 22, 11.5, CYAN, 'left', 900);
    text(ctx, race.ghostPos ? formatDelta(race.ghostDelta) : '—', 288, infoY + 23, 15, race.ghostDelta <= 0 ? GREEN : RED, 'right', 900);
    text(ctx, race.ghostDelta <= 0 ? 'AHEAD' : 'BEHIND', 222, infoY + 22, 10, DIM, 'right', 700);
    infoY += 42;
  }
  if (car.overboostT > 0) {
    panel(ctx, 24, infoY, 280, 34, 'rgba(64,32,8,0.92)');
    text(ctx, 'OVERBOOST!', 40, infoY + 22, 13, ORANGE, 'left', 900);
    bar(ctx, 170, infoY + 12, 118, 10, car.overboostT / 1.7, ORANGE);
    infoY += 42;
  } else if (car.slipping) {
    panel(ctx, 24, infoY, 280, 34, 'rgba(16,44,64,0.88)');
    text(ctx, 'SLIPSTREAM', 40, infoY + 22, 12, CYAN, 'left', 900);
    text(ctx, `${car.slipTime.toFixed(1)}s`, 288, infoY + 22, 12, INK, 'right', 800);
    infoY += 42;
  }
  if (car.inPit) {
    panel(ctx, 24, infoY, 280, 44, 'rgba(40,32,8,0.9)');
    text(ctx, car.pitServiceT > 0 ? 'PIT SERVICE — TYRES + REPAIR…' : 'PIT LANE — SLOW TO STOP', 40, infoY + 19, 11.5, GOLD, 'left', 900);
    bar(ctx, 40, infoY + 26, 248, 9, car.pitServiceT / 2.2, GOLD);
  } else if (car.damage > 55 && !car.finished) {
    panel(ctx, 24, infoY, 280, 34, 'rgba(48,16,12,0.88)');
    text(ctx, `⚠ DAMAGE ${Math.round(car.damage)}% — PIT TO REPAIR`, 40, infoY + 22, 11.5, ORANGE, 'left', 800);
  } else if (car.tyreWear > 64 && !car.finished) {
    panel(ctx, 24, infoY, 280, 34, 'rgba(48,16,12,0.88)');
    text(ctx, '⚠ TYRES WORN — PIT FOR FRESH RUBBER', 40, infoY + 22, 11.5, ORANGE, 'left', 800);
  }
  drawStandings(ctx, race, view); drawTelemetry(ctx, race, view); drawMinimap(ctx, race, view);
  if (race.state === 'countdown') drawCountdown(ctx, race, view);
  const fresh = [...race.events].reverse().find((e) => race.time - e.t < 2.6 && e.type !== 'count');
  if (fresh && race.state !== 'countdown' && race.state !== 'debrief') {
    ctx.save(); ctx.font = '900 27px system-ui, sans-serif';
    const w = ctx.measureText(fresh.text).width + 48;
    panel(ctx, view.width / 2 - w / 2, 92, w, 50, 'rgba(10,18,28,0.87)');
    text(ctx, fresh.text, view.width / 2, 126, 23, fresh.type === 'chain' ? CYAN : fresh.type === 'lap' || fresh.type === 'sector' ? GOLD : fresh.type === 'pit' ? ORANGE : INK, 'center', 900);
    ctx.restore();
  }
  if (car.drifting) {
    ctx.save(); ctx.fillStyle = 'rgba(6,12,20,0.66)';
    ctx.beginPath(); ctx.roundRect(view.width / 2 - 150, view.height - 240, 300, 32, 9); ctx.fill(); ctx.restore();
    text(ctx, `DRIFTING · CHAIN x${car.chain}`, view.width / 2, view.height - 217, 19, GOLD, 'center', 900);
  }
  if (car.wrongWay > 0.4) text(ctx, '⚠ WRONG WAY', view.width / 2, 190, 30, RED, 'center', 900);
  if (race.state === 'finished') {
    text(ctx, 'FINISH!', view.width / 2, 200, 54, GOLD, 'center', 900);
    text(ctx, `P${race.playerPosition} · ${formatTime(car.finishTime)}`, view.width / 2, 232, 20, INK, 'center', 800);
  }
  text(ctx, 'W drive · SPACE drift · SHIFT boost · P pause · R restart', view.width / 2, view.height - 14, 12, 'rgba(220,236,246,0.55)', 'center', 600);
  if (ui.paused) {
    ctx.save(); ctx.fillStyle = 'rgba(5,10,16,0.62)'; ctx.fillRect(0, 0, view.width, view.height);
    panel(ctx, view.width / 2 - 240, 210, 480, 300, 'rgba(7,14,22,0.95)');
    text(ctx, 'PAUSED', view.width / 2, 272, 34, GOLD, 'center', 900);
    [['P / ESC', 'Resume'], ['R', 'Restart race'], ['Q', 'Quit to menu'], ['SPACE', 'Handbrake drift'], ['SHIFT', 'Boost'], ['M', 'Mute']].forEach(([k, v], i) => {
      text(ctx, k, view.width / 2 - 180, 312 + i * 28, 15, GOLD, 'left', 800);
      text(ctx, v, view.width / 2 - 40, 312 + i * 28, 15, INK, 'left', 600);
    });
    ctx.restore();
  }
}

// ---- Debrief ----------------------------------------------------------------
export function drawDebrief(ctx, race, view) {
  ctx.save(); ctx.fillStyle = 'rgba(5,10,16,0.9)'; ctx.fillRect(0, 0, view.width, view.height);
  const x = 44, y = 36, w = view.width - 88, h = view.height - 72;
  panel(ctx, x, y, w, h, 'rgba(7,14,22,0.97)');
  const champ = race.mode === 'championship', champDone = champ && race.round >= 5;
  text(ctx, champDone ? 'CHAMPIONSHIP COMPLETE' : race.mode === 'timetrial' ? 'TIME TRIAL COMPLETE' : 'RACE COMPLETE', view.width / 2, y + 44, 28, GOLD, 'center', 900);
  text(ctx, champ ? `${race.trackDef.name} · ROUND ${race.round + 1} OF 6 · ${race.player.spec.name}` : `${race.trackDef.name} · ${race.player.spec.name}`, view.width / 2, y + 68, 14, DIM, 'center', 700);
  text(ctx, race.mode === 'timetrial' ? `BEST LAP ${formatTime(race.player.bestLap)}` : `P${race.playerPosition} — ${race.medal} MEDAL · +${race.pointsAwarded.YOU || 0} PTS · +${race.creditsEarned} CR`, view.width / 2, y + 100, 24, race.medal === 'GOLD' ? GOLD : race.medal === 'SILVER' ? '#dfe7ee' : '#e09a5a', 'center', 900);
  const lx = x + 28, lw = 560;
  text(ctx, 'RACE RESULTS', lx, y + 132, 13, GOLD);
  text(ctx, 'TIME', lx + 330, y + 132, 10.5, DIM, 'right', 700);
  text(ctx, 'BEST LAP', lx + 420, y + 132, 10.5, DIM, 'right', 700);
  if (race.mode !== 'timetrial') text(ctx, 'PTS', lx + lw - 12, y + 132, 10.5, DIM, 'right', 700);
  race.standings.forEach((s, i) => {
    const ry = y + 142 + i * 21, c = s.car;
    if (c.isPlayer) rowHi(ctx, lx - 8, ry - 4, lw);
    text(ctx, `P${s.position}`, lx + 4, ry + 11, 13, c.isPlayer ? GOLD : INK, 'left', 900);
    ctx.save(); ctx.fillStyle = c.paint.body;
    ctx.beginPath(); ctx.roundRect(lx + 44, ry + 2, 19, 11, 3); ctx.fill(); ctx.restore();
    text(ctx, c.name, lx + 72, ry + 11, 12, INK, 'left', 700);
    text(ctx, c.finished ? formatTime(c.finishTime) : `+${(c.projectedTime - race.standings[0].car.projectedTime).toFixed(2)}s`, lx + 330, ry + 11, 12, DIM, 'right', 700);
    text(ctx, c.bestLap ? formatTime(c.bestLap) : '--', lx + 420, ry + 11, 11, DIM, 'right', 700);
    if (race.mode !== 'timetrial') text(ctx, `+${race.pointsAwarded[c.name] || 0}`, lx + lw - 12, ry + 11, 12, c.isPlayer ? GOLD : DIM, 'right', 800);
  });
  const rx = x + 628, rw = w - 628 - 28;
  if (champ) {
    text(ctx, champDone ? 'FINAL STANDINGS' : 'CHAMPIONSHIP STANDINGS', rx, y + 132, 13, GOLD);
    const table = seasonStandings(race.season);
    table.slice(0, 12).forEach((row, i) => {
      const ry = y + 142 + i * 21;
      if (row.isPlayer) rowHi(ctx, rx - 8, ry - 4, rw + 8);
      text(ctx, `${i + 1}`, rx + 4, ry + 11, 12.5, row.isPlayer ? GOLD : DIM, 'left', 900);
      text(ctx, row.name, rx + 34, ry + 11, 12, row.isPlayer ? GOLD : INK, 'left', 700);
      text(ctx, `${row.wins}W`, rx + rw - 86, ry + 11, 11, DIM, 'right', 700);
      text(ctx, `${row.points} PTS`, rx + rw - 4, ry + 11, 12, INK, 'right', 800);
    });
    if (champDone && table[0]) text(ctx, table[0].isPlayer ? '🏆 YOU ARE THE LOCKSTEP CHAMPION' : `🏆 CHAMPION: ${table[0].name}`, rx + rw / 2, y + 142 + 12 * 21 + 14, 14, GOLD, 'center', 900);
  } else {
    text(ctx, 'SECTOR BESTS', rx, y + 132, 13, GOLD);
    const p = race.player;
    for (let i = 0; i < 3; i++) {
      const ry = y + 158 + i * 28;
      text(ctx, `S${i + 1}`, rx + 4, ry, 14, [GOLD, CYAN, '#ff7ab0'][i], 'left', 900);
      text(ctx, p.bestSectors[i] ? `${p.bestSectors[i].toFixed(2)}s` : '--.--', rx + 120, ry, 14, INK, 'right', 800);
      text(ctx, p.sectors[i] ? `LAST ${p.sectors[i].toFixed(2)}s` : '', rx + rw - 4, ry, 12, DIM, 'right', 700);
    }
    text(ctx, `GHOST LAP ${race.ghost ? formatTime(race.ghost.lapTime) : '--:--.---'}`, rx + 4, y + 250, 13, CYAN, 'left', 800);
    text(ctx, `PAR ${race.trackDef.parLap}s · ${race.trackDef.corners.join(' · ')}`, rx + 4, y + 274, 10.5, DIM, 'left', 600);
  }
  const car = race.player;
  const bestSector = Math.min(...car.bestSectors.filter((s) => s > 0));
  const sy = y + 408;
  text(ctx, 'TELEMETRY', x + 28, sy - 6, 12.5, GOLD);
  [['YOUR TIME', formatTime(car.finishTime)], ['TOP SPEED', `${speedKmh(car.topSpeedSeen)} km/h`], ['MAX CHAIN', `x${car.maxChain}`], ['DAMAGE TAKEN', `${Math.round(car.damageTaken)}%`], ['BEST SECTOR', Number.isFinite(bestSector) ? `${bestSector.toFixed(2)}s` : '--'], ['APEX / OVERBOOST', `${car.apexKisses} / ${car.overboosts}`]].forEach(([label, value], i) => {
    const sx = x + 28 + i * 190;
    panel(ctx, sx, sy, 178, 52, 'rgba(16,30,46,0.9)');
    text(ctx, label, sx + 89, sy + 19, 10, DIM, 'center', 800);
    text(ctx, value, sx + 89, sy + 41, 17.5, INK, 'center', 900);
  });
  const my = sy + 64;
  text(ctx, 'MEDALS', x + 28, my + 4, 12.5, GOLD);
  text(ctx, `${race.season ? Object.keys(race.season.medals).length : race.medalsEarned.filter((m) => m.done).length}/16 IN THE CABINET`, x + w - 28, my + 4, 11, DIM, 'right', 700);
  race.medalsEarned.forEach((m, i) => {
    const mx = x + 28 + (i % 8) * 142, myy = my + 12 + Math.floor(i / 8) * 25;
    ctx.save(); ctx.fillStyle = m.done ? 'rgba(255,217,77,0.16)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.roundRect(mx, myy, 134, 20, 6); ctx.fill(); ctx.restore();
    text(ctx, m.done ? '★' : '☆', mx + 7, myy + 14.5, 11, m.done ? GOLD : DIM, 'left', 900);
    text(ctx, m.name, mx + 22, myy + 14.5, 8.6, m.done ? INK : DIM, 'left', 700);
  });
  const cy = my + 64;
  text(ctx, 'CONTRACTS', x + 28, cy + 4, 12.5, GOLD);
  race.contractDone.forEach((c, i) => {
    const cxp = x + 28 + i * 380;
    text(ctx, c.done ? '✓' : '✗', cxp, cy + 25, 13, c.done ? GREEN : DIM, 'left', 900);
    text(ctx, `${c.contract.name} — ${c.contract.desc}`, cxp + 20, cy + 25, 11, c.done ? INK : DIM, 'left', 700);
    text(ctx, c.done ? `+${c.contract.reward} CR` : 'MISSED', cxp + 360, cy + 25, 11, c.done ? GREEN : DIM, 'right', 800);
  });
  text(ctx, `GARAGE: ${UPGRADES.map((u) => `${u.icon} T${race.season ? race.season.upgrades[u.id] || 0 : 0}`).join('  ·  ')}`, x + 28, cy + 46, 11.5, CYAN, 'left', 800);
  text(ctx, champ && !champDone ? 'ENTER — GARAGE & NEXT ROUND        R — RACE AGAIN        ESC — MENU' : 'ENTER — MENU        R — RACE AGAIN        G — GARAGE', view.width / 2, y + h - 12, 14.5, GOLD, 'center', 800);
  ctx.restore();
}

// ---- Garage -----------------------------------------------------------------
const UP_X = [44, 448, 852], UP_Y = [206, 404], UP_W = 384, UP_H = 188;

export function upgradeRegions(view) {
  const regions = [];
  UPGRADES.forEach((line, li) => {
    const x = UP_X[li % 3], y = UP_Y[Math.floor(li / 3)];
    line.tiers.forEach((tier, ti) => regions.push({ id: `upg-${line.id}-${ti}`, x: x + 10, y: y + 44 + ti * 46, w: UP_W - 20, h: 42 }));
  });
  for (let i = 0; i < 10; i++) regions.push({ id: `paint${i}`, x: 560 + i * 40, y: 128, w: 34, h: 30 });
  regions.push({ id: 'upg-done', x: view.width / 2 - 220, y: 604, w: 440, h: 50 });
  return regions;
}

export function drawUpgrade(ctx, race, view, ui) {
  ctx.save(); ctx.fillStyle = 'rgba(5,10,16,0.72)'; ctx.fillRect(0, 0, view.width, view.height);
  panel(ctx, 24, 24, view.width - 48, view.height - 48, 'rgba(7,14,22,0.97)');
  const champ = race && race.mode === 'championship';
  text(ctx, 'GARAGE — 18 UPGRADES', 44, 72, 28, GOLD, 'left', 900);
  text(ctx, champ ? `Round ${race.round + 1} done · ${ui.season.credits} credits · next: round ${race.round + 2} of 6` : `${ui.season.credits} credits · upgrades apply to every race`, 44, 96, 14, DIM, 'left', 700);
  const paint = PAINTS[ui.season.paint || 0];
  drawCarHero(ctx, { spec: CARS[ui.carIndex], paint, number: 12, damage: 0 }, 330, 168, 200);
  text(ctx, `${CARS[ui.carIndex].name} · ${paint.name}`, 330, 186, 13, INK, 'center', 900);
  text(ctx, 'PAINT (P)', 560, 120, 12, GOLD, 'left', 900);
  paintSwatches(ctx, 560, 128, ui.season.paint || 0);
  text(ctx, 'Rivals develop between championship rounds — keep pace.', 560, 178, 12, DIM, 'left', 600);
  UPGRADES.forEach((line, li) => {
    const x = UP_X[li % 3], y = UP_Y[Math.floor(li / 3)], owned = ui.season.upgrades[line.id] || 0;
    panel(ctx, x, y, UP_W, UP_H, 'rgba(12,22,34,0.92)');
    text(ctx, line.name, x + 14, y + 26, 15, GOLD, 'left', 900);
    text(ctx, `TIER ${owned}/3`, x + UP_W - 14, y + 26, 12, DIM, 'right', 800);
    line.tiers.forEach((tier, ti) => {
      const ty = y + 44 + ti * 46, isOwned = owned > ti, isNext = owned === ti;
      const focused = ui.upgradeFocus && ui.upgradeFocus.line === li && ui.upgradeFocus.tier === ti;
      ctx.save();
      ctx.fillStyle = isOwned ? 'rgba(18,48,36,0.9)' : isNext ? 'rgba(20,44,64,0.9)' : 'rgba(255,255,255,0.04)';
      ctx.beginPath(); ctx.roundRect(x + 10, ty, UP_W - 20, 42, 8); ctx.fill();
      if (focused || isNext) { ctx.strokeStyle = focused ? CYAN : GOLD; ctx.lineWidth = focused ? 2.6 : 1.6; ctx.stroke(); }
      ctx.restore();
      text(ctx, `T${ti + 1} ${tier.name}`, x + 20, ty + 18, 12.5, INK, 'left', 900);
      text(ctx, tier.desc, x + 20, ty + 34, 10.5, DIM, 'left', 600);
      const afford = ui.season.credits >= tier.cost;
      text(ctx, isOwned ? '✓ FITTED' : isNext && afford ? `${tier.cost} CR — BUY` : `${tier.cost} CR`, x + UP_W - 20, ty + 25, 12, isOwned ? GREEN : isNext ? (afford ? GOLD : RED) : DIM, 'right', 900);
    });
  });
  ctx.save(); ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.roundRect(view.width / 2 - 220, 604, 440, 50, 12); ctx.fill(); ctx.restore();
  text(ctx, champ ? `▶  RACE ROUND ${race.round + 2}` : '▶  BACK TO MENU', view.width / 2, 637, 19, '#14181f', 'center', 900);
  text(ctx, '↑↓←→ choose · ENTER buy · P paint · ESC done', view.width / 2, 672, 12, DIM, 'center', 600);
  ctx.restore();
}

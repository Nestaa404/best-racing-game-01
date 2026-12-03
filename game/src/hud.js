// Screens and instruments for LOCKSTEP GP: the title menu (modes, six circuits,
// garage, contracts, championship table), the race HUD (position, sector splits,
// tyre wear, ghost delta, slipstream, standings tower, minimap, speedometer), the
// countdown lights, event banners, the finish debrief with points, medals and
// contracts, and the between-races upgrade garage.
import { CARS, MEDALS, MODES, POINTS, RACE_LAPS, UPGRADES, formatDelta, formatGap, formatTime, speedKmh } from './config.js';
import { drawCarBody, drawTrackShape } from './render.js';
import { gateStateAt } from './tracks.js';
import { seasonStandings } from './race.js';

const INK = '#eef6fb';
const DIM = 'rgba(220,236,246,0.72)';
const GOLD = '#ffd94d';
const GREEN = '#3dff8a';
const RED = '#ff4d4d';
const CYAN = '#40e0ff';

function panel(ctx, x, y, w, h, fill = 'rgba(10,18,28,0.78)') {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 800) {
  ctx.save();
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(str, x + 1.5, y + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function chip(ctx, str, x, y, accent) {
  ctx.save();
  ctx.font = '800 11.5px system-ui, sans-serif';
  const w = ctx.measureText(str).width + 18;
  ctx.fillStyle = 'rgba(10,18,28,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 23, 11);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(str, x + w / 2, y + 16);
  ctx.restore();
  return w;
}

function bar(ctx, x, y, w, h, frac, color) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, Math.min(1, frac)) * w, h, h / 2);
  ctx.fill();
  ctx.restore();
}

// ---- Menu layout (1280x720) -------------------------------------------------
const TRACK_X = 44;
const TRACK_Y = 296;
const TRACK_W = 246;
const TRACK_H = 94;
const CAR_Y = 516;
const MODE_Y = 216;
const RIGHT_X = 828;
const RIGHT_W = 408;

export function menuRegions(view) {
  const regions = [];
  for (let i = 0; i < 6; i++) {
    regions.push({ id: `track${i}`, x: TRACK_X + (i % 3) * (TRACK_W + 8), y: TRACK_Y + Math.floor(i / 3) * (TRACK_H + 8), w: TRACK_W, h: TRACK_H });
  }
  for (let i = 0; i < 3; i++) regions.push({ id: `car${i}`, x: TRACK_X + i * (TRACK_W + 8), y: CAR_Y, w: TRACK_W, h: 84 });
  for (let i = 0; i < 3; i++) regions.push({ id: `mode${i}`, x: TRACK_X + i * (TRACK_W + 8), y: MODE_Y, w: TRACK_W, h: 56 });
  regions.push({ id: 'start', x: TRACK_X, y: 616, w: 300, h: 50 });
  regions.push({ id: 'garage', x: 356, y: 616, w: 170, h: 50 });
  regions.push({ id: 'help', x: 536, y: 616, w: 150, h: 50 });
  void view;
  return regions;
}

export function drawMenu(ctx, race, view, ui) {
  const grad = ctx.createLinearGradient(0, 0, view.width, 0);
  grad.addColorStop(0, 'rgba(7,14,22,0.95)');
  grad.addColorStop(0.62, 'rgba(7,14,22,0.88)');
  grad.addColorStop(0.8, 'rgba(7,14,22,0.35)');
  grad.addColorStop(1, 'rgba(7,14,22,0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.width, view.height);

  text(ctx, 'LOCKSTEP GP', 44, 78, 56, INK, 'left', 900);
  text(ctx, 'CANAL-LOCK CHAMPIONSHIP RACING', 46, 106, 18, GOLD, 'left', 800);
  text(ctx, 'Six circuits. Ten cars. One lock gate that decides the race.', 46, 130, 14.5, DIM, 'left', 600);

  const chips = ['6 CIRCUITS', '36 NAMED CORNERS', '10-CAR FIELD', '6-ROUND CHAMPIONSHIP', '9 UPGRADES', '14 MEDALS', '6 CONTRACTS', 'GHOST REPLAY', 'SECTOR SPLITS', 'TYRE WEAR + PIT STOPS', 'SLIPSTREAM', 'LOCK-GATE SHORTCUT', '6 WEATHERS'];
  let cx = 44;
  let cy = 142;
  for (const c of chips) {
    const w = chip(ctx, c, cx, cy, 'rgba(127,212,255,0.7)');
    cx += w + 7;
    if (cx > 770) { cx = 44; cy += 29; }
  }

  // Mode selector.
  text(ctx, 'GAME MODE', 44, MODE_Y - 8, 13.5, GOLD);
  MODES.forEach((mode, i) => {
    const x = TRACK_X + i * (TRACK_W + 8);
    const selected = i === ui.modeIndex;
    panel(ctx, x, MODE_Y, TRACK_W, 56, selected ? 'rgba(20,44,64,0.95)' : 'rgba(10,18,28,0.8)');
    if (selected) {
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(x, MODE_Y, TRACK_W, 56, 12);
      ctx.stroke();
      ctx.restore();
    }
    text(ctx, mode.name, x + 14, MODE_Y + 24, 15.5, selected ? GOLD : INK, 'left', 900);
    text(ctx, mode.blurb, x + 14, MODE_Y + 43, 11, DIM, 'left', 600);
  });

  // Six circuits, 3x2.
  text(ctx, 'CHOOSE YOUR CIRCUIT', 44, TRACK_Y - 8, 13.5, GOLD);
  text(ctx, ui.modeIndex === 1 ? 'CHAMPIONSHIP RUNS ALL 6 IN ORDER' : '6 NAMED CORNERS EACH', 798, TRACK_Y - 8, 11, DIM, 'right', 700);
  ui.previewTracks.forEach((track, i) => {
    const x = TRACK_X + (i % 3) * (TRACK_W + 8);
    const y = TRACK_Y + Math.floor(i / 3) * (TRACK_H + 8);
    const selected = i === ui.trackIndex;
    panel(ctx, x, y, TRACK_W, TRACK_H, selected ? 'rgba(20,44,64,0.95)' : 'rgba(10,18,28,0.8)');
    if (selected) {
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(x, y, TRACK_W, TRACK_H, 12);
      ctx.stroke();
      ctx.restore();
    }
    drawTrackShape(ctx, track, x + 8, y + 6, 118, 62, null);
    text(ctx, track.def.name, x + 134, y + 24, 11.5, INK, 'left', 900);
    text(ctx, track.def.weather.toUpperCase(), x + 134, y + 41, 10.5, CYAN, 'left', 800);
    text(ctx, `PAR ${track.def.parLap}s`, x + 134, y + 56, 10.5, GOLD, 'left', 800);
    text(ctx, track.def.corners[0], x + 12, y + 82, 10, DIM, 'left', 600);
    text(ctx, `+5 corners`, x + TRACK_W - 12, y + 82, 10, DIM, 'right', 600);
  });

  // Cars.
  text(ctx, 'CHOOSE YOUR CAR', 44, CAR_Y - 8, 13.5, GOLD);
  CARS.forEach((car, i) => {
    const x = TRACK_X + i * (TRACK_W + 8);
    const selected = i === ui.carIndex;
    panel(ctx, x, CAR_Y, TRACK_W, 84, selected ? 'rgba(20,44,64,0.95)' : 'rgba(10,18,28,0.8)');
    if (selected) {
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(x, CAR_Y, TRACK_W, 84, 12);
      ctx.stroke();
      ctx.restore();
    }
    const ghost = { spec: car, paint: { body: car.body, trim: car.trim, accent: car.accent }, x: x + 48, y: CAR_Y + 30, heading: 0, steerVis: 0, number: i + 1, isPlayer: false, name: '' };
    drawCarBody(ctx, ghost, 0);
    text(ctx, car.name, x + 92, CAR_Y + 26, 16, INK, 'left', 900);
    text(ctx, car.blurb, x + 92, CAR_Y + 42, 10.5, DIM, 'left', 600);
    const stats = [['SPD', car.stats.speed], ['ACC', car.stats.accel], ['GRP', car.stats.grip]];
    stats.forEach(([label, v], r) => {
      const sy = CAR_Y + 52 + r * 11;
      text(ctx, label, x + 92, sy + 3, 9, DIM, 'left', 700);
      for (let sIdx = 0; sIdx < 5; sIdx++) {
        ctx.fillStyle = sIdx < v ? GOLD : 'rgba(255,255,255,0.18)';
        ctx.fillRect(x + 122 + sIdx * 12, sy - 4, 9, 5.5);
      }
    });
  });

  // Buttons.
  ctx.save();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.roundRect(TRACK_X, 616, 300, 50, 12);
  ctx.fill();
  ctx.restore();
  const startLabel = ui.modeIndex === 1 ? '▶  START CHAMPIONSHIP' : ui.modeIndex === 2 ? '▶  START TIME TRIAL' : '▶  START RACE';
  text(ctx, startLabel, TRACK_X + 150, 648, 19, '#14181f', 'center', 900);
  panel(ctx, 356, 616, 170, 50);
  text(ctx, 'GARAGE', 441, 640, 14, INK, 'center', 900);
  text(ctx, `${ui.season.credits} CR`, 441, 657, 11, GOLD, 'center', 800);
  panel(ctx, 536, 616, 150, 50);
  text(ctx, 'HOW TO PLAY', 611, 647, 13.5, INK, 'center');
  text(ctx, 'WASD drive · SPACE drift · SHIFT boost · C mode · ←→ track · ↑↓ car · G garage', 44, 692, 12, DIM, 'left', 600);
  text(ctx, 'ENTER start · M mute · H help', 44, 709, 11.5, DIM, 'left', 600);

  // Right column: live demo, contracts, championship, medals.
  panel(ctx, RIGHT_X, 24, RIGHT_W, 58);
  text(ctx, 'LIVE DEMO', RIGHT_X + 18, 48, 12.5, GOLD);
  text(ctx, `${race.trackDef.name} · ${race.trackDef.weather.toUpperCase()} · 10 CARS`, RIGHT_X + 18, 69, 14, INK);
  text(ctx, 'DEMO', RIGHT_X + RIGHT_W - 18, 48, 10.5, GREEN, 'right', 800);

  panel(ctx, RIGHT_X, 92, RIGHT_W, 128);
  text(ctx, 'ACTIVE CONTRACTS', RIGHT_X + 18, 116, 13, GOLD);
  text(ctx, '3 OF 6 · PAY CREDITS', RIGHT_X + RIGHT_W - 18, 116, 10.5, DIM, 'right', 700);
  race.contracts.forEach((c, i) => {
    const y = 138 + i * 29;
    text(ctx, c.name, RIGHT_X + 18, y, 12.5, INK, 'left', 800);
    text(ctx, c.desc, RIGHT_X + 18, y + 14, 10.5, DIM, 'left', 600);
    text(ctx, `+${c.reward} CR`, RIGHT_X + RIGHT_W - 18, y, 12, GREEN, 'right', 800);
  });

  panel(ctx, RIGHT_X, 230, RIGHT_W, 238);
  text(ctx, 'CHAMPIONSHIP', RIGHT_X + 18, 254, 13, GOLD);
  const roundLabel = ui.season.round > 0 ? `ROUND ${Math.min(6, ui.season.round + 1)} OF 6 NEXT` : '6 ROUNDS · 25 PTS TO WIN';
  text(ctx, roundLabel, RIGHT_X + RIGHT_W - 18, 254, 10.5, DIM, 'right', 700);
  const table = seasonStandings(ui.season);
  if (table.length && ui.season.round > 0) {
    table.slice(0, 10).forEach((row, i) => {
      const y = 276 + i * 19;
      text(ctx, `${i + 1}`, RIGHT_X + 18, y, 11.5, row.isPlayer ? GOLD : DIM, 'left', 900);
      text(ctx, row.name, RIGHT_X + 44, y, 11.5, row.isPlayer ? GOLD : INK, 'left', 700);
      text(ctx, `${row.points} PTS`, RIGHT_X + RIGHT_W - 70, y, 11, DIM, 'right', 700);
      text(ctx, `${row.wins}W`, RIGHT_X + RIGHT_W - 18, y, 11, DIM, 'right', 700);
    });
  } else {
    const rounds = ['KESTREL CUT · CLEAR', 'HERON SLUICE · RAIN', 'OCHRE BASIN · DUST', 'CINDER LOCK · NIGHT', 'MISTRAL FOG · FOG', 'TEMPEST REACH · STORM'];
    rounds.forEach((r, i) => {
      const y = 278 + i * 22;
      text(ctx, `R${i + 1}`, RIGHT_X + 18, y, 12, CYAN, 'left', 900);
      text(ctx, r, RIGHT_X + 52, y, 12, INK, 'left', 700);
      text(ctx, '25 PTS', RIGHT_X + RIGHT_W - 18, y, 11, DIM, 'right', 700);
    });
    text(ctx, 'Points 25-18-15-12-10-8-6-4-2-1 · upgrades between rounds', RIGHT_X + 18, 278 + 6 * 22 + 6, 10.5, DIM, 'left', 600);
  }

  panel(ctx, RIGHT_X, 478, RIGHT_W, 188);
  text(ctx, 'MEDALS & GARAGE', RIGHT_X + 18, 502, 13, GOLD);
  const medalCount = Object.keys(ui.season.medals).length;
  text(ctx, `${medalCount}/14 MEDALS`, RIGHT_X + RIGHT_W - 18, 502, 11.5, GOLD, 'right', 800);
  MEDALS.forEach((m, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = RIGHT_X + 18 + col * 196;
    const y = 524 + row * 19;
    const done = ui.season.medals[m.id];
    text(ctx, done ? '★' : '☆', x, y, 12, done ? GOLD : DIM, 'left', 900);
    text(ctx, m.name, x + 16, y, 10, done ? INK : DIM, 'left', 700);
  });
  const upg = UPGRADES.map((u) => `${u.icon} T${ui.season.upgrades[u.id] || 0}`).join(' · ');
  text(ctx, upg, RIGHT_X + 18, 478 + 172, 11.5, CYAN, 'left', 800);
  text(ctx, `${ui.season.credits} CR · ${ui.season.contractsDone} CONTRACTS`, RIGHT_X + RIGHT_W - 18, 478 + 172, 11, DIM, 'right', 700);

  if (ui.help) drawHelp(ctx, view);
}

function drawHelp(ctx, view) {
  panel(ctx, view.width / 2 - 340, 92, 680, 536, 'rgba(7,14,22,0.97)');
  text(ctx, 'HOW TO PLAY', view.width / 2, 138, 26, GOLD, 'center', 900);
  const lines = [
    ['W / ↑', 'Accelerate'],
    ['S / ↓', 'Brake · reverse'],
    ['A D / ← →', 'Steer'],
    ['SPACE', 'Handbrake — slide the rear, charge boost'],
    ['SHIFT', 'Spend boost (drift, pads, surge gates refill it)'],
    ['MOUSE hold', 'Steer toward the pointer'],
    ['C / G', 'Cycle mode · open garage (menu)'],
    ['P / ESC', 'Pause'],
    ['R', 'Restart race'],
  ];
  lines.forEach(([k, v], i) => {
    const y = 176 + i * 27;
    text(ctx, k, view.width / 2 - 310, y, 14.5, GOLD, 'left', 800);
    text(ctx, v, view.width / 2 - 150, y, 14.5, INK, 'left', 600);
  });
  text(ctx, 'WINNING THE LOCK', view.width / 2, 448, 17, GOLD, 'center');
  const tips = [
    'The lock gate cycles green → amber → red. Green opens the shortcut chord.',
    'Sector splits S1/S2/S3 flash your delta; purple means a new best sector.',
    'Tyres wear as you slide — dive into the PIT lane and slow down for fresh rubber.',
    'Tuck behind a rival for the slipstream, then boost out and pass.',
    'Your best lap returns as a ghost. Championship points: 25-18-15-12-10-8-6-4-2-1.',
  ];
  tips.forEach((t, i) => text(ctx, t, view.width / 2, 476 + i * 24, 13.5, INK, 'center', 600));
  text(ctx, 'Press H or click HOW TO PLAY to close', view.width / 2, 612, 13, DIM, 'center', 600);
}

function drawCountdown(ctx, race, view) {
  const stage = race.countdownStage;
  const cx = view.width / 2;
  const cy = 150;
  panel(ctx, cx - 150, cy - 52, 300, 104);
  for (let i = 0; i < 3; i++) {
    const lit = stage >= 0 && i < 3 - Math.max(0, stage);
    ctx.save();
    ctx.fillStyle = stage === -1 ? GREEN : lit ? RED : 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(cx - 56 + i * 56, cy - 12, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const label = stage > 0 ? String(stage) : stage === 0 ? 'READY…' : 'GO!';
  text(ctx, label, cx, cy + 38, 26, stage === -1 ? GREEN : INK, 'center', 900);
}

function drawSpeedometer(ctx, race, view) {
  const car = race.player;
  const kmh = speedKmh(car.speed);
  const x = view.width - 262;
  const y = view.height - 188;
  panel(ctx, x, y, 238, 164);
  const cx = x + 62;
  const cy = y + 68;
  ctx.save();
  ctx.lineWidth = 9;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.arc(cx, cy, 40, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  const frac = Math.min(1, kmh / 280);
  ctx.strokeStyle = car.boosting ? CYAN : GOLD;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * frac);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (const f of [0, 0.5, 1]) {
    const a = Math.PI * 0.75 + Math.PI * 1.5 * f;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48);
    ctx.lineTo(cx + Math.cos(a) * 54, cy + Math.sin(a) * 54);
    ctx.stroke();
  }
  ctx.restore();
  text(ctx, '0', x + 16, y + 92, 9.5, DIM, 'center', 700);
  text(ctx, '280', x + 108, y + 92, 9.5, DIM, 'center', 700);
  text(ctx, String(kmh), x + 128, y + 64, 46, INK, 'left', 900);
  text(ctx, 'km/h', x + 130, y + 86, 13, DIM, 'left', 700);
  text(ctx, 'BOOST', x + 16, y + 114, 11, DIM, 'left', 800);
  bar(ctx, x + 66, y + 104, 156, 12, car.boostCharge / 100, car.boosting ? CYAN : GREEN);
  // Tyre wear.
  const wear = car.tyreWear;
  const wearColor = wear > 64 ? RED : wear > 40 ? '#ffb03a' : GREEN;
  text(ctx, 'TYRES', x + 16, y + 134, 11, DIM, 'left', 800);
  bar(ctx, x + 66, y + 124, 156, 12, 1 - wear / 100, wearColor);
  text(ctx, `${Math.round(100 - wear)}%`, x + 222, y + 134, 10.5, wearColor, 'right', 800);
  text(ctx, `DRIFT ${Math.floor(car.driftScore)}`, x + 16, y + 154, 11.5, car.drifting ? GOLD : DIM, 'left', 800);
  const surf = car.inPit ? 'PIT LANE' : car.surface.toUpperCase().replace('ROAD', 'ASPHALT');
  text(ctx, surf, x + 222, y + 154, 11.5, car.offroad ? '#ff8a7a' : car.inPit ? GOLD : DIM, 'right', 800);
}

function drawStandings(ctx, race, view) {
  const x = view.width - 262;
  const y = 24;
  const rows = race.standings.length;
  const h = 44 + rows * 21 + 8;
  panel(ctx, x, y, 238, h);
  const title = race.mode === 'championship' ? `ROUND ${race.round + 1}/6` : race.mode === 'timetrial' ? 'TIME TRIAL' : 'STANDINGS';
  text(ctx, title, x + 16, y + 26, 12.5, GOLD);
  text(ctx, race.trackDef.name, x + 222, y + 26, 10.5, DIM, 'right', 700);
  race.standings.forEach((s, i) => {
    const ry = y + 38 + i * 21;
    if (s.car.isPlayer) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,217,77,0.16)';
      ctx.beginPath();
      ctx.roundRect(x + 8, ry - 3, 222, 19, 6);
      ctx.fill();
      ctx.restore();
    }
    text(ctx, `P${s.position}`, x + 16, ry + 11, 12, s.car.isPlayer ? GOLD : INK, 'left', 900);
    ctx.save();
    ctx.fillStyle = s.car.paint.body;
    ctx.beginPath();
    ctx.roundRect(x + 46, ry + 2, 15, 9, 3);
    ctx.fill();
    ctx.restore();
    text(ctx, s.car.name, x + 67, ry + 11, 11, INK, 'left', 700);
    const gapText = s.car.finished ? formatTime(s.car.finishTime) : i === 0 ? 'LEADER' : formatGap(s.gap);
    text(ctx, gapText, x + 222, ry + 11, 10.5, DIM, 'right', 700);
    if (s.car.inPit) text(ctx, 'PIT', x + 190, ry + 11, 9, GOLD, 'right', 900);
  });
}

function drawMinimap(ctx, race, view) {
  const x = 24;
  const y = view.height - 208;
  panel(ctx, x, y, 238, 184);
  text(ctx, 'CIRCUIT', x + 16, y + 24, 12, GOLD);
  const gate = gateStateAt(race.track, race.time);
  const gateLabel = gate.state === 'open' ? 'LOCK OPEN' : gate.state === 'closing' ? 'LOCK CLOSING' : 'LOCK SHUT';
  const gateColor = gate.state === 'open' ? GREEN : gate.state === 'closing' ? '#ffb03a' : RED;
  text(ctx, `${gateLabel} ${Math.ceil(gate.left)}s`, x + 222, y + 24, 11.5, gateColor, 'right', 800);
  drawTrackShape(ctx, race.track, x + 10, y + 30, 218, 124, race.cars);
  text(ctx, '— shortcut · PIT', x + 16, y + 174, 10.5, CYAN, 'left', 600);
  const corner = race.track.corners.reduce((best, c) => {
    const d = Math.abs(c.frac - ((race.player.progress / race.track.count) % 1));
    return !best || d < best.d ? { c, d } : best;
  }, null);
  if (corner) text(ctx, corner.c.name.toUpperCase(), x + 222, y + 174, 10, DIM, 'right', 700);
}

export function drawHud(ctx, race, view, ui) {
  const car = race.player;
  // Lap / position / sector block.
  panel(ctx, 24, 24, 272, 158);
  text(ctx, `P${race.playerPosition}`, 40, 72, 44, GOLD, 'left', 900);
  text(ctx, `/ ${race.cars.length}`, 118, 72, 19, DIM, 'left', 800);
  const modeChip = race.mode === 'championship' ? `CHAMP R${race.round + 1}` : race.mode === 'timetrial' ? 'TIME TRIAL' : 'SPRINT';
  text(ctx, modeChip, 280, 48, 11, CYAN, 'right', 800);
  text(ctx, `LAP ${Math.min(RACE_LAPS, Math.max(1, car.lap))}/${RACE_LAPS}`, 40, 100, 19, INK, 'left', 900);
  const lapNow = race.state === 'countdown' ? 0 : race.time - car.lapStart;
  text(ctx, `TIME ${formatTime(race.time)}`, 40, 124, 12.5, DIM, 'left', 700);
  text(ctx, `LAP ${formatTime(lapNow)}`, 162, 100, 12.5, DIM, 'left', 700);
  text(ctx, `BEST ${car.bestLap ? formatTime(car.bestLap) : '--:--.---'}`, 162, 124, 12.5, DIM, 'left', 700);
  // Sector splits S1 S2 S3.
  const sectorColors = [GOLD, CYAN, '#ff7ab0'];
  for (let i = 0; i < 3; i++) {
    const sx = 40 + i * 82;
    const active = car.sectorIdx === i && race.state === 'racing';
    ctx.save();
    ctx.fillStyle = active ? 'rgba(255,217,77,0.18)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(sx, 134, 76, 36, 7);
    ctx.fill();
    ctx.restore();
    text(ctx, `S${i + 1}`, sx + 8, 149, 11, sectorColors[i], 'left', 900);
    const val = car.sectors[i] ? car.sectors[i].toFixed(2) : active ? (race.time - car.sectorStart).toFixed(1) : '--.--';
    text(ctx, val, sx + 68, 149, 11.5, INK, 'right', 800);
    const best = car.bestSectors[i];
    text(ctx, best ? `B ${best.toFixed(2)}` : 'B --.--', sx + 68, 163, 9.5, DIM, 'right', 600);
  }
  // Ghost delta + slipstream + pit service, stacked under the lap block.
  let infoY = 192;
  if (race.ghost) {
    panel(ctx, 24, infoY, 272, 34);
    text(ctx, 'GHOST', 40, infoY + 22, 11.5, CYAN, 'left', 900);
    const d = race.ghostDelta;
    text(ctx, race.ghostPos ? formatDelta(d) : '—', 280, infoY + 23, 15, d <= 0 ? GREEN : RED, 'right', 900);
    text(ctx, d <= 0 ? 'AHEAD' : 'BEHIND', 214, infoY + 22, 10, DIM, 'right', 700);
    infoY += 42;
  }
  if (car.slipping) {
    panel(ctx, 24, infoY, 272, 34, 'rgba(16,44,64,0.88)');
    text(ctx, 'SLIPSTREAM', 40, infoY + 22, 12, CYAN, 'left', 900);
    text(ctx, `${car.slipTime.toFixed(1)}s`, 280, infoY + 22, 12, INK, 'right', 800);
    infoY += 42;
  }
  if (car.inPit) {
    panel(ctx, 24, infoY, 272, 44, 'rgba(40,32,8,0.9)');
    text(ctx, car.pitServiceT > 0 ? 'PIT SERVICE…' : 'PIT LANE — SLOW TO STOP', 40, infoY + 19, 12, GOLD, 'left', 900);
    bar(ctx, 40, infoY + 26, 240, 9, car.pitServiceT / 2.2, GOLD);
    infoY += 52;
  } else if (car.tyreWear > 64 && !car.finished) {
    panel(ctx, 24, infoY, 272, 34, 'rgba(48,16,12,0.88)');
    text(ctx, '⚠ TYRES WORN — PIT FOR FRESH RUBBER', 40, infoY + 22, 11.5, '#ffb03a', 'left', 800);
    infoY += 42;
  }
  void infoY;

  drawStandings(ctx, race, view);
  drawSpeedometer(ctx, race, view);
  drawMinimap(ctx, race, view);

  if (race.state === 'countdown') drawCountdown(ctx, race, view);

  const fresh = [...race.events].reverse().find((e) => race.time - e.t < 2.6 && e.type !== 'count');
  if (fresh && race.state !== 'countdown' && race.state !== 'debrief') {
    ctx.save();
    ctx.font = '900 27px system-ui, sans-serif';
    const w = ctx.measureText(fresh.text).width + 48;
    panel(ctx, view.width / 2 - w / 2, 92, w, 50, 'rgba(10,18,28,0.87)');
    const color = fresh.type === 'lap' || fresh.type === 'sector' ? GOLD : fresh.type === 'pit' ? '#ffb03a' : INK;
    text(ctx, fresh.text, view.width / 2, 126, 23, color, 'center', 900);
    ctx.restore();
  }
  if (car.drifting) {
    text(ctx, `DRIFTING +${Math.floor(car.driftTime * 90)}`, view.width / 2, view.height - 120, 20, GOLD, 'center', 900);
  }
  if (car.wrongWay > 0.4) {
    text(ctx, '⚠ WRONG WAY', view.width / 2, 190, 30, RED, 'center', 900);
  }
  if (race.state === 'finished') {
    text(ctx, 'FINISH!', view.width / 2, 200, 54, GOLD, 'center', 900);
    text(ctx, `P${race.playerPosition} · ${formatTime(car.finishTime)}`, view.width / 2, 232, 20, INK, 'center', 800);
  }
  text(ctx, 'W drive · SPACE drift · SHIFT boost · P pause · R restart', view.width / 2, view.height - 14, 12, 'rgba(220,236,246,0.55)', 'center', 600);
  if (ui.paused) drawPause(ctx, view);
}

function drawPause(ctx, view) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,16,0.62)';
  ctx.fillRect(0, 0, view.width, view.height);
  panel(ctx, view.width / 2 - 240, 210, 480, 300, 'rgba(7,14,22,0.95)');
  text(ctx, 'PAUSED', view.width / 2, 272, 34, GOLD, 'center', 900);
  const rows = [
    ['P / ESC', 'Resume'],
    ['R', 'Restart race'],
    ['Q', 'Quit to menu'],
    ['SPACE', 'Handbrake drift'],
    ['SHIFT', 'Boost'],
    ['M', 'Mute'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 312 + i * 28;
    text(ctx, k, view.width / 2 - 180, y, 15, GOLD, 'left', 800);
    text(ctx, v, view.width / 2 - 40, y, 15, INK, 'left', 600);
  });
  ctx.restore();
}

// ---- Debrief ----------------------------------------------------------------
export function drawDebrief(ctx, race, view) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,16,0.58)';
  ctx.fillRect(0, 0, view.width, view.height);
  const x = 44;
  const y = 40;
  const w = view.width - 88;
  const h = view.height - 80;
  panel(ctx, x, y, w, h, 'rgba(7,14,22,0.97)');
  const champ = race.mode === 'championship';
  const champDone = champ && race.round >= 5;
  const title = champDone ? 'CHAMPIONSHIP COMPLETE' : race.mode === 'timetrial' ? 'TIME TRIAL COMPLETE' : 'RACE COMPLETE';
  text(ctx, title, view.width / 2, y + 46, 28, GOLD, 'center', 900);
  const sub = champ ? `${race.trackDef.name} · ROUND ${race.round + 1} OF 6 · ${race.player.spec.name}` : `${race.trackDef.name} · ${race.player.spec.name}`;
  text(ctx, sub, view.width / 2, y + 70, 14, DIM, 'center', 700);
  const medalColor = race.medal === 'GOLD' ? GOLD : race.medal === 'SILVER' ? '#dfe7ee' : '#e09a5a';
  const headline = race.mode === 'timetrial'
    ? `BEST LAP ${formatTime(race.player.bestLap)}`
    : `P${race.playerPosition} — ${race.medal} MEDAL · +${race.pointsAwarded.YOU || 0} PTS · +${race.creditsEarned} CR`;
  text(ctx, headline, view.width / 2, y + 104, 24, medalColor, 'center', 900);

  // Left: race results (all ten).
  const lx = x + 28;
  const lw = 560;
  text(ctx, 'RACE RESULTS', lx, y + 136, 13, GOLD);
  race.standings.forEach((s, i) => {
    const ry = y + 148 + i * 24;
    if (s.car.isPlayer) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,217,77,0.15)';
      ctx.beginPath();
      ctx.roundRect(lx - 8, ry - 4, lw, 23, 7);
      ctx.fill();
      ctx.restore();
    }
    text(ctx, `P${s.position}`, lx + 4, ry + 12, 13.5, s.car.isPlayer ? GOLD : INK, 'left', 900);
    ctx.save();
    ctx.fillStyle = s.car.paint.body;
    ctx.beginPath();
    ctx.roundRect(lx + 44, ry + 2, 19, 11, 3);
    ctx.fill();
    ctx.restore();
    text(ctx, s.car.name, lx + 72, ry + 12, 12.5, INK, 'left', 700);
    const timeText = s.car.finished ? formatTime(s.car.finishTime) : `+${(s.car.projectedTime - race.standings[0].car.projectedTime).toFixed(2)}s`;
    text(ctx, timeText, lx + 330, ry + 12, 12.5, DIM, 'right', 700);
    text(ctx, s.car.bestLap ? formatTime(s.car.bestLap) : '--', lx + 420, ry + 12, 11.5, DIM, 'right', 700);
    if (race.mode !== 'timetrial') text(ctx, `+${race.pointsAwarded[s.car.name] || 0}`, lx + lw - 12, ry + 12, 12.5, s.car.isPlayer ? GOLD : DIM, 'right', 800);
  });
  text(ctx, 'TIME', lx + 330, y + 136, 10.5, DIM, 'right', 700);
  text(ctx, 'BEST LAP', lx + 420, y + 136, 10.5, DIM, 'right', 700);
  if (race.mode !== 'timetrial') text(ctx, 'PTS', lx + lw - 12, y + 136, 10.5, DIM, 'right', 700);

  // Right: championship table (or time-trial sector card).
  const rx = x + 628;
  const rw = w - 628 - 28;
  if (champ) {
    text(ctx, champDone ? 'FINAL STANDINGS' : 'CHAMPIONSHIP STANDINGS', rx, y + 136, 13, GOLD);
    const table = seasonStandings(race.season);
    table.slice(0, 10).forEach((row, i) => {
      const ry = y + 148 + i * 24;
      if (row.isPlayer) {
        ctx.save();
        ctx.fillStyle = 'rgba(255,217,77,0.15)';
        ctx.beginPath();
        ctx.roundRect(rx - 8, ry - 4, rw + 8, 23, 7);
        ctx.fill();
        ctx.restore();
      }
      text(ctx, `${i + 1}`, rx + 4, ry + 12, 13, row.isPlayer ? GOLD : DIM, 'left', 900);
      text(ctx, row.name, rx + 34, ry + 12, 12.5, row.isPlayer ? GOLD : INK, 'left', 700);
      text(ctx, `${row.wins}W`, rx + rw - 86, ry + 12, 11.5, DIM, 'right', 700);
      text(ctx, `${row.points} PTS`, rx + rw - 4, ry + 12, 12.5, INK, 'right', 800);
    });
    if (champDone && table[0]) {
      text(ctx, table[0].isPlayer ? '🏆 YOU ARE THE LOCKSTEP CHAMPION' : `🏆 CHAMPION: ${table[0].name}`, rx + rw / 2, y + 148 + 10 * 24 + 16, 14, GOLD, 'center', 900);
    }
  } else {
    text(ctx, 'SECTOR BESTS', rx, y + 136, 13, GOLD);
    const p = race.player;
    for (let i = 0; i < 3; i++) {
      const ry = y + 160 + i * 30;
      text(ctx, `S${i + 1}`, rx + 4, ry, 14, [GOLD, CYAN, '#ff7ab0'][i], 'left', 900);
      text(ctx, p.bestSectors[i] ? `${p.bestSectors[i].toFixed(2)}s` : '--.--', rx + 120, ry, 14, INK, 'right', 800);
      text(ctx, p.sectors[i] ? `LAST ${p.sectors[i].toFixed(2)}s` : '', rx + rw - 4, ry, 12, DIM, 'right', 700);
    }
    text(ctx, `GHOST LAP ${race.ghost ? formatTime(race.ghost.lapTime) : '--:--.---'}`, rx + 4, y + 160 + 3 * 30 + 8, 13, CYAN, 'left', 800);
    text(ctx, `PAR ${race.trackDef.parLap}s · ${race.trackDef.corners.join(' · ')}`, rx + 4, y + 160 + 3 * 30 + 32, 10.5, DIM, 'left', 600);
  }

  // Stats strip.
  const car = race.player;
  const stats = [
    ['YOUR TIME', formatTime(car.finishTime)],
    ['BEST LAP', car.bestLap ? formatTime(car.bestLap) : '--'],
    ['TOP SPEED', `${speedKmh(car.topSpeedSeen)} km/h`],
    ['DRIFT PTS', String(Math.floor(car.driftScore))],
    ['SHORTCUTS', String(car.shortcutUses)],
    ['PIT STOPS', String(car.pitStops)],
  ];
  const sy = y + 420;
  stats.forEach(([label, value], i) => {
    const sx = x + 28 + i * 190;
    panel(ctx, sx, sy, 178, 54, 'rgba(16,30,46,0.9)');
    text(ctx, label, sx + 89, sy + 20, 10.5, DIM, 'center', 800);
    text(ctx, value, sx + 89, sy + 42, 18, INK, 'center', 900);
  });

  // Medals earned this race (14 chips, two rows of seven).
  const my = sy + 68;
  text(ctx, 'MEDALS', x + 28, my + 4, 12.5, GOLD);
  const seasonMedals = race.season ? Object.keys(race.season.medals).length : race.medalsEarned.filter((m) => m.done).length;
  text(ctx, `${seasonMedals}/14 IN THE CABINET`, x + w - 28, my + 4, 11, DIM, 'right', 700);
  race.medalsEarned.forEach((m, i) => {
    const col = i % 7;
    const row = Math.floor(i / 7);
    const mx = x + 28 + col * 162;
    const myy = my + 12 + row * 26;
    ctx.save();
    ctx.fillStyle = m.done ? 'rgba(255,217,77,0.16)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(mx, myy, 154, 21, 6);
    ctx.fill();
    ctx.restore();
    text(ctx, m.done ? '★' : '☆', mx + 8, myy + 15, 11.5, m.done ? GOLD : DIM, 'left', 900);
    text(ctx, m.name, mx + 24, myy + 15, 9.5, m.done ? INK : DIM, 'left', 700);
  });

  // Contracts + upgrades + footer.
  const cy = my + 66;
  text(ctx, 'CONTRACTS', x + 28, cy + 4, 12.5, GOLD);
  race.contractDone.forEach((c, i) => {
    const cxp = x + 28 + i * 380;
    text(ctx, c.done ? '✓' : '✗', cxp, cy + 26, 13, c.done ? GREEN : DIM, 'left', 900);
    text(ctx, `${c.contract.name} — ${c.contract.desc}`, cxp + 20, cy + 26, 11.5, c.done ? INK : DIM, 'left', 700);
    text(ctx, c.done ? `+${c.contract.reward} CR` : 'MISSED', cxp + 360, cy + 26, 11, c.done ? GREEN : DIM, 'right', 800);
  });
  const upgText = UPGRADES.map((u) => {
    const tier = race.season ? race.season.upgrades[u.id] || 0 : 0;
    return `${u.name} ${tier > 0 ? u.tiers[tier - 1].name : 'STOCK'}`;
  }).join('  ·  ');
  text(ctx, `GARAGE: ${upgText}`, x + 28, cy + 48, 11.5, CYAN, 'left', 800);
  const nextLabel = champ && !champDone ? 'ENTER — GARAGE & NEXT ROUND        R — RACE AGAIN        ESC — MENU' : 'ENTER — MENU        R — RACE AGAIN        G — GARAGE';
  text(ctx, nextLabel, view.width / 2, y + h - 14, 14.5, GOLD, 'center', 800);
  ctx.restore();
}

// ---- Upgrade garage ---------------------------------------------------------
export function upgradeRegions(view) {
  const regions = [];
  UPGRADES.forEach((line, li) => {
    line.tiers.forEach((tier, ti) => {
      regions.push({ id: `upg-${line.id}-${ti}`, x: 44 + li * 404, y: 196 + ti * 118, w: 388, h: 104 });
    });
  });
  regions.push({ id: 'upg-done', x: view.width / 2 - 220, y: 572, w: 440, h: 54 });
  return regions;
}

export function drawUpgrade(ctx, race, view, ui) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,16,0.72)';
  ctx.fillRect(0, 0, view.width, view.height);
  panel(ctx, 24, 24, view.width - 48, view.height - 48, 'rgba(7,14,22,0.97)');
  const champ = race && race.mode === 'championship';
  text(ctx, 'GARAGE — UPGRADES', view.width / 2, 78, 30, GOLD, 'center', 900);
  const sub = champ
    ? `Round ${race.round + 1} done · ${ui.season.credits} credits · next: round ${race.round + 2} of 6`
    : `${ui.season.credits} credits · upgrades apply to every race`;
  text(ctx, sub, view.width / 2, 104, 15, DIM, 'center', 700);
  text(ctx, 'Rivals develop between championship rounds — keep pace.', view.width / 2, 126, 12.5, DIM, 'center', 600);

  UPGRADES.forEach((line, li) => {
    const x = 44 + li * 404;
    const owned = ui.season.upgrades[line.id] || 0;
    text(ctx, `${line.name}  ·  TIER ${owned}/3`, x + 194, 168, 16, GOLD, 'center', 900);
    line.tiers.forEach((tier, ti) => {
      const y = 196 + ti * 118;
      const isOwned = owned > ti;
      const isNext = owned === ti;
      const afford = ui.season.credits >= tier.cost;
      const focused = ui.upgradeFocus && ui.upgradeFocus.line === li && ui.upgradeFocus.tier === ti;
      panel(ctx, x, y, 388, 104, isOwned ? 'rgba(18,48,36,0.92)' : isNext ? 'rgba(20,44,64,0.95)' : 'rgba(10,18,28,0.75)');
      if (focused || isNext) {
        ctx.save();
        ctx.strokeStyle = focused ? CYAN : GOLD;
        ctx.lineWidth = focused ? 3 : 2;
        ctx.beginPath();
        ctx.roundRect(x, y, 388, 104, 12);
        ctx.stroke();
        ctx.restore();
      }
      text(ctx, `T${ti + 1}  ${tier.name}`, x + 16, y + 28, 15.5, INK, 'left', 900);
      text(ctx, tier.desc, x + 16, y + 50, 12, DIM, 'left', 600);
      if (isOwned) text(ctx, '✓ INSTALLED', x + 372, y + 28, 13, GREEN, 'right', 900);
      else if (isNext) text(ctx, afford ? `${tier.cost} CR — BUY` : `${tier.cost} CR — NEED MORE`, x + 372, y + 28, 13, afford ? GOLD : RED, 'right', 900);
      else text(ctx, `${tier.cost} CR`, x + 372, y + 28, 13, DIM, 'right', 800);
      text(ctx, isOwned ? 'Fitted to your car now.' : isNext ? 'Click or press ENTER to fit.' : `Fit T${ti} first.`, x + 16, y + 76, 11, DIM, 'left', 600);
      // Tier pips.
      for (let pIdx = 0; pIdx < 3; pIdx++) {
        ctx.fillStyle = pIdx < owned ? GREEN : pIdx === ti && isNext ? GOLD : 'rgba(255,255,255,0.16)';
        ctx.fillRect(x + 16 + pIdx * 22, y + 86, 16, 7);
      }
    });
  });

  ctx.save();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.roundRect(view.width / 2 - 220, 572, 440, 54, 12);
  ctx.fill();
  ctx.restore();
  const doneLabel = champ ? `▶  RACE ROUND ${race.round + 2}` : '▶  BACK TO MENU';
  text(ctx, doneLabel, view.width / 2, 606, 20, '#14181f', 'center', 900);
  text(ctx, '↑↓←→ choose · ENTER buy · ESC done', view.width / 2, 656, 12.5, DIM, 'center', 600);
  text(ctx, `BALANCE ${ui.season.credits} CR`, view.width / 2, 680, 13, GOLD, 'center', 800);
  ctx.restore();
}

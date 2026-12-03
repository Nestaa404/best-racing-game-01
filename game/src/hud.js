// Screens and instruments for LOCKSTEP GP: the title menu with track and car cards,
// the race HUD (lap, position, speedometer, boost, minimap, standings tower), the
// countdown lights, event banners and the finish debrief with medal and stars.
import { CARS, RACE_LAPS, formatGap, formatTime, speedKmh } from './config.js';
import { drawCarBody, drawTrackShape } from './render.js';
import { gateStateAt } from './tracks.js';

const INK = '#eef6fb';
const DIM = 'rgba(220,236,246,0.72)';
const GOLD = '#ffd94d';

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
  ctx.font = '800 12px system-ui, sans-serif';
  const w = ctx.measureText(str).width + 20;
  ctx.fillStyle = 'rgba(10,18,28,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 24, 12);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(str, x + w / 2, y + 16.5);
  ctx.restore();
  return w;
}

export function menuRegions(view) {
  const regions = [];
  for (let i = 0; i < 3; i++) regions.push({ id: `track${i}`, x: 44 + i * 252, y: 318, w: 238, h: 148 });
  for (let i = 0; i < 3; i++) regions.push({ id: `car${i}`, x: 44 + i * 252, y: 492, w: 238, h: 104 });
  regions.push({ id: 'start', x: 44, y: 612, w: 300, h: 52 });
  regions.push({ id: 'help', x: 360, y: 612, w: 150, h: 52 });
  return regions;
}

export function drawMenu(ctx, race, view, ui) {
  const grad = ctx.createLinearGradient(0, 0, view.width, 0);
  grad.addColorStop(0, 'rgba(7,14,22,0.94)');
  grad.addColorStop(0.58, 'rgba(7,14,22,0.82)');
  grad.addColorStop(0.78, 'rgba(7,14,22,0.18)');
  grad.addColorStop(1, 'rgba(7,14,22,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.width, view.height);

  text(ctx, 'LOCKSTEP GP', 44, 86, 62, INK, 'left', 900);
  text(ctx, 'CANAL-LOCK SPRINT RACING', 46, 116, 19, GOLD, 'left', 800);
  text(ctx, 'Three laps. Five rivals. One lock gate that decides the race.', 46, 142, 15, DIM, 'left', 600);

  const chips = ['3 TRACKS', 'LOCK-GATE SHORTCUT', 'DRIFT → BOOST', 'SURGE GATES', 'RAIN · DUST · CLEAR', '5 AI RIVALS'];
  let cx = 44;
  let cy = 160;
  for (const c of chips) {
    const w = chip(ctx, c, cx, cy, 'rgba(127,212,255,0.7)');
    cx += w + 8;
    if (cx > 720) { cx = 44; cy += 32; }
  }

  text(ctx, 'CHOOSE YOUR CIRCUIT', 44, 310, 15, GOLD);
  ui.previewTracks.forEach((track, i) => {
    const x = 44 + i * 252;
    const y = 318;
    const selected = i === ui.trackIndex;
    panel(ctx, x, y, 238, 148, selected ? 'rgba(20,44,64,0.94)' : 'rgba(10,18,28,0.8)');
    if (selected) {
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, y, 238, 148, 12);
      ctx.stroke();
      ctx.restore();
    }
    drawTrackShape(ctx, track, x + 10, y + 8, 218, 84, null);
    text(ctx, track.def.name, x + 14, y + 116, 16, INK);
    text(ctx, track.def.sub, x + 14, y + 134, 11.5, DIM, 'left', 600);
    text(ctx, `PAR ${track.def.parLap}s`, x + 224, y + 116, 11.5, GOLD, 'right');
  });

  text(ctx, 'CHOOSE YOUR CAR', 44, 484, 15, GOLD);
  CARS.forEach((car, i) => {
    const x = 44 + i * 252;
    const y = 492;
    const selected = i === ui.carIndex;
    panel(ctx, x, y, 238, 104, selected ? 'rgba(20,44,64,0.94)' : 'rgba(10,18,28,0.8)');
    if (selected) {
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, y, 238, 104, 12);
      ctx.stroke();
      ctx.restore();
    }
    const ghost = { spec: car, paint: { body: car.body, trim: car.trim, accent: car.accent }, x: x + 52, y: y + 34, heading: 0, steerVis: 0, number: i + 1, isPlayer: false, name: '' };
    ctx.save();
    ctx.translate(0, 6);
    drawCarBody(ctx, ghost, 0);
    ctx.restore();
    text(ctx, car.name, x + 96, y + 32, 17, INK);
    text(ctx, car.blurb, x + 96, y + 49, 11, DIM, 'left', 600);
    const stats = [['SPD', car.stats.speed], ['ACC', car.stats.accel], ['GRP', car.stats.grip]];
    stats.forEach(([label, v], r) => {
      const sy = y + 62 + r * 13;
      text(ctx, label, x + 96, sy + 3, 9.5, DIM, 'left', 700);
      for (let sIdx = 0; sIdx < 5; sIdx++) {
        ctx.fillStyle = sIdx < v ? GOLD : 'rgba(255,255,255,0.18)';
        ctx.fillRect(x + 128 + sIdx * 13, sy - 4, 10, 6);
      }
    });
  });

  // Start + help buttons.
  ctx.save();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.roundRect(44, 612, 300, 52, 12);
  ctx.fill();
  ctx.restore();
  text(ctx, '▶  START RACE', 194, 646, 21, '#14181f', 'center', 900);
  panel(ctx, 360, 612, 150, 52);
  text(ctx, 'HOW TO PLAY', 435, 644, 14, INK, 'center');
  text(ctx, 'WASD / arrows drive · SPACE drift · SHIFT boost · mouse steers', 44, 692, 13, DIM, 'left', 600);
  text(ctx, 'ENTER start · ←→ track · ↑↓ car · M mute', 44, 710, 12, DIM, 'left', 600);

  // Live demo caption on the open side of the screen.
  panel(ctx, view.width - 268, 24, 244, 64);
  text(ctx, 'LIVE DEMO', view.width - 248, 48, 13, GOLD);
  text(ctx, `${race.trackDef.name} · ${race.trackDef.weather.toUpperCase()}`, view.width - 248, 70, 14, INK);
  if (ui.help) drawHelp(ctx, view);
}

function drawHelp(ctx, view) {
  panel(ctx, view.width / 2 - 330, 110, 660, 500, 'rgba(7,14,22,0.96)');
  text(ctx, 'HOW TO PLAY', view.width / 2, 156, 26, GOLD, 'center', 900);
  const lines = [
    ['W / ↑', 'Accelerate'],
    ['S / ↓', 'Brake · reverse'],
    ['A D / ← →', 'Steer'],
    ['SPACE', 'Handbrake — slide the rear, charge boost'],
    ['SHIFT', 'Spend boost (drifting, pads and surge gates refill it)'],
    ['MOUSE hold', 'Steer toward the pointer'],
    ['P / ESC', 'Pause'],
    ['R', 'Restart race'],
    ['M', 'Mute'],
  ];
  lines.forEach(([k, v], i) => {
    const y = 196 + i * 30;
    text(ctx, k, view.width / 2 - 300, y, 15, GOLD, 'left', 800);
    text(ctx, v, view.width / 2 - 130, y, 15, INK, 'left', 600);
  });
  text(ctx, 'WINNING THE LOCK', view.width / 2, 486, 17, GOLD, 'center');
  text(ctx, 'The lock gate cycles green → amber → red. Green opens the shortcut chord;', view.width / 2, 512, 14, INK, 'center', 600);
  text(ctx, 'red slams it shut. Surge arches pay +boost on green. Wet stone and canal', view.width / 2, 532, 14, INK, 'center', 600);
  text(ctx, 'water steal grip and speed — brake early, drift the hairpins, boost the straights.', view.width / 2, 552, 14, INK, 'center', 600);
  text(ctx, 'Press H or click HOW TO PLAY to close', view.width / 2, 590, 13, DIM, 'center', 600);
}

function drawCountdown(ctx, race, view) {
  const stage = race.countdownStage;
  const cx = view.width / 2;
  const cy = 150;
  panel(ctx, cx - 150, cy - 52, 300, 104);
  for (let i = 0; i < 3; i++) {
    const lit = stage >= 0 && i < 3 - Math.max(0, stage);
    ctx.save();
    ctx.fillStyle = stage === -1 ? '#3dff8a' : lit ? '#ff4d4d' : 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(cx - 56 + i * 56, cy - 12, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const label = stage > 0 ? String(stage) : stage === 0 ? 'READY…' : 'GO!';
  text(ctx, label, cx, cy + 38, 26, stage === -1 ? '#3dff8a' : INK, 'center', 900);
}

function drawSpeedometer(ctx, race, view) {
  const car = race.player;
  const kmh = speedKmh(car.speed);
  const x = view.width - 250;
  const y = view.height - 168;
  panel(ctx, x, y, 226, 144);
  // Gauge arc.
  const cx = x + 62;
  const cy = y + 78;
  ctx.save();
  ctx.lineWidth = 9;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.arc(cx, cy, 44, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  const frac = Math.min(1, kmh / 260);
  ctx.strokeStyle = car.boosting ? '#40e0ff' : GOLD;
  ctx.beginPath();
  ctx.arc(cx, cy, 44, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * frac);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (const f of [0, 0.5, 1]) {
    const a = Math.PI * 0.75 + Math.PI * 1.5 * f;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
    ctx.lineTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58);
    ctx.stroke();
  }
  ctx.restore();
  text(ctx, '0', x + 16, y + 100, 9.5, DIM, 'center', 700);
  text(ctx, '260', x + 108, y + 100, 9.5, DIM, 'center', 700);
  text(ctx, String(kmh), x + 128, y + 66, 46, INK, 'left', 900);
  text(ctx, 'km/h', x + 130, y + 88, 13, DIM, 'left', 700);
  // Boost bar.
  text(ctx, 'BOOST', x + 16, y + 116, 11, DIM, 'left', 800);
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x + 66, y + 106, 144, 12, 6);
  ctx.fill();
  ctx.fillStyle = car.boosting ? '#40e0ff' : '#3dff8a';
  ctx.beginPath();
  ctx.roundRect(x + 66, y + 106, 144 * (car.boostCharge / 100), 12, 6);
  ctx.fill();
  ctx.restore();
  text(ctx, `DRIFT ${Math.floor(car.driftScore)}`, x + 16, y + 138, 11.5, car.drifting ? GOLD : DIM, 'left', 800);
  text(ctx, car.surface.toUpperCase().replace('ROAD', 'ASPHALT'), x + 210, y + 138, 11.5, car.offroad ? '#ff8a7a' : DIM, 'right', 800);
}

function drawStandings(ctx, race, view) {
  const x = view.width - 250;
  const y = 24;
  panel(ctx, x, y, 226, 196);
  text(ctx, 'STANDINGS', x + 16, y + 26, 13, GOLD);
  text(ctx, race.trackDef.name, x + 210, y + 26, 11, DIM, 'right', 700);
  race.standings.forEach((s, i) => {
    const ry = y + 40 + i * 25;
    if (s.car.isPlayer) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,217,77,0.16)';
      ctx.beginPath();
      ctx.roundRect(x + 8, ry - 4, 210, 22, 6);
      ctx.fill();
      ctx.restore();
    }
    text(ctx, `P${s.position}`, x + 16, ry + 12, 13, s.car.isPlayer ? GOLD : INK, 'left', 900);
    ctx.save();
    ctx.fillStyle = s.car.paint.body;
    ctx.beginPath();
    ctx.roundRect(x + 48, ry + 2, 16, 10, 3);
    ctx.fill();
    ctx.restore();
    text(ctx, s.car.name, x + 70, ry + 12, 12, INK, 'left', 700);
    const gapText = s.car.finished ? formatTime(s.car.finishTime) : i === 0 ? 'LEADER' : formatGap(s.gap);
    text(ctx, gapText, x + 210, ry + 12, 11.5, DIM, 'right', 700);
  });
}

function drawMinimap(ctx, race, view) {
  const x = 24;
  const y = view.height - 208;
  panel(ctx, x, y, 226, 184);
  text(ctx, 'CIRCUIT', x + 16, y + 24, 12, GOLD);
  const gate = gateStateAt(race.track, race.time);
  const gateLabel = gate.state === 'open' ? 'LOCK OPEN' : gate.state === 'closing' ? 'LOCK CLOSING' : 'LOCK SHUT';
  const gateColor = gate.state === 'open' ? '#3dff8a' : gate.state === 'closing' ? '#ffb03a' : '#ff4d4d';
  text(ctx, `${gateLabel} ${Math.ceil(gate.left)}s`, x + 210, y + 24, 11.5, gateColor, 'right', 800);
  drawTrackShape(ctx, race.track, x + 10, y + 30, 206, 128, race.cars);
  text(ctx, '— shortcut chord', x + 16, y + 174, 10.5, '#40e0ff', 'left', 600);
}

export function drawHud(ctx, race, view, ui) {
  const car = race.player;
  // Lap / position block.
  panel(ctx, 24, 24, 252, 118);
  text(ctx, `P${race.playerPosition}`, 40, 76, 46, GOLD, 'left', 900);
  text(ctx, `/ ${race.cars.length}`, 118, 76, 20, DIM, 'left', 800);
  text(ctx, `LAP ${Math.min(RACE_LAPS, Math.max(1, car.lap))}/${RACE_LAPS}`, 40, 104, 20, INK, 'left', 900);
  const lapNow = race.state === 'countdown' ? 0 : race.time - car.lapStart;
  text(ctx, `TIME ${formatTime(race.time)}`, 40, 128, 13, DIM, 'left', 700);
  text(ctx, `LAP ${formatTime(lapNow)}`, 158, 104, 13, DIM, 'left', 700);
  text(ctx, `BEST ${car.bestLap ? formatTime(car.bestLap) : '--:--.---'}`, 158, 128, 13, DIM, 'left', 700);

  drawStandings(ctx, race, view);
  drawSpeedometer(ctx, race, view);
  drawMinimap(ctx, race, view);

  if (race.state === 'countdown') drawCountdown(ctx, race, view);

  // Banner from the freshest event.
  const fresh = [...race.events].reverse().find((e) => race.time - e.t < 2.6 && e.type !== 'count');
  if (fresh && race.state !== 'countdown' && race.state !== 'debrief') {
    ctx.save();
    ctx.font = '900 30px system-ui, sans-serif';
    const w = ctx.measureText(fresh.text).width + 48;
    panel(ctx, view.width / 2 - w / 2, 96, w, 52, 'rgba(10,18,28,0.85)');
    text(ctx, fresh.text, view.width / 2, 131, 25, fresh.type === 'lap' ? GOLD : INK, 'center', 900);
    ctx.restore();
  }
  if (car.drifting) {
    text(ctx, `DRIFTING +${Math.floor(car.driftTime * 90)}`, view.width / 2, view.height - 120, 20, GOLD, 'center', 900);
  }
  if (car.wrongWay > 0.4) {
    text(ctx, '⚠ WRONG WAY', view.width / 2, 190, 30, '#ff4d4d', 'center', 900);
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

export function drawDebrief(ctx, race, view) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,16,0.55)';
  ctx.fillRect(0, 0, view.width, view.height);
  const x = view.width / 2 - 360;
  const y = 64;
  panel(ctx, x, y, 720, 592, 'rgba(7,14,22,0.96)');
  text(ctx, 'RACE COMPLETE', view.width / 2, y + 52, 30, GOLD, 'center', 900);
  text(ctx, `${race.trackDef.name} · ${race.player.spec.name}`, view.width / 2, y + 78, 15, DIM, 'center', 700);
  const medalColor = race.medal === 'GOLD' ? GOLD : race.medal === 'SILVER' ? '#dfe7ee' : '#e09a5a';
  text(ctx, `P${race.playerPosition} — ${race.medal} MEDAL`, view.width / 2, y + 122, 30, medalColor, 'center', 900);

  // Standings table.
  race.standings.forEach((s, i) => {
    const ry = y + 152 + i * 36;
    if (s.car.isPlayer) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,217,77,0.15)';
      ctx.beginPath();
      ctx.roundRect(x + 28, ry - 6, 664, 32, 8);
      ctx.fill();
      ctx.restore();
    }
    text(ctx, `P${s.position}`, x + 48, ry + 16, 16, s.car.isPlayer ? GOLD : INK, 'left', 900);
    ctx.save();
    ctx.fillStyle = s.car.paint.body;
    ctx.beginPath();
    ctx.roundRect(x + 92, ry + 4, 22, 13, 4);
    ctx.fill();
    ctx.restore();
    text(ctx, s.car.name, x + 126, ry + 16, 15, INK, 'left', 700);
    const timeText = s.car.finished ? formatTime(s.car.finishTime) : `+${(s.car.projectedTime - race.standings[0].car.projectedTime).toFixed(2)}s`;
    text(ctx, timeText, x + 470, ry + 16, 15, DIM, 'right', 700);
    text(ctx, s.car.bestLap ? `BEST ${formatTime(s.car.bestLap)}` : '', x + 672, ry + 16, 13, DIM, 'right', 700);
  });

  const car = race.player;
  const stats = [
    ['YOUR TIME', formatTime(car.finishTime)],
    ['BEST LAP', car.bestLap ? formatTime(car.bestLap) : '--'],
    ['TOP SPEED', `${speedKmh(car.topSpeedSeen)} km/h`],
    ['DRIFT PTS', String(Math.floor(car.driftScore))],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + 40 + i * 168;
    panel(ctx, sx, y + 382, 154, 66, 'rgba(16,30,46,0.9)');
    text(ctx, label, sx + 77, y + 408, 11, DIM, 'center', 800);
    text(ctx, value, sx + 77, y + 434, 19, INK, 'center', 900);
  });

  (race.stars || []).forEach((star, i) => {
    const sy = y + 478 + i * 26;
    text(ctx, star.done ? '★' : '☆', x + 70, sy, 19, star.done ? GOLD : DIM, 'left', 900);
    text(ctx, star.label, x + 98, sy, 14.5, star.done ? INK : DIM, 'left', 700);
    text(ctx, star.done ? 'DONE' : 'MISSED', x + 672, sy, 12, star.done ? '#3dff8a' : DIM, 'right', 800);
  });

  text(ctx, 'R — race again        ENTER — menu', view.width / 2, y + 578, 15, GOLD, 'center', 800);
  ctx.restore();
}

// World rendering for LOCKSTEP GP: the canal water, the stone causeway, the asphalt
// ribbon with kerbs and wet stone, surge arches, the lock gate, the pit lane, sector
// lines, named-corner boards, scenery, skid marks, spray, the ten cars, the ghost
// and six weathers. Everything is drawn with canvas paths — no image assets.
import { gateStateAt, surgeStateAt } from './tracks.js';

function ribbonPath(ctx, samples, half, closed = true) {
  ctx.beginPath();
  const n = samples.length;
  for (let i = 0; i < n; i++) {
    const s = samples[i];
    const x = s.x + s.nx * half;
    const y = s.y + s.ny * half;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = n - 1; i >= 0; i--) {
    const s = samples[i];
    ctx.lineTo(s.x - s.nx * half, s.y - s.ny * half);
  }
  ctx.closePath();
}

function drawWater(ctx, race, view) {
  const pal = race.track.def.palette;
  const cam = race.camera;
  const grad = ctx.createLinearGradient(0, 0, view.width, view.height);
  grad.addColorStop(0, pal.water);
  grad.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.width, view.height);
  // Slow ripple strokes drifting over the canal surface.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 2;
  const t = race.time;
  for (let i = 0; i < 46; i++) {
    const wx = ((i * 173 + t * 12) % 2600) - 200;
    const wy = ((i * 291) % 1700) - 100;
    const sx = (wx - cam.x) * cam.zoom + view.width / 2;
    const sy = (wy - cam.y) * cam.zoom + view.height / 2;
    if (sx < -80 || sx > view.width + 80 || sy < -40 || sy > view.height + 40) continue;
    ctx.beginPath();
    ctx.moveTo(sx - 26, sy);
    ctx.quadraticCurveTo(sx, sy - 5, sx + 26, sy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCausewayAndRoad(ctx, race) {
  const { track } = race;
  const pal = track.def.palette;
  const half = track.def.halfWidth;
  // Stone causeway under the whole circuit, then the shortcut spur.
  ribbonPath(ctx, track.samples, half + 26);
  ctx.fillStyle = pal.stone;
  ctx.fill();
  ctx.strokeStyle = pal.stoneDark;
  ctx.lineWidth = 4;
  ctx.stroke();
  ribbonPath(ctx, track.shortSamples, half + 20, false);
  ctx.fillStyle = pal.stone;
  ctx.fill();
  // Asphalt.
  ribbonPath(ctx, track.samples, half);
  ctx.fillStyle = pal.road;
  ctx.fill();
  ribbonPath(ctx, track.shortSamples, half, false);
  ctx.fill();
  // Wet-stone sheen zones.
  ctx.save();
  for (const [a, b] of track.def.wet) {
    const from = Math.floor(a * track.count);
    const to = Math.floor(b * track.count);
    ctx.beginPath();
    for (let i = from; i <= to; i++) {
      const s = track.samples[i % track.count];
      const x = s.x + s.nx * half;
      const y = s.y + s.ny * half;
      if (i === from) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = to; i >= from; i--) {
      const s = track.samples[i % track.count];
      ctx.lineTo(s.x - s.nx * half, s.y - s.ny * half);
    }
    ctx.closePath();
    ctx.fillStyle = pal.wet;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#bfe6ff';
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // Edge lines.
  ctx.save();
  ctx.strokeStyle = pal.roadEdge;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.9;
  for (const side of [1, -1]) {
    ctx.beginPath();
    for (let i = 0; i <= track.count; i++) {
      const s = track.samples[i % track.count];
      const x = s.x + s.nx * (half - 3) * side;
      const y = s.y + s.ny * (half - 3) * side;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  // Kerbs on the bends that bite.
  ctx.save();
  for (let i = 0; i < track.count; i += 3) {
    const s = track.samples[i];
    if (Math.abs(s.curve) < 0.24) continue;
    const side = s.curve > 0 ? 1 : -1;
    ctx.fillStyle = Math.floor(i / 3) % 2 === 0 ? pal.kerbA : pal.kerbB;
    const x = s.x + s.nx * (half + 5) * side;
    const y = s.y + s.ny * (half + 5) * side;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.fillRect(-7, -4, 14, 8);
    ctx.restore();
  }
  ctx.restore();
  // Centre dashes + direction chevrons.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 20]);
  ctx.beginPath();
  for (let i = 0; i <= track.count; i++) {
    const s = track.samples[i % track.count];
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  for (let i = 24; i < track.count; i += 60) {
    const s = track.samples[i];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -9);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-6, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // Surge pads: glowing chevron strips that shove the car forward.
  ctx.save();
  for (const [a, b] of track.def.pads) {
    const from = Math.floor(a * track.count);
    const to = Math.floor(b * track.count);
    for (let i = from; i < to; i += 4) {
      const s = track.samples[i % track.count];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(Math.atan2(s.ty, s.tx));
      ctx.fillStyle = 'rgba(64,224,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-5, -half * 0.55);
      ctx.lineTo(-1, 0);
      ctx.lineTo(-5, half * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

// Pit lane along the start straight: painted lane, boxes, tyre stacks, crew dots.
function drawPitLane(ctx, race) {
  const { track } = race;
  const pit = track.pit;
  const half = track.def.halfWidth;
  ctx.save();
  // Lane ribbon from entry (0.93) through the start to exit (0.07).
  ctx.beginPath();
  const steps = 46;
  for (let i = 0; i <= steps; i++) {
    const f = pit.entry + ((1 - pit.entry) + pit.exit) * (i / steps);
    const s = track.samples[Math.floor(f * track.count) % track.count];
    const x = s.x + s.nx * (pit.offset - pit.halfLane);
    const y = s.y + s.ny * (pit.offset - pit.halfLane);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const f = pit.entry + ((1 - pit.entry) + pit.exit) * (i / steps);
    const s = track.samples[Math.floor(f * track.count) % track.count];
    ctx.lineTo(s.x + s.nx * (pit.offset + pit.halfLane), s.y + s.ny * (pit.offset + pit.halfLane));
  }
  ctx.closePath();
  ctx.fillStyle = '#454f5c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Box markings + tyre stacks + a crew figure or two.
  for (let bIdx = 0; bIdx < 5; bIdx++) {
    const f = 0.965 + bIdx * 0.014;
    const s = track.samples[Math.floor(f * track.count) % track.count];
    ctx.save();
    ctx.translate(s.x + s.nx * pit.offset, s.y + s.ny * pit.offset);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.strokeStyle = 'rgba(255,217,77,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-16, -pit.halfLane + 2, 32, pit.halfLane * 2 - 4);
    ctx.fillStyle = '#14181f';
    for (let tIdx = 0; tIdx < 3; tIdx++) {
      ctx.beginPath();
      ctx.arc(20, -8 + tIdx * 8, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = ['#ffd94d', '#40e0ff', '#ff8a7a', '#3dff8a', '#e8fff9'][bIdx];
    ctx.fillRect(-3, -pit.halfLane - 7, 6, 7);
    ctx.restore();
  }
  // PIT boards at entry and exit.
  for (const [f, label] of [[pit.entry, 'PIT IN'], [pit.exit, 'PIT OUT']]) {
    const s = track.samples[Math.floor(f * track.count) % track.count];
    ctx.save();
    ctx.translate(s.x + s.nx * (pit.offset + pit.halfLane + 16), s.y + s.ny * (pit.offset + pit.halfLane + 16));
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(-24, -10, 48, 20);
    ctx.fillStyle = '#14181f';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 4);
    ctx.restore();
  }
  ctx.restore();
  void half;
}

// Sector lines across the road at S1/S2/S3 boundaries, plus named-corner boards.
function drawSectorsAndCorners(ctx, race) {
  const { track } = race;
  const half = track.def.halfWidth;
  ctx.save();
  track.sectors.forEach((s, i) => {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.fillStyle = ['#ffd94d', '#40e0ff', '#ff7ab0'][i];
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-2.5, -half, 5, half * 2);
    ctx.restore();
    // Sector label stays upright so it reads from any approach angle.
    ctx.save();
    ctx.translate(s.x + s.nx * (-half - 16), s.y + s.ny * (-half - 16));
    ctx.fillStyle = '#14181f';
    ctx.fillRect(-16, -9, 32, 17);
    ctx.fillStyle = ['#ffd94d', '#40e0ff', '#ff7ab0'][i];
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`S${i + 1}`, 0, 3.5);
    ctx.restore();
  });
  for (const corner of track.corners) {
    const s = corner.sample;
    const off = (half + 30) * corner.side;
    ctx.save();
    ctx.translate(s.x + s.nx * off, s.y + s.ny * off);
    ctx.fillStyle = '#20262f';
    ctx.fillRect(-3, -2, 6, 14);
    ctx.font = '700 10px system-ui, sans-serif';
    const w = ctx.measureText(corner.name.toUpperCase()).width + 14;
    ctx.fillStyle = 'rgba(10,18,28,0.88)';
    ctx.beginPath();
    ctx.roundRect(-w / 2, -22, w, 17, 4);
    ctx.fill();
    ctx.strokeStyle = race.track.def.palette.accent;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#eef6fb';
    ctx.textAlign = 'center';
    ctx.fillText(corner.name.toUpperCase(), 0, -10);
    ctx.restore();
  }
  ctx.restore();
}

// Slipstream streaks behind a car riding in another's wake.
function drawSlipstream(ctx, race) {
  ctx.save();
  ctx.strokeStyle = 'rgba(160,230,255,0.55)';
  ctx.lineWidth = 2;
  for (const car of race.cars) {
    if (!car.slipping) continue;
    const fx = Math.cos(car.heading);
    const fy = Math.sin(car.heading);
    for (let i = -1; i <= 1; i++) {
      const off = i * car.spec.width * 0.5;
      const x0 = car.x + fx * car.spec.length * 0.7 - fy * off;
      const y0 = car.y + fy * car.spec.length * 0.7 + fx * off;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + fx * (46 + Math.sin(race.time * 21 + i * 3) * 10), y0 + fy * (46 + Math.cos(race.time * 19 + i * 2) * 10));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawStartLine(ctx, race) {
  const { track } = race;
  const s = track.samples[0];
  const half = track.def.halfWidth;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  const cell = 9;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < Math.floor((half * 2) / cell); c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f7fa' : '#14181f';
      ctx.fillRect(-cell * 1.5 + r * cell, -half + c * cell, cell, cell);
    }
  }
  // Gantry over the line.
  ctx.fillStyle = '#20262f';
  ctx.fillRect(-6, -half - 26, 12, 26);
  ctx.fillRect(-6, half, 12, 26);
  ctx.fillRect(-6, -half - 26, 12, half * 2 + 52);
  ctx.fillStyle = race.track.def.palette.accent;
  ctx.fillRect(-6, -half - 26, 12, 7);
  ctx.fillRect(-6, half + 19, 12, 7);
  ctx.restore();
  // Grandstand beside the start.
  ctx.save();
  ctx.translate(s.x + s.nx * (half + 74), s.y + s.ny * (half + 74));
  ctx.rotate(Math.atan2(s.ty, s.tx));
  ctx.fillStyle = '#2b3442';
  ctx.fillRect(-70, -22, 140, 44);
  ctx.fillStyle = race.track.def.palette.accent;
  ctx.fillRect(-70, -22, 140, 7);
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = ['#ffd94d', '#7fd4ff', '#ff8a7a', '#e8fff9'][i % 4];
    ctx.fillRect(-62 + (i % 13) * 10, -10 + Math.floor(i / 13) * 13, 5, 5);
  }
  ctx.restore();
}

function drawSurgeArch(ctx, race, surge) {
  const state = surgeStateAt(surge, race.time);
  const half = race.track.def.halfWidth;
  ctx.save();
  ctx.translate(surge.x, surge.y);
  ctx.rotate(Math.atan2(surge.nx, -surge.ny) + Math.PI / 2);
  ctx.fillStyle = '#232b36';
  ctx.fillRect(-half - 12, -5, 10, 10);
  ctx.fillRect(half + 2, -5, 10, 10);
  ctx.fillRect(-half - 12, -7, half * 2 + 24, 5);
  ctx.fillStyle = state === 'green' ? '#3dff8a' : '#ff4d4d';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(i * 22, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SURGE', 0, 12);
  ctx.restore();
}

function drawLockGate(ctx, race) {
  const { track } = race;
  const gate = track.gate;
  const state = gateStateAt(track, race.time);
  ctx.save();
  ctx.translate(gate.x, gate.y);
  ctx.rotate(Math.atan2(gate.ty, gate.tx));
  // Lock towers on both banks.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#39424f';
    ctx.fillRect(-16, side * gate.half - (side > 0 ? 0 : 30), 32, 30);
    ctx.fillStyle = race.track.def.palette.accent;
    ctx.fillRect(-16, side * gate.half - (side > 0 ? 0 : 30), 32, 6);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(-4, side * gate.half + (side > 0 ? 10 : -16), 8, 6);
  }
  // Sliding doors: open01 1 = fully open.
  const doorSpan = gate.half * (1 - state.open01);
  ctx.fillStyle = '#57636f';
  ctx.fillRect(-5, -gate.half, 10, doorSpan);
  ctx.fillRect(-5, gate.half - doorSpan, 10, doorSpan);
  ctx.fillStyle = '#ffd94d';
  for (let y = -gate.half + 8; y < -gate.half + doorSpan - 4; y += 14) ctx.fillRect(-5, y, 10, 5);
  for (let y = gate.half - doorSpan + 8; y < gate.half - 4; y += 14) ctx.fillRect(-5, y, 10, 5);
  // Signal lights.
  const lamp = state.state === 'open' ? '#3dff8a' : state.state === 'closing' ? '#ffb03a' : '#ff4d4d';
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.arc(0, -gate.half - 14, 6, 0, Math.PI * 2);
  ctx.arc(0, gate.half + 14, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LOCK', 0, -gate.half - 26);
  ctx.restore();
}

function drawSceneryItem(ctx, item, pal) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.rot);
  ctx.scale(item.size, item.size);
  if (item.kind === 'tree') {
    ctx.fillStyle = '#5a4028';
    ctx.fillRect(-2, 4, 4, 9);
    ctx.fillStyle = pal.grass;
    ctx.beginPath();
    ctx.arc(0, -2, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(-4, -6, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'lamp') {
    ctx.fillStyle = '#2b3442';
    ctx.fillRect(-1.5, -3, 3, 16);
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath();
    ctx.arc(0, -6, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'house') {
    ctx.fillStyle = '#cbb79a';
    ctx.fillRect(-14, -10, 28, 20);
    ctx.fillStyle = '#8a4a35';
    ctx.beginPath();
    ctx.moveTo(-17, -10);
    ctx.lineTo(0, -20);
    ctx.lineTo(17, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(-4, -2, 7, 6);
  } else if (item.kind === 'crane') {
    ctx.strokeStyle = '#39424f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, -16);
    ctx.lineTo(22, -16);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, -16);
    ctx.lineTo(18, -4);
    ctx.stroke();
    ctx.fillStyle = '#e08a2e';
    ctx.fillRect(13, -4, 10, 7);
  } else if (item.kind === 'buoy') {
    ctx.fillStyle = '#e8452c';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-7, -2, 14, 4);
  } else {
    ctx.fillStyle = '#232b36';
    ctx.fillRect(-2, -2, 4, 16);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-13, -16, 26, 14);
    ctx.fillStyle = '#14181f';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GP', 0, -5);
  }
  ctx.restore();
}

function drawSkidmarks(ctx, race) {
  ctx.save();
  ctx.strokeStyle = '#101318';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (const m of race.skidmarks) {
    ctx.globalAlpha = m.a;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, race) {
  ctx.save();
  for (const p of race.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'spray') ctx.fillStyle = `rgba(210,240,255,${0.55 * a})`;
    else if (p.kind === 'dust') ctx.fillStyle = `rgba(214,188,140,${0.4 * a})`;
    else if (p.kind === 'flame') ctx.fillStyle = `rgba(80,200,255,${0.8 * a})`;
    else if (p.kind === 'spark') ctx.fillStyle = `rgba(255,190,60,${0.9 * a})`;
    else ctx.fillStyle = `rgba(220,225,232,${0.35 * a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCarBody(ctx, car, time) {
  const { spec, paint } = car;
  const L = spec.length * 1.18;
  const W = spec.width * 1.18;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(3, 4, L * 0.52, W * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels (front pair steers).
  ctx.fillStyle = '#14181f';
  const wheel = (x, y, steer) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(steer);
    ctx.fillRect(-4.5, -2.6, 9, 5.2);
    ctx.restore();
  };
  wheel(L * 0.32, -W * 0.52, car.steerVis * 0.45);
  wheel(L * 0.32, W * 0.52, car.steerVis * 0.45);
  wheel(-L * 0.32, -W * 0.52, 0);
  wheel(-L * 0.32, W * 0.52, 0);
  // Body silhouette differs per car: Barge is blunt and wide, Dart is a wedge.
  ctx.fillStyle = paint.body;
  ctx.beginPath();
  if (spec.id === 'barge') {
    ctx.moveTo(L * 0.5, -W * 0.36);
    ctx.lineTo(L * 0.5, W * 0.36);
    ctx.lineTo(L * 0.34, W * 0.5);
    ctx.lineTo(-L * 0.44, W * 0.5);
    ctx.lineTo(-L * 0.5, W * 0.3);
    ctx.lineTo(-L * 0.5, -W * 0.3);
    ctx.lineTo(-L * 0.44, -W * 0.5);
    ctx.lineTo(L * 0.34, -W * 0.5);
  } else if (spec.id === 'dart') {
    ctx.moveTo(L * 0.56, 0);
    ctx.lineTo(L * 0.3, W * 0.34);
    ctx.lineTo(-L * 0.2, W * 0.5);
    ctx.lineTo(-L * 0.52, W * 0.42);
    ctx.lineTo(-L * 0.52, -W * 0.42);
    ctx.lineTo(-L * 0.2, -W * 0.5);
    ctx.lineTo(L * 0.3, -W * 0.34);
  } else {
    ctx.moveTo(L * 0.52, -W * 0.28);
    ctx.quadraticCurveTo(L * 0.56, 0, L * 0.52, W * 0.28);
    ctx.lineTo(L * 0.3, W * 0.5);
    ctx.lineTo(-L * 0.42, W * 0.5);
    ctx.quadraticCurveTo(-L * 0.54, 0, -L * 0.42, -W * 0.5);
    ctx.lineTo(L * 0.3, -W * 0.5);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Nose stripe + cabin + spoiler.
  ctx.fillStyle = paint.trim;
  ctx.fillRect(L * 0.08, -W * 0.13, L * 0.4, W * 0.26);
  ctx.fillStyle = paint.accent;
  ctx.beginPath();
  ctx.ellipse(-L * 0.05, 0, L * 0.2, W * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,230,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(L * 0.02, 0, L * 0.11, W * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  if (spec.id !== 'barge') {
    ctx.fillStyle = paint.accent;
    ctx.fillRect(-L * 0.54, -W * 0.52, L * 0.09, W * 1.04);
  } else {
    ctx.fillStyle = paint.accent;
    ctx.fillRect(-L * 0.5, -W * 0.3, L * 0.12, W * 0.6);
  }
  // Number roundel.
  ctx.fillStyle = '#f5f7fa';
  ctx.beginPath();
  ctx.arc(-L * 0.28, 0, W * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14181f';
  ctx.font = `800 ${Math.round(W * 0.32)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -L * 0.28, 1);
  ctx.restore();
  // Name tag + player chevron, kept upright.
  ctx.save();
  ctx.translate(car.x, car.y);
  if (car.isPlayer) {
    const bob = Math.sin(time * 5) * 2;
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(0, -W - 16 + bob);
    ctx.lineTo(-7, -W - 26 + bob);
    ctx.lineTo(7, -W - 26 + bob);
    ctx.closePath();
    ctx.fill();
  }
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,12,18,0.55)';
  const label = car.isPlayer ? 'YOU' : car.name;
  const w = ctx.measureText(label).width + 8;
  ctx.fillRect(-w / 2, -W - 13, w, 12);
  ctx.fillStyle = car.isPlayer ? '#ffd94d' : 'rgba(255,255,255,0.92)';
  ctx.fillText(label, 0, -W - 3.5);
  ctx.restore();
}

function drawWeather(ctx, race, view) {
  const weather = race.track.def.weather;
  if (weather === 'rain' || weather === 'storm') {
    ctx.save();
    const storm = weather === 'storm';
    ctx.strokeStyle = storm ? 'rgba(200,235,255,0.55)' : 'rgba(190,225,255,0.4)';
    ctx.lineWidth = storm ? 1.8 : 1.4;
    const t = race.time * (storm ? 860 : 620);
    const drops = storm ? 150 : 90;
    for (let i = 0; i < drops; i++) {
      const x = ((i * 137 + t * 0.35) % (view.width + 60)) - 30;
      const y = ((i * 211 + t) % (view.height + 60)) - 30;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - (storm ? 7 : 4), y + (storm ? 17 : 13));
      ctx.stroke();
    }
    // Storm lightning: a brief sky flash on a slow deterministic cycle.
    if (storm) {
      const cycle = race.time % 7;
      if (cycle > 6.55 && cycle < 6.72) {
        ctx.fillStyle = 'rgba(220,240,255,0.22)';
        ctx.fillRect(0, 0, view.width, view.height);
      }
    }
    ctx.restore();
  } else if (weather === 'dust') {
    ctx.save();
    ctx.fillStyle = 'rgba(232,190,120,0.07)';
    for (let i = 0; i < 8; i++) {
      const x = ((i * 311 + race.time * 46) % (view.width + 240)) - 120;
      const y = (i * 173) % view.height;
      ctx.beginPath();
      ctx.ellipse(x, y, 130, 34, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (weather === 'fog') {
    ctx.save();
    for (let i = 0; i < 12; i++) {
      const x = ((i * 263 + race.time * 22) % (view.width + 360)) - 180;
      const y = (i * 149) % view.height;
      const g = ctx.createRadialGradient(x, y, 10, x, y, 190);
      g.addColorStop(0, 'rgba(220,235,240,0.16)');
      g.addColorStop(1, 'rgba(220,235,240,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, 210, 80, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (weather === 'night') {
    ctx.save();
    ctx.fillStyle = 'rgba(4,8,20,0.28)';
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.restore();
  }
}

// Headlight cones for night and fog racing.
function drawHeadlights(ctx, race) {
  const weather = race.track.def.weather;
  if (weather !== 'night' && weather !== 'fog') return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const car of race.cars) {
    const fx = Math.cos(car.heading);
    const fy = Math.sin(car.heading);
    const nx = -fy;
    const ny = fx;
    const x0 = car.x + fx * car.spec.length * 0.5;
    const y0 = car.y + fy * car.spec.length * 0.5;
    const g = ctx.createRadialGradient(x0, y0, 4, x0 + fx * 120, y0 + fy * 120, 150);
    g.addColorStop(0, 'rgba(255,240,190,0.34)');
    g.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + fx * 150 + nx * 52, y0 + fy * 150 + ny * 52);
    ctx.lineTo(x0 + fx * 150 - nx * 52, y0 + fy * 150 - ny * 52);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSpeedLines(ctx, race, view) {
  const car = race.player;
  if (race.state === 'menu' || car.speed < 290) return;
  const strength = Math.min(1, (car.speed - 290) / 160) * (car.boosting ? 1 : 0.55);
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${0.28 * strength})`;
  ctx.lineWidth = 2;
  const cx = view.width / 2;
  const cy = view.height / 2;
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + Math.sin(race.time * 3 + i) * 0.08;
    const r0 = 240 + (i % 5) * 26;
    const r1 = r0 + 44 + strength * 60;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.62);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.62);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWorld(ctx, race, view) {
  const cam = race.camera;
  drawWater(ctx, race, view);
  ctx.save();
  ctx.translate(view.width / 2, view.height / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawCausewayAndRoad(ctx, race);
  drawPitLane(ctx, race);
  drawSectorsAndCorners(ctx, race);
  drawStartLine(ctx, race);
  for (const surge of race.track.surges) drawSurgeArch(ctx, race, surge);
  drawLockGate(ctx, race);
  const pal = race.track.def.palette;
  const viewR = Math.max(view.width, view.height) / cam.zoom;
  for (const item of race.track.scenery) {
    if (Math.abs(item.x - cam.x) > viewR || Math.abs(item.y - cam.y) > viewR) continue;
    drawSceneryItem(ctx, item, pal);
  }
  drawSkidmarks(ctx, race);
  drawParticles(ctx, race);
  drawSlipstream(ctx, race);
  // The best-lap ghost: translucent, no collision, always honest.
  if (race.ghostPos && race.state !== 'menu') {
    const p = race.player;
    const ghostCar = {
      spec: p.spec,
      paint: { body: '#7fe8ff', trim: '#eaffff', accent: '#1c6e8a' },
      x: race.ghostPos.x,
      y: race.ghostPos.y,
      heading: race.ghostPos.heading,
      steerVis: 0,
      number: p.number,
      isPlayer: false,
      name: 'GHOST',
    };
    ctx.save();
    ctx.globalAlpha = 0.5;
    drawCarBody(ctx, ghostCar, race.time);
    ctx.restore();
  }
  const ordered = [...race.cars].sort((a, b) => a.y - b.y);
  for (const car of ordered) if (!car.isPlayer) drawCarBody(ctx, car, race.time);
  drawCarBody(ctx, race.player, race.time);
  drawHeadlights(ctx, race);
  ctx.restore();
  drawWeather(ctx, race, view);
  drawSpeedLines(ctx, race, view);
  // Soft vignette keeps the interface readable over bright water.
  const vg = ctx.createRadialGradient(view.width / 2, view.height / 2, view.height * 0.42, view.width / 2, view.height / 2, view.height * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, view.width, view.height);
}

// A small top-down circuit map used by the HUD minimap and the menu track cards.
export function drawTrackShape(ctx, track, x, y, w, h, cars) {
  const b = track.bounds;
  const pad = 60;
  const sx = w / (b.maxX - b.minX + pad * 2);
  const sy = h / (b.maxY - b.minY + pad * 2);
  const s = Math.min(sx, sy);
  const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * s;
  const oy = y + h / 2 - ((b.minY + b.maxY) / 2) * s;
  const px = (wx) => ox + wx * s;
  const py = (wy) => oy + wy * s;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(3, track.def.halfWidth * 2 * s);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= track.count; i += 4) {
    const smp = track.samples[i % track.count];
    if (i === 0) ctx.moveTo(px(smp.x), py(smp.y));
    else ctx.lineTo(px(smp.x), py(smp.y));
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(64,224,255,0.8)';
  ctx.lineWidth = Math.max(2, track.def.halfWidth * 1.1 * s);
  ctx.beginPath();
  track.shortSamples.forEach((smp, i) => {
    if (i === 0) ctx.moveTo(px(smp.x), py(smp.y));
    else ctx.lineTo(px(smp.x), py(smp.y));
  });
  ctx.stroke();
  const st = track.samples[0];
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(px(st.x), py(st.y), 4, 0, Math.PI * 2);
  ctx.fill();
  // Sector ticks and the pit entry on the map.
  if (track.sectors) {
    track.sectors.forEach((s, i) => {
      if (i === 0) return;
      ctx.fillStyle = ['#ffd94d', '#40e0ff', '#ff7ab0'][i];
      ctx.beginPath();
      ctx.arc(px(s.x), py(s.y), 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  if (track.pit) {
    const ps = track.samples[Math.floor(track.pit.entry * track.count) % track.count];
    ctx.fillStyle = '#ffd94d';
    ctx.font = '800 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PIT', px(ps.x + ps.nx * track.pit.offset), py(ps.y + ps.ny * track.pit.offset) - 4);
  }
  if (cars) {
    for (const car of cars) {
      ctx.fillStyle = car.isPlayer ? '#ffd94d' : car.paint.body;
      ctx.beginPath();
      ctx.arc(px(car.x), py(car.y), car.isPlayer ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#14181f';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  return { px, py };
}

// Chase-camera pseudo-3D rendering: segment projection (scale = focal/z),
// kerbs, stone shoulders, canal water, gradient sky, anchored scenery,
// corner boards, START/FINISH gantry, surge arches, lock gate. Rear-view
// cars at projected size, big player car, drift/boost/damage smoke, ghost,
// six weathers, headlights, speed lines.
import { gateStateAt, pathPointAt, elevationAt, surgeStateAt, surfaceOf } from './tracks.js';

const FOCAL = 360, HORIZON = 292, CAM_H = 34, SEG_STEP = 2, SEG_COUNT = 72;

function project(cam, wx, wy, elev) {
  const dx = wx - cam.x, dy = wy - cam.y;
  const z = dx * cam.cos + dy * cam.sin;
  if (z < 5) return null;
  const scale = FOCAL / z;
  return { x: 640 + (-dx * cam.sin + dy * cam.cos) * scale, y: HORIZON + (cam.elev + CAM_H - elev) * scale, scale, z };
}

function quad(ctx, x1, y1, x2, y2, x3, y3, x4, y4, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.min(255, Math.max(0, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

// Segment centres ahead of the focus car; on the shortcut the path follows
// the chord samples, then rejoins the main centreline.
function buildSegments(race, focus) {
  const track = race.track, base = focus.progress - 8, segs = [];
  if (focus.onShortcut) {
    const shorts = track.shortSamples;
    let si = 0, best = Infinity;
    shorts.forEach((s, i) => { const d = Math.abs(s.progress - base); if (d < best) { best = d; si = i; } });
    for (let j = 0; j <= SEG_COUNT; j++) {
      const idx = si + j;
      if (idx < shorts.length) {
        const s = shorts[idx];
        segs.push({ x: s.x, y: s.y, nx: s.nx, ny: s.ny, elev: elevationAt(s.progress), prog: s.progress, curve: 0 });
      } else {
        const p = pathPointAt(track, track.def.shortcut.to * track.count + (idx - shorts.length + 1) * SEG_STEP);
        segs.push({ x: p.x, y: p.y, nx: p.nx, ny: p.ny, elev: p.elev, prog: p.progress, curve: p.curve });
      }
    }
    return segs;
  }
  for (let j = 0; j <= SEG_COUNT; j++) {
    const p = pathPointAt(track, base + j * SEG_STEP);
    segs.push({ x: p.x, y: p.y, nx: p.nx, ny: p.ny, elev: p.elev, prog: base + j * SEG_STEP, curve: p.curve });
  }
  return segs;
}

function drawSky(ctx, race, view) {
  const pal = race.track.def.palette, weather = race.track.def.weather;
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
  grad.addColorStop(0, pal.skyTop); grad.addColorStop(1, pal.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.width, HORIZON + 40);
  let sunX = 640 + ((race.skyOffset * 0.35) % 1400);
  if (sunX < -200) sunX += 1400; if (sunX > 1480) sunX -= 1400;
  ctx.save(); ctx.fillStyle = pal.sun; ctx.globalAlpha = weather === 'fog' ? 0.35 : 0.95;
  ctx.beginPath(); ctx.arc(sunX, weather === 'night' ? 84 : 108, weather === 'night' ? 26 : 34, 0, Math.PI * 2); ctx.fill();
  if (weather === 'night') {
    ctx.fillStyle = pal.skyTop;
    ctx.beginPath(); ctx.arc(sunX + 12, 76, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 40; i++) ctx.fillRect((i * 173 + 40) % view.width, (i * 97) % 180, 2, 2);
  }
  ctx.restore();
  if (weather === 'clear' || weather === 'dust') {
    ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 263 + race.skyOffset * 0.6 + race.time * 4) % (view.width + 320)) - 160, cy = 40 + (i * 47) % 110;
      ctx.beginPath(); ctx.ellipse(cx, cy, 74, 17, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  for (const [amp, base, alpha] of [[26, 10, 0.55], [16, 2, 0.9]]) {
    ctx.save(); ctx.fillStyle = pal.hill; ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.moveTo(0, HORIZON + 6);
    for (let x = 0; x <= view.width; x += 32) {
      ctx.lineTo(x, HORIZON - base - amp * (0.5 + 0.5 * Math.sin((x + race.skyOffset * (amp > 20 ? 0.8 : 1.6)) * 0.012 + amp)));
    }
    ctx.lineTo(view.width, HORIZON + 6); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  const wg = ctx.createLinearGradient(0, HORIZON, 0, view.height);
  wg.addColorStop(0, pal.water); wg.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = wg;
  ctx.fillRect(0, HORIZON, view.width, view.height - HORIZON);
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = HORIZON + 14 + ((i * 53 + race.player.progress * 2.2) % (view.height - HORIZON - 20)), x = (i * 211) % view.width;
    ctx.beginPath(); ctx.moveTo(x - 30, y); ctx.quadraticCurveTo(x, y - 4, x + 30, y); ctx.stroke();
  }
  ctx.restore();
}

function drawRoad(ctx, race, segs, cam) {
  const track = race.track, pal = track.def.palette, half = track.def.halfWidth, pit = track.pit;
  const proj = segs.map((s) => {
    const c = project(cam, s.x, s.y, s.elev);
    return c ? { ...s, sx: c.x, sy: c.y, scale: c.scale, z: c.z } : null;
  });
  for (let j = SEG_COUNT - 1; j >= 0; j--) {
    const a = proj[j], b = proj[j + 1];
    if (!a || !b || b.sy > a.sy + 2) continue;
    const frac = ((a.prog % track.count) + track.count) % track.count / track.count;
    const bf = ((b.prog % track.count) + track.count) % track.count / track.count;
    const parity = Math.floor(a.prog / SEG_STEP) % 2 === 0;
    const Q = (o1, o2, fill) => quad(ctx, a.sx + o1 * a.scale, a.sy, a.sx + o2 * a.scale, a.sy, b.sx + o2 * b.scale, b.sy, b.sx + o1 * b.scale, b.sy, fill);
    Q(-half - 30, half + 30, parity ? pal.stone : shade(pal.stone, 0.93));
    const kerb = parity ? pal.kerbA : pal.kerbB;
    Q(-half - 10, -half + 1, kerb); Q(half - 1, half + 10, kerb);
    Q(-half, half, parity ? pal.road : shade(pal.road, 0.94));
    const surf = surfaceOf(track, frac);
    if (surf === 'wet') {
      ctx.save(); ctx.globalAlpha = 0.5; Q(-half, half, pal.wet);
      ctx.globalAlpha = 0.16; Q(-half * 0.7, half * 0.7, '#bfe6ff'); ctx.restore();
    }
    if (surf === 'pad') { ctx.save(); ctx.globalAlpha = 0.8; Q(-half * 0.55, half * 0.55, '#40e0ff'); ctx.restore(); }
    Q(-half + 2, -half + 5, pal.roadEdge); Q(half - 5, half - 2, pal.roadEdge);
    if (parity) Q(-1.6, 1.6, 'rgba(255,255,255,0.4)');
    for (let si = 1; si < 3; si++) if (frac < si / 3 && bf >= si / 3) Q(-half, half, ['#ffd94d', '#40e0ff', '#ff7ab0'][si]);
    if (frac >= pit.entry || frac <= pit.exit) {
      Q(half + 12, pit.offset + pit.halfLane, '#454f5c');
      Q(half + 12, half + 15, '#ffd94d');
    }
    if (Math.floor(a.prog / track.count) !== Math.floor(b.prog / track.count) || frac > 0.998) {
      for (let c = 0; c < 10; c++) {
        const o1 = -half + (c / 10) * half * 2, o2 = -half + ((c + 1) / 10) * half * 2;
        Q(o1, o2, c % 2 === 0 ? '#f5f7fa' : '#14181f');
      }
    }
  }
  return proj;
}

function drawGantry(ctx, race, seg, label, accent, lights) {
  if (!seg || seg.scale < 0.22) return;
  const half = race.track.def.halfWidth, w = (half + 16) * seg.scale, postH = 52 * seg.scale, sc = seg.scale;
  ctx.save(); ctx.fillStyle = '#20262f';
  ctx.fillRect(seg.sx - w - 3 * sc, seg.sy - postH, 6 * sc, postH);
  ctx.fillRect(seg.sx + w - 3 * sc, seg.sy - postH, 6 * sc, postH);
  ctx.fillRect(seg.sx - w - 3 * sc, seg.sy - postH - 10 * sc, (w + 3 * sc) * 2, 11 * sc);
  ctx.fillStyle = accent;
  ctx.fillRect(seg.sx - w - 3 * sc, seg.sy - postH - 10 * sc, (w + 3 * sc) * 2, 3.2 * sc);
  if (lights) lights.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(seg.sx + (i - (lights.length - 1) / 2) * 13 * sc, seg.sy - postH - 4.5 * sc, 3.4 * sc, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#eef6fb';
  ctx.font = `900 ${Math.max(9, Math.min(30, 8.5 * sc))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, seg.sx, seg.sy - postH - 14 * sc);
  ctx.restore();
}

function drawTrackFurniture(ctx, race, proj) {
  const track = race.track, pal = track.def.palette;
  const lapBase = Math.round((proj[0] ? proj[0].prog : 0) / track.count) * track.count;
  const findSeg = (prog) => {
    let best = null, bestD = Infinity;
    for (const s of proj) {
      if (!s) continue;
      const d = Math.abs(s.prog - prog);
      if (d < bestD) { bestD = d; best = s; }
    }
    return bestD <= SEG_STEP + 1 ? best : null;
  };
  const startSeg = findSeg(lapBase);
  if (startSeg) {
    drawGantry(ctx, race, startSeg, 'START · FINISH', pal.accent, ['#f5f7fa', '#14181f', '#f5f7fa', '#14181f', '#f5f7fa']);
    if (startSeg.scale > 0.5) { // grandstand beside the line
      const sc = startSeg.scale, gx = startSeg.sx - (track.def.halfWidth + 58) * sc, gw = 64 * sc, gh = 30 * sc;
      ctx.save(); ctx.fillStyle = '#2b3442';
      ctx.fillRect(gx - gw / 2, startSeg.sy - gh, gw, gh);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(gx - gw / 2, startSeg.sy - gh, gw, 4 * sc);
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = ['#ffd94d', '#7fd4ff', '#ff8a7a', '#e8fff9'][i % 4];
        ctx.fillRect(gx - gw / 2 + 4 + (i % 12) * (gw / 13), startSeg.sy - gh + 7 * sc + Math.floor(i / 12) * 8 * sc, 3.4 * sc, 3.4 * sc);
      }
      ctx.restore();
    }
  }
  const gateSeg = findSeg(track.def.shortcut.from * track.count + lapBase);
  if (gateSeg) {
    const gate = gateStateAt(track, race.time);
    const lamp = gate.state === 'open' ? '#3dff8a' : gate.state === 'closing' ? '#ffb03a' : '#ff4d4d';
    drawGantry(ctx, race, gateSeg, 'LOCK GATE', pal.accent, [lamp, lamp, lamp]);
    if (gate.open01 < 0.98 && gateSeg.scale > 0.3) {
      const w = track.def.halfWidth * gateSeg.scale, door = w * (1 - gate.open01);
      ctx.save(); ctx.fillStyle = '#57636f';
      ctx.fillRect(gateSeg.sx - w, gateSeg.sy - 26 * gateSeg.scale, door, 26 * gateSeg.scale);
      ctx.fillRect(gateSeg.sx + w - door, gateSeg.sy - 26 * gateSeg.scale, door, 26 * gateSeg.scale);
      ctx.fillStyle = '#ffd94d';
      ctx.fillRect(gateSeg.sx - w, gateSeg.sy - 14 * gateSeg.scale, door, 3 * gateSeg.scale);
      ctx.fillRect(gateSeg.sx + w - door, gateSeg.sy - 14 * gateSeg.scale, door, 3 * gateSeg.scale);
      ctx.restore();
    }
  }
  for (const surge of track.surges) {
    const seg = findSeg(surge.progress + lapBase);
    if (!seg) continue;
    const green = surgeStateAt(surge, race.time) === 'green';
    drawGantry(ctx, race, seg, 'SURGE', green ? '#3dff8a' : '#ff4d4d', [green ? '#3dff8a' : '#ff4d4d']);
  }
  for (const corner of track.corners) {
    const seg = findSeg(corner.sample.progress + lapBase);
    if (!seg || seg.scale < 0.32) continue;
    const bx = seg.sx + corner.side * (track.def.halfWidth + 20) * seg.scale;
    const font = Math.max(9, Math.min(24, 7.5 * seg.scale));
    ctx.save();
    ctx.font = `800 ${font}px system-ui, sans-serif`;
    const w = ctx.measureText(corner.name.toUpperCase()).width + 16, h = font + 10;
    ctx.fillStyle = '#20262f';
    ctx.fillRect(bx - 2, seg.sy - 14 * seg.scale, 4, 14 * seg.scale);
    ctx.fillStyle = 'rgba(10,18,28,0.92)';
    ctx.beginPath(); ctx.roundRect(bx - w / 2, seg.sy - 14 * seg.scale - h, w, h, 5); ctx.fill();
    ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#eef6fb'; ctx.textAlign = 'center';
    ctx.fillText(corner.name.toUpperCase(), bx, seg.sy - 14 * seg.scale - h / 2 + font * 0.36);
    ctx.restore();
  }
}

function drawSceneryBillboard(ctx, race, item, p) {
  const pal = race.track.def.palette, s = item.size * p.scale, x = p.x, y = p.y;
  const R = (dx, dy, w, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(x + dx * s, y + dy * s, w * s, h * s); };
  const C = (dx, dy, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); ctx.fill(); };
  ctx.save();
  if (item.kind === 'tree') {
    R(-1.6, -12, 3.2, 12, '#5a4028');
    C(0, -22, 13, pal.grass); C(-9, -15, 9, pal.grass); C(9, -15, 9, pal.grass);
  } else if (item.kind === 'lamp') {
    R(-1.2, -30, 2.4, 30, '#2b3442');
    C(0, -33, 4, '#ffe9a3');
    if (race.track.def.weather === 'night' || race.track.def.weather === 'fog') { ctx.save(); ctx.globalAlpha = 0.25; C(0, -33, 11, '#ffe9a3'); ctx.restore(); }
  } else if (item.kind === 'house') {
    R(-14, -20, 28, 20, '#cbb79a');
    ctx.fillStyle = '#8a4a35';
    ctx.beginPath(); ctx.moveTo(x - 17 * s, y - 20 * s); ctx.lineTo(x, y - 32 * s); ctx.lineTo(x + 17 * s, y - 20 * s); ctx.closePath(); ctx.fill();
    R(-4, -12, 7, 6, '#ffd94d');
  } else if (item.kind === 'crane') {
    ctx.strokeStyle = '#39424f'; ctx.lineWidth = Math.max(1.4, 3 * s);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 44 * s); ctx.lineTo(x + 30 * s, y - 44 * s); ctx.stroke();
    ctx.lineWidth = Math.max(1, 1.6 * s);
    ctx.beginPath(); ctx.moveTo(x + 25 * s, y - 44 * s); ctx.lineTo(x + 25 * s, y - 30 * s); ctx.stroke();
    R(19, -30, 12, 8, '#e08a2e');
  } else if (item.kind === 'sailboat') {
    ctx.fillStyle = '#7a4a2e';
    ctx.beginPath(); ctx.moveTo(x - 13 * s, y - 4 * s); ctx.lineTo(x + 13 * s, y - 4 * s); ctx.lineTo(x + 8 * s, y + 2 * s); ctx.lineTo(x - 8 * s, y + 2 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = Math.max(1, 1.8 * s);
    ctx.beginPath(); ctx.moveTo(x, y - 4 * s); ctx.lineTo(x, y - 30 * s); ctx.stroke();
    ctx.fillStyle = '#f4f8fb';
    ctx.beginPath(); ctx.moveTo(x + 1.5 * s, y - 29 * s); ctx.lineTo(x + 12 * s, y - 5 * s); ctx.lineTo(x + 1.5 * s, y - 5 * s); ctx.closePath(); ctx.fill();
  } else if (item.kind === 'buoy') {
    C(0, -3, 5, '#e8452c'); R(-5, -4.5, 10, 3, '#fff');
  } else if (item.kind === 'lighthouse') {
    ctx.fillStyle = '#eef2f5';
    ctx.beginPath(); ctx.moveTo(x - 7 * s, y); ctx.lineTo(x - 4.5 * s, y - 52 * s); ctx.lineTo(x + 4.5 * s, y - 52 * s); ctx.lineTo(x + 7 * s, y); ctx.closePath(); ctx.fill();
    R(-6, -18, 12, 8, '#d84a35'); R(-5, -36, 10, 8, '#d84a35'); R(-5.5, -60, 11, 8, '#20262f');
    C(0, -56, 3.4, '#ffe9a3');
    if (['night', 'fog', 'storm'].includes(race.track.def.weather)) {
      ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#ffe9a3';
      ctx.beginPath(); ctx.moveTo(x, y - 56 * s); ctx.lineTo(x + 90 * s, y - 44 * s); ctx.lineTo(x + 90 * s, y - 68 * s); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  } else { // chevron board pointing into the bend
    R(-1.6, -16, 3.2, 16, '#232b36'); R(-12, -31, 24, 15, '#f4f6f8');
    ctx.fillStyle = '#d84a35';
    const dir = item.side < 0 ? 1 : -1;
    for (let i = 0; i < 2; i++) {
      const cx0 = x + dir * (i * 8 - 4) * s;
      ctx.beginPath();
      ctx.moveTo(cx0 - dir * 3 * s, y - 28 * s); ctx.lineTo(cx0 + dir * 2 * s, y - 23.5 * s); ctx.lineTo(cx0 - dir * 3 * s, y - 19 * s);
      ctx.lineTo(cx0 - dir * 5.5 * s, y - 23.5 * s); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

// Rear view of a car at (cx, groundY), body width w. opts: slip yaw, boost
// flames, brake lights, ghost alpha. Damage scuffs come from car.damage.
export function drawCarRear(ctx, car, cx, groundY, w, opts = {}) {
  const paint = car.paint, sil = car.spec.sil || 'round';
  const h = w * (sil === 'blunt' ? 0.62 : sil === 'wedge' ? 0.44 : sil === 'muscle' ? 0.56 : 0.52);
  ctx.save();
  ctx.translate(cx, groundY);
  if (opts.slip) ctx.rotate(opts.slip * 0.5);
  if (opts.alpha) ctx.globalAlpha = opts.alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(0, 2, w * 0.56, w * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  if (opts.boosting) {
    const fl = w * (opts.overboost ? 0.3 : 0.2) * (0.85 + 0.3 * Math.sin(performance.now() / 40));
    for (const ex of [-w * 0.22, w * 0.22]) {
      ctx.fillStyle = opts.overboost ? '#ff7a2f' : '#ff9f43';
      ctx.beginPath(); ctx.ellipse(ex, -h * 0.12 + fl * 0.45, w * 0.055, fl * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath(); ctx.ellipse(ex, -h * 0.12 + fl * 0.3, w * 0.03, fl * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  const ww = w * 0.16, wh = h * 0.52;
  ctx.fillStyle = '#101318';
  ctx.fillRect(-w * 0.52, -wh, ww, wh); ctx.fillRect(w * 0.52 - ww, -wh, ww, wh);
  ctx.fillStyle = '#3a424e';
  ctx.fillRect(-w * 0.52 + ww * 0.3, -wh * 0.7, ww * 0.4, wh * 0.4);
  ctx.fillRect(w * 0.52 - ww * 0.7, -wh * 0.7, ww * 0.4, wh * 0.4);
  const topW = sil === 'wedge' ? 0.34 : sil === 'sleek' ? 0.42 : sil === 'blunt' ? 0.48 : 0.44;
  ctx.fillStyle = paint.body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, -h * 0.08); ctx.lineTo(-w * 0.5, -h * 0.62);
  ctx.quadraticCurveTo(-w * 0.5, -h * 0.86, -w * topW, -h * 0.92);
  ctx.lineTo(w * topW, -h * 0.92);
  ctx.quadraticCurveTo(w * 0.5, -h * 0.86, w * 0.5, -h * 0.62);
  ctx.lineTo(w * 0.5, -h * 0.08);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = Math.max(1, w * 0.008); ctx.stroke();
  ctx.fillStyle = paint.accent;
  ctx.beginPath();
  ctx.moveTo(-w * topW * 0.82, -h * 0.9); ctx.lineTo(w * topW * 0.82, -h * 0.9);
  ctx.lineTo(w * topW * 0.95, -h * 0.66); ctx.lineTo(-w * topW * 0.95, -h * 0.66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(180,230,255,0.8)';
  ctx.fillRect(-w * topW * 0.7, -h * 0.86, w * topW * 1.4, h * 0.1);
  ctx.fillStyle = paint.trim;
  ctx.fillRect(-w * 0.5, -h * 0.34, w, h * 0.09);
  if (sil === 'blunt' || sil === 'muscle') {
    ctx.fillStyle = paint.accent;
    ctx.fillRect(-w * 0.3, -h * 1.02, w * 0.09, h * 0.14);
    ctx.fillRect(w * 0.21, -h * 1.02, w * 0.09, h * 0.14);
  } else {
    const wingW = sil === 'drift' ? 1.14 : 1.02;
    ctx.fillStyle = paint.accent;
    ctx.fillRect(-w * 0.3, -h * 1.06, w * 0.05, h * 0.16);
    ctx.fillRect(w * 0.25, -h * 1.06, w * 0.05, h * 0.16);
    ctx.fillRect(-w * wingW / 2, -h * 1.12, w * wingW, h * 0.09);
    ctx.fillStyle = paint.trim;
    ctx.fillRect(-w * wingW / 2, -h * 1.12, w * wingW, h * 0.03);
  }
  ctx.fillStyle = opts.brake ? '#ff3b30' : '#a32318';
  ctx.fillRect(-w * 0.46, -h * 0.52, w * 0.2, h * 0.09);
  ctx.fillRect(w * 0.26, -h * 0.52, w * 0.2, h * 0.09);
  if (opts.brake) {
    ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#ff6b5e';
    ctx.fillRect(-w * 0.48, -h * 0.56, w * 0.24, h * 0.17);
    ctx.fillRect(w * 0.24, -h * 0.56, w * 0.24, h * 0.17);
    ctx.restore();
  }
  ctx.fillStyle = '#f5f7fa';
  ctx.beginPath(); ctx.arc(0, -h * 0.42, w * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14181f';
  ctx.font = `900 ${Math.max(8, w * 0.13)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), 0, -h * 0.42 + 1);
  if (car.damage > 30) {
    ctx.save(); ctx.globalAlpha = Math.min(0.75, (car.damage - 20) / 90); ctx.fillStyle = '#14181f';
    ctx.fillRect(-w * 0.48, -h * 0.3, w * 0.16, h * 0.05);
    ctx.fillRect(w * 0.3, -h * 0.2, w * 0.18, h * 0.05);
    ctx.fillRect(-w * 0.2, -h * 0.62, w * 0.12, h * 0.04);
    ctx.restore();
  }
  ctx.restore();
}

export function drawCarHero(ctx, car, cx, groundY, w) {
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, groundY + 6, w * 0.62, w * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawCarRear(ctx, car, cx, groundY, w, { brake: true });
}

function drawParticlesChase(ctx, race, cam) {
  const elev = elevationAt(race.player.progress);
  ctx.save();
  for (const p of race.particles) {
    if (p.kind === 'flame') continue; // exhaust flames are drawn on the cars
    const pr = project(cam, p.x, p.y, elev);
    if (!pr || pr.z < 24) continue;
    const a = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.kind === 'spray' ? `rgba(210,240,255,${0.55 * a})`
      : p.kind === 'dust' ? `rgba(214,188,140,${0.4 * a})`
      : p.kind === 'flame' ? `rgba(255,160,60,${0.8 * a})`
      : p.kind === 'spark' ? `rgba(255,190,60,${0.95 * a})`
      : p.kind === 'dmg' ? `rgba(40,42,48,${0.5 * a})`
      : `rgba(225,230,238,${0.3 * a})`;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y - 4 * pr.scale, Math.min(13, Math.max(1.2, p.size * pr.scale * 0.42 * (1.6 - a * 0.6))), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWeather(ctx, race, view) {
  const weather = race.track.def.weather;
  ctx.save();
  if (weather === 'rain' || weather === 'storm') {
    const storm = weather === 'storm';
    ctx.strokeStyle = storm ? 'rgba(200,235,255,0.55)' : 'rgba(190,225,255,0.4)';
    ctx.lineWidth = storm ? 1.8 : 1.4;
    const t = race.time * (storm ? 860 : 620);
    for (let i = 0; i < (storm ? 150 : 90); i++) {
      const x = ((i * 137 + t * 0.35) % (view.width + 60)) - 30, y = ((i * 211 + t) % (view.height + 60)) - 30;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (storm ? 7 : 4), y + (storm ? 17 : 13)); ctx.stroke();
    }
    if (storm && race.time % 7 > 6.55 && race.time % 7 < 6.72) {
      ctx.fillStyle = 'rgba(220,240,255,0.22)';
      ctx.fillRect(0, 0, view.width, view.height);
    }
  } else if (weather === 'dust') {
    ctx.fillStyle = 'rgba(232,190,120,0.07)';
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.ellipse(((i * 311 + race.time * 46) % (view.width + 240)) - 120, (i * 173) % view.height, 130, 34, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'fog') {
    for (let i = 0; i < 12; i++) {
      const x = ((i * 263 + race.time * 22) % (view.width + 360)) - 180, y = (i * 149) % view.height;
      const g = ctx.createRadialGradient(x, y, 10, x, y, 190);
      g.addColorStop(0, 'rgba(220,235,240,0.16)'); g.addColorStop(1, 'rgba(220,235,240,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(x, y, 210, 80, 0.15, 0, Math.PI * 2); ctx.fill();
    }
    const fg = ctx.createLinearGradient(0, HORIZON - 60, 0, HORIZON + 190);
    fg.addColorStop(0, 'rgba(207,221,226,0.55)'); fg.addColorStop(1, 'rgba(207,221,226,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, HORIZON - 60, view.width, 250);
  } else if (weather === 'night') {
    ctx.fillStyle = 'rgba(4,8,20,0.18)';
    ctx.fillRect(0, 0, view.width, view.height);
  }
  ctx.restore();
}

function drawSpeedLines(ctx, race, view) {
  const car = race.player;
  if (race.state === 'menu' || car.speed < 290) return;
  const st = Math.min(1, (car.speed - 290) / 160) * (car.boosting ? 1 : 0.55);
  ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${0.28 * st})`; ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + Math.sin(race.time * 3 + i) * 0.08, r0 = 250 + (i % 5) * 26;
    ctx.beginPath();
    ctx.moveTo(view.width / 2 + Math.cos(a) * r0, view.height / 2 + Math.sin(a) * r0 * 0.62);
    ctx.lineTo(view.width / 2 + Math.cos(a) * (r0 + 44 + st * 60), view.height / 2 + Math.sin(a) * (r0 + 44 + st * 60) * 0.62);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWorld(ctx, race, view) {
  const track = race.track;
  const focus = race.state === 'menu' ? race.leader || race.player : race.player;
  const basePt = pathPointAt(track, focus.progress - 8);
  // Blend the smoothed chase heading with the track tangent so the road
  // always stays in frame, even mid-drift or after a spin.
  const ts = track.samples[((Math.floor(focus.progress) % track.count) + track.count) % track.count];
  const tangent = Math.atan2(ts.ty, ts.tx);
  let hd = (race.chaseHeading || focus.heading) - tangent;
  while (hd > Math.PI) hd -= Math.PI * 2;
  while (hd < -Math.PI) hd += Math.PI * 2;
  const camHeading = tangent + hd * 0.5;
  const cam = {
    x: basePt.x + basePt.nx * focus.lateral * 0.5,
    y: basePt.y + basePt.ny * focus.lateral * 0.5,
    cos: Math.cos(camHeading), sin: Math.sin(camHeading),
    elev: basePt.elev,
  };
  drawSky(ctx, race, view);
  const proj = drawRoad(ctx, race, buildSegments(race, focus), cam);
  drawTrackFurniture(ctx, race, proj);
  const drawables = [];
  const baseProg = ((focus.progress - 8) % track.count + track.count) % track.count;
  for (const item of track.scenery) {
    let rel = item.idx - baseProg;
    if (rel < -track.count / 2) rel += track.count;
    if (rel < -4 || rel > SEG_COUNT * SEG_STEP + 16) continue;
    const p = project(cam, item.x, item.y, elevationAt(item.idx));
    if (p) drawables.push({ z: p.z, kind: 'scenery', item, p });
  }
  for (const car of race.cars) {
    if (car === focus && race.state !== 'menu') continue;
    const p = project(cam, car.x, car.y, elevationAt(car.progress));
    if (p && p.z > 18) drawables.push({ z: p.z, kind: 'car', car, p });
  }
  if (race.ghostPos && race.state !== 'menu') {
    const p = project(cam, race.ghostPos.x, race.ghostPos.y, elevationAt(focus.progress));
    if (p) drawables.push({ z: p.z, kind: 'ghost', p });
  }
  drawables.sort((a, b) => b.z - a.z);
  // Name labels only for the four nearest rivals, staggered so they never stack.
  drawables.filter((d) => d.kind === 'car' && d.p.z < 320 && d.p.scale > 0.7).slice(-4)
    .forEach((d, i) => { d.labelDy = (i % 2) * 16; });
  for (const d of drawables) {
    if (d.kind === 'scenery') {
      drawSceneryBillboard(ctx, race, d.item, d.p);
    } else if (d.kind === 'ghost') {
      drawCarRear(ctx, { spec: race.player.spec, paint: { body: '#7fe8ff', trim: '#eaffff', accent: '#1c6e8a' }, number: race.player.number, damage: 0 }, d.p.x, d.p.y, Math.max(14, 38 * d.p.scale), { alpha: 0.45 });
      if (d.p.scale > 0.8) {
        ctx.save(); ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#7fe8ff';
        ctx.fillText('GHOST', d.p.x, d.p.y - 30 * d.p.scale); ctx.restore();
      }
    } else {
      const car = d.car, w = Math.min(190, Math.max(12, car.spec.width * 1.8 * d.p.scale));
      let dh = car.heading - camHeading;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      drawCarRear(ctx, car, d.p.x, d.p.y, w, { slip: car.drifting ? car.slip : dh * 0.4, boosting: car.boosting, overboost: car.overboostT > 0, brake: car.brakeVis > 0 });
      if (d.labelDy !== undefined) {
        ctx.save(); ctx.font = '700 10.5px system-ui, sans-serif'; ctx.textAlign = 'center';
        const label = car.isPlayer ? 'YOU' : car.name, tw = ctx.measureText(label).width + 8;
        ctx.fillStyle = 'rgba(8,12,18,0.55)';
        ctx.fillRect(d.p.x - tw / 2, d.p.y - w * 0.62 - 16 - d.labelDy, tw, 13);
        ctx.fillStyle = car.isPlayer ? '#ffd94d' : 'rgba(255,255,255,0.92)';
        ctx.fillText(label, d.p.x, d.p.y - w * 0.62 - 5.5 - d.labelDy);
        ctx.restore();
      }
    }
  }
  drawParticlesChase(ctx, race, cam);
  if (race.state !== 'menu') {
    const p = race.player;
    const pr = project(cam, p.x, p.y, elevationAt(p.progress));
    const px = pr ? 640 + (pr.x - 640) * 0.82 : 640;
    const py = pr ? Math.min(view.height - 26, pr.y + 26) : view.height - 30;
    const w = Math.max(205, Math.min(265, p.spec.width * 2 * (pr ? pr.scale : 5.4)));
    let dh = p.heading - camHeading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    const weather = track.def.weather;
    if (weather === 'night' || weather === 'fog') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(px, py - 30, 8, px + dh * 60, py - 260, 300);
      g.addColorStop(0, 'rgba(255,240,190,0.3)'); g.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(px - w * 0.3, py - 20); ctx.lineTo(px + dh * 80 - 150, py - 300);
      ctx.lineTo(px + dh * 80 + 150, py - 300); ctx.lineTo(px + w * 0.3, py - 20);
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    if (p.slipping) {
      ctx.save(); ctx.strokeStyle = 'rgba(160,230,255,0.6)'; ctx.lineWidth = 2.4;
      for (let i = -2; i <= 2; i++) {
        if (i === 0) continue;
        const x0 = px + i * w * 0.34;
        ctx.beginPath(); ctx.moveTo(x0, py - 130 - Math.abs(i) * 14); ctx.lineTo(x0 + i * 7, py - 60); ctx.stroke();
      }
      ctx.restore();
    }
    drawCarRear(ctx, p, px, py, w, { slip: p.drifting ? p.slip : dh * 0.45, boosting: p.boosting, overboost: p.overboostT > 0, brake: p.brakeVis > 0 });
    ctx.save();
    const bob = Math.sin(race.time * 5) * 3;
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(px, py - w * 0.66 + bob); ctx.lineTo(px - 9, py - w * 0.66 - 13 + bob); ctx.lineTo(px + 9, py - w * 0.66 - 13 + bob);
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  drawWeather(ctx, race, view);
  drawSpeedLines(ctx, race, view);
  const vg = ctx.createRadialGradient(view.width / 2, view.height / 2, view.height * 0.42, view.width / 2, view.height / 2, view.height * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, view.width, view.height);
}

// Small top-down circuit map for the HUD minimap and menu track cards.
export function drawTrackShape(ctx, track, x, y, w, h, cars) {
  const b = track.bounds, pad = 60;
  const s = Math.min(w / (b.maxX - b.minX + pad * 2), h / (b.maxY - b.minY + pad * 2));
  const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * s, oy = y + h / 2 - ((b.minY + b.maxY) / 2) * s;
  const px = (wx) => ox + wx * s, py = (wy) => oy + wy * s;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(3, track.def.halfWidth * 2 * s);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= track.count; i += 4) {
    const smp = track.samples[i % track.count];
    if (i === 0) ctx.moveTo(px(smp.x), py(smp.y)); else ctx.lineTo(px(smp.x), py(smp.y));
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(64,224,255,0.8)';
  ctx.lineWidth = Math.max(2, track.def.halfWidth * 1.1 * s);
  ctx.beginPath();
  track.shortSamples.forEach((smp, i) => { if (i === 0) ctx.moveTo(px(smp.x), py(smp.y)); else ctx.lineTo(px(smp.x), py(smp.y)); });
  ctx.stroke();
  const st = track.samples[0];
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(px(st.x), py(st.y), 4, 0, Math.PI * 2); ctx.fill();
  if (track.sectors) track.sectors.forEach((sm, i) => {
    if (i === 0) return;
    ctx.fillStyle = ['#ffd94d', '#40e0ff', '#ff7ab0'][i];
    ctx.beginPath(); ctx.arc(px(sm.x), py(sm.y), 3, 0, Math.PI * 2); ctx.fill();
  });
  if (track.pit) {
    const ps = track.samples[Math.floor(track.pit.entry * track.count) % track.count];
    ctx.fillStyle = '#ffd94d';
    ctx.font = '800 8px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PIT', px(ps.x + ps.nx * track.pit.offset), py(ps.y + ps.ny * track.pit.offset) - 4);
  }
  if (cars) for (const car of cars) {
    ctx.fillStyle = car.isPlayer ? '#ffd94d' : car.paint.body;
    ctx.beginPath(); ctx.arc(px(car.x), py(car.y), car.isPlayer ? 4.5 : 3.2, 0, Math.PI * 2); ctx.fill();
    if (car.isPlayer) { ctx.strokeStyle = '#14181f'; ctx.lineWidth = 1.4; ctx.stroke(); }
  }
  ctx.restore();
  return { px, py };
}

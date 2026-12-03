// Rival drivers for LOCKSTEP GP. Each one steers for a point on the racing line,
// brakes for the bend it can see coming, drifts the sharp ones, spends boost on the
// straights, dives for the lock-gate shortcut while the light is green, rides the
// slipstream before slingshotting past, and pits for fresh tyres when the wear
// bites. A whisper of rubber-banding keeps the field honest without making it fake.
import { gateStateAt, pitPointAt, sampleAtProgress } from './tracks.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function curveAhead(track, progress, span) {
  let worst = 0;
  for (let k = 2; k <= span; k += 3) {
    const s = sampleAtProgress(track, progress + k);
    worst = Math.max(worst, Math.abs(s.curve));
  }
  return worst;
}

// The point this driver is aiming at: a racing-line point ahead, or a point on the
// shortcut chord while the gate is open and the car is lined up for it.
export function aimPoint(car, track, time) {
  const look = 13 + car.speed * 0.055;
  const wanted = car.progress + look;
  // Pit call: worn tyres send the car down the pit lane on the start straight.
  if (car.pitting) {
    const f = ((wanted % track.count) + track.count) % track.count / track.count;
    if (f >= 0.86 || f <= 0.12) {
      const p = pitPointAt(track, f);
      return { x: p.x, y: p.y, shortcut: false, pit: true };
    }
  }
  const fromP = track.def.shortcut.from * track.count;
  const toP = track.def.shortcut.to * track.count;
  const gate = gateStateAt(track, time);
  const gateUsable = gate.state === 'open' || (gate.state === 'closing' && gate.left > 1.2);
  const nearShortcut = car.progress > fromP - 90 && car.progress < toP;
  if (gateUsable && nearShortcut && car.aiShortcut !== false) {
    if (wanted >= fromP - 6 && wanted <= toP + 4) {
      let best = track.shortSamples[0];
      let bestD = Infinity;
      for (const s of track.shortSamples) {
        const d = Math.abs(s.progress - wanted);
        if (d < bestD) { bestD = d; best = s; }
      }
      return { x: best.x, y: best.y, shortcut: true };
    }
  }
  const s = sampleAtProgress(track, wanted);
  const off = s.lineOff + (car.aiOffset || 0);
  return { x: s.x + s.nx * off, y: s.y + s.ny * off, shortcut: false };
}

export function driveAI(car, track, race, dt) {
  let aim = aimPoint(car, track, race.time);
  // Off the causeway: aim back at the centreline a short way ahead to rejoin.
  if (car.offroad) {
    const s = sampleAtProgress(track, car.progress + 9);
    aim = { x: s.x, y: s.y, shortcut: false };
  }
  // Traffic: lift off and swing wide when a slower car is right ahead.
  let trafficBrake = false;
  for (const other of race.cars) {
    if (other === car) continue;
    const dxo = other.x - car.x;
    const dyo = other.y - car.y;
    const dist = Math.hypot(dxo, dyo);
    if (dist > 74 || dist === 0) continue;
    const ahead = (dxo * Math.cos(car.heading) + dyo * Math.sin(car.heading)) / dist;
    if (ahead > 0.55) {
      const side = (dxo * -Math.sin(car.heading) + dyo * Math.cos(car.heading)) > 0 ? -1 : 1;
      aim = { x: aim.x - Math.sin(car.heading) * side * -26, y: aim.y + Math.cos(car.heading) * side * -26, shortcut: aim.shortcut };
      if (dist < 46 && car.forwardSpeed > other.forwardSpeed + 6) trafficBrake = true;
    }
  }
  const dx = aim.x - car.x;
  const dy = aim.y - car.y;
  const wantedHeading = Math.atan2(dy, dx);
  const diff = angleWrap(wantedHeading - car.heading);
  const steer = clamp(diff * 2.6, -1, 1);

  const curve = curveAhead(track, car.progress, 40);
  let targetSpeed = car.spec.topSpeed * clamp(1.06 - curve * 0.88, 0.3, 1.0);
  targetSpeed *= car.aiSkill;
  if (car.surface === 'wet') targetSpeed *= 0.8;
  if (car.tyreWear > 65) targetSpeed *= 0.94;
  if (car.offroad) targetSpeed = Math.min(targetSpeed, 140);
  // Pit lane speed limit, and the worn-tyre pit call itself.
  if (car.inPit) targetSpeed = Math.min(targetSpeed, 58);
  if (!car.isPlayer && car.tyreWear > 62 && car.lap >= 2 && !car.finished && car.pitStops === 0) car.pitting = true;
  if (car.tyreWear < 20) car.pitting = false;
  // Gentle rubber-band around the player so the pack stays a race, not a parade.
  if (!car.isPlayer && race.player) {
    const gap = race.player.totalProgress - car.totalProgress;
    targetSpeed *= 1 + clamp(gap * 0.00035, -0.03, 0.045);
  }
  let throttle = 1;
  if (trafficBrake) throttle = -1;
  else if (car.forwardSpeed > targetSpeed + 10) throttle = -1;
  else if (car.forwardSpeed > targetSpeed - 6) throttle = 0.25;
  const handbrake = curve > 0.5 && car.forwardSpeed > targetSpeed * 1.14 && car.aiSkill > 0.94;
  // Slingshot: after riding the slipstream, spend boost and pull out to pass.
  const slingshot = car.slipping && car.slipTime > 1.1 && car.boostCharge > 30;
  const boost = (curve < 0.14 && car.boostCharge > 55 && car.forwardSpeed > 180 && Math.abs(diff) < 0.18 && !trafficBrake) || slingshot;
  // Stuck or facing the wrong way: crawl back toward the centreline.
  if (car.speed < 16 && race.time > 2) {
    const s = sampleAtProgress(track, car.progress + 4);
    const back = Math.atan2(s.y - car.y, s.x - car.x);
    if (Math.abs(angleWrap(back - car.heading)) > 2.2) {
      return { throttle: -1, steer: clamp(angleWrap(back - car.heading) * -1.4, -1, 1), handbrake: false, boost: false };
    }
    return { throttle: 1, steer, handbrake: false, boost: false };
  }
  return { throttle, steer, handbrake, boost };
}

// The screenshot autopilot: the same rival brain, tuned a touch keener, with an
// optional scripted handbrake so the drift scene really drifts.
export function autopilotInput(car, track, race, opts = {}) {
  const input = driveAI(car, track, race, 0);
  if (opts.drift) {
    const curve = curveAhead(track, car.progress, 18);
    if (curve > 0.2 && car.forwardSpeed > 125) {
      input.handbrake = true;
      input.throttle = 1;
      input.steer = Math.max(-1, Math.min(1, input.steer * 1.25));
    }
    if (car.boostCharge > 65 && curve < 0.22) input.boost = true;
  }
  if (opts.boost && car.boostCharge > 25) input.boost = true;
  return input;
}

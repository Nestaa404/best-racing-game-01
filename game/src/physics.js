// Car physics for LOCKSTEP GP: a velocity-vector model split into forward and lateral
// parts. Grip bleeds the lateral part away; the handbrake loosens that grip so the car
// drifts, and drifting charges the boost that the surge gates and pads top up. Garage
// upgrades arrive as car.mods multipliers, the slipstream as env.slip, and worn tyres
// bleed grip through env.gripMul (the wear itself is tracked by the race).
export function createCar(spec, paint, name, isPlayer, number) {
  return {
    spec,
    paint,
    name,
    isPlayer,
    number,
    x: 0,
    y: 0,
    heading: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    forwardSpeed: 0,
    slip: 0,
    steerVis: 0,
    drifting: false,
    driftTime: 0,
    driftScore: 0,
    boostCharge: 35,
    boosting: false,
    surface: 'road',
    offroad: false,
    topSpeedSeen: 0,
    progress: 0,
    lap: 1,
    sector: 0,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    finished: false,
    finishTime: 0,
    hint: -1,
    lateral: 0,
    scrape: 0,
    aiSeed: 0,
    aiLine: 0,
    aiSkill: 1,
    wrongWay: 0,
    // v2 systems: garage mods, tyre wear, slipstream, pit service, race stats.
    mods: { top: 1, accel: 1, grip: 1, boost: 1, wear: 1, charge: 1 },
    tyreWear: 0,
    slipping: false,
    slipTime: 0,
    inPit: false,
    pitServiceT: 0,
    pitStops: 0,
    pitting: false,
    shortcutUses: 0,
    onShortcut: false,
    sectorIdx: 0,
    sectorStart: 0,
    sectors: [0, 0, 0],
    bestSectors: [0, 0, 0],
    lastSector: 0,
    lastSectorDelta: 0,
    purpleSectors: 0,
    cleanLaps: 0,
    lapOffroadT: 0,
    positionsGained: 0,
    startPosition: 0,
    surgeHits: 0,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// env: { gripMul, dragMul, surge } from the surface under the car this step.
// Velocity lives in world space: steering turns the nose, and grip is the force
// that drags the velocity around to follow it. Loosen the grip (handbrake, wet
// stone) and the velocity lags behind the nose — that lag is the drift.
export function stepCar(car, input, dt, env) {
  const spec = car.spec;
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const nx = -fy;
  const ny = fx;
  let vf = car.vx * fx + car.vy * fy;
  let vl = car.vx * nx + car.vy * ny;

  const mods = car.mods || { top: 1, accel: 1, grip: 1, boost: 1, wear: 1, charge: 1 };
  car.boosting = Boolean(input.boost) && car.boostCharge > 0.5 && vf > 30;
  if (car.boosting) car.boostCharge = Math.max(0, car.boostCharge - 36 * dt);
  // Slipstream: tucked behind a rival the air does some of the work.
  const slipBonus = env.slip ? 20 : 0;
  const topSpeed = spec.topSpeed * mods.top + (car.boosting ? 96 : 0) + slipBonus;

  if (input.throttle > 0) {
    const pull = spec.accel * mods.accel * input.throttle * (vf < topSpeed ? 1 - Math.max(0, vf) / (topSpeed * 1.35) : 0);
    vf += Math.max(0, pull) * dt;
  } else if (input.throttle < 0) {
    if (vf > 12) vf -= spec.brake * dt;
    else vf = Math.max(-70, vf - 90 * dt);
  }
  if (car.boosting) vf += spec.boostPower * mods.boost * dt;
  if (env.slip && vf > 120) vf += 85 * dt;
  if (env.surge) vf += 320 * dt;
  // Rolling drag, heavier off the causeway and heaviest in the canal water.
  vf -= vf * 0.32 * env.dragMul * dt;
  if (vf > topSpeed) vf -= (vf - topSpeed) * 1.6 * dt;

  const grip = spec.grip * mods.grip * env.gripMul * (input.handbrake ? 0.15 : 1);
  vl *= Math.exp(-grip * dt);
  if (input.handbrake && vf > 60) vf -= 55 * dt;

  car.vx = fx * vf + nx * vl;
  car.vy = fy * vf + ny * vl;

  const speedFactor = clamp(vf / 70, -1, 1);
  const steerRate = spec.steer * (input.handbrake ? 1.45 : 1) * (1 - Math.min(0.3, Math.abs(vf) / 1500));
  car.heading += input.steer * steerRate * speedFactor * dt;
  car.steerVis += (input.steer - car.steerVis) * Math.min(1, dt * 14);

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  car.forwardSpeed = vf;
  car.speed = Math.hypot(car.vx, car.vy);
  car.slip = car.speed > 8 ? Math.atan2(vl, Math.abs(vf) + 1) : 0;
  car.topSpeedSeen = Math.max(car.topSpeedSeen, car.speed);

  const wasDrifting = car.drifting;
  car.drifting = Math.abs(car.slip) > 0.13 && car.speed > 105 && !car.offroad;
  if (car.drifting) {
    car.driftTime += dt;
    car.driftScore += Math.abs(car.slip) * car.speed * dt * 0.9;
    car.boostCharge = Math.min(100, car.boostCharge + dt * (13 + Math.abs(car.slip) * 26) * mods.charge);
  } else if (wasDrifting && car.driftTime > 0.7) {
    car.driftTime = 0;
  } else {
    car.driftTime = Math.max(0, car.driftTime - dt * 2);
  }
  car.scrape = Math.max(0, car.scrape - dt * 3);
  return car;
}

// Soft circle collision between two cars: they trade a little momentum and scrape paint.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = (a.spec.width + b.spec.width) * 0.62;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minDist * minDist || d2 === 0) return false;
  const d = Math.sqrt(d2);
  const ux = dx / d;
  const uy = dy / d;
  const push = (minDist - d) / 2;
  a.x -= ux * push;
  a.y -= uy * push;
  b.x += ux * push;
  b.y += uy * push;
  const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
  if (rel < 0) {
    const impulse = -rel * 0.55;
    a.vx -= ux * impulse;
    a.vy -= uy * impulse;
    b.vx += ux * impulse;
    b.vy += uy * impulse;
  }
  a.scrape = 1;
  b.scrape = 1;
  return true;
}

// Push a car out of a barrier segment (the shut lock gate). Returns true on contact.
export function collideSegment(car, x1, y1, x2, y2, radius) {
  const ex = x2 - x1;
  const ey = y2 - y1;
  const len2 = ex * ex + ey * ey || 1;
  let t = ((car.x - x1) * ex + (car.y - y1) * ey) / len2;
  t = clamp(t, 0, 1);
  const px = x1 + ex * t;
  const py = y1 + ey * t;
  const dx = car.x - px;
  const dy = car.y - py;
  const d = Math.hypot(dx, dy);
  if (d >= radius || d === 0) return false;
  const ux = dx / d;
  const uy = dy / d;
  car.x = px + ux * radius;
  car.y = py + uy * radius;
  const into = car.vx * ux + car.vy * uy;
  if (into < 0) {
    car.vx -= ux * into * 1.35;
    car.vy -= uy * into * 1.35;
  }
  car.scrape = 1;
  return true;
}

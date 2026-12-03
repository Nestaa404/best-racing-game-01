// Car physics for LOCKSTEP GP: velocity split into forward/lateral parts;
// grip bleeds the lateral part, the handbrake loosens it into a drift that
// charges boost. Mods (engine/tyres/boost/aero/brakes/armour), slipstream,
// tyre wear, crash damage, drift chain x1..x8, overboost, telemetry (gear,
// RPM, G) all live here.
export function createCar(spec, paint, name, isPlayer, number) {
  return {
    spec, paint, name, isPlayer, number,
    x: 0, y: 0, heading: 0, vx: 0, vy: 0, speed: 0, forwardSpeed: 0, slip: 0, steerVis: 0,
    drifting: false, driftTime: 0, driftScore: 0, boostCharge: 35, boosting: false,
    surface: 'road', offroad: false, topSpeedSeen: 0, progress: 0, lap: 1, sector: 0,
    lapStart: 0, lastLap: 0, bestLap: 0, finished: false, finishTime: 0, hint: -1,
    lateral: 0, scrape: 0, aiSeed: 0, aiLine: 0, aiSkill: 1, wrongWay: 0,
    // Garage mods, tyre wear, slipstream, pit service, race stats.
    mods: { top: 1, accel: 1, grip: 1, boost: 1, wear: 1, charge: 1, aero: 1, brake: 1, armour: 1 },
    tyreWear: 0, slipping: false, slipTime: 0, inPit: false, pitServiceT: 0, pitStops: 0,
    pitting: false, shortcutUses: 0, onShortcut: false, sectorIdx: 0, sectorStart: 0,
    sectors: [0, 0, 0], bestSectors: [0, 0, 0], lastSector: 0, lastSectorDelta: 0,
    purpleSectors: 0, cleanLaps: 0, lapOffroadT: 0, positionsGained: 0, startPosition: 0, surgeHits: 0,
    // Damage (pit repairs it) and the drift chain x1..x8 with overboost.
    damage: 0, damageTaken: 0, chain: 1, chainTimer: 0, maxChain: 1, apexKisses: 0, apexCd: 0,
    driftCleanT: 0, slipContT: 0, slipBumped: false, overboostT: 0, overboosts: 0, hitT: 0,
    // Telemetry readouts.
    gear: 1, rpm: 0.2, gLat: 0, tyreTemp: 72, throttleVis: 0, brakeVis: 0,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// env: { gripMul, dragMul, surge, slip }. Steering turns the nose; grip
// drags velocity after it. Loosen grip and velocity lags — the drift.
export function stepCar(car, input, dt, env) {
  const spec = car.spec;
  const fx = Math.cos(car.heading), fy = Math.sin(car.heading), nx = -fy, ny = fx;
  let vf = car.vx * fx + car.vy * fy, vl = car.vx * nx + car.vy * ny;

  const mods = car.mods || { top: 1, accel: 1, grip: 1, boost: 1, wear: 1, charge: 1, aero: 1, brake: 1, armour: 1 };
  car.throttleVis = input.throttle > 0 ? input.throttle : 0;
  car.brakeVis = input.throttle < 0 && vf > 12 ? 1 : 0;
  car.overboostT = Math.max(0, car.overboostT - dt);
  const overboost = car.overboostT > 0;
  car.boosting = (Boolean(input.boost) && car.boostCharge > 0.5 && vf > 30) || (overboost && vf > 30);
  if (car.boosting && !overboost) car.boostCharge = Math.max(0, car.boostCharge - 36 * dt);
  // Crash damage bleeds top speed and grip until the pit crew repairs it.
  const dmgMul = 1 - (car.damage / 100) * 0.22;
  // Slipstream: tucked behind a rival the air does some of the work.
  const slipBonus = env.slip ? 20 : 0;
  const topSpeed = spec.topSpeed * mods.top * dmgMul + (car.boosting ? 96 : 0) + (overboost ? 62 : 0) + slipBonus;

  if (input.throttle > 0) {
    const pull = spec.accel * mods.accel * input.throttle * (vf < topSpeed ? 1 - Math.max(0, vf) / (topSpeed * 1.35) : 0);
    vf += Math.max(0, pull) * dt;
  } else if (input.throttle < 0) {
    if (vf > 12) vf -= spec.brake * mods.brake * dt;
    else vf = Math.max(-70, vf - 90 * dt);
  }
  if (car.boosting) vf += spec.boostPower * mods.boost * (overboost ? 1.35 : 1) * dt;
  if (env.slip && vf > 120) vf += 85 * dt;
  if (env.surge) vf += 320 * dt;
  // Rolling drag, heavier off the causeway and heaviest in the canal water.
  vf -= vf * 0.32 * env.dragMul * dt;
  if (vf > topSpeed) vf -= (vf - topSpeed) * 1.6 * dt;

  // Aero upgrades add grip that grows with speed; damage takes grip away.
  const aeroMul = 1 + (mods.aero - 1) * clamp(vf / 300, 0, 1);
  const grip = spec.grip * mods.grip * aeroMul * (1 - (car.damage / 100) * 0.18) * env.gripMul * (input.handbrake ? 0.15 : 1);
  vl *= Math.exp(-grip * dt);
  if (input.handbrake && vf > 60) vf -= 55 * dt;

  car.vx = fx * vf + nx * vl; car.vy = fy * vf + ny * vl;
  const speedFactor = clamp(vf / 70, -1, 1);
  const steerRate = spec.steer * (input.handbrake ? 1.45 : 1) * (1 - Math.min(0.3, Math.abs(vf) / 1500));
  car.heading += input.steer * steerRate * speedFactor * dt;
  car.steerVis += (input.steer - car.steerVis) * Math.min(1, dt * 14);
  car.x += car.vx * dt; car.y += car.vy * dt;
  car.forwardSpeed = vf;
  car.speed = Math.hypot(car.vx, car.vy);
  car.slip = car.speed > 8 ? Math.atan2(vl, Math.abs(vf) + 1) : 0;
  car.topSpeedSeen = Math.max(car.topSpeedSeen, car.speed);

  // Telemetry: six gears across the speed range, RPM inside the gear band,
  // lateral G from the sideways velocity the tyres are fighting.
  const gearFrac = clamp(Math.abs(vf) / (spec.topSpeed * 1.15), 0, 0.999);
  car.gear = vf < -2 ? 0 : 1 + Math.floor(gearFrac * 6);
  car.rpm = vf < 2 ? 0.18 : 0.3 + (gearFrac * 6 - Math.floor(gearFrac * 6)) * 0.68;
  car.gLat = clamp(Math.abs(vl) * grip * 0.011 + Math.abs(input.steer) * car.speed * 0.0035, 0, 2.4);
  car.tyreTemp = clamp(66 + car.speed * 0.06 + (car.drifting ? 24 : 0) + car.tyreWear * 0.18 - (car.surface === 'wet' ? 12 : 0), 42, 132);

  const wasDrifting = car.drifting;
  car.drifting = Math.abs(car.slip) > 0.13 && car.speed > 105 && !car.offroad;
  if (car.drifting) {
    car.driftTime += dt;
    car.driftScore += Math.abs(car.slip) * car.speed * dt * 0.9 * car.chain;
    car.boostCharge = Math.min(100, car.boostCharge + dt * (13 + Math.abs(car.slip) * 26) * mods.charge * (spec.chargeMul || 1) * (1 + (car.chain - 1) * 0.18));
  } else car.driftTime = wasDrifting && car.driftTime > 0.7 ? 0 : Math.max(0, car.driftTime - dt * 2);
  car.scrape = Math.max(0, car.scrape - dt * 3);
  car.hitT = Math.max(0, car.hitT - dt);
  return car;
}

// Add crash damage (armour upgrades reduce it) and remember the total taken.
export function addDamage(car, amount) {
  const taken = Math.max(0, amount * (car.mods ? car.mods.armour : 1));
  car.damage = Math.min(100, car.damage + taken);
  car.damageTaken += taken;
  return taken;
}

// Soft circle collision between two cars: they trade momentum, scrape paint,
// and take damage scaled by the closing speed. Returns the impact strength.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = (a.spec.width + b.spec.width) * 0.62;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minDist * minDist || d2 === 0) return 0;
  const d = Math.sqrt(d2);
  const ux = dx / d;
  const uy = dy / d;
  const push = (minDist - d) / 2;
  a.x -= ux * push;
  a.y -= uy * push;
  b.x += ux * push;
  b.y += uy * push;
  const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
  let impact = 0;
  if (rel < 0) {
    impact = -rel;
    const impulse = -rel * 0.55;
    a.vx -= ux * impulse;
    a.vy -= uy * impulse;
    b.vx += ux * impulse;
    b.vy += uy * impulse;
  }
  a.scrape = 1;
  b.scrape = 1;
  if (impact > 14) {
    const dmg = Math.min(11, (impact - 10) * 0.08);
    addDamage(a, dmg);
    addDamage(b, dmg);
    a.hitT = 0.4;
    b.hitT = 0.4;
  }
  return impact;
}

// Push a car out of a barrier segment (the shut lock gate). Scraping the gate
// at speed dents the car too. Returns true on contact.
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
    if (-into > 30) addDamage(car, Math.min(10, (-into - 20) * 0.07));
  }
  car.scrape = 1;
  car.hitT = 0.4;
  return true;
}

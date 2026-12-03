// Race control for LOCKSTEP GP: 12-car grid, countdown, laps, sector splits,
// standings, lock/surge gates, slipstream + overboost, tyre wear, crash
// damage + pit repair, drift chain, ghost, championship points, 16 medals,
// 6 contracts. Owns the sim state; renderer and HUD only read it.
import { CARS, FIELD_SIZE, MEDALS, PAINTS, POINTS, RACE_LAPS, RIVAL_COLORS, RIVAL_NAMES, activeContracts, modsFor } from './config.js';
import { addDamage, createCar, stepCar, collideCars, collideSegment } from './physics.js';
import { driveAI } from './ai.js';
import { buildTrack, gateStateAt, inPitLane, nearestOnTrack, sampleAtProgress, surfaceOf, surgeStateAt } from './tracks.js';
import { makeRng } from './random.js';

export const STATE_MENU = 'menu';
export const STATE_COUNTDOWN = 'countdown';
export const STATE_RACING = 'racing';
export const STATE_FINISHED = 'finished';
export const STATE_DEBRIEF = 'debrief';
export const STATE_UPGRADE = 'upgrade';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createRace(trackDef, playerSpec, seed, demo = false, opts = {}) {
  const track = buildTrack(trackDef, seed);
  const rng = makeRng(seed * 31 + 7);
  const mode = opts.mode || 'sprint';
  const season = opts.season || null;
  const round = opts.round || 0;
  const fieldSize = mode === 'timetrial' ? 1 : FIELD_SIZE;
  const cars = [];
  const paintIdx = season && season.paint ? season.paint % PAINTS.length : 0;
  for (let i = 0; i < fieldSize; i++) {
    const isPlayer = i === fieldSize - 1;
    const spec = isPlayer ? playerSpec : CARS[i % CARS.length];
    const paint = isPlayer ? PAINTS[paintIdx] : RIVAL_COLORS[i % RIVAL_COLORS.length];
    const car = createCar(spec, paint, isPlayer ? 'YOU' : RIVAL_NAMES[i], isPlayer, i + 1);
    car.aiSkill = isPlayer ? 1.0 : 0.88 + rng.next() * 0.11;
    car.aiOffset = rng.range(-16, 16);
    car.aiShortcut = rng.chance(0.8);
    car.avgSpeed = 200;
    // Garage: the player runs owned upgrades; championship rivals develop too.
    if (isPlayer && season) car.mods = modsFor(season.upgrades);
    if (!isPlayer && mode === 'championship') {
      const dev = Math.floor(round / 2);
      car.mods = modsFor({
        engine: Math.min(3, dev), tyres: Math.min(3, Math.floor(round / 3)), boost: Math.min(3, dev),
        aero: Math.min(3, Math.floor(round / 3)), brakes: Math.min(3, dev), armour: Math.min(3, Math.floor(round / 4)),
      });
    }
    cars.push(car);
  }
  const race = {
    track,
    trackDef,
    cars,
    player: cars[fieldSize - 1],
    seed,
    demo,
    mode,
    season,
    round,
    state: STATE_MENU,
    time: 0,
    countdownT: 0,
    countdownStage: 4,
    finishDelay: 0,
    events: [],
    particles: [],
    camera: { x: track.start.x, y: track.start.y, zoom: 1 },
    // Chase-camera state: smoothed heading and sky parallax offset.
    chaseHeading: Math.atan2(track.start.ty, track.start.tx),
    skyOffset: 0,
    standings: [],
    playerPosition: fieldSize,
    lastPlayerPosition: fieldSize,
    gateWas: 'open',
    driftMilestone: 0,
    paused: false,
    // Ghost of the player's best lap, plus the trace of the lap under way.
    ghost: null,
    ghostPos: null,
    ghostDelta: 0,
    lapTrace: [],
    traceT: 0,
    contracts: activeContracts(seed + round * 977),
    contractDone: [],
    medalsEarned: [],
    creditsEarned: 0,
    pointsAwarded: {},
  };
  placeGrid(race);
  updateStandings(race);
  return race;
}

export function placeGrid(race) {
  const { track } = race;
  race.cars.forEach((car, i) => {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const back = 10 + row * 12;
    const s = sampleAtProgress(track, -back);
    car.x = s.x + s.nx * side * 20;
    car.y = s.y + s.ny * side * 20;
    car.heading = Math.atan2(s.ty, s.tx);
    car.progress = ((track.count - back) % track.count);
    car.totalProgress = -back;
    car.prevProgress = car.progress;
    car.hint = Math.floor(car.progress);
    Object.assign(car, {
      vx: 0, vy: 0, speed: 0, forwardSpeed: 0, lap: 1, sector: 3, lapStart: 0, lastLap: 0, bestLap: 0,
      finished: false, finishTime: 0, boostCharge: 35, driftScore: 0, driftTime: 0, topSpeedSeen: 0,
      wrongWay: 0, tyreWear: 0, slipping: false, slipTime: 0, inPit: false, pitServiceT: 0, pitStops: 0,
      pitting: false, shortcutUses: 0, onShortcut: false, sectorIdx: 0, sectorStart: 0,
      sectors: [0, 0, 0], bestSectors: [0, 0, 0], lastSector: 0, lastSectorDelta: 0, purpleSectors: 0,
      cleanLaps: 0, lapOffroadT: 0, positionsGained: 0, startPosition: i + 1, surgeHits: 0, projectedTime: 0,
      damage: 0, damageTaken: 0, chain: 1, chainTimer: 0, maxChain: 1, apexKisses: 0, apexCd: 0,
      driftCleanT: 0, slipContT: 0, overboostT: 0, overboosts: 0, hitT: 0, warnedDamage: false, warnedTyres: false, slipBumped: false,
    });
  });
  race.lapTrace = [];
  race.traceT = 0;
  race.ghostPos = null;
  race.time = 0;
  race.particles.length = 0;
  race.events.length = 0;
  race.driftMilestone = 0;
  race.gateWas = gateStateAt(track, 0).state;
}

export function startCountdown(race) {
  placeGrid(race);
  race.state = STATE_COUNTDOWN;
  race.countdownT = 3.6;
  race.countdownStage = 4;
  race.finishDelay = 0;
  updateStandings(race);
}

function pushEvent(race, type, text) {
  race.events.push({ type, text, t: race.time });
  if (race.events.length > 24) race.events.shift();
}

function surfaceEnv(race, car, near) {
  const { track } = race, half = track.def.halfWidth;
  let gripMul = 1, dragMul = 1, surge = false;
  car.inPit = inPitLane(track, near);
  car.offroad = near.dist > half && !car.inPit;
  if (car.inPit) { car.surface = 'pit'; gripMul = 0.96; dragMul = 1.1; }
  else if (near.dist <= half) {
    car.surface = surfaceOf(track, near.frac);
    if (car.surface === 'wet') gripMul = 0.52;
    if (car.surface === 'pad') surge = true;
  } else if (near.dist <= half + 36) { car.surface = 'gravel'; gripMul = 0.78; dragMul = 2.6; }
  else { car.surface = 'water'; gripMul = 0.66; dragMul = 5.2; }
  const weather = track.def.weather;
  gripMul *= weather === 'rain' ? 0.88 : weather === 'storm' ? 0.82 : weather === 'dust' ? 0.94 : weather === 'fog' ? 0.97 : 1;
  gripMul *= 1 - (car.tyreWear / 100) * 0.36; // worn tyres bleed grip
  return { gripMul, dragMul, surge, slip: car.slipping };
}

// Slipstream: a car tucked in the wake of the one ahead gets free speed.
function updateSlipstream(race) {
  for (const car of race.cars) {
    let slipping = false;
    if (car.speed > 150 && !car.offroad && !car.inPit) {
      const fx = Math.cos(car.heading), fy = Math.sin(car.heading);
      for (const other of race.cars) {
        if (other === car) continue;
        const dx = other.x - car.x, dy = other.y - car.y;
        const ahead = dx * fx + dy * fy, side = Math.abs(dx * -fy + dy * fx);
        if (ahead > 24 && ahead < 84 && side < 15) { slipping = true; break; }
      }
    }
    car.slipping = slipping;
  }
}

// Raise the drift chain by one (cap x8) and refresh its decay timer.
function bumpChain(race, car, label) {
  if (car.chain < 8) car.chain++;
  car.chainTimer = 3.4;
  car.maxChain = Math.max(car.maxChain, car.chain);
  if (car.isPlayer && label) pushEvent(race, 'chain', label);
}

// Drift chain x1..x8: clean drifts, apex kisses and slipstreams raise it; a
// hit or hard offroad resets it. A full slipstream (2.2s) fires overboost.
function updateChain(race, car, near, dt) {
  const half = race.track.def.halfWidth;
  car.apexCd = Math.max(0, car.apexCd - dt);
  if (car.hitT > 0 || (car.offroad && car.speed > 150)) {
    if (car.chain > 1 && car.isPlayer) pushEvent(race, 'chain', 'CHAIN LOST');
    car.chain = 1; car.chainTimer = 0; car.driftCleanT = 0;
  } else {
    if (car.drifting) {
      car.driftCleanT += dt;
      if (car.driftCleanT >= 0.8) { car.driftCleanT = 0; bumpChain(race, car, car.chain >= 2 ? `DRIFT CHAIN x${Math.min(8, car.chain + 1)}` : null); }
    } else car.driftCleanT = Math.max(0, car.driftCleanT - dt * 2);
    const latAbs = Math.abs(near.lateral);
    if (car.apexCd <= 0 && !car.offroad && car.speed > 215 && latAbs > half - 12 && latAbs < half + 2) {
      car.apexCd = 1.8; car.apexKisses++;
      bumpChain(race, car, `APEX KISS x${Math.min(8, car.chain + 1)}`);
      car.boostCharge = Math.min(100, car.boostCharge + 5);
    }
    if (car.slipping) {
      car.slipContT += dt;
      if (car.slipContT >= 2.2 && car.overboostT <= 0) {
        car.slipContT = 0; car.slipBumped = false; car.overboostT = 1.7; car.overboosts++;
        bumpChain(race, car, 'OVERBOOST!');
      } else if (car.slipContT >= 1.2 && !car.slipBumped) { car.slipBumped = true; bumpChain(race, car, null); }
    } else {
      car.slipContT = Math.max(0, car.slipContT - dt * 1.5);
      if (car.slipContT < 0.4) car.slipBumped = false;
    }
  }
  if (car.chainTimer > 0) { car.chainTimer -= dt; if (car.chainTimer <= 0 && car.chain > 1) car.chain = 1; }
  car.maxChain = Math.max(car.maxChain, car.chain);
}

function spawnParticles(race, car, dt) {
  const p = race.particles, fx = Math.cos(car.heading), fy = Math.sin(car.heading);
  const backX = car.x - fx * car.spec.length * 0.45, backY = car.y - fy * car.spec.length * 0.45;
  const add = (kind, vx, vy, life, size) => { if (p.length < 520) p.push({ kind, x: backX, y: backY, vx, vy, life, maxLife: life, size }); };
  if (car.speed > 90 && (car.surface === 'wet' || car.surface === 'water')) {
    for (let i = 0; i < 2; i++) add('spray', -car.vx * 0.25 + Math.sin(race.time * 37 + i * 9) * 26, -car.vy * 0.25 + Math.cos(race.time * 41 + i * 7) * 26, 0.5, 5);
  }
  if (car.speed > 70 && (car.surface === 'gravel' || race.track.def.weather === 'dust')) add('dust', -car.vx * 0.18, -car.vy * 0.18, 0.8, 7);
  if (car.boosting) {
    add('flame', -fx * 190, -fy * 190, 0.22, car.overboostT > 0 ? 14 : 9);
    if (car.overboostT > 0) add('flame', -fx * 240, -fy * 240, 0.3, 11);
  }
  if (car.scrape > 0.6) {
    add('spark', Math.sin(race.time * 91) * 120, Math.cos(race.time * 83) * 120, 0.25, 3);
    add('spark', Math.cos(race.time * 77) * 140, Math.sin(race.time * 69) * 140, 0.2, 2.4);
  }
  if (car.drifting) {
    const side = car.slip > 0 ? 1 : -1;
    add('smoke', -fy * side * 40, fx * side * 40, 0.7, 8);
    add('smoke', -car.vx * 0.1, -car.vy * 0.1, 0.9, 10);
  }
  if (car.damage > 50 && car.speed > 40) add('dmg', -car.vx * 0.08, -car.vy * 0.08, 1.1, 9 + (car.damage - 50) * 0.12);
}

export function stepRace(race, playerInput, dt) {
  const { track } = race;
  if (race.state === STATE_COUNTDOWN) {
    race.countdownT -= dt;
    const stage = race.countdownT > 2.7 ? 3 : race.countdownT > 1.8 ? 2 : race.countdownT > 0.9 ? 1 : race.countdownT > 0 ? 0 : -1;
    if (stage !== race.countdownStage) {
      race.countdownStage = stage;
      pushEvent(race, 'count', stage > 0 ? String(stage) : stage === 0 ? 'READY' : 'GO');
    }
    if (race.countdownT <= 0) {
      race.state = STATE_RACING;
      race.time = 0;
      for (const car of race.cars) car.lapStart = 0;
    }
    stepParticles(race, dt);
    updateCamera(race, dt);
    return;
  }
  if (race.state === STATE_MENU) {
    race.time += dt;
    for (const car of race.cars) {
      stepOneCar(race, car, driveAI(car, track, race, dt), dt, true);
    }
    collideField(race);
    updateStandings(race);
    stepParticles(race, dt);
    updateCamera(race, dt);
    return;
  }
  if (race.state !== STATE_RACING && race.state !== STATE_FINISHED) return;

  race.time += dt;
  const gate = gateStateAt(track, race.time);
  if (gate.state !== race.gateWas) {
    race.gateWas = gate.state;
    if (gate.state === 'open') pushEvent(race, 'gate', 'LOCK GATE OPEN — SHORTCUT LIVE');
    if (gate.state === 'shut') pushEvent(race, 'gate', 'LOCK GATE SHUT');
    if (gate.state === 'closing') pushEvent(race, 'gate', 'LOCK GATE CLOSING');
  }

  updateSlipstream(race);
  for (const car of race.cars) {
    const input = car.isPlayer && !race.demo ? playerInput : driveAI(car, track, race, dt);
    stepOneCar(race, car, input, dt, false);
  }
  collideField(race);
  updateStandings(race);
  updateGhost(race, dt);
  stepParticles(race, dt);
  updateCamera(race, dt);

  const pos = race.playerPosition;
  if (pos !== race.lastPlayerPosition && race.state === STATE_RACING) {
    if (pos < race.lastPlayerPosition) {
      pushEvent(race, 'pos', `P${pos} — POSITION GAINED`);
      race.player.positionsGained += race.lastPlayerPosition - pos;
    }
    race.lastPlayerPosition = pos;
  }
  const milestone = Math.floor(race.player.driftScore / 400);
  if (milestone > race.driftMilestone) {
    race.driftMilestone = milestone;
    pushEvent(race, 'drift', `DRIFT ${Math.floor(race.player.driftScore)} PTS — BOOST CHARGED`);
  }

  if (race.player.finished && race.state === STATE_RACING) {
    race.state = STATE_FINISHED;
    race.finishDelay = 2.8;
    pushEvent(race, 'finish', 'FINISH');
  }
  if (race.state === STATE_FINISHED) {
    race.finishDelay -= dt;
    if (race.finishDelay <= 0) {
      race.state = STATE_DEBRIEF;
      finalizeResults(race);
    }
  }
}

function stepOneCar(race, car, input, dt, demo) {
  const { track } = race;
  const near = nearestOnTrack(track, car.x, car.y, car.hint);
  car.hint = Math.floor(near.progress);
  car.lateral = near.lateral;
  const env = surfaceEnv(race, car, near);
  const prevTotal = car.totalProgress;
  stepCar(car, input, dt, env);
  if (!demo) {
    // Tyre wear: speed, sliding and gravel all eat the rubber.
    const wearRate = (car.speed / 320) * 0.82 + (car.drifting ? 1.5 : 0) + (car.offroad ? 1.2 : 0) + (car.surface === 'wet' ? 0.2 : 0);
    car.tyreWear = Math.min(100, car.tyreWear + wearRate * dt * (car.mods ? car.mods.wear : 1));
    if (car.slipping) car.slipTime += dt;
    if (car.offroad) car.lapOffroadT += dt;
    // Hard offroad running (gravel at speed, canal water) dents the car.
    if (car.offroad && car.speed > 170) addDamage(car, dt * 2.2);
    // Drift chain: raised by clean drifts/apex/slipstream, decayed by timer.
    updateChain(race, car, near, dt);
    // Pit service: slow in the lane; crew swaps tyres and repairs damage.
    if (car.inPit && !car.finished && car.speed < 72 && !car.pitServed) {
      car.pitServiceT += dt;
      car.vx *= Math.exp(-2.4 * dt); car.vy *= Math.exp(-2.4 * dt);
      if (car.pitServiceT >= 2.2) {
        Object.assign(car, { tyreWear: 0, damage: 0, warnedDamage: false, pitServiceT: 0, pitServed: true, pitting: false });
        car.boostCharge = Math.min(100, car.boostCharge + 35);
        car.pitStops++;
        if (car.isPlayer) pushEvent(race, 'pit', 'PIT STOP — FRESH TYRES, DAMAGE REPAIRED');
      }
    } else {
      car.pitServiceT = 0;
      if (!car.inPit) car.pitServed = false;
    }
    if (car.isPlayer && !car.finished && car.tyreWear > 64 && car.pitStops === 0 && !car.warnedTyres) { car.warnedTyres = true; pushEvent(race, 'pit', 'TYRES WORN — PIT LANE OPEN'); }
    if (car.isPlayer && !car.finished && car.damage > 55 && !car.warnedDamage) { car.warnedDamage = true; pushEvent(race, 'pit', 'DAMAGE HIGH — PIT TO REPAIR'); }
  }

  // Lock-gate barrier while the doors are mostly shut.
  const gate = gateStateAt(track, race.time);
  if (gate.open01 < 0.55) {
    const g = track.gate;
    const inset = g.half * (1 - gate.open01);
    collideSegment(car, g.x - g.nx * g.half, g.y - g.ny * g.half, g.x - g.nx * inset * 0 + g.nx * -0, g.y, car.spec.width * 0.55);
    collideSegment(car, g.x + g.nx * g.half, g.y + g.ny * g.half, g.x, g.y, car.spec.width * 0.55);
  }

  // Progress unwrap + lap timing.
  const after = nearestOnTrack(track, car.x, car.y, car.hint);
  car.hint = Math.floor(after.progress);
  let delta = after.progress - car.prevProgress;
  if (delta > track.count / 2) delta -= track.count;
  if (delta < -track.count / 2) delta += track.count;
  car.prevProgress = after.progress; car.progress = after.progress; car.totalProgress += delta;
  car.avgSpeed = car.avgSpeed * 0.995 + car.speed * 0.005;
  const newLap = Math.floor(car.totalProgress / track.count) + 1;
  if (!demo && newLap > car.lap && !car.finished) {
    car.lap = newLap; car.lastLap = race.time - car.lapStart; car.lapStart = race.time;
    const isBest = car.bestLap === 0 || car.lastLap < car.bestLap;
    if (isBest) car.bestLap = car.lastLap;
    closeSector(race, car, 2);
    if (car.lapOffroadT < 0.4) car.cleanLaps++;
    car.lapOffroadT = 0; car.sectorIdx = 0; car.sectorStart = race.time;
    if (car.isPlayer) {
      if (isBest && race.ghost) race.ghostBeaten = true;
      if (isBest && race.lapTrace.length > 40) {
        race.ghost = { samples: race.lapTrace, lapTime: car.lastLap };
        if (car.lap > 2) pushEvent(race, 'ghost', 'GHOST UPDATED — NEW BEST LAP');
      }
      race.lapTrace = [];
      if (car.lap === RACE_LAPS) pushEvent(race, 'lap', 'FINAL LAP');
      else if (car.lap <= RACE_LAPS) pushEvent(race, 'lap', `LAP ${car.lap} — ${car.lastLap.toFixed(2)}s`);
    }
  }
  if (!demo && !car.finished && car.totalProgress >= 0) {
    // Sector splits at the thirds; timing arms once the car crosses the line.
    if (prevTotal < 0) { car.sectorIdx = 0; car.sectorStart = race.time; }
    const lapFrac = ((car.totalProgress % track.count) + track.count) % track.count / track.count;
    const wantSector = lapFrac < 1 / 3 ? 0 : lapFrac < 2 / 3 ? 1 : 2;
    if (wantSector !== car.sectorIdx) {
      closeSector(race, car, car.sectorIdx);
      car.sectorIdx = wantSector; car.sectorStart = race.time;
    }
    // Lock-gate shortcut usage (one count per dive).
    const onShort = after.sample.kind === 'short';
    if (onShort && !car.onShortcut && race.time - (car.lastShortcutAt || -99) > 8) {
      car.shortcutUses++;
      car.lastShortcutAt = race.time;
      if (car.isPlayer) pushEvent(race, 'gate', 'LOCK SHORTCUT TAKEN');
    }
    car.onShortcut = onShort;
    // Record the player's lap for the ghost.
    if (car.isPlayer && race.state === STATE_RACING) {
      race.traceT += dt;
      if (race.traceT >= 0.08) {
        race.traceT = 0;
        race.lapTrace.push({ t: race.time - car.lapStart, x: car.x, y: car.y, h: car.heading, p: lapFrac * track.count });
        if (race.lapTrace.length > 900) race.lapTrace.shift();
      }
    }
  }
  // Surge gates: cross while green for a boost top-up.
  if (!demo) {
    for (const surge of track.surges) {
      const crossed = Math.floor(prevTotal / track.count) === Math.floor(car.totalProgress / track.count)
        && prevTotal % track.count < surge.progress && car.totalProgress % track.count >= surge.progress;
      if (crossed && surgeStateAt(surge, race.time) === 'green' && !car.offroad) {
        car.boostCharge = Math.min(100, car.boostCharge + 30 * (car.mods ? car.mods.charge : 1));
        car.surgeHits++;
        if (car.isPlayer) pushEvent(race, 'surge', 'SURGE GATE — +BOOST');
      }
    }
  }
  if (!car.finished && car.totalProgress >= RACE_LAPS * track.count) {
    car.finished = true; car.finishTime = race.time; car.lap = RACE_LAPS;
    if (car.bestLap === 0) car.bestLap = car.lastLap || race.time / RACE_LAPS;
  }
  // Wrong-way flag for the HUD.
  const s = after.sample;
  const facing = Math.cos(car.heading) * s.tx + Math.sin(car.heading) * s.ty;
  car.wrongWay = facing < -0.25 && car.speed > 45 ? Math.min(2, car.wrongWay + dt) : Math.max(0, car.wrongWay - dt * 2);
  spawnParticles(race, car, dt);
}

function collideField(race) {
  const cars = race.cars;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) collideCars(cars[i], cars[j]);
  }
}

function stepParticles(race, dt) {
  const p = race.particles;
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    q.life -= dt;
    if (q.life <= 0) { p.splice(i, 1); continue; }
    q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.96; q.vy *= 0.96;
  }
}

export function updateStandings(race) {
  const sorted = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  const leader = sorted[0];
  race.standings = sorted.map((car, i) => {
    let gap = 0;
    if (i > 0) {
      if (car.finished && leader.finished) gap = car.finishTime - leader.finishTime;
      else {
        const units = (leader.totalProgress - car.totalProgress) * (race.track.length / race.track.count);
        gap = units / Math.max(90, leader.avgSpeed || 160);
      }
    }
    return { car, position: i + 1, gap };
  });
  // Gaps read down the tower: never let a lower place show a smaller gap.
  for (let i = 1; i < race.standings.length; i++) {
    if (!race.standings[i].car.finished) {
      race.standings[i].gap = Math.max(race.standings[i].gap, race.standings[i - 1].gap);
    }
  }
  const mine = race.standings.find((s) => s.car.isPlayer);
  race.playerPosition = mine ? mine.position : FIELD_SIZE;
  race.leader = leader;
}

// Close a sector: record the split, compare with the car's best (purple = new best).
function closeSector(race, car, idx) {
  const t = race.time - car.sectorStart;
  if (t <= 0.5) return;
  car.sectors[idx] = t;
  car.lastSector = idx + 1;
  const best = car.bestSectors[idx];
  car.lastSectorDelta = best > 0 ? t - best : 0;
  if (best === 0 || t < best) {
    car.bestSectors[idx] = t;
    if (best > 0) {
      car.purpleSectors++;
      if (car.isPlayer) pushEvent(race, 'sector', `S${idx + 1} PURPLE ${t.toFixed(2)}s`);
    }
  } else if (car.isPlayer) {
    pushEvent(race, 'sector', `S${idx + 1} ${t.toFixed(2)}s (${car.lastSectorDelta >= 0 ? '+' : '−'}${Math.abs(car.lastSectorDelta).toFixed(2)})`);
  }
}

// Play the best-lap ghost back at the player's current lap time.
function updateGhost(race, dt) {
  race.ghostPos = null;
  if (!race.ghost || race.state !== STATE_RACING) return;
  const p = race.player;
  if (p.finished) return;
  const lt = race.time - p.lapStart;
  const samples = race.ghost.samples;
  if (!samples.length || lt > race.ghost.lapTime + 2) return;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t < lt) lo = mid + 1;
    else hi = mid;
  }
  const b = samples[lo], a = samples[Math.max(0, lo - 1)];
  const k = Math.max(0, Math.min(1, (lt - a.t) / Math.max(0.001, b.t - a.t)));
  let dh = b.h - a.h;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  race.ghostPos = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, heading: a.h + dh * k };
  const gp = a.p + (b.p - a.p) * k;
  const pp = ((p.totalProgress % race.track.count) + race.track.count) % race.track.count;
  race.ghostDelta = (gp - pp) * (race.track.length / race.track.count) / Math.max(90, p.avgSpeed || 160);
}

export function playerStats(race) {
  const p = race.player;
  const pos = race.playerPosition;
  const standings = race.standings;
  let photoGap = Infinity;
  const mine = standings.findIndex((s) => s.car.isPlayer);
  for (const j of [mine - 1, mine + 1]) {
    if (standings[j]) {
      const gap = Math.abs((standings[j].car.projectedTime || standings[j].car.finishTime || 0) - (p.projectedTime || p.finishTime || 0));
      if (gap > 0) photoGap = Math.min(photoGap, gap);
    }
  }
  return {
    position: pos, driftScore: p.driftScore, shortcutUses: p.shortcutUses, bestLap: p.bestLap,
    parLap: race.trackDef.parLap, pitStops: p.pitStops, purpleSectors: p.purpleSectors,
    slipTime: p.slipTime, cleanLaps: p.cleanLaps, positionsGained: p.startPosition - pos,
    topSpeedKmh: Math.round(p.topSpeedSeen * 0.56), ghostBeaten: Boolean(race.ghostBeaten),
    weather: race.trackDef.weather, photoGap, surgeHits: p.surgeHits, maxChain: p.maxChain,
    overboosts: p.overboosts, apexKisses: p.apexKisses, damageTaken: p.damageTaken, damage: p.damage,
  };
}

function evaluateMedals(race, stats) {
  const field = race.cars.length > 1, s = stats;
  const checks = {
    gold: field && s.position === 1, podium: field && s.position <= 3,
    par: s.bestLap > 0 && s.bestLap <= s.parLap, drift: s.driftScore >= 2000,
    locksmith: s.shortcutUses >= 3, slip: s.slipTime >= 18, clean: s.cleanLaps >= 1,
    purple: s.purpleSectors >= 1, pit: field && s.pitStops >= 1 && s.position <= 5,
    comeback: field && s.positionsGained >= 4, speed: s.topSpeedKmh > 245, ghost: s.ghostBeaten,
    weather: field && s.position <= 3 && ['rain', 'fog', 'storm'].includes(s.weather),
    photo: field && s.photoGap <= 0.5, chain: s.maxChain >= 6, overboost: s.overboosts >= 2,
  };
  return MEDALS.map((m) => ({ ...m, done: Boolean(checks[m.id]) }));
}

function finalizeResults(race) {
  for (const car of race.cars) {
    car.projectedTime = car.finished ? car.finishTime
      : race.time + Math.max(0, RACE_LAPS * race.track.count - car.totalProgress) * (race.track.length / race.track.count) / Math.max(90, car.avgSpeed || 150);
  }
  updateStandings(race);
  const pos = race.playerPosition;
  race.medal = pos === 1 ? 'GOLD' : pos <= 3 ? 'SILVER' : 'BRONZE';
  race.stars = [
    { label: 'WIN THE RACE', done: pos === 1 },
    { label: `BEST LAP UNDER ${race.trackDef.parLap}s`, done: race.player.bestLap > 0 && race.player.bestLap <= race.trackDef.parLap },
    { label: 'DRIFT 1200 PTS', done: race.player.driftScore >= 1200 },
  ];
  race.pointsAwarded = {};
  race.standings.forEach((s, i) => { race.pointsAwarded[s.car.name] = race.mode === 'timetrial' ? 0 : (POINTS[i] || 0); });
  const stats = playerStats(race);
  race.stats = stats;
  race.medalsEarned = evaluateMedals(race, stats);
  race.contractDone = race.contracts.map((c) => {
    // Position contracts need a field; a solo time trial cannot deliver them.
    const soloBlocked = race.mode === 'timetrial' && (c.id === 'c-podium' || c.id === 'c-clean');
    return { contract: c, done: !soloBlocked && Boolean(c.check(stats)) };
  });
  const contractPay = race.contractDone.reduce((sum, c) => sum + (c.done ? c.contract.reward : 0), 0);
  const medalPay = race.medalsEarned.filter((m) => m.done).length * 12;
  race.creditsEarned = (race.mode === 'timetrial' ? 40 : (13 - pos) * 16) + Math.floor(stats.driftScore / 60) + contractPay + medalPay;
  if (race.season && !race.seasonApplied) {
    race.seasonApplied = true;
    race.season.credits += race.creditsEarned;
    for (const s of race.standings) {
      const key = s.car.name;
      race.season.points[key] = (race.season.points[key] || 0) + (race.pointsAwarded[key] || 0);
      if (s.position === 1) race.season.wins[key] = (race.season.wins[key] || 0) + 1;
    }
    for (const m of race.medalsEarned) if (m.done) race.season.medals[m.id] = true;
    race.season.contractsDone += race.contractDone.filter((c) => c.done).length;
  }
}

// Championship table sorted by points, then wins.
export function seasonStandings(season) {
  if (!season) return [];
  const names = Object.keys(season.points);
  return names
    .map((name) => ({ name, points: season.points[name] || 0, wins: season.wins[name] || 0, isPlayer: name === 'YOU' }))
    .sort((a, b) => (b.points - a.points) || (b.wins - a.wins));
}

function updateCamera(race, dt) {
  const focus = race.state === STATE_MENU ? race.leader || race.player : race.player;
  // Chase camera: ease heading toward the tangent ahead; sky parallax drifts.
  const ahead = sampleAtProgress(race.track, focus.progress + 12);
  const target = Math.atan2(ahead.ty, ahead.tx);
  let dh = target - race.chaseHeading;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  race.chaseHeading += dh * Math.min(1, dt * 3.2);
  race.skyOffset -= dh * Math.min(1, dt * 3.2) * 260;
}

export function resetDemo(race) {
  placeGrid(race);
  race.state = STATE_MENU;
  race.time = 0;
  updateStandings(race);
}

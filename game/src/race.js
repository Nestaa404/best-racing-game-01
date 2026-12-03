// Race control for LOCKSTEP GP: the grid, the countdown, laps and sectors, live
// standings, lock-gate and surge-gate rules, skid marks, spray and the finish. It
// owns the simulation state; rendering and HUD only read it.
import { CARS, FIELD_SIZE, RACE_LAPS, RIVAL_COLORS, RIVAL_NAMES } from './config.js';
import { createCar, stepCar, collideCars, collideSegment } from './physics.js';
import { driveAI } from './ai.js';
import { buildTrack, gateStateAt, nearestOnTrack, sampleAtProgress, surfaceOf, surgeStateAt } from './tracks.js';
import { makeRng } from './random.js';

export const STATE_MENU = 'menu';
export const STATE_COUNTDOWN = 'countdown';
export const STATE_RACING = 'racing';
export const STATE_FINISHED = 'finished';
export const STATE_DEBRIEF = 'debrief';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createRace(trackDef, playerSpec, seed, demo = false) {
  const track = buildTrack(trackDef, seed);
  const rng = makeRng(seed * 31 + 7);
  const cars = [];
  for (let i = 0; i < FIELD_SIZE; i++) {
    const isPlayer = i === FIELD_SIZE - 1;
    const spec = isPlayer ? playerSpec : CARS[i % CARS.length];
    const paint = isPlayer
      ? { body: spec.body, trim: spec.trim, accent: spec.accent }
      : RIVAL_COLORS[i % RIVAL_COLORS.length];
    const car = createCar(spec, paint, isPlayer ? 'YOU' : RIVAL_NAMES[i], isPlayer, i + 1);
    car.aiSkill = isPlayer ? 1.0 : 0.9 + rng.next() * 0.11;
    car.aiOffset = rng.range(-16, 16);
    car.aiShortcut = rng.chance(0.8);
    car.avgSpeed = 200;
    cars.push(car);
  }
  const race = {
    track,
    trackDef,
    cars,
    player: cars[FIELD_SIZE - 1],
    seed,
    demo,
    state: STATE_MENU,
    time: 0,
    countdownT: 0,
    countdownStage: 4,
    finishDelay: 0,
    events: [],
    skidmarks: [],
    particles: [],
    camera: { x: track.start.x, y: track.start.y, zoom: 1 },
    standings: [],
    playerPosition: FIELD_SIZE,
    lastPlayerPosition: FIELD_SIZE,
    gateWas: 'open',
    driftMilestone: 0,
    paused: false,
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
    car.vx = 0;
    car.vy = 0;
    car.speed = 0;
    car.forwardSpeed = 0;
    car.progress = ((track.count - back) % track.count);
    car.totalProgress = -back;
    car.prevProgress = car.progress;
    car.lap = 1;
    car.sector = 3;
    car.lapStart = 0;
    car.lastLap = 0;
    car.bestLap = 0;
    car.finished = false;
    car.finishTime = 0;
    car.boostCharge = 35;
    car.driftScore = 0;
    car.driftTime = 0;
    car.topSpeedSeen = 0;
    car.hint = Math.floor(car.progress);
    car.wrongWay = 0;
  });
  race.time = 0;
  race.skidmarks.length = 0;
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
  const { track } = race;
  const half = track.def.halfWidth;
  let gripMul = 1;
  let dragMul = 1;
  let surge = false;
  car.offroad = near.dist > half;
  if (near.dist <= half) {
    car.surface = surfaceOf(track, near.frac);
    if (car.surface === 'wet') gripMul = 0.52;
    if (car.surface === 'pad') surge = true;
  } else if (near.dist <= half + 36) {
    car.surface = 'gravel';
    gripMul = 0.78;
    dragMul = 2.6;
  } else {
    car.surface = 'water';
    gripMul = 0.66;
    dragMul = 5.2;
  }
  if (track.def.weather === 'rain') gripMul *= 0.88;
  if (track.def.weather === 'dust') gripMul *= 0.94;
  return { gripMul, dragMul, surge };
}

function spawnParticles(race, car, dt) {
  const p = race.particles;
  const backX = car.x - Math.cos(car.heading) * car.spec.length * 0.45;
  const backY = car.y - Math.sin(car.heading) * car.spec.length * 0.45;
  const add = (kind, vx, vy, life, size) => {
    if (p.length < 520) p.push({ kind, x: backX, y: backY, vx, vy, life, maxLife: life, size });
  };
  if (car.speed > 90 && (car.surface === 'wet' || car.surface === 'water')) {
    for (let i = 0; i < 2; i++) add('spray', -car.vx * 0.25 + (Math.sin(race.time * 37 + i * 9) * 26), -car.vy * 0.25 + Math.cos(race.time * 41 + i * 7) * 26, 0.5, 5);
  }
  if (car.speed > 70 && (car.surface === 'gravel' || race.track.def.weather === 'dust')) {
    add('dust', -car.vx * 0.18, -car.vy * 0.18, 0.8, 7);
  }
  if (car.boosting) {
    add('flame', -Math.cos(car.heading) * 190, -Math.sin(car.heading) * 190, 0.22, 9);
  }
  if (car.scrape > 0.6) {
    add('spark', Math.sin(race.time * 91) * 120, Math.cos(race.time * 83) * 120, 0.25, 3);
  }
  if (car.drifting) {
    const side = car.slip > 0 ? 1 : -1;
    add('smoke', -Math.sin(car.heading) * side * 40, Math.cos(car.heading) * side * 40, 0.7, 8);
  }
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

  for (const car of race.cars) {
    const input = car.isPlayer && !race.demo ? playerInput : driveAI(car, track, race, dt);
    stepOneCar(race, car, input, dt, false);
  }
  collideField(race);
  updateStandings(race);
  stepParticles(race, dt);
  updateCamera(race, dt);

  const pos = race.playerPosition;
  if (pos !== race.lastPlayerPosition && race.state === STATE_RACING) {
    if (pos < race.lastPlayerPosition) pushEvent(race, 'pos', `P${pos} — POSITION GAINED`);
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
  car.prevProgress = after.progress;
  car.progress = after.progress;
  car.totalProgress += delta;
  car.avgSpeed = car.avgSpeed * 0.995 + car.speed * 0.005;
  const newLap = Math.floor(car.totalProgress / track.count) + 1;
  if (!demo && newLap > car.lap && !car.finished) {
    car.lap = newLap;
    car.lastLap = race.time - car.lapStart;
    car.lapStart = race.time;
    if (car.bestLap === 0 || car.lastLap < car.bestLap) car.bestLap = car.lastLap;
    if (car.isPlayer) {
      if (car.lap === RACE_LAPS) pushEvent(race, 'lap', 'FINAL LAP');
      else if (car.lap <= RACE_LAPS) pushEvent(race, 'lap', `LAP ${car.lap} — ${car.lastLap.toFixed(2)}s`);
    }
  }
  // Surge gates: cross while green for a boost top-up.
  if (!demo) {
    for (const surge of track.surges) {
      const crossed = Math.floor(prevTotal / track.count) === Math.floor(car.totalProgress / track.count)
        && prevTotal % track.count < surge.progress && car.totalProgress % track.count >= surge.progress;
      if (crossed && surgeStateAt(surge, race.time) === 'green' && !car.offroad) {
        car.boostCharge = Math.min(100, car.boostCharge + 30);
        if (car.isPlayer) pushEvent(race, 'surge', 'SURGE GATE — +BOOST');
      }
    }
  }
  if (!car.finished && car.totalProgress >= RACE_LAPS * track.count) {
    car.finished = true;
    car.finishTime = race.time;
    car.lap = RACE_LAPS;
    if (car.bestLap === 0) car.bestLap = car.lastLap || race.time / RACE_LAPS;
  }
  // Wrong-way flag for the HUD.
  const s = after.sample;
  const facing = Math.cos(car.heading) * s.tx + Math.sin(car.heading) * s.ty;
  car.wrongWay = facing < -0.25 && car.speed > 45 ? Math.min(2, car.wrongWay + dt) : Math.max(0, car.wrongWay - dt * 2);
  // Skid marks while sliding.
  if ((car.drifting || (input.handbrake && car.speed > 90)) && !car.offroad) {
    const bx = car.x - Math.cos(car.heading) * car.spec.length * 0.32;
    const by = car.y - Math.sin(car.heading) * car.spec.length * 0.32;
    const px = -Math.sin(car.heading) * car.spec.width * 0.34;
    const py = Math.cos(car.heading) * car.spec.width * 0.34;
    race.skidmarks.push({ x1: bx + px, y1: by + py, x2: bx - px, y2: by - py, a: 0.5 });
    if (race.skidmarks.length > 1100) race.skidmarks.splice(0, 120);
  }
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
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vx *= 0.96;
    q.vy *= 0.96;
  }
  for (const m of race.skidmarks) m.a = Math.max(0.12, m.a - dt * 0.01);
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
        gap = units / Math.max(90, car.avgSpeed || 160);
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

function finalizeResults(race) {
  for (const car of race.cars) {
    if (!car.finished) {
      const remain = Math.max(0, RACE_LAPS * race.track.count - car.totalProgress) * (race.track.length / race.track.count);
      car.projectedTime = race.time + remain / Math.max(90, car.avgSpeed || 150);
    } else {
      car.projectedTime = car.finishTime;
    }
  }
  updateStandings(race);
  const pos = race.playerPosition;
  race.medal = pos === 1 ? 'GOLD' : pos <= 3 ? 'SILVER' : 'BRONZE';
  race.stars = [
    { label: 'WIN THE RACE', done: pos === 1 },
    { label: `BEST LAP UNDER ${race.trackDef.parLap}s`, done: race.player.bestLap > 0 && race.player.bestLap <= race.trackDef.parLap },
    { label: 'DRIFT 1200 PTS', done: race.player.driftScore >= 1200 },
  ];
}

function updateCamera(race, dt) {
  const focus = race.state === STATE_MENU ? race.leader || race.player : race.player;
  const lookX = focus.x + focus.vx * 0.32;
  const lookY = focus.y + focus.vy * 0.32;
  const k = Math.min(1, dt * 4.2);
  race.camera.x += (lookX - race.camera.x) * k;
  race.camera.y += (lookY - race.camera.y) * k;
  const targetZoom = race.state === STATE_MENU ? 0.74 : clamp(1.2 - focus.speed / 2400, 0.98, 1.2);
  race.camera.zoom += (targetZoom - race.camera.zoom) * Math.min(1, dt * 2);
}

export function resetDemo(race) {
  placeGrid(race);
  race.state = STATE_MENU;
  race.time = 0;
  updateStandings(race);
}

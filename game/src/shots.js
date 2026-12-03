// Screenshot scenes for LOCKSTEP GP (?shot=cover|play|drift|finish): the real
// simulation played forward with the AI brain — championship menu over a live
// chase demo, a lap-two slipstream battle with apex-kiss chain, sector splits
// and ghost, a storm drift with damage warnings, the final debrief.
import { STEP } from './config.js';
import { autopilotInput } from './ai.js';
import { STATE_DEBRIEF, STATE_MENU, startCountdown, stepRace } from './race.js';
import { sampleAtProgress } from './tracks.js';

function placeCarAt(car, track, progress, lateral, speed) {
  const s = sampleAtProgress(track, progress);
  car.x = s.x + s.nx * lateral; car.y = s.y + s.ny * lateral;
  car.heading = Math.atan2(s.ty, s.tx);
  car.vx = s.tx * speed; car.vy = s.ty * speed;
  car.speed = speed; car.forwardSpeed = speed;
  car.progress = ((progress % track.count) + track.count) % track.count;
  car.prevProgress = car.progress; car.hint = Math.floor(car.progress);
}

function runSteps(race, seconds, inputFor) {
  for (let i = 0; i < Math.floor(seconds / STEP); i++) stepRace(race, inputFor(), STEP);
}

function seasonWith(helpers, patch) {
  const season = helpers.freshSeason();
  Object.assign(season, patch);
  return season;
}

export function stageShot(name, race, ui, helpers) {
  if (name === 'play') {
    // Championship round 1 on Kestrel: a real lap builds the ghost first.
    ui.modeIndex = 1;
    ui.season = seasonWith(helpers, { active: true, round: 0, credits: 210, paint: 2, upgrades: { engine: 1, tyres: 0, boost: 0, aero: 1, brakes: 0, armour: 0 } });
    ui.trackIndex = helpers.championshipTrackIndex(0);
    race = helpers.buildRace(false);
    ui.shotRace = race;
    startCountdown(race);
    runSteps(race, 3.7, () => autopilotInput(race.player, race.track, race, { boost: true }));
    // Phase A: a real first lap, so the ghost is genuinely recorded.
    let guard = 0;
    while (guard < 80 / STEP) {
      stepRace(race, autopilotInput(race.player, race.track, race, { boost: true }), STEP);
      guard++;
      const p = race.player;
      if (p.lap >= 2 && race.ghost && p.totalProgress > race.track.count * 1.3) break;
    }
    // Phase B: wait for the P3 rival near the start gantry, tuck in behind.
    guard = 0;
    while (guard < 60 / STEP) {
      stepRace(race, autopilotInput(race.player, race.track, race, { boost: true }), STEP);
      guard++;
      const rv = race.standings[2] && race.standings[2].car;
      if (!rv) break;
      const f = rv.progress / race.track.count;
      if (rv.speed > 225 && f > 0.9 && f < 0.985) break;
    }
    const p = race.player;
    const unit = race.track.length / race.track.count;
    const tuckBehind = (rival, back) => {
      const s = sampleAtProgress(race.track, rival.progress - back / unit);
      placeCarAt(p, race.track, s.progress, rival.lateral || 0, Math.max(250, rival.speed));
      p.totalProgress = rival.totalProgress - back / unit;
      p.lap = Math.max(2, p.lap);
    };
    tuckBehind((race.standings[2] && race.standings[2].car) || race.cars[0], 52);
    if (race.ghost) {
      let best = race.ghost.samples[0];
      for (const gs of race.ghost.samples) {
        if (Math.abs(gs.p - p.progress) < Math.abs(best.p - p.progress)) best = gs;
      }
      p.lapStart = race.time - best.t - 0.4;
    }
    runSteps(race, 0.7, () => autopilotInput(race.player, race.track, race, { boost: true }));
    guard = 0;
    while (guard < 3 / STEP && (race.player.speed < 200 || !race.player.slipping)) {
      stepRace(race, autopilotInput(race.player, race.track, race, { boost: true }), STEP);
      guard++;
    }
    // Spread the four cars ahead with real gaps: P5 in a slipstream battle.
    const aheadGaps = [335, 250, 165, 78];
    const leaders = race.cars.filter((c) => !c.isPlayer).sort((a, b) => b.totalProgress - a.totalProgress).slice(0, 4);
    leaders.forEach((car, i) => {
      placeCarAt(car, race.track, p.progress + aheadGaps[i] / unit, [-14, 12, -8, 16][i], 268);
      car.totalProgress = p.totalProgress + aheadGaps[i] / unit;
      car.lap = p.lap;
    });
    let behindGap = 95;
    for (const car of race.cars) {
      if (!car.isPlayer && !leaders.includes(car)) {
        placeCarAt(car, race.track, p.progress - behindGap / unit, car.lateral || 0, 250);
        car.totalProgress = p.totalProgress - behindGap / unit;
        car.lap = p.lap;
        behindGap += 55;
      }
    }
    // Keep the frame on lap two so the leaders stay live in the tower (no
    // premature finish times) while the checker line fills the foreground.
    if (p.lap >= 3) {
      for (const car of race.cars) { car.totalProgress -= race.track.count; car.lap = 2; car.finished = false; }
    }
    runSteps(race, 0.25, () => autopilotInput(race.player, race.track, race, { boost: true }));
    p.drifting = false;
    p.slip = 0;
    p.slipping = true;
    p.overboostT = Math.max(p.overboostT, 1.1);
    // Sector chips: near-equal thirds of the real best lap, live S3 consistent.
    const bl = p.bestLap || 28.7;
    const bs = [bl * 0.335, bl * 0.35, bl * 0.315];
    p.bestSectors = bs;
    p.sectors = [bs[0] + 0.09, bs[1] + 0.12, 0];
    p.sectorIdx = 2;
    const elapsed = race.time - p.lapStart;
    const s3live = Math.max(0.8, Math.min(bs[2] + 1.2, elapsed - p.sectors[0] - p.sectors[1]));
    p.sectorStart = race.time - s3live;
    // Rivals race clean in this frame: no wall of DMG tags in the tower.
    for (const car of race.cars) if (!car.isPlayer) { car.damage = Math.min(car.damage, 18); car.damageTaken = Math.min(car.damageTaken, 18); }
    // A live drift chain with an apex kiss, and light crash damage on the car.
    p.chain = 5;
    p.chainTimer = 3.1;
    p.maxChain = 5;
    p.apexKisses = 4;
    p.damage = 16;
    p.damageTaken = 16;
    p.driftScore = Math.max(p.driftScore, 1250);
    race.events.push({ type: 'chain', text: 'APEX KISS x5', t: race.time });
    return;
  }
  if (name === 'drift') {
    // Tempest Reach in the storm, championship final round: worn tyres, a wet
    // bend, boost flame and the lock gate live.
    ui.modeIndex = 1;
    ui.season = seasonWith(helpers, { active: true, round: 5, credits: 180, paint: 4, upgrades: { engine: 2, tyres: 1, boost: 1, aero: 1, brakes: 1, armour: 1 } });
    ui.trackIndex = helpers.championshipTrackIndex(5);
    race = helpers.buildRace(false);
    ui.shotRace = race;
    startCountdown(race);
    runSteps(race, 3.7, () => autopilotInput(race.player, race.track, race, {}));
    const track = race.track;
    let bendIdx = Math.floor(track.def.wet[0][0] * track.count);
    let bendCurve = 0;
    for (const [a, b] of track.def.wet) {
      for (let i = Math.floor(a * track.count); i < Math.floor(b * track.count); i++) {
        if (Math.abs(track.samples[i].curve) > bendCurve) {
          bendCurve = Math.abs(track.samples[i].curve);
          bendIdx = i;
        }
      }
    }
    race.time = 41;
    // A mid-pack battle: three rivals ahead of the player, the rest behind.
    const offsets = [72, 98, 124, -16, -30, -44, -58, -72, -86, -100, -114, 0];
    race.cars.forEach((car, i) => {
      placeCarAt(car, track, bendIdx - 44 + offsets[i], (i % 2 === 0 ? -13 : 13), 252);
      Object.assign(car, {
        totalProgress: track.count + bendIdx - 44 + offsets[i], lap: 2, lapStart: race.time - 14,
        sectorIdx: 1, sectorStart: race.time - 5.5, bestLap: 32.4 + i * 0.3, lastLap: 33.2 + i * 0.3,
        bestSectors: [10.8, 11.2, 10.4], sectors: [10.9, 0, 0], boostCharge: 84,
        tyreWear: car.isPlayer ? 88 : 40 + i * 3, driftScore: car.isPlayer ? 1640 : 400 + i * 70,
        shortcutUses: car.isPlayer ? 2 : 1,
      });
    });
    race.player.boostCharge = 92;
    // The storm has bitten: heavy damage, a live chain, pit call pending.
    race.player.damage = 62;
    race.player.damageTaken = 74;
    race.player.chain = 6;
    race.player.chainTimer = 3.2;
    race.player.maxChain = 6;
    race.player.apexKisses = 7;
    race.player.overboosts = 1;
    const turnSign = track.samples[bendIdx].curve >= 0 ? 1 : -1;
    let guard = 0;
    while (guard < 1.6 / STEP) {
      const base = autopilotInput(race.player, race.track, race, { drift: true, boost: true });
      stepRace(race, { throttle: 1, steer: turnSign * 0.95, handbrake: true, boost: base.boost }, STEP);
      guard++;
      const p = race.player;
      if (p.drifting && p.speed > 105 && p.driftTime > 0.3) break;
    }
    // Realign into a clean on-road drift pose; shift the field back so the
    // lock-gate gantry clears the HUD panels.
    const p = race.player;
    for (const car of race.cars) {
      placeCarAt(car, track, car.progress - 30, car.lateral || 0, Math.max(120, car.speed));
      car.totalProgress -= 30;
    }
    const sNow = sampleAtProgress(track, p.progress);
    const tangent = Math.atan2(sNow.ty, sNow.tx);
    const lat = Math.max(-(track.def.halfWidth - 8), Math.min(track.def.halfWidth - 8, p.lateral || 0));
    p.x = sNow.x + sNow.nx * lat; p.y = sNow.y + sNow.ny * lat;
    p.heading = tangent + turnSign * 0.38;
    const vAng = tangent + turnSign * 0.14;
    p.vx = Math.cos(vAng) * 248; p.vy = Math.sin(vAng) * 248;
    p.speed = 248; p.forwardSpeed = 242;
    p.slip = turnSign * 0.42; p.drifting = true; p.driftTime = 0.5;
    race.chaseHeading = tangent;
    // Three rivals clearly ahead at P1-P3, spread across the road.
    const ahead = race.cars.filter((c) => !c.isPlayer).slice(0, 3);
    ahead.forEach((car, i) => {
      const prog = p.progress + [30, 56, 84][i];
      placeCarAt(car, track, prog, [-15, 11, -6][i], 240);
      car.totalProgress = p.totalProgress + [30, 56, 84][i];
      car.lap = 2;
    });
    runSteps(race, 0.3, () => ({ throttle: 1, steer: turnSign * 0.8, handbrake: true, boost: true }));
    p.chain = 6;
    p.chainTimer = 3.2;
    p.damage = 63;
    p.damageTaken = 75;
    p.tyreWear = 88;
    race.events.push({ type: 'gate', text: 'LOCK GATE OPEN — SHORTCUT LIVE', t: race.time - 0.4 });
    race.events.push({ type: 'chain', text: 'DRIFT CHAIN x6', t: race.time });
    return;
  }
  if (name === 'finish') {
    // Championship final on Tempest Reach: five rounds of points on the board,
    // the last race run to the line, the champion crowned in the debrief.
    ui.modeIndex = 1;
    ui.season = seasonWith(helpers, {
      active: true,
      round: 5,
      credits: 260,
      paint: 3,
      upgrades: { engine: 2, tyres: 2, boost: 1, aero: 2, brakes: 1, armour: 2 },
      points: { YOU: 118, 'MIRA VOSS': 109, 'TOMAS REY': 94, 'JUNE PARK': 86, 'OTTO LIND': 77, 'SABLE NOOR': 69, 'KAI MERIDIAN': 57, 'LENA STROUD': 48, 'PIOTR VANE': 36, 'ADA QUILL': 27, 'NORA FENN': 18, 'IVOR SLATE': 9 },
      wins: { YOU: 2, 'MIRA VOSS': 2, 'TOMAS REY': 1 },
      medals: { podium: true, drift: true, locksmith: true, clean: true, purple: true, speed: true, chain: true },
      contractsDone: 7,
    });
    ui.trackIndex = helpers.championshipTrackIndex(5);
    race = helpers.buildRace(false);
    ui.shotRace = race;
    startCountdown(race);
    runSteps(race, 3.7, () => autopilotInput(race.player, race.track, race, {}));
    const track = race.track;
    race.time = 112;
    const base = 2 * track.count + Math.floor(track.count * 0.82);
    race.cars.forEach((car, i) => {
      const order = car.isPlayer ? 26 : [14, 4, -8, -18, -28, -38, -48, -58, -68, -78, -88][i] ?? -95;
      placeCarAt(car, track, base + order, (i % 2 === 0 ? -12 : 12), 264);
      const bestLap = track.def.parLap - 0.6 + (car.isPlayer ? 0 : 0.4 + i * 0.25);
      Object.assign(car, {
        totalProgress: base + order, lap: 3, lapStart: race.time - 28, sectorIdx: 2,
        sectorStart: race.time - 9, bestLap, lastLap: bestLap + 0.9,
        bestSectors: [10.4, 10.9, 9.8], sectors: [10.6, 11.0, 0], boostCharge: 66,
        tyreWear: car.isPlayer ? 38 : 55, driftScore: car.isPlayer ? 2140 : 500 + i * 80,
      });
      if (car.isPlayer) Object.assign(car, {
        shortcutUses: 3, pitStops: 1, purpleSectors: 2, cleanLaps: 1, slipTime: 21.4,
        topSpeedSeen: 452, positionsGained: 5, startPosition: 7, surgeHits: 3,
        maxChain: 7, chain: 4, apexKisses: 9, overboosts: 3, damageTaken: 24, damage: 6,
      });
    });
    race.ghostBeaten = true;
    race.ghost = { samples: [], lapTime: 31.2 };
    let guard = 0;
    while (race.state !== STATE_DEBRIEF && guard < 60 / STEP) {
      stepRace(race, autopilotInput(race.player, race.track, race, { boost: true }), STEP);
      guard++;
    }
    return;
  }
  // Cover: the championship menu over a live demo race already under way, with a
  // season in progress on the right-hand cards.
  ui.modeIndex = 1;
  ui.season = seasonWith(helpers, {
    active: true,
    round: 2,
    credits: 340,
    paint: 3,
    upgrades: { engine: 1, tyres: 1, boost: 0, aero: 1, brakes: 0, armour: 1 },
    points: { YOU: 52, 'MIRA VOSS': 49, 'TOMAS REY': 41, 'JUNE PARK': 34, 'OTTO LIND': 28, 'SABLE NOOR': 22, 'KAI MERIDIAN': 16, 'LENA STROUD': 11, 'PIOTR VANE': 7, 'ADA QUILL': 4, 'NORA FENN': 2, 'IVOR SLATE': 1 },
    wins: { YOU: 1, 'MIRA VOSS': 1 },
    medals: { podium: true, drift: true, locksmith: true, clean: true, purple: true, chain: true },
    contractsDone: 4,
  });
  ui.trackIndex = 0;
  ui.carIndex = 0;
  race.state = STATE_MENU;
  ui.shotRace = race;
  runSteps(race, 16, () => autopilotInput(race.player, race.track, race, {}));
}

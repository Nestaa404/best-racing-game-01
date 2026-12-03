// Screenshot scenes for LOCKSTEP GP (?shot=cover|play|drift|finish). Each scene puts
// the real simulation into a race state and plays it forward with the same rival
// brain that drives the AI field, so every frame is a genuine moment of the game:
// the championship menu over a live demo, a lap-two slipstream battle with sector
// splits and the ghost on track, a storm drift on worn tyres, and the championship
// final debrief with points, medals and contracts.
import { STEP } from './config.js';
import { autopilotInput } from './ai.js';
import { STATE_DEBRIEF, STATE_MENU, startCountdown, stepRace } from './race.js';
import { sampleAtProgress } from './tracks.js';

function placeCarAt(car, track, progress, lateral, speed) {
  const s = sampleAtProgress(track, progress);
  car.x = s.x + s.nx * lateral;
  car.y = s.y + s.ny * lateral;
  car.heading = Math.atan2(s.ty, s.tx);
  car.vx = s.tx * speed;
  car.vy = s.ty * speed;
  car.speed = speed;
  car.forwardSpeed = speed;
  car.progress = ((progress % track.count) + track.count) % track.count;
  car.prevProgress = car.progress;
  car.hint = Math.floor(car.progress);
}

function runSteps(race, seconds, inputFor) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    stepRace(race, inputFor(), STEP);
  }
}

function seasonWith(helpers, patch) {
  const season = helpers.freshSeason();
  Object.assign(season, patch);
  return season;
}

export function stageShot(name, race, ui, helpers) {
  if (name === 'play') {
    // Championship round 1 on Kestrel: a real lap builds the ghost, then lap two
    // runs in the slipstream with a fresh sector split on the HUD.
    ui.modeIndex = 1;
    ui.season = seasonWith(helpers, { active: true, round: 0, credits: 210, upgrades: { engine: 1, tyres: 0, boost: 0 } });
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
    // Phase B: wait for the P4 rival to reach a fast stretch, then tuck into
    // its wake mid-pack, align the ghost just ahead, and settle at speed.
    guard = 0;
    while (guard < 40 / STEP) {
      stepRace(race, autopilotInput(race.player, race.track, race, { boost: true }), STEP);
      guard++;
      const rv = race.standings[3] && race.standings[3].car;
      if (!rv) break;
      const f = rv.progress / race.track.count;
      if (rv.speed > 225 && ((f > 0.04 && f < 0.26) || (f > 0.7 && f < 0.9))) break;
    }
    const rival = (race.standings[3] && race.standings[3].car) || race.cars[0];
    const p = race.player;
    const back = 56;
    const unit = race.track.length / race.track.count;
    const s = sampleAtProgress(race.track, rival.progress - back / unit);
    placeCarAt(p, race.track, s.progress, rival.lateral || 0, Math.max(235, rival.speed));
    p.totalProgress = rival.totalProgress - back / unit;
    p.lap = Math.max(2, p.lap);
    if (race.ghost) {
      let best = race.ghost.samples[0];
      for (const gs of race.ghost.samples) {
        if (Math.abs(gs.p - p.progress) < Math.abs(best.p - p.progress)) best = gs;
      }
      p.lapStart = race.time - best.t - 0.4;
    }
    const lapFrac = p.progress / race.track.count;
    p.sectorIdx = lapFrac < 1 / 3 ? 0 : lapFrac < 2 / 3 ? 1 : 2;
    p.sectorStart = race.time - 3;
    runSteps(race, 0.7, () => autopilotInput(race.player, race.track, race, { boost: true }));
    guard = 0;
    while (guard < 3 / STEP && (race.player.speed < 185 || !race.player.slipping)) {
      stepRace(race, autopilotInput(race.player, race.track, race, { boost: true }), STEP);
      guard++;
    }
    // A fresh sector split on the banner, from the player's real sector times.
    const s1 = p.bestSectors[0] || p.sectors[0] || 6.8;
    race.events.push({ type: 'sector', text: `S1 PURPLE ${s1.toFixed(2)}s`, t: race.time });
    return;
  }
  if (name === 'drift') {
    // Tempest Reach in the storm, championship final round: worn tyres, a wet
    // bend, boost flame and the lock gate live.
    ui.modeIndex = 1;
    ui.season = seasonWith(helpers, { active: true, round: 5, credits: 180, upgrades: { engine: 2, tyres: 1, boost: 1 } });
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
    // A mid-pack battle: two rivals ahead of the player, the rest strung behind.
    const offsets = [24, 42, -16, -30, -44, -58, -72, -86, -100, 0];
    race.cars.forEach((car, i) => {
      placeCarAt(car, track, bendIdx - 58 + offsets[i], (i % 2 === 0 ? -13 : 13), 258);
      car.totalProgress = track.count + car.progress;
      car.lap = 2;
      car.lapStart = race.time - 14;
      car.sectorIdx = 1;
      car.sectorStart = race.time - 5.5;
      car.bestLap = 32.4 + i * 0.3;
      car.lastLap = car.bestLap + 0.8;
      car.bestSectors = [10.8, 11.2, 10.4];
      car.sectors = [10.9, 0, 0];
      car.boostCharge = 84;
      car.tyreWear = car.isPlayer ? 76 : 40 + i * 3;
      car.driftScore = car.isPlayer ? 1640 : 400 + i * 70;
      car.shortcutUses = car.isPlayer ? 2 : 1;
    });
    race.player.boostCharge = 92;
    let guard = 0;
    while (guard < 4 / STEP && race.player.progress < bendIdx - 30) {
      stepRace(race, autopilotInput(race.player, race.track, race, { drift: true, boost: true }), STEP);
      guard++;
    }
    const turnSign = track.samples[bendIdx].curve >= 0 ? 1 : -1;
    guard = 0;
    while (guard < 1.6 / STEP) {
      const base = autopilotInput(race.player, race.track, race, { drift: true, boost: true });
      stepRace(race, { throttle: 1, steer: turnSign * 0.95, handbrake: true, boost: base.boost }, STEP);
      guard++;
      const p = race.player;
      if (p.drifting && p.speed > 105 && p.driftTime > 0.3) break;
    }
    runSteps(race, 0.18, () => ({ throttle: 1, steer: turnSign * 0.8, handbrake: true, boost: true }));
    race.events.push({ type: 'gate', text: 'LOCK GATE OPEN — SHORTCUT LIVE', t: race.time });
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
      upgrades: { engine: 2, tyres: 2, boost: 1 },
      points: { YOU: 96, 'MIRA VOSS': 90, 'TOMAS REY': 78, 'JUNE PARK': 71, 'OTTO LIND': 64, 'SABLE NOOR': 58, 'KAI MERIDIAN': 47, 'LENA STROUD': 39, 'PIOTR VANE': 28, 'ADA QUILL': 19 },
      wins: { YOU: 2, 'MIRA VOSS': 2, 'TOMAS REY': 1 },
      medals: { podium: true, drift: true, locksmith: true, clean: true, purple: true, speed: true },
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
      const order = car.isPlayer ? 26 : [14, 4, -8, -18, -28, -38, -48, -58, -68][i] ?? -70;
      placeCarAt(car, track, base + order, (i % 2 === 0 ? -12 : 12), 264);
      car.totalProgress = base + order;
      car.lap = 3;
      car.lapStart = race.time - 28;
      car.sectorIdx = 2;
      car.sectorStart = race.time - 9;
      car.bestLap = track.def.parLap - 0.6 + (car.isPlayer ? 0 : 0.4 + i * 0.25);
      car.lastLap = car.bestLap + 0.9;
      car.bestSectors = [10.4, 10.9, 9.8];
      car.sectors = [10.6, 11.0, 0];
      car.boostCharge = 66;
      car.tyreWear = car.isPlayer ? 38 : 55;
      car.driftScore = car.isPlayer ? 2140 : 500 + i * 80;
      if (car.isPlayer) {
        car.shortcutUses = 3;
        car.pitStops = 1;
        car.purpleSectors = 2;
        car.cleanLaps = 1;
        car.slipTime = 21.4;
        car.topSpeedSeen = 452;
        car.positionsGained = 5;
        car.startPosition = 7;
        car.surgeHits = 3;
      }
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
    upgrades: { engine: 1, tyres: 1, boost: 0 },
    points: { YOU: 43, 'MIRA VOSS': 40, 'TOMAS REY': 33, 'JUNE PARK': 27, 'OTTO LIND': 22, 'SABLE NOOR': 18, 'KAI MERIDIAN': 12, 'LENA STROUD': 8, 'PIOTR VANE': 5, 'ADA QUILL': 2 },
    wins: { YOU: 1, 'MIRA VOSS': 1 },
    medals: { podium: true, drift: true, locksmith: true, clean: true, purple: true },
    contractsDone: 4,
  });
  ui.trackIndex = 0;
  ui.carIndex = 0;
  race.state = STATE_MENU;
  ui.shotRace = race;
  runSteps(race, 16, () => autopilotInput(race.player, race.track, race, {}));
}

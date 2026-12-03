// Screenshot scenes for LOCKSTEP GP (?shot=cover|play|drift|finish). Each scene puts
// the real simulation into a race state and plays it forward with the same rival
// brain that drives the AI field, so every frame is a genuine moment of the game:
// the title over a live demo, a lap-two battle, a wet-stone drift on boost, and
// the finish debrief after a real run to the line.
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

export function stageShot(name, race, ui) {
  if (name === 'play') {
    startCountdown(race);
    runSteps(race, 3.7, () => autopilotInput(race.player, race.track, race, { boost: true }));
    // Run until the player is deep into lap two, at full pace, close behind a rival.
    let guard = 0;
    while (guard < 70 / STEP) {
      stepRace(race, autopilotInput(race.player, race.track, race, { boost: true }), STEP);
      guard++;
      const p = race.player;
      const ahead = race.standings[race.playerPosition - 2];
      const close = !ahead || (ahead.car.totalProgress - p.totalProgress) * (race.track.length / race.track.count) < 150;
      const bend = Math.abs(race.track.samples[Math.floor(p.progress + 18) % race.track.count].curve) > 0.2;
      if (p.lap >= 2 && p.totalProgress > race.track.count + 130 && p.speed > 175 && !p.offroad && close && bend) break;
    }
    return;
  }
  if (name === 'drift') {
    startCountdown(race);
    runSteps(race, 3.7, () => autopilotInput(race.player, race.track, race, {}));
    const track = race.track;
    // Aim at the sharpest bend inside a wet-stone zone.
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
    race.cars.forEach((car, i) => {
      const back = (race.cars.length - 1 - i) * 16;
      placeCarAt(car, track, bendIdx - 58 - back, (i % 2 === 0 ? -14 : 14), 258);
      car.totalProgress = track.count + car.progress;
      car.lap = 2;
      car.lapStart = race.time - 13.5;
      car.bestLap = 31.4 + i * 0.35;
      car.lastLap = car.bestLap + 0.8;
      car.boostCharge = 82;
    });
    race.player.boostCharge = 90;
    // Approach the bend on the racing line, then throw the car sideways the way a
    // player does: handbrake held, wheel wound into the turn, throttle pinned.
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
    return;
  }
  if (name === 'finish') {
    startCountdown(race);
    runSteps(race, 3.7, () => autopilotInput(race.player, race.track, race, {}));
    const track = race.track;
    race.time = 104;
    const base = 2 * track.count + Math.floor(track.count * 0.84);
    race.cars.forEach((car, i) => {
      const order = [30, 18, 8, -6, -20, 12][i];
      placeCarAt(car, track, base + order, (i % 2 === 0 ? -13 : 13), 262);
      car.totalProgress = base + order;
      car.lap = 3;
      car.lapStart = race.time - 27;
      car.bestLap = track.def.parLap + 1.4 + i * 0.3;
      car.lastLap = track.def.parLap + 2.1;
      car.boostCharge = 64;
      car.driftScore = car.isPlayer ? 1480 : 500 + i * 90;
    });
    let guard = 0;
    while (race.state !== STATE_DEBRIEF && guard < 60 / STEP) {
      stepRace(race, autopilotInput(race.player, race.track, race, { boost: true }), STEP);
      guard++;
    }
    return;
  }
  // Cover: the title menu over a live demo race already under way.
  race.state = STATE_MENU;
  ui.trackIndex = 0;
  ui.carIndex = 0;
  runSteps(race, 16, () => autopilotInput(race.player, race.track, race, {}));
}

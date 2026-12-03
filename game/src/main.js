// LOCKSTEP GP boot and main loop: builds the season and the race, routes menu,
// garage and race input, steps the simulation at a fixed rate, plays the procedural
// audio cues and draws the world plus screens. Screenshot mode (?shot=...) stages a
// scene, renders it and raises window.__shotReady for the capture script.
import { CARS, MODES, PAINTS, STEP, UPGRADES, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { drawDebrief, drawHud, drawMenu, drawUpgrade, menuRegions, upgradeRegions } from './hud.js';
import { createInput } from './input.js';
import { STATE_COUNTDOWN, STATE_DEBRIEF, STATE_FINISHED, STATE_MENU, STATE_RACING, STATE_UPGRADE, createRace, startCountdown, stepRace } from './race.js';
import { drawWorld } from './render.js';
import { stageShot } from './shots.js';
import { CHAMPIONSHIP_ORDER, TRACK_DEFS, buildTrack } from './tracks.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 20261203) >>> 0;
const shot = params.get('shot');

function freshSeason() {
  return {
    points: {},
    wins: {},
    medals: {},
    contractsDone: 0,
    credits: 120,
    upgrades: { engine: 0, tyres: 0, boost: 0, aero: 0, brakes: 0, armour: 0 },
    paint: 0,
    round: 0,
    active: false,
  };
}

const ui = {
  trackIndex: 0,
  carIndex: 0,
  modeIndex: 0,
  help: false,
  paused: false,
  season: freshSeason(),
  upgradeFocus: { line: 0, tier: 0 },
  upgradeFrom: 'menu',
  previewTracks: TRACK_DEFS.map((def) => buildTrack(def, seed)),
};

const input = createInput(canvas, VIEW);
const audio = createAudio();

let race = null;
let seenEvents = 0;
let lastScrapeAt = 0;

function currentMode() {
  return MODES[ui.modeIndex].id;
}

function buildRace(demo) {
  race = createRace(TRACK_DEFS[ui.trackIndex], CARS[ui.carIndex], seed, demo, {
    mode: demo ? 'sprint' : currentMode(), season: ui.season, round: ui.season.round,
  });
  seenEvents = 0; ui.paused = false;
  return race;
}

function championshipTrackIndex(round) {
  const id = CHAMPIONSHIP_ORDER[Math.min(round, CHAMPIONSHIP_ORDER.length - 1)];
  return TRACK_DEFS.findIndex((d) => d.id === id);
}

function startRace() {
  if (currentMode() === 'championship') {
    ui.season = freshSeason();
    ui.season.active = true;
    ui.season.round = 0;
    ui.trackIndex = championshipTrackIndex(0);
  }
  buildRace(false);
  startCountdown(race);
  const laps = currentMode() === 'timetrial' ? 'Three laps against your own ghost.' : 'Three laps against eleven rivals.';
  status.textContent = `Race starting on ${race.trackDef.name}. ${laps}`;
}

function startNextRound() {
  ui.season.round = Math.min(5, ui.season.round + 1);
  ui.trackIndex = championshipTrackIndex(ui.season.round);
  buildRace(false);
  startCountdown(race);
  status.textContent = `Championship round ${ui.season.round + 1} on ${race.trackDef.name}.`;
}

function toMenu() {
  buildRace(true);
  race.state = STATE_MENU;
  status.textContent = 'LOCKSTEP GP menu. Choose a mode, circuit and car, then start the race.';
}

function openGarage(from) {
  ui.upgradeFrom = from;
  ui.upgradeFocus = { line: 0, tier: ui.season.upgrades[UPGRADES[0].id] || 0 };
  race.state = STATE_UPGRADE;
  status.textContent = 'Garage. Spend credits on eighteen upgrades across six lines, and pick a paint.';
}

function closeGarage() {
  if (ui.upgradeFrom === 'championship') startNextRound();
  else toMenu();
}

function buyUpgrade(lineIdx, tierIdx) {
  const line = UPGRADES[lineIdx], owned = ui.season.upgrades[line.id] || 0;
  if (tierIdx !== owned) return false;
  const tier = line.tiers[tierIdx];
  if (!tier || ui.season.credits < tier.cost) return false;
  ui.season.credits -= tier.cost;
  ui.season.upgrades[line.id] = owned + 1;
  audio.surge();
  return true;
}

if (shot === 'drift') ui.trackIndex = 5;
if (shot === 'finish') ui.trackIndex = 3;
buildRace(true);
if (shot) {
  race.demo = false;
  stageShot(shot, race, ui, { buildRace, startNextRound, freshSeason, championshipTrackIndex });
  race = ui.shotRace || race;
}

// Chase view: the player car sits large at the bottom centre, so mouse
// steering is measured from there.
function carScreenPos() {
  return { x: VIEW.width / 2, y: VIEW.height - 130 };
}

function handleMenuPressed(pressed) {
  if (pressed.has('arrowright') || pressed.has('d')) ui.trackIndex = (ui.trackIndex + 1) % TRACK_DEFS.length;
  if (pressed.has('arrowleft') || pressed.has('a')) ui.trackIndex = (ui.trackIndex + TRACK_DEFS.length - 1) % TRACK_DEFS.length;
  if (pressed.has('arrowdown') || pressed.has('s')) ui.carIndex = (ui.carIndex + 1) % CARS.length;
  if (pressed.has('arrowup') || pressed.has('w')) ui.carIndex = (ui.carIndex + CARS.length - 1) % CARS.length;
  if (pressed.has('c')) ui.modeIndex = (ui.modeIndex + 1) % MODES.length;
  if (pressed.has('p')) ui.season.paint = ((ui.season.paint || 0) + 1) % 10;
  if (pressed.has('h')) ui.help = !ui.help;
  if (pressed.has('m')) audio.toggleMute();
  if (pressed.has('g')) { audio.unlock(); openGarage('menu'); return; }
  if (pressed.has('enter')) { audio.unlock(); startRace(); return; }
  if (pressed.has('mouse')) {
    audio.unlock();
    const { mouseX, mouseY } = input.state;
    for (const region of menuRegions(VIEW)) {
      if (mouseX < region.x || mouseX > region.x + region.w || mouseY < region.y || mouseY > region.y + region.h) continue;
      if (region.id.startsWith('track')) ui.trackIndex = Number(region.id.slice(5));
      else if (region.id.startsWith('car')) ui.carIndex = Number(region.id.slice(3));
      else if (region.id.startsWith('paint')) ui.season.paint = Number(region.id.slice(5));
      else if (region.id.startsWith('mode')) ui.modeIndex = Number(region.id.slice(4));
      else if (region.id === 'start') { startRace(); return; }
      else if (region.id === 'garage') { openGarage('menu'); return; }
      else if (region.id === 'help') ui.help = !ui.help;
    }
  }
  if (race.trackDef !== TRACK_DEFS[ui.trackIndex] || race.player.spec !== CARS[ui.carIndex] || race.player.paint !== PAINTS[ui.season.paint || 0]) {
    const keepTime = race.time;
    buildRace(true);
    race.time = keepTime;
  }
}

function handleUpgradePressed(pressed) {
  const f = ui.upgradeFocus;
  if (pressed.has('p')) ui.season.paint = ((ui.season.paint || 0) + 1) % 10;
  if (pressed.has('arrowleft') || pressed.has('a')) f.line = (f.line + UPGRADES.length - 1) % UPGRADES.length;
  if (pressed.has('arrowright') || pressed.has('d')) f.line = (f.line + 1) % UPGRADES.length;
  if (pressed.has('arrowup') || pressed.has('w')) f.tier = Math.max(0, f.tier - 1);
  if (pressed.has('arrowdown') || pressed.has('s')) f.tier = Math.min(2, f.tier + 1);
  if (pressed.has('enter') || pressed.has(' ')) {
    if (buyUpgrade(f.line, f.tier)) f.tier = Math.min(2, f.tier + 1);
    return;
  }
  if (pressed.has('escape') || pressed.has('q')) { closeGarage(); return; }
  if (pressed.has('mouse')) {
    const { mouseX, mouseY } = input.state;
    for (const region of upgradeRegions(VIEW)) {
      if (mouseX < region.x || mouseX > region.x + region.w || mouseY < region.y || mouseY > region.y + region.h) continue;
      if (region.id === 'upg-done') { closeGarage(); return; }
      if (region.id.startsWith('paint')) { ui.season.paint = Number(region.id.slice(5)); continue; }
      const [, lineId, tierStr] = region.id.split('-');
      const lineIdx = UPGRADES.findIndex((u) => u.id === lineId);
      f.line = lineIdx;
      f.tier = Number(tierStr);
      buyUpgrade(lineIdx, f.tier);
    }
  }
}

function handleRacePressed(pressed) {
  if (pressed.has('m')) audio.toggleMute();
  if (pressed.has('p') || pressed.has('escape')) {
    if (race.state === STATE_RACING || race.state === STATE_COUNTDOWN) ui.paused = !ui.paused;
    else if (race.state === STATE_DEBRIEF) { toMenu(); return; }
  }
  if (pressed.has('r') && race.state !== STATE_MENU) {
    if (race.mode === 'championship') { ui.trackIndex = championshipTrackIndex(race.round); buildRace(false); startCountdown(race); }
    else startRace();
    return;
  }
  if (pressed.has('q') && ui.paused) { toMenu(); return; }
  if (race.state === STATE_DEBRIEF) {
    if (pressed.has('enter')) {
      if (race.mode === 'championship' && race.round < 5) openGarage('championship');
      else toMenu();
      return;
    }
    if (pressed.has('g')) openGarage('menu');
  }
}

function playEventAudio() {
  while (seenEvents < race.events.length) {
    const e = race.events[seenEvents++];
    if (e.type === 'count') audio.countdown(race.countdownStage);
    else if (e.type === 'surge' || e.type === 'sector' || e.type === 'chain') audio.surge();
    else if (e.type === 'gate' || e.type === 'pit') audio.gate();
    else if (e.type === 'lap') audio.lap();
    else if (e.type === 'finish') audio.finish();
  }
  if (race.player.scrape > 0.9 && race.time - lastScrapeAt > 0.3) { lastScrapeAt = race.time; audio.scrape(); }
}

function render() {
  drawWorld(ctx, race, VIEW);
  if (race.state === STATE_MENU) drawMenu(ctx, race, VIEW, ui);
  else if (race.state === STATE_UPGRADE) {
    drawHud(ctx, race, VIEW, ui);
    drawUpgrade(ctx, race, VIEW, ui);
  } else {
    drawHud(ctx, race, VIEW, ui);
    if (race.state === STATE_DEBRIEF) drawDebrief(ctx, race, VIEW);
  }
}

let last = performance.now();
let acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.06) dt = 0.06;
  const pressed = input.consumePressed();
  if (input.state.anyKey) audio.unlock();
  if (race.state === STATE_MENU) handleMenuPressed(pressed);
  else if (race.state === STATE_UPGRADE) handleUpgradePressed(pressed);
  else handleRacePressed(pressed);

  if (!shot && !ui.paused && race.state !== STATE_UPGRADE) {
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 12) {
      const drive = input.read(carScreenPos(), race.player.heading);
      stepRace(race, drive, STEP);
      acc -= STEP;
      guard++;
    }
    if (guard >= 12) acc = 0;
  }
  playEventAudio();
  audio.update(race.player, race.state === STATE_RACING || race.state === STATE_FINISHED);
  render();
  if (shot && !window.__shotReady) {
    window.__shotReady = true;
  }
}

window.__lockstep = {
  get race() { return race; },
  ui,
  startRace,
  startNextRound,
  toMenu,
  openGarage,
  buyUpgrade,
};

if (!shot) toMenu();
else render();
requestAnimationFrame(frame);

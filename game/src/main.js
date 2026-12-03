// LOCKSTEP GP boot and main loop: builds the race, routes menu and race input,
// steps the simulation at a fixed rate, plays the procedural audio cues and draws
// the world plus screens. Screenshot mode (?shot=...) stages a scene, renders it
// and raises window.__shotReady for the capture script.
import { CARS, STEP, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { drawDebrief, drawHud, drawMenu, menuRegions } from './hud.js';
import { createInput } from './input.js';
import { STATE_COUNTDOWN, STATE_DEBRIEF, STATE_FINISHED, STATE_MENU, STATE_RACING, createRace, startCountdown, stepRace } from './race.js';
import { drawWorld } from './render.js';
import { stageShot } from './shots.js';
import { TRACK_DEFS, buildTrack } from './tracks.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 20261203) >>> 0;
const shot = params.get('shot');

const ui = {
  trackIndex: 0,
  carIndex: 0,
  help: false,
  paused: false,
  previewTracks: TRACK_DEFS.map((def) => buildTrack(def, seed)),
};

const input = createInput(canvas, VIEW);
const audio = createAudio();

let race = null;
let seenEvents = 0;
let lastScrapeAt = 0;

function buildRace(demo) {
  race = createRace(TRACK_DEFS[ui.trackIndex], CARS[ui.carIndex], seed, demo);
  seenEvents = 0;
  ui.paused = false;
  return race;
}

function startRace() {
  buildRace(false);
  startCountdown(race);
  status.textContent = `Race starting on ${race.trackDef.name}. Three laps against five rivals.`;
}

function toMenu() {
  buildRace(true);
  race.state = STATE_MENU;
  status.textContent = 'LOCKSTEP GP menu. Choose a circuit and a car, then start the race.';
}

if (shot === 'drift') ui.trackIndex = 1;
if (shot === 'finish') ui.trackIndex = 2;
buildRace(true);
if (shot) {
  race.demo = false;
  stageShot(shot, race, ui);
}

function carScreenPos() {
  const cam = race.camera;
  return {
    x: (race.player.x - cam.x) * cam.zoom + VIEW.width / 2,
    y: (race.player.y - cam.y) * cam.zoom + VIEW.height / 2,
  };
}

function handleMenuPressed(pressed) {
  if (pressed.has('arrowright') || pressed.has('d')) ui.trackIndex = (ui.trackIndex + 1) % TRACK_DEFS.length;
  if (pressed.has('arrowleft') || pressed.has('a')) ui.trackIndex = (ui.trackIndex + TRACK_DEFS.length - 1) % TRACK_DEFS.length;
  if (pressed.has('arrowdown') || pressed.has('s')) ui.carIndex = (ui.carIndex + 1) % CARS.length;
  if (pressed.has('arrowup') || pressed.has('w')) ui.carIndex = (ui.carIndex + CARS.length - 1) % CARS.length;
  if (pressed.has('h')) ui.help = !ui.help;
  if (pressed.has('m')) audio.toggleMute();
  if (pressed.has('enter')) {
    audio.unlock();
    startRace();
    return;
  }
  if (pressed.has('mouse')) {
    audio.unlock();
    const { mouseX, mouseY } = input.state;
    for (const region of menuRegions(VIEW)) {
      if (mouseX < region.x || mouseX > region.x + region.w || mouseY < region.y || mouseY > region.y + region.h) continue;
      if (region.id.startsWith('track')) ui.trackIndex = Number(region.id.slice(5));
      else if (region.id.startsWith('car')) ui.carIndex = Number(region.id.slice(3));
      else if (region.id === 'start') { startRace(); return; }
      else if (region.id === 'help') ui.help = !ui.help;
    }
  }
  // Rebuild the demo when the selection no longer matches the live race.
  if (race.trackDef !== TRACK_DEFS[ui.trackIndex] || race.player.spec !== CARS[ui.carIndex]) {
    const keepTime = race.time;
    buildRace(true);
    race.time = keepTime;
  }
}

function handleRacePressed(pressed) {
  if (pressed.has('m')) audio.toggleMute();
  if (pressed.has('p') || pressed.has('escape')) {
    if (race.state === STATE_RACING || race.state === STATE_COUNTDOWN) ui.paused = !ui.paused;
  }
  if (pressed.has('r') && race.state !== STATE_MENU) {
    startRace();
    return;
  }
  if (pressed.has('q') && ui.paused) {
    toMenu();
    return;
  }
  if (race.state === STATE_DEBRIEF && (pressed.has('enter') || pressed.has('escape'))) {
    toMenu();
  }
}

function playEventAudio() {
  while (seenEvents < race.events.length) {
    const e = race.events[seenEvents];
    seenEvents++;
    if (e.type === 'count') audio.countdown(race.countdownStage);
    else if (e.type === 'surge') audio.surge();
    else if (e.type === 'gate') audio.gate();
    else if (e.type === 'lap') audio.lap();
    else if (e.type === 'finish') audio.finish();
  }
  if (race.player.scrape > 0.9 && race.time - lastScrapeAt > 0.3) {
    lastScrapeAt = race.time;
    audio.scrape();
  }
}

function render() {
  drawWorld(ctx, race, VIEW);
  if (race.state === STATE_MENU) drawMenu(ctx, race, VIEW, ui);
  else {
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
  else handleRacePressed(pressed);

  if (!shot && !ui.paused) {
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
  toMenu,
};

toMenuIfNeeded();
function toMenuIfNeeded() {
  if (!shot) toMenu();
  else render();
}
requestAnimationFrame(frame);

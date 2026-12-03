// LOCKSTEP GP tuning: view size, simulation step, the three cars, the nine rivals,
// championship points, the upgrade garage, medals and contracts. Everything numeric
// that balances the game lives here and nowhere else.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 120;
export const RACE_LAPS = 3;
export const FIELD_SIZE = 10;

// Championship points per finishing place (P1..P10).
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

// The three ways to play. Championship runs all six circuits in order; Time Trial
// is a solo run against the ghost of your own best lap.
export const MODES = [
  { id: 'sprint', name: 'SPRINT', blurb: 'One race · 3 laps · 9 rivals' },
  { id: 'championship', name: 'CHAMPIONSHIP', blurb: '6 rounds · points · upgrades' },
  { id: 'timetrial', name: 'TIME TRIAL', blurb: 'Solo vs your best-lap ghost' },
];

// The garage: three upgrade lines, three tiers each (9 upgrades). Every tier moves
// real physics numbers in stepCar via the car's mods.
export const UPGRADES = [
  { id: 'engine', name: 'ENGINE', icon: 'ENG', tiers: [
    { name: 'Tuned Intake', cost: 80, desc: '+4% top speed, +6% accel', mods: { top: 1.04, accel: 1.06 } },
    { name: 'Race Cams', cost: 150, desc: '+8% top speed, +12% accel', mods: { top: 1.08, accel: 1.12 } },
    { name: 'Lock-Tuned V8', cost: 240, desc: '+13% top speed, +19% accel', mods: { top: 1.13, accel: 1.19 } },
  ] },
  { id: 'tyres', name: 'TYRES', icon: 'TYR', tiers: [
    { name: 'Slick Compound', cost: 80, desc: '+5% grip, −20% wear', mods: { grip: 1.05, wear: 0.8 } },
    { name: 'Rain Grooves', cost: 150, desc: '+10% grip, −38% wear', mods: { grip: 1.1, wear: 0.62 } },
    { name: 'Endurance Slicks', cost: 240, desc: '+16% grip, −55% wear', mods: { grip: 1.16, wear: 0.45 } },
  ] },
  { id: 'boost', name: 'BOOST', icon: 'BST', tiers: [
    { name: 'Bigger Bottle', cost: 80, desc: '+10% boost power, +15% charge', mods: { boost: 1.1, charge: 1.15 } },
    { name: 'Twin Surge Tanks', cost: 150, desc: '+20% boost power, +32% charge', mods: { boost: 1.2, charge: 1.32 } },
    { name: 'Lock Nitro Kit', cost: 240, desc: '+32% boost power, +55% charge', mods: { boost: 1.32, charge: 1.55 } },
  ] },
];

// Combine owned upgrade tiers into one mods object for the physics step.
export function modsFor(owned) {
  const mods = { top: 1, accel: 1, grip: 1, boost: 1, wear: 1, charge: 1 };
  for (const line of UPGRADES) {
    const tier = owned && owned[line.id] ? owned[line.id] : 0;
    if (tier > 0) Object.assign(mods, line.tiers[tier - 1].mods);
  }
  return mods;
}

// Fourteen medals, each tied to a stat the simulation really tracks.
export const MEDALS = [
  { id: 'gold', name: 'LOCK CHAMPION', desc: 'Win a race' },
  { id: 'podium', name: 'PODIUM REGULAR', desc: 'Finish top 3' },
  { id: 'par', name: 'PAR BREAKER', desc: 'Best lap under par' },
  { id: 'drift', name: 'DRIFT KING', desc: 'Score 2000 drift pts' },
  { id: 'locksmith', name: 'LOCKSMITH', desc: 'Take the shortcut 3×' },
  { id: 'slip', name: 'SLIPSTREAM ACE', desc: '18s in the slipstream' },
  { id: 'clean', name: 'CLEAN HANDS', desc: 'A full lap on the road' },
  { id: 'purple', name: 'PURPLE SECTOR', desc: 'Set a best sector' },
  { id: 'pit', name: 'PIT PERFECT', desc: 'Pit and still finish top 5' },
  { id: 'comeback', name: 'COMEBACK KID', desc: 'Gain 4+ places' },
  { id: 'speed', name: 'SPEED TRAP', desc: 'Top speed over 245 km/h' },
  { id: 'ghost', name: 'GHOST BUSTER', desc: 'Beat your ghost lap' },
  { id: 'weather', name: 'WEATHER MASTER', desc: 'Podium in rain, fog or storm' },
  { id: 'photo', name: 'PHOTO FINISH', desc: 'Finish within 0.5s of a rival' },
];

// Six contracts; three are active at a time (seeded). Each pays credits on delivery.
export const CONTRACTS = [
  { id: 'c-podium', name: 'PODIUM OR BUST', desc: 'Finish P3 or better', reward: 90, check: (s) => s.position <= 3 },
  { id: 'c-drift', name: 'SIDEWAYS SOCIETY', desc: 'Drift 1500 pts', reward: 70, check: (s) => s.driftScore >= 1500 },
  { id: 'c-lock', name: 'LOCK RUNNER', desc: 'Take the lock shortcut 2×', reward: 70, check: (s) => s.shortcutUses >= 2 },
  { id: 'c-par', name: 'BEAT THE CLOCK', desc: 'Best lap under par', reward: 80, check: (s) => s.bestLap > 0 && s.bestLap <= s.parLap },
  { id: 'c-pit', name: 'FRESH RUBBER', desc: 'Pit stop and finish top 5', reward: 90, check: (s) => s.pitStops >= 1 && s.position <= 5 },
  { id: 'c-purple', name: 'SECTOR SNIPER', desc: 'Set a purple sector', reward: 70, check: (s) => s.purpleSectors >= 1 },
];

export function activeContracts(seed) {
  const out = [];
  let x = (seed >>> 0) || 1;
  const pool = [...CONTRACTS];
  while (out.length < 3 && pool.length) {
    x = (x * 1103515245 + 12345) >>> 0;
    out.push(pool.splice(x % pool.length, 1)[0]);
  }
  return out;
}

export const CARS = [
  {
    id: 'skiff',
    name: 'SKIFF',
    blurb: 'Balanced canal runner',
    body: '#1fb6a6',
    trim: '#e8fff9',
    accent: '#0b5f56',
    length: 36,
    width: 19,
    topSpeed: 336,
    accel: 196,
    brake: 340,
    grip: 7.4,
    steer: 2.55,
    boostPower: 250,
    stats: { speed: 3, accel: 3, grip: 3 },
  },
  {
    id: 'barge',
    name: 'BARGE',
    blurb: 'Heavy hull, long legs',
    body: '#f08c2e',
    trim: '#fff3e2',
    accent: '#7a3c08',
    length: 42,
    width: 22,
    topSpeed: 372,
    accel: 168,
    brake: 300,
    grip: 5.6,
    steer: 2.05,
    boostPower: 290,
    stats: { speed: 5, accel: 2, grip: 2 },
  },
  {
    id: 'dart',
    name: 'DART',
    blurb: 'Light · sticky tyres',
    body: '#d84fd8',
    trim: '#ffe9ff',
    accent: '#5c145c',
    length: 32,
    width: 17,
    topSpeed: 312,
    accel: 228,
    brake: 390,
    grip: 9.6,
    steer: 3.0,
    boostPower: 225,
    stats: { speed: 2, accel: 5, grip: 5 },
  },
];

export const RIVAL_NAMES = [
  'MIRA VOSS', 'TOMAS REY', 'JUNE PARK', 'OTTO LIND', 'SABLE NOOR',
  'KAI MERIDIAN', 'LENA STROUD', 'PIOTR VANE', 'ADA QUILL',
];
export const RIVAL_COLORS = [
  { body: '#e8452c', trim: '#ffe9e2', accent: '#6e1508' },
  { body: '#3f7fe0', trim: '#e6f0ff', accent: '#123a6e' },
  { body: '#f2c531', trim: '#fffbe8', accent: '#6e5405' },
  { body: '#7ac74f', trim: '#f0ffe4', accent: '#2c5216' },
  { body: '#e8e8f2', trim: '#2a2a3a', accent: '#8a8aa8' },
  { body: '#ff7ab0', trim: '#ffe9f2', accent: '#6e1440' },
  { body: '#2ec4b6', trim: '#e4fffa', accent: '#0a4a44' },
  { body: '#9b6bff', trim: '#f0e9ff', accent: '#341a6e' },
  { body: '#ff9f43', trim: '#fff1e0', accent: '#6e3808' },
];

// Display speed: world units per second mapped to a believable km/h readout.
export function speedKmh(unitsPerSecond) {
  return Math.round(Math.abs(unitsPerSecond) * 0.56);
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  const whole = Math.floor(s);
  const ms = Math.floor((s - whole) * 1000);
  return `${m}:${String(whole).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function formatGap(seconds) {
  if (!Number.isFinite(seconds)) return '';
  return `+${seconds.toFixed(2)}`;
}

// Sector / ghost delta: negative is faster (green), positive is slower (red).
export function formatDelta(seconds) {
  if (!Number.isFinite(seconds)) return '--.--';
  const sign = seconds < 0 ? '−' : '+';
  return `${sign}${Math.abs(seconds).toFixed(2)}`;
}

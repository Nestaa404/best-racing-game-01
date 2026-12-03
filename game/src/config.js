// LOCKSTEP GP tuning: view size, simulation step, six cars, ten paints, eleven
// rivals, championship points, the 18-upgrade garage, 16 medals and 6 contracts.
// Everything numeric that balances the game lives here and nowhere else.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 120;
export const RACE_LAPS = 3;
export const FIELD_SIZE = 12;

// Championship points per finishing place (P1..P12 — every place scores).
export const POINTS = [30, 24, 20, 16, 13, 10, 8, 6, 4, 3, 2, 1];

// Three modes: sprint, six-round championship, solo time trial vs ghost.
export const MODES = [
  { id: 'sprint', name: 'SPRINT', blurb: 'One race · 3 laps · 11 rivals' },
  { id: 'championship', name: 'CHAMPIONSHIP', blurb: '6 rounds · points · upgrades' },
  { id: 'timetrial', name: 'TIME TRIAL', blurb: 'Solo vs your best-lap ghost' },
];

// The garage: six lines × three tiers (18 upgrades), all moving real physics
// mods: engine, tyres, boost, aero, brakes, armour. Rows: [name, cost, desc, mods].
const UPGRADE_ROWS = [
  ['engine', 'ENGINE', 'ENG', [['Tuned Intake', 80, '+4% top, +6% accel', { top: 1.04, accel: 1.06 }], ['Race Cams', 150, '+8% top, +12% accel', { top: 1.08, accel: 1.12 }], ['Lock-Tuned V8', 240, '+13% top, +19% accel', { top: 1.13, accel: 1.19 }]]],
  ['tyres', 'TYRES', 'TYR', [['Slick Compound', 80, '+5% grip, −20% wear', { grip: 1.05, wear: 0.8 }], ['Rain Grooves', 150, '+10% grip, −38% wear', { grip: 1.1, wear: 0.62 }], ['Endurance Slicks', 240, '+16% grip, −55% wear', { grip: 1.16, wear: 0.45 }]]],
  ['boost', 'BOOST', 'BST', [['Bigger Bottle', 80, '+10% power, +15% charge', { boost: 1.1, charge: 1.15 }], ['Twin Surge Tanks', 150, '+20% power, +32% charge', { boost: 1.2, charge: 1.32 }], ['Lock Nitro Kit', 240, '+32% power, +55% charge', { boost: 1.32, charge: 1.55 }]]],
  ['aero', 'AERO', 'AER', [['Front Splitter', 80, '+6% high-speed grip', { aero: 1.06 }], ['Rear Wing', 150, '+12% high-speed grip, +2% top', { aero: 1.12, top: 1.02 }], ['Ground-Effect Deck', 240, '+20% high-speed grip, +4% top', { aero: 1.2, top: 1.04 }]]],
  ['brakes', 'BRAKES', 'BRK', [['Vented Discs', 80, '+12% braking force', { brake: 1.12 }], ['Carbon Pads', 150, '+25% braking force', { brake: 1.25 }], ['Lockstep Calipers', 240, '+40% braking, +4% grip', { brake: 1.4, grip: 1.04 }]]],
  ['armour', 'ARMOUR', 'ARM', [['Rubbing Plates', 80, '−25% damage taken', { armour: 0.75 }], ['Canal Plating', 150, '−45% damage taken', { armour: 0.55 }], ['Lock Hull', 240, '−62% damage taken', { armour: 0.38 }]]],
];
export const UPGRADES = UPGRADE_ROWS.map(([id, name, icon, tiers]) => ({
  id, name, icon,
  tiers: tiers.map(([tname, cost, desc, mods]) => ({ name: tname, cost, desc, mods })),
}));

// Combine owned upgrade tiers into one mods object for the physics step.
export function modsFor(owned) {
  const mods = { top: 1, accel: 1, grip: 1, boost: 1, wear: 1, charge: 1, aero: 1, brake: 1, armour: 1 };
  for (const line of UPGRADES) {
    const tier = owned && owned[line.id] ? owned[line.id] : 0;
    if (tier > 0) Object.assign(mods, line.tiers[tier - 1].mods);
  }
  return mods;
}

// Sixteen medals, each tied to a stat the simulation really tracks.
export const MEDALS = [
  ['gold', 'LOCK CHAMPION', 'Win a race'], ['podium', 'PODIUM REGULAR', 'Finish top 3'],
  ['par', 'PAR BREAKER', 'Best lap under par'], ['drift', 'DRIFT KING', 'Score 2000 drift pts'],
  ['locksmith', 'LOCKSMITH', 'Take the shortcut 3×'], ['slip', 'SLIPSTREAM ACE', '18s in the slipstream'],
  ['clean', 'CLEAN HANDS', 'A full lap on the road'], ['purple', 'PURPLE SECTOR', 'Set a best sector'],
  ['pit', 'PIT PERFECT', 'Pit and still finish top 5'], ['comeback', 'COMEBACK KID', 'Gain 4+ places'],
  ['speed', 'SPEED TRAP', 'Top speed over 245 km/h'], ['ghost', 'GHOST BUSTER', 'Beat your ghost lap'],
  ['weather', 'WEATHER MASTER', 'Podium in rain, fog or storm'], ['photo', 'PHOTO FINISH', 'Finish within 0.5s of a rival'],
  ['chain', 'CHAIN MASTER', 'Reach drift chain x6'], ['overboost', 'OVERBOOST ACE', 'Fire 2 overboosts'],
].map(([id, name, desc]) => ({ id, name, desc }));

// Six contracts; three are active at a time (seeded). Each pays credits on delivery.
export const CONTRACTS = [
  { id: 'c-podium', name: 'PODIUM OR BUST', desc: 'Finish P3 or better', reward: 90, check: (s) => s.position <= 3 },
  { id: 'c-chain', name: 'CHAIN GANG', desc: 'Reach drift chain x5', reward: 80, check: (s) => s.maxChain >= 5 },
  { id: 'c-lock', name: 'LOCK RUNNER', desc: 'Take the lock shortcut 2×', reward: 70, check: (s) => s.shortcutUses >= 2 },
  { id: 'c-par', name: 'BEAT THE CLOCK', desc: 'Best lap under par', reward: 80, check: (s) => s.bestLap > 0 && s.bestLap <= s.parLap },
  { id: 'c-clean', name: 'CLEAN SHEET', desc: 'Top 5 with under 15 damage', reward: 90, check: (s) => s.position <= 5 && s.damageTaken <= 15 },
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

// Ten player paints [name, body, trim, accent]; P cycles in menu/garage.
export const PAINTS = [
  ['LOCK TEAL', '#1fb6a6', '#e8fff9', '#0b5f56'], ['SIGNAL RED', '#e8452c', '#ffe9e2', '#6e1508'],
  ['HARBOUR BLUE', '#2e7fe8', '#e6f0ff', '#123a6e'], ['LOCK GOLD', '#f2c531', '#fffbe8', '#6e5405'],
  ['MAGENTA SURGE', '#d84fd8', '#ffe9ff', '#5c145c'], ['REED GREEN', '#57b84a', '#f0ffe4', '#1e4a14'],
  ['EMBER ORANGE', '#f08c2e', '#fff3e2', '#7a3c08'], ['STORM VIOLET', '#8a5cff', '#f0e9ff', '#341a6e'],
  ['PEARL WHITE', '#eef1f6', '#2a2a3a', '#7d8aa0'], ['MIDNIGHT BLACK', '#23262e', '#ffd94d', '#0c0e12'],
].map(([name, body, trim, accent]) => ({ name, body, trim, accent }));

// Six cars told apart by silhouette (sil) and handling; chargeMul scales how
// fast drifting charges the boost bottle.
export const CARS = [
  { id: 'skiff', name: 'SKIFF', blurb: 'Balanced canal runner', sil: 'round', body: '#1fb6a6', trim: '#e8fff9', accent: '#0b5f56', length: 36, width: 19, topSpeed: 336, accel: 196, brake: 340, grip: 7.4, steer: 2.55, boostPower: 250, chargeMul: 1, stats: { speed: 3, accel: 3, grip: 3 } },
  { id: 'barge', name: 'BARGE', blurb: 'Heavy hull, long legs', sil: 'blunt', body: '#f08c2e', trim: '#fff3e2', accent: '#7a3c08', length: 42, width: 22, topSpeed: 372, accel: 168, brake: 300, grip: 5.6, steer: 2.05, boostPower: 290, chargeMul: 0.9, stats: { speed: 5, accel: 2, grip: 2 } },
  { id: 'dart', name: 'DART', blurb: 'Light · sticky tyres', sil: 'wedge', body: '#d84fd8', trim: '#ffe9ff', accent: '#5c145c', length: 32, width: 17, topSpeed: 312, accel: 228, brake: 390, grip: 9.6, steer: 3.0, boostPower: 225, chargeMul: 1.1, stats: { speed: 2, accel: 5, grip: 5 } },
  { id: 'keel', name: 'KEEL', blurb: 'Sleek · high-speed grip', sil: 'sleek', body: '#2e7fe8', trim: '#e6f0ff', accent: '#123a6e', length: 38, width: 18, topSpeed: 356, accel: 188, brake: 360, grip: 8.2, steer: 2.4, boostPower: 240, chargeMul: 1, stats: { speed: 4, accel: 3, grip: 4 } },
  { id: 'tug', name: 'TUG', blurb: 'Muscle · brutal boost', sil: 'muscle', body: '#e8452c', trim: '#ffe9e2', accent: '#6e1508', length: 40, width: 21, topSpeed: 344, accel: 238, brake: 315, grip: 6.1, steer: 2.2, boostPower: 330, chargeMul: 1.2, stats: { speed: 3, accel: 5, grip: 2 } },
  { id: 'otter', name: 'OTTER', blurb: 'Drift specialist', sil: 'drift', body: '#57b84a', trim: '#f0ffe4', accent: '#1e4a14', length: 34, width: 18, topSpeed: 322, accel: 210, brake: 370, grip: 6.4, steer: 3.25, boostPower: 235, chargeMul: 1.45, stats: { speed: 2, accel: 4, grip: 3 } },
];

export const RIVAL_NAMES = [
  'MIRA VOSS', 'TOMAS REY', 'JUNE PARK', 'OTTO LIND', 'SABLE NOOR',
  'KAI MERIDIAN', 'LENA STROUD', 'PIOTR VANE', 'ADA QUILL', 'NORA FENN', 'IVOR SLATE',
];
export const RIVAL_COLORS = [
  ['#e8452c', '#ffe9e2', '#6e1508'], ['#3f7fe0', '#e6f0ff', '#123a6e'], ['#f2c531', '#fffbe8', '#6e5405'],
  ['#7ac74f', '#f0ffe4', '#2c5216'], ['#e8e8f2', '#2a2a3a', '#8a8aa8'], ['#ff7ab0', '#ffe9f2', '#6e1440'],
  ['#2ec4b6', '#e4fffa', '#0a4a44'], ['#9b6bff', '#f0e9ff', '#341a6e'], ['#ff9f43', '#fff1e0', '#6e3808'],
  ['#4dd0e1', '#e0f7fa', '#14606e'], ['#c0ca33', '#f9fbe7', '#4e5a08'],
].map(([body, trim, accent]) => ({ body, trim, accent }));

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

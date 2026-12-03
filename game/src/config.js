// LOCKSTEP GP tuning: view size, simulation step, the three cars, rival names and the
// medal pars. Everything numeric that balances the game lives here and nowhere else.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 120;
export const RACE_LAPS = 3;
export const FIELD_SIZE = 6;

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

export const RIVAL_NAMES = ['MIRA VOSS', 'TOMAS REY', 'JUNE PARK', 'OTTO LIND', 'SABLE NOOR'];
export const RIVAL_COLORS = [
  { body: '#e8452c', trim: '#ffe9e2', accent: '#6e1508' },
  { body: '#3f7fe0', trim: '#e6f0ff', accent: '#123a6e' },
  { body: '#f2c531', trim: '#fffbe8', accent: '#6e5405' },
  { body: '#7ac74f', trim: '#f0ffe4', accent: '#2c5216' },
  { body: '#e8e8f2', trim: '#2a2a3a', accent: '#8a8aa8' },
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

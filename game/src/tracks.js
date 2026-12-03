// The six canal circuits of LOCKSTEP GP (36 named corners): closed Catmull-Rom
// splines sampled into centrelines; wet zones, surge pads, lock-gate shortcut,
// sectors, pit lane and anchored scenery hang off the samples. Palettes carry
// chase-view sky colours (skyTop/skyBot/sun/hill) per weather.
import { makeRng } from './random.js';

export const TRACK_DEFS = [
  {
    id: 'kestrel', name: 'KESTREL CUT', sub: 'Wide causeway · first lock gate',
    weather: 'clear', parLap: 22, halfWidth: 62, gatePeriod: 16,
    palette: {
      water: '#14506e', waterDeep: '#0c3550', stone: '#8d9aa5', stoneDark: '#6d7b88',
      road: '#3d4652', roadEdge: '#e8eef2', kerbA: '#d84a35', kerbB: '#f4f6f8',
      grass: '#3f7d4e', wet: '#2c3644', sky: '#0b1620', accent: '#ffd94d',
      skyTop: '#2e7fc4', skyBot: '#bfe3f2', sun: '#fff3b0', hill: '#4a7a5e',
    },
    points: [
      [420, 820], [520, 430], [880, 260], [1360, 250], [1760, 340], [2040, 520],
      [1900, 760], [2060, 980], [1760, 1200], [1320, 1290], [900, 1210], [560, 1300],
      [350, 1080],
    ],
    wet: [[0.52, 0.60]],
    pads: [[0.18, 0.205], [0.78, 0.805]],
    shortcut: { from: 0.345, to: 0.515 },
    surges: [0.30, 0.66],
    corners: ['Kestrel Rise', 'Lockmaster Bend', 'Causeway Kink', 'Sluice Hairpin', 'Reedwater Sweep', 'Home Straight'],
  },
  {
    id: 'heron', name: 'HERON SLUICE', sub: 'Rain-slick stone · tight switchbacks',
    weather: 'rain', parLap: 29, halfWidth: 54, gatePeriod: 14,
    palette: {
      water: '#1b3a52', waterDeep: '#10263a', stone: '#77828e', stoneDark: '#5b6773',
      road: '#333c47', roadEdge: '#cfd8df', kerbA: '#3f7fe0', kerbB: '#eef3f7',
      grass: '#33543e', wet: '#232c38', sky: '#0a121c', accent: '#7fd4ff',
      skyTop: '#3a4f63', skyBot: '#8fa8ba', sun: '#dfe9f2', hill: '#33473c',
    },
    points: [
      [380, 760], [560, 380], [920, 300], [1180, 520], [1520, 330], [1900, 420],
      [2020, 720], [1760, 900], [1960, 1150], [1500, 1300], [1080, 1120], [760, 1320],
      [420, 1150], [300, 950],
    ],
    wet: [[0.10, 0.20], [0.44, 0.55], [0.74, 0.82]],
    pads: [[0.28, 0.305], [0.88, 0.905]],
    shortcut: { from: 0.555, to: 0.695 },
    surges: [0.24, 0.60],
    corners: ['Heron Drop', 'Sluicegate S', 'Rainline Bend', 'Marsh Chicane', 'Weir Hairpin', 'Gullwing Curve'],
  },
  {
    id: 'ochre', name: 'OCHRE BASIN', sub: 'Dusk dust · long straights, one hairpin',
    weather: 'dust', parLap: 21, halfWidth: 58, gatePeriod: 18,
    palette: {
      water: '#6e4a2a', waterDeep: '#4c3018', stone: '#a8895f', stoneDark: '#86683f',
      road: '#4a4238', roadEdge: '#f2e6cf', kerbA: '#e08a2e', kerbB: '#f7efe0',
      grass: '#7d6a35', wet: '#3a332a', sky: '#1c1208', accent: '#ffb03a',
      skyTop: '#7a4a8c', skyBot: '#f2a65a', sun: '#ffdf8a', hill: '#6e5230',
    },
    points: [
      [360, 700], [600, 320], [1150, 240], [1750, 300], [2080, 560], [1980, 880],
      [1620, 1010], [1700, 1240], [1150, 1330], [640, 1250], [380, 1020],
    ],
    wet: [[0.62, 0.69]],
    pads: [[0.12, 0.145], [0.47, 0.495], [0.90, 0.925]],
    shortcut: { from: 0.415, to: 0.545 },
    surges: [0.36, 0.72],
    corners: ['Ochre Straight', 'Kiln Bend', 'Basin Hairpin', 'Dustdevil Kink', 'Quarry Sweep', 'Ember Curve'],
  },
  {
    id: 'cinder', name: 'CINDER LOCK', sub: 'Night race · headlights on the lock water',
    weather: 'night', parLap: 23, halfWidth: 56, gatePeriod: 15,
    palette: {
      water: '#0d1b33', waterDeep: '#081226', stone: '#5d6878', stoneDark: '#454f5e',
      road: '#2a313d', roadEdge: '#d8e6f2', kerbA: '#ffb03a', kerbB: '#eef3f7',
      grass: '#2c4234', wet: '#1c2431', sky: '#050a14', accent: '#ffd94d',
      skyTop: '#060d24', skyBot: '#1c2f52', sun: '#e8efff', hill: '#16241c',
    },
    points: [
      [400, 780], [620, 360], [1050, 280], [1480, 420], [1900, 320], [2060, 640],
      [1800, 880], [2000, 1140], [1560, 1300], [1120, 1160], [720, 1310], [420, 1120],
    ],
    wet: [[0.30, 0.38]],
    pads: [[0.16, 0.185], [0.58, 0.605], [0.84, 0.865]],
    shortcut: { from: 0.455, to: 0.60 },
    surges: [0.22, 0.70],
    corners: ['Cinder Gate', 'Lantern Bend', 'Midnight S', 'Ember Hairpin', 'Starboard Sweep', 'Locklight Curve'],
  },
  {
    id: 'mistral',
    name: 'MISTRAL FOG',
    sub: 'Sea fog · brake by the lamps, trust the line',
    weather: 'fog',
    parLap: 24,
    halfWidth: 60,
    gatePeriod: 17,
    palette: {
      water: '#33505e', waterDeep: '#223a46', stone: '#8b98a0', stoneDark: '#6c7a83',
      road: '#3c454e', roadEdge: '#eef4f6', kerbA: '#2ec4b6', kerbB: '#f4f8f8',
      grass: '#43614c', wet: '#2e3942', sky: '#101c22', accent: '#7ff0dd',
      skyTop: '#7d97a3', skyBot: '#cfdde2', sun: '#f4fbff', hill: '#4c6152',
    },
    points: [
      [380, 720], [540, 340], [980, 240], [1400, 380], [1760, 260], [2060, 500],
      [1920, 820], [2080, 1080], [1680, 1260], [1240, 1120], [820, 1300], [480, 1180],
      [330, 960],
    ],
    wet: [[0.20, 0.28], [0.66, 0.74]],
    pads: [[0.34, 0.365], [0.80, 0.825]],
    shortcut: { from: 0.50, to: 0.645 },
    surges: [0.28, 0.62],
    corners: ['Foghorn Rise', 'Mistral Bend', 'Blind Sluice', 'Lighthouse Hairpin', 'Pale Sweep', 'Harbour Curve'],
  },
  {
    id: 'tempest',
    name: 'TEMPEST REACH',
    sub: 'Storm surge · standing water, wild lock timing',
    weather: 'storm',
    parLap: 30,
    halfWidth: 54,
    gatePeriod: 13,
    palette: {
      water: '#14344c', waterDeep: '#0c2438', stone: '#6e7d8c', stoneDark: '#54626f',
      road: '#2f3944', roadEdge: '#d5e2ec', kerbA: '#40e0ff', kerbB: '#eef6fb',
      grass: '#2f4d3a', wet: '#202b37', sky: '#08121e', accent: '#40e0ff',
      skyTop: '#1d2c40', skyBot: '#4a627a', sun: '#cfe6ff', hill: '#22382b',
    },
    points: [
      [360, 800], [580, 380], [900, 300], [1240, 520], [1600, 320], [1980, 440],
      [2040, 760], [1720, 940], [1980, 1180], [1520, 1320], [1060, 1140], [700, 1330],
      [400, 1140], [300, 960],
    ],
    wet: [[0.08, 0.22], [0.42, 0.56], [0.72, 0.84]],
    pads: [[0.26, 0.285], [0.86, 0.885]],
    shortcut: { from: 0.545, to: 0.685 },
    surges: [0.20, 0.58],
    corners: ['Tempest Drop', 'Surgegate S', 'Lightning Bend', 'Breakwater Chicane', 'Gale Hairpin', 'Thunder Curve'],
  },
];

// Championship runs the six circuits in this order.
export const CHAMPIONSHIP_ORDER = ['kestrel', 'heron', 'ochre', 'cinder', 'mistral', 'tempest'];

const SAMPLE_COUNT = 720;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function inRanges(frac, ranges) {
  for (const [a, b] of ranges) if (frac >= a && frac <= b) return true;
  return false;
}

export function buildTrack(def, seed) {
  const pts = def.points, n = pts.length, samples = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const u = (i / SAMPLE_COUNT) * n, seg = Math.floor(u) % n, t = u - Math.floor(u);
    const [x, y] = catmullRom(pts[(seg - 1 + n) % n], pts[seg], pts[(seg + 1) % n], pts[(seg + 2) % n], t);
    samples.push({ x, y, tx: 1, ty: 0, nx: 0, ny: 1, curve: 0, progress: i, kind: 'main', frac: i / SAMPLE_COUNT });
  }
  let length = 0;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const a = samples[i], b = samples[(i + 1) % SAMPLE_COUNT];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    a.tx = dx / d; a.ty = dy / d; a.nx = -a.ty; a.ny = a.tx; a.segLen = d;
    length += d;
  }
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = samples[(i - 6 + SAMPLE_COUNT) % SAMPLE_COUNT], next = samples[(i + 6) % SAMPLE_COUNT];
    samples[i].curve = Math.atan2(prev.tx * next.ty - prev.ty * next.tx, prev.tx * next.tx + prev.ty * next.ty);
  }
  // Racing line: lean toward the inside of the bend that is coming up.
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    let lean = 0;
    for (let k = 4; k <= 26; k += 4) lean += samples[(i + k) % SAMPLE_COUNT].curve;
    samples[i].lineOff = Math.max(-def.halfWidth * 0.5, Math.min(def.halfWidth * 0.5, lean * def.halfWidth * 0.55));
  }
  // Lock-gate shortcut: a chord that cuts one loop of the circuit.
  const fromIdx = Math.floor(def.shortcut.from * SAMPLE_COUNT), toIdx = Math.floor(def.shortcut.to * SAMPLE_COUNT);
  const a = samples[fromIdx], b = samples[toIdx];
  const midX = (a.x + b.x) / 2, midY = (a.y + b.y) / 2, shortSamples = [], SHORT_N = 44;
  for (let i = 0; i <= SHORT_N; i++) {
    const t = i / SHORT_N;
    const x = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * midX + t * t * b.x;
    const y = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * midY + t * t * b.y;
    shortSamples.push({ x, y, tx: 1, ty: 0, nx: 0, ny: 1, curve: 0, progress: fromIdx + (toIdx - fromIdx) * t, kind: 'short', frac: def.shortcut.from + (def.shortcut.to - def.shortcut.from) * t, lineOff: 0 });
  }
  for (let i = 0; i < shortSamples.length; i++) {
    const cur = shortSamples[i];
    const nxt = shortSamples[Math.min(i + 1, shortSamples.length - 1)], prv = shortSamples[Math.max(i - 1, 0)];
    const dx = nxt.x - prv.x, dy = nxt.y - prv.y, d = Math.hypot(dx, dy) || 1;
    cur.tx = dx / d; cur.ty = dy / d; cur.nx = -cur.ty; cur.ny = cur.tx; cur.segLen = d / 2;
  }
  const gs = shortSamples[5];
  const gate = { x: gs.x, y: gs.y, nx: gs.nx, ny: gs.ny, tx: gs.tx, ty: gs.ty, half: def.halfWidth + 6, period: def.gatePeriod };
  const surges = def.surges.map((frac, i) => {
    const s = samples[Math.floor(frac * SAMPLE_COUNT) % SAMPLE_COUNT];
    return { frac, progress: frac * SAMPLE_COUNT, x: s.x, y: s.y, nx: s.nx, ny: s.ny, phase: i * 5.3, period: 12 };
  });
  // Seeded scenery anchored by sample index + side for chase-view placement.
  const rng = makeRng(seed * 7919 + def.id.length * 131);
  const scenery = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 6) {
    const s = samples[i];
    for (const side of [-1, 1]) {
      if (!rng.chance(0.62)) continue;
      const kind = rng.pick(['tree', 'tree', 'tree', 'lamp', 'lamp', 'house', 'crane', 'sign', 'sailboat', 'buoy']);
      const off = def.halfWidth + (kind === 'sailboat' || kind === 'buoy' ? rng.range(90, 210) : rng.range(20, 64));
      scenery.push({ kind, idx: i, side, off, x: s.x + s.nx * off * side, y: s.y + s.ny * off * side, size: rng.range(0.8, 1.4), tone: rng.next() });
    }
  }
  // One lighthouse per circuit, outside the fourth named corner.
  const lhIdx = Math.floor(0.55 * SAMPLE_COUNT), lh = samples[lhIdx], lhSide = lh.curve >= 0 ? -1 : 1, lhOff = def.halfWidth + 52;
  scenery.push({ kind: 'lighthouse', idx: lhIdx, side: lhSide, off: lhOff, x: lh.x + lh.nx * lhOff * lhSide, y: lh.y + lh.ny * lhOff * lhSide, size: 1.6, tone: 0.5 });
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  // Named corners: sharpest sample in each sixth of the lap carries the name.
  const corners = (def.corners || []).map((name, ci) => {
    const from = Math.floor((ci / 6) * SAMPLE_COUNT);
    const to = Math.floor(((ci + 1) / 6) * SAMPLE_COUNT);
    let best = samples[from];
    for (let i = from; i < to; i++) {
      if (Math.abs(samples[i].curve) > Math.abs(best.curve)) best = samples[i];
    }
    return { name, sample: best, frac: best.frac, side: best.curve >= 0 ? -1 : 1 };
  });
  // Sector splits at the thirds; pit lane along the start straight (+normal).
  const sectors = [0, 1 / 3, 2 / 3].map((frac) => samples[Math.floor(frac * SAMPLE_COUNT) % SAMPLE_COUNT]);
  const pit = { entry: 0.93, exit: 0.07, offset: def.halfWidth + 17, halfLane: 15, boxFrac: 0.995 };
  return { def, samples, shortSamples, all: samples.concat(shortSamples), count: SAMPLE_COUNT, length, gate, surges, scenery, corners, sectors, pit, bounds: { minX, minY, maxX, maxY }, start: samples[0] };
}

// Is this nearest-track reading inside the pit lane corridor?
export function inPitLane(track, near) {
  const pit = track.pit;
  const f = near.frac;
  const inWindow = f >= pit.entry || f <= pit.exit;
  if (!inWindow) return false;
  return near.lateral > track.def.halfWidth - 8 && near.lateral < pit.offset + pit.halfLane + 6;
}

// A point in the pit lane at a lap fraction (for AI aim and rendering).
export function pitPointAt(track, frac) {
  const s = track.samples[Math.floor(frac * track.count) % track.count];
  return { x: s.x + s.nx * track.pit.offset, y: s.y + s.ny * track.pit.offset, sample: s };
}

// Lock gate cycle: green (open) -> amber (closing) -> red (shut), repeating.
export function gateStateAt(track, time) {
  const period = track.gate.period;
  const t = ((time % period) + period) % period;
  const openSpan = period * 0.52;
  const warnSpan = period * 0.14;
  if (t < openSpan) return { state: 'open', open01: 1, left: openSpan - t };
  if (t < openSpan + warnSpan) return { state: 'closing', open01: 1 - (t - openSpan) / warnSpan, left: openSpan + warnSpan - t };
  return { state: 'shut', open01: 0, left: period - t };
}

export function surgeStateAt(surge, time) {
  const t = (((time + surge.phase) % surge.period) + surge.period) % surge.period;
  return t < surge.period * 0.55 ? 'green' : 'red';
}

export function surfaceOf(track, frac) {
  if (inRanges(frac, track.def.pads)) return 'pad';
  if (inRanges(frac, track.def.wet)) return 'wet';
  return 'road';
}

// Nearest centreline sample to a point. Windowed around the car's last index for speed,
// with a full sweep whenever the window cannot explain the position (shortcut joins).
export function nearestOnTrack(track, x, y, hint) {
  const all = track.all;
  let best = null;
  let bestD2 = Infinity;
  const consider = (s) => {
    const dx = x - s.x;
    const dy = y - s.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = s; }
  };
  if (hint >= 0 && hint < track.count) {
    for (let k = -64; k <= 64; k++) consider(track.samples[(hint + k + track.count) % track.count]);
    for (const s of track.shortSamples) consider(s);
    if (bestD2 > 220 * 220) {
      best = null; bestD2 = Infinity;
      for (const s of all) consider(s);
    }
  } else {
    for (const s of all) consider(s);
  }
  const dx = x - best.x;
  const dy = y - best.y;
  const along = dx * best.tx + dy * best.ty;
  const lateral = dx * best.nx + dy * best.ny;
  const step = best.kind === 'main' ? 1 : (track.def.shortcut.to - track.def.shortcut.from) * track.count / 44;
  const progress = best.progress + Math.max(-1, Math.min(1, along / Math.max(6, best.segLen || 8))) * step * 0.5;
  return { sample: best, dist: Math.hypot(dx, dy), lateral, progress, frac: ((progress % track.count) + track.count) % track.count / track.count };
}

export function sampleAtProgress(track, progress) {
  const idx = ((Math.floor(progress) % track.count) + track.count) % track.count;
  return track.samples[idx];
}

// Gentle fake elevation along the lap so the chase camera rises and falls over
// crests; purely visual, the simulation stays flat.
export function elevationAt(progress) {
  return 15 * Math.sin(progress * 0.05) + 8 * Math.sin(progress * 0.017 + 2);
}

// Interpolated centreline point at a fractional progress (chase-camera path).
export function pathPointAt(track, progress) {
  const n = track.count;
  const p = ((progress % n) + n) % n;
  const i0 = Math.floor(p);
  const i1 = (i0 + 1) % n;
  const f = p - i0;
  const a = track.samples[i0];
  const b = track.samples[i1];
  const tx = a.tx + (b.tx - a.tx) * f;
  const ty = a.ty + (b.ty - a.ty) * f;
  const d = Math.hypot(tx, ty) || 1;
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    tx: tx / d,
    ty: ty / d,
    nx: -ty / d,
    ny: tx / d,
    curve: a.curve + (b.curve - a.curve) * f,
    elev: elevationAt(p),
    progress: p,
  };
}

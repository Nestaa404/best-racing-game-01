// Seeded randomness for LOCKSTEP GP: one small deterministic generator drives scenery,
// particles and rival temperaments, so a given seed always builds the same race.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  }
  function range(lo, hi) {
    return lo + next() * (hi - lo);
  }
  function pick(list) {
    return list[Math.floor(next() * list.length) % list.length];
  }
  function chance(p) {
    return next() < p;
  }
  return { next, range, pick, chance };
}

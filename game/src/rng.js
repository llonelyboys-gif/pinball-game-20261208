// rng.js — a tiny seeded random-number generator for Neon Harbor Pinball.
// The game is deterministic: every random choice comes from one fixed seed,
// so the same inputs always play the same table.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The table's one seed. Bumper idle flicker and the bonus spinner use this
// stream only; the physics itself is a fixed-step simulation.
export const TABLE_SEED = 20261208;

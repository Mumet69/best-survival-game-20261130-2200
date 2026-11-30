// seed.js — deterministic randomness for Emberfall Hollow.
// Every random choice in the game comes from a seeded generator so a
// staged screenshot and a replay always show the same world.

/** A tiny string hash (FNV-1a) so a word seed becomes a number seed. */
export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: a small, fast seeded PRNG with a long period. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A deterministic 2D value-noise sampler: same (x, y, seed) always same value. */
export function noise2(x, y, seed) {
  const h = hashSeed(`${seed}:${x | 0}:${y | 0}`);
  const r = mulberry32(h);
  return r();
}

/** A smooth deterministic wobble in [0, 1) driven only by time and a salt. */
export function wobble(time, salt) {
  const s = Math.sin(time * 2.1 + salt * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

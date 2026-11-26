// Aurora Pass — deterministic randomness: a small seeded generator and a
// value-noise field built on it. The terrain, the trees and the clouds all
// draw from these, so a given seed always builds the same archipelago and the
// game never needs Math.random.

// mulberry32: a compact 32-bit seeded PRNG with a decent spread.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A permutation table shuffled by the seed, used to hash lattice corners.
function makePermutation(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const table = new Uint8Array(512);
  const base = new Uint8Array(256);
  for (let i = 0; i < 256; i++) base[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = base[i];
    base[i] = base[j];
    base[j] = tmp;
  }
  for (let i = 0; i < 512; i++) table[i] = base[i & 255];
  return table;
}

function fade(t) {
  return t * t * (3 - 2 * t);
}

function latticeValue(perm, ix, iy) {
  return perm[(perm[ix & 255] + iy) & 255] / 255;
}

// makeNoise2D(seed) returns a smooth value-noise function over the plane,
// plus an fbm() helper that stacks octaves of it for ridge detail.
export function makeNoise2D(seed) {
  const perm = makePermutation(seed);

  function noise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const u = fade(fx);
    const v = fade(fy);
    const a = latticeValue(perm, ix, iy);
    const b = latticeValue(perm, ix + 1, iy);
    const c = latticeValue(perm, ix, iy + 1);
    const d = latticeValue(perm, ix + 1, iy + 1);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  }

  function fbm(x, y, octaves) {
    let sum = 0;
    let amplitude = 0.5;
    let frequency = 1;
    let norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += noise(x * frequency, y * frequency) * amplitude;
      norm += amplitude;
      amplitude *= 0.5;
      frequency *= 2.03;
    }
    return sum / norm;
  }

  return { noise, fbm };
}

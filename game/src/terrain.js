// terrain.js — the Hollow itself: a tile world grown from one seed.
// Tiles: grass, deep grass, dirt path, water, rock. Resources grow on it:
// pine trees (wood), boulders (stone), berry bushes (food) and emberblooms.

import { mulberry32, noise2 } from './seed.js';

export const TILE = 32;
export const WORLD_W = 72;
export const WORLD_H = 72;

export const T_GRASS = 0;
export const T_MEADOW = 1;
export const T_DIRT = 2;
export const T_WATER = 3;
export const T_ROCK = 4;

/** A resource node standing on the world: tree, boulder or berry bush. */
export function makeNode(kind, x, y, rng) {
  return {
    kind, // 'tree' | 'boulder' | 'bush' | 'bloom'
    x, y,
    hp: kind === 'bush' ? 1 : 3,
    maxHp: kind === 'bush' ? 1 : 3,
    grown: true,
    regrowAt: 0,
    sway: rng() * Math.PI * 2,
    size: 0.85 + rng() * 0.35,
  };
}

export function makeWorld(seed) {
  const rng = mulberry32(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  const nodes = [];

  // Base terrain from smooth noise: meadows, dirt clearings, a pond, rock ridges.
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const n = noise2(x * 0.11, y * 0.11, seed + 5);
      const m = noise2(x * 0.045 + 40, y * 0.045 + 40, seed + 9);
      let t = T_GRASS;
      if (m > 0.72) t = T_MEADOW;
      else if (n > 0.62 && m < 0.45) t = T_DIRT;
      if (m < 0.14) t = T_WATER;
      if (n < 0.05 && m > 0.6) t = T_ROCK;
      tiles[y * WORLD_W + x] = t;
    }
  }

  // A safe clearing at the centre: the hearth where the player wakes.
  const cx = (WORLD_W / 2) | 0;
  const cy = (WORLD_H / 2) | 0;
  for (let y = cy - 4; y <= cy + 4; y++) {
    for (let x = cx - 4; x <= cx + 4; x++) {
      tiles[y * WORLD_W + x] = T_DIRT;
    }
  }

  const at = (x, y) => tiles[y * WORLD_W + x];
  const solid = (x, y) => {
    if (x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H) return true;
    const t = at(x, y);
    return t === T_WATER || t === T_ROCK;
  };

  // Scatter resources, never on water/rock and never inside the hearth.
  const tryPlace = (kind, count, minDist) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < count * 40) {
      const x = 2 + Math.floor(rng() * (WORLD_W - 4));
      const y = 2 + Math.floor(rng() * (WORLD_H - 4));
      if (solid(x, y)) continue;
      if (Math.abs(x - cx) < 5 && Math.abs(y - cy) < 5) continue;
      if (nodes.some((n) => Math.abs(n.x - x) < minDist && Math.abs(n.y - y) < minDist)) continue;
      nodes.push(makeNode(kind, x, y, rng));
      placed++;
    }
  };
  tryPlace('tree', 150, 1);
  tryPlace('boulder', 55, 1);
  tryPlace('bush', 60, 1);
  tryPlace('bloom', 26, 2);

  return { seed, tiles, nodes, cx, cy, solid, at };
}

/** Pixel position of a tile centre. */
export function tileCenter(world, tx, ty) {
  return { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
}

/** The tile under a pixel position. */
export function tileAt(world, px, py) {
  return {
    x: Math.floor(px / TILE),
    y: Math.floor(py / TILE),
  };
}
